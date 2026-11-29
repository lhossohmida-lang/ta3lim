/**
 * Backend driver contracts. Business logic lives in Postgres; drivers only transport calls.
 * Implementations: `supabase` (production) and `local` (PGlite running the same migrations).
 */

export interface Session {
	userId: string;
	email: string | null;
	sessionId: string | null;
	aal: 'aal1' | 'aal2';
	accessToken: string | null;
}

export interface MfaStatus {
	enrolled: boolean;
	currentLevel: 'aal1' | 'aal2';
	factorId: string | null;
}

export interface MfaEnrollment {
	factorId: string;
	secret: string;
	uri: string;
	qrSvg: string | null;
}

export interface AuthDriver {
	getSession(): Promise<Session | null>;
	onChange(cb: (s: Session | null) => void): () => void;
	signUp(
		email: string,
		password: string,
		meta: { full_name: string; locale: string }
	): Promise<{ needsConfirmation: boolean }>;
	signIn(email: string, password: string): Promise<Session>;
	signInWithGoogle(redirectTo: string): Promise<{ url: string | null }>;
	/** Completes an OAuth / magic-link redirect (web callback or native deep link). */
	handleRedirect(url: string): Promise<boolean>;
	signOut(): Promise<void>;
	resetPassword(email: string, redirectTo: string): Promise<void>;
	updatePassword(password: string): Promise<void>;
	sendPhoneOtp(phone: string): Promise<void>;
	verifyPhoneOtp(phone: string, code: string): Promise<void>;
	mfaStatus(): Promise<MfaStatus>;
	mfaEnroll(): Promise<MfaEnrollment>;
	mfaVerify(factorId: string, code: string): Promise<void>;
}

export type FilterOp = 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte' | 'in' | 'is' | 'ilike';

export interface Filter {
	column: string;
	op: FilterOp;
	value: unknown;
}

export interface SelectQuery {
	columns?: string;
	filters?: Filter[];
	order?: { column: string; ascending?: boolean }[];
	limit?: number;
	offset?: number;
}

export interface DbDriver {
	rpc<T = unknown>(fn: string, args?: Record<string, unknown>): Promise<T>;
	select<T = Record<string, unknown>>(table: string, query?: SelectQuery): Promise<T[]>;
	insert<T = Record<string, unknown>>(
		table: string,
		rows: Record<string, unknown> | Record<string, unknown>[]
	): Promise<T[]>;
	update<T = Record<string, unknown>>(
		table: string,
		patch: Record<string, unknown>,
		filters: Filter[]
	): Promise<T[]>;
	remove(table: string, filters: Filter[]): Promise<void>;
}

export interface UploadOptions {
	contentType?: string;
	upsert?: boolean;
	signal?: AbortSignal;
	onProgress?: (sent: number, total: number) => void;
}

export interface FilesDriver {
	upload(bucket: string, path: string, file: Blob, opts?: UploadOptions): Promise<{ path: string }>;
	signedUrl(bucket: string, path: string, expiresIn?: number): Promise<string>;
	publicUrl(bucket: string, path: string): string;
	download(bucket: string, path: string): Promise<Blob>;
	remove(bucket: string, paths: string[]): Promise<void>;
}

export interface RealtimeDriver {
	/** Calls `cb` when rows of `table` (optionally matching `filter`, e.g. "live_id=eq.<id>") change. */
	watch(table: string, filter: string | null, cb: () => void): () => void;
}

export interface FunctionsDriver {
	invoke<T = unknown>(name: string, body: Record<string, unknown>): Promise<T>;
}

export interface Backend {
	kind: 'local' | 'supabase';
	auth: AuthDriver;
	db: DbDriver;
	files: FilesDriver;
	realtime: RealtimeDriver;
	functions: FunctionsDriver;
	/** Local driver only: wipe the in-browser demo database. */
	reset?: () => Promise<void>;
}

/** Normalised error. `code` is the SQL exception code word (e.g. SUBSCRIPTION_REQUIRED) when available. */
export class ApiError extends Error {
	constructor(
		public code: string,
		message?: string,
		public detail?: unknown
	) {
		super(message ?? code);
		this.name = 'ApiError';
	}
}

const KNOWN = /\b([A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+|FORBIDDEN|MUTED)\b/;

export function toApiError(e: unknown): ApiError {
	if (e instanceof ApiError) return e;
	const msg =
		e instanceof Error
			? e.message
			: typeof e === 'object' && e && 'message' in e
				? String((e as { message: unknown }).message)
				: String(e);
	if (/fetch|network|Failed to fetch|NetworkError|ERR_INTERNET/i.test(msg))
		return new ApiError('NETWORK', msg);
	if (/row-level security|permission denied/i.test(msg)) return new ApiError('FORBIDDEN', msg);
	const m = msg.match(KNOWN);
	return new ApiError(m ? m[1] : 'UNKNOWN', msg);
}

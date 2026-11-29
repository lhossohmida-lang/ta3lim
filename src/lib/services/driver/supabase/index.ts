/**
 * Production driver: Supabase (PostgREST + Auth + Storage + Realtime + Edge Functions).
 * Authorization is enforced by Postgres RLS/RPC — this layer only transports calls.
 */
import {
	createClient,
	type SupabaseClient,
	type Session as SbSession
} from '@supabase/supabase-js';
import * as tus from 'tus-js-client';
import type {
	AuthDriver,
	FilterOp,
	Backend,
	DbDriver,
	FilesDriver,
	Filter,
	FunctionsDriver,
	RealtimeDriver,
	SelectQuery,
	Session
} from '../types';
import { ApiError, toApiError } from '../types';

function decodeClaims(token: string | undefined): Record<string, unknown> {
	if (!token) return {};
	try {
		const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
		return JSON.parse(decodeURIComponent(escape(atob(payload)))) as Record<string, unknown>;
	} catch {
		return {};
	}
}

function toSession(s: SbSession | null): Session | null {
	if (!s) return null;
	const c = decodeClaims(s.access_token);
	return {
		userId: s.user.id,
		email: s.user.email ?? null,
		sessionId: (c.session_id as string) ?? null,
		aal: (c.aal as 'aal1' | 'aal2') ?? 'aal1',
		accessToken: s.access_token
	};
}

type FilterChain = Record<FilterOp, (column: string, value: unknown) => FilterChain>;

/** Applies our driver-neutral filters to a PostgREST query builder (eq, in, is, …). */
function applyFilters<Q>(q: Q, filters: Filter[] = []): Q {
	let cur = q as unknown as FilterChain;
	for (const f of filters) cur = cur[f.op](f.column, f.value);
	return cur as unknown as Q;
}

export function createSupabaseBackend(url: string, key: string): Backend {
	if (!url || !key)
		throw new Error('PUBLIC_SUPABASE_URL / PUBLIC_SUPABASE_PUBLISHABLE_KEY are not configured');
	const sb: SupabaseClient = createClient(url, key, {
		auth: {
			flowType: 'pkce',
			persistSession: true,
			autoRefreshToken: true,
			detectSessionInUrl: false
		}
	});

	const check = <T>(res: { data: T; error: unknown }): T => {
		if (res.error) throw toApiError(res.error);
		return res.data;
	};

	const auth: AuthDriver = {
		async getSession() {
			const { data } = await sb.auth.getSession();
			return toSession(data.session);
		},
		onChange(cb) {
			const { data } = sb.auth.onAuthStateChange((_e, s) => cb(toSession(s)));
			return () => data.subscription.unsubscribe();
		},
		async signUp(email, password, meta) {
			const { data, error } = await sb.auth.signUp({ email, password, options: { data: meta } });
			if (error)
				throw new ApiError(
					/registered|exists/i.test(error.message)
						? 'EMAIL_TAKEN'
						: /password/i.test(error.message)
							? 'WEAK_PASSWORD'
							: 'UNKNOWN',
					error.message
				);
			return { needsConfirmation: !data.session };
		},
		async signIn(email, password) {
			const { data, error } = await sb.auth.signInWithPassword({ email, password });
			if (error)
				throw new ApiError(
					/invalid/i.test(error.message) ? 'INVALID_CREDENTIALS' : 'UNKNOWN',
					error.message
				);
			return toSession(data.session)!;
		},
		async signInWithGoogle(redirectTo) {
			const native = redirectTo.includes('://auth') && !redirectTo.startsWith('http');
			const { data, error } = await sb.auth.signInWithOAuth({
				provider: 'google',
				options: { redirectTo, skipBrowserRedirect: native }
			});
			if (error) throw toApiError(error);
			return { url: data.url };
		},
		async handleRedirect(href) {
			const u = new URL(href);
			const code = u.searchParams.get('code');
			if (code) {
				const { error } = await sb.auth.exchangeCodeForSession(code);
				if (error) throw toApiError(error);
				return true;
			}
			const hash = new URLSearchParams(u.hash.replace(/^#/, ''));
			const access_token = hash.get('access_token');
			const refresh_token = hash.get('refresh_token');
			if (access_token && refresh_token) {
				const { error } = await sb.auth.setSession({ access_token, refresh_token });
				if (error) throw toApiError(error);
				return true;
			}
			return false;
		},
		async signOut() {
			await sb.auth.signOut({ scope: 'local' });
		},
		async resetPassword(email, redirectTo) {
			const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo });
			if (error && !/rate/i.test(error.message)) throw toApiError(error);
		},
		async updatePassword(password) {
			const { error } = await sb.auth.updateUser({ password });
			if (error) throw toApiError(error);
		},
		async sendPhoneOtp(phone) {
			const { error } = await sb.auth.updateUser({ phone });
			if (error) throw toApiError(error);
		},
		async verifyPhoneOtp(phone, token) {
			const { error } = await sb.auth.verifyOtp({ phone, token, type: 'phone_change' });
			if (error) throw new ApiError('INVALID_OTP', error.message);
		},
		async mfaStatus() {
			const { data: aal } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
			const { data: factors } = await sb.auth.mfa.listFactors();
			const totp = factors?.totp?.find((f) => f.status === 'verified') ?? null;
			return {
				enrolled: !!totp,
				currentLevel: (aal?.currentLevel as 'aal1' | 'aal2') ?? 'aal1',
				factorId: totp?.id ?? null
			};
		},
		async mfaEnroll() {
			const { data, error } = await sb.auth.mfa.enroll({
				factorType: 'totp',
				friendlyName: `Ta3lim ${Date.now()}`
			});
			if (error) throw toApiError(error);
			return {
				factorId: data.id,
				secret: data.totp.secret,
				uri: data.totp.uri,
				qrSvg: data.totp.qr_code
			};
		},
		async mfaVerify(factorId, code) {
			const { data: ch, error: e1 } = await sb.auth.mfa.challenge({ factorId });
			if (e1) throw toApiError(e1);
			const { error } = await sb.auth.mfa.verify({ factorId, challengeId: ch.id, code });
			if (error) throw new ApiError('INVALID_OTP', error.message);
			await sb.auth.refreshSession();
		}
	};

	const db: DbDriver = {
		async rpc<T>(fn: string, args: Record<string, unknown> = {}) {
			try {
				return check(await sb.rpc(fn, args)) as T;
			} catch (e) {
				throw toApiError(e);
			}
		},
		async select<T>(table: string, q: SelectQuery = {}) {
			let query = applyFilters(sb.from(table).select(q.columns ?? '*'), q.filters);
			for (const o of q.order ?? [])
				query = query.order(o.column, { ascending: o.ascending !== false });
			if (q.limit !== undefined) query = query.range(q.offset ?? 0, (q.offset ?? 0) + q.limit - 1);
			return check(await query) as T[];
		},
		async insert<T>(table: string, rows: Record<string, unknown> | Record<string, unknown>[]) {
			return check(await sb.from(table).insert(rows).select()) as T[];
		},
		async update<T>(table: string, patch: Record<string, unknown>, filters: Filter[]) {
			return check(await applyFilters(sb.from(table).update(patch), filters).select()) as T[];
		},
		async remove(table: string, filters: Filter[]) {
			check(await applyFilters(sb.from(table).delete(), filters));
		}
	};

	const files: FilesDriver = {
		async upload(bucket, path, file, opts = {}) {
			const { data } = await sb.auth.getSession();
			const token = data.session?.access_token;
			if (!token) throw new ApiError('AUTH_REQUIRED');
			// TUS resumable upload: survives network drops and app restarts (fingerprint in localStorage).
			await new Promise<void>((resolve, reject) => {
				const upload = new tus.Upload(file, {
					endpoint: `${url}/storage/v1/upload/resumable`,
					retryDelays: [0, 2000, 5000, 10000, 20000, 30000, 60000],
					headers: {
						authorization: `Bearer ${token}`,
						apikey: key,
						'x-upsert': opts.upsert ? 'true' : 'false'
					},
					uploadDataDuringCreation: true,
					removeFingerprintOnSuccess: true,
					metadata: {
						bucketName: bucket,
						objectName: path,
						contentType: opts.contentType ?? file.type ?? 'application/octet-stream',
						cacheControl: '3600'
					},
					chunkSize: 6 * 1024 * 1024,
					onError: (err) => reject(toApiError(err)),
					onProgress: (sent, total) => opts.onProgress?.(sent, total),
					onSuccess: () => resolve()
				});
				opts.signal?.addEventListener('abort', () => {
					void upload.abort();
					reject(new ApiError('ABORTED'));
				});
				upload.findPreviousUploads().then((prev) => {
					if (prev.length) upload.resumeFromPreviousUpload(prev[0]);
					upload.start();
				}, reject);
			});
			return { path };
		},
		async signedUrl(bucket, path, expiresIn = 3600) {
			const pub = ['avatars', 'teacher-media', 'releases'];
			if (pub.includes(bucket)) return sb.storage.from(bucket).getPublicUrl(path).data.publicUrl;
			const { data, error } = await sb.storage.from(bucket).createSignedUrl(path, expiresIn);
			if (error)
				throw new ApiError(
					/not found/i.test(error.message) ? 'NOT_FOUND' : 'FORBIDDEN',
					error.message
				);
			return data.signedUrl;
		},
		publicUrl(bucket, path) {
			return sb.storage.from(bucket).getPublicUrl(path).data.publicUrl;
		},
		async download(bucket, path) {
			const { data, error } = await sb.storage.from(bucket).download(path);
			if (error) throw toApiError(error);
			return data;
		},
		async remove(bucket, paths) {
			const { error } = await sb.storage.from(bucket).remove(paths);
			if (error) throw toApiError(error);
		}
	};

	let channelSeq = 0;
	const realtime: RealtimeDriver = {
		watch(table, filter, cb) {
			const ch = sb
				.channel(`w${++channelSeq}-${table}`)
				.on(
					'postgres_changes',
					{ event: '*', schema: 'public', table, ...(filter ? { filter } : {}) },
					() => cb()
				)
				.subscribe();
			return () => void sb.removeChannel(ch);
		}
	};

	const functions: FunctionsDriver = {
		async invoke<T>(name: string, body: Record<string, unknown>) {
			const { data, error } = await sb.functions.invoke(name, { body });
			if (error) {
				const ctx = (error as { context?: Response }).context;
				let detail = error.message;
				try {
					if (ctx) detail = ((await ctx.json()) as { error?: string }).error ?? detail;
				} catch {
					/* not json */
				}
				throw toApiError(new Error(detail));
			}
			return data as T;
		}
	};

	return { kind: 'supabase', auth, db, files, realtime, functions };
}

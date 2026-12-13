import type {
	AuthDriver,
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
import {
	resetLocalDatabase,
	asCaller,
	columnTypes,
	functionArgTypes,
	ident,
	raw,
	toParam,
	type Claims
} from './engine';
import { localAi } from './ai';

const SESSION_KEY = 'ta3lim.local.session';
const DEMO_HLS = 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8';

/* ───────────────────────── session & auth ───────────────────────── */

let current: Session | null = readSession();
const listeners = new Set<(s: Session | null) => void>();

function readSession(): Session | null {
	try {
		const raw = localStorage.getItem(SESSION_KEY);
		return raw ? (JSON.parse(raw) as Session) : null;
	} catch {
		return null;
	}
}

function setSession(s: Session | null) {
	current = s;
	try {
		if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s));
		else localStorage.removeItem(SESSION_KEY);
	} catch {
		/* ignore */
	}
	for (const l of listeners) l(s);
}

function claims(): Claims {
	if (!current) return { role: 'anon' };
	return {
		sub: current.userId,
		role: 'authenticated',
		session_id: current.sessionId,
		aal: current.aal,
		email: current.email
	};
}

export async function hashPassword(password: string): Promise<string> {
	const data = new TextEncoder().encode(`ta3lim-local:${password}`);
	const digest = await crypto.subtle.digest('SHA-256', data);
	return (
		'sha256:' + [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
	);
}

async function createSession(userId: string, email: string | null): Promise<Session> {
	const [row] = await raw<{ id: string }>(
		`insert into auth.sessions (user_id) values ($1) returning id`,
		[userId]
	);
	await raw(`update auth.users set last_sign_in_at = now() where id = $1`, [userId]);
	const s: Session = { userId, email, sessionId: row.id, aal: 'aal1', accessToken: null };
	setSession(s);
	return s;
}

const auth: AuthDriver = {
	async getSession() {
		if (!current) return null;
		// a remotely revoked device deletes its session row ⇒ signed out here too
		const rows = await raw(`select 1 from auth.sessions where id = $1`, [current.sessionId]);
		if (!rows.length) {
			setSession(null);
			return null;
		}
		return current;
	},
	onChange(cb) {
		listeners.add(cb);
		return () => listeners.delete(cb);
	},
	async signUp(email, password, meta) {
		if (password.length < 8) throw new ApiError('WEAK_PASSWORD');
		const e = email.trim().toLowerCase();
		const exists = await raw(`select 1 from auth.users where email = $1`, [e]);
		if (exists.length) throw new ApiError('EMAIL_TAKEN');
		const [u] = await raw<{ id: string }>(
			`insert into auth.users (email, encrypted_password, email_confirmed_at, raw_user_meta_data) values ($1, $2, now(), $3) returning id`,
			[e, await hashPassword(password), JSON.stringify(meta)]
		);
		await createSession(u.id, e);
		return { needsConfirmation: false };
	},
	async signIn(email, password) {
		const e = email.trim().toLowerCase();
		const rows = await raw<{ id: string; encrypted_password: string }>(
			`select id, encrypted_password from auth.users where email = $1`,
			[e]
		);
		if (!rows.length || rows[0].encrypted_password !== (await hashPassword(password)))
			throw new ApiError('INVALID_CREDENTIALS');
		return createSession(rows[0].id, e);
	},
	async signInWithGoogle() {
		throw new ApiError('GOOGLE_NOT_CONFIGURED');
	},
	async handleRedirect() {
		return false;
	},
	async signOut() {
		if (current?.sessionId)
			await raw(`delete from auth.sessions where id = $1`, [current.sessionId]);
		setSession(null);
	},
	async resetPassword() {
		/* local mode: no e-mail; the UI shows the generic confirmation */
	},
	async updatePassword(password) {
		if (!current) throw new ApiError('AUTH_REQUIRED');
		if (password.length < 8) throw new ApiError('WEAK_PASSWORD');
		await raw(`update auth.users set encrypted_password = $2 where id = $1`, [
			current.userId,
			await hashPassword(password)
		]);
	},
	async sendPhoneOtp(phone) {
		if (!current) throw new ApiError('AUTH_REQUIRED');
		if (!/^\+?[0-9]{8,15}$/.test(phone)) throw new ApiError('INVALID_PHONE');
	},
	async verifyPhoneOtp(phone, code) {
		if (!current) throw new ApiError('AUTH_REQUIRED');
		if (code !== '123456') throw new ApiError('INVALID_OTP');
		const normalised = phone.startsWith('0') ? `213${phone.slice(1)}` : phone.replace('+', '');
		await raw(`update auth.users set phone = $2, phone_confirmed_at = now() where id = $1`, [
			current.userId,
			normalised
		]);
	},
	async mfaStatus() {
		if (!current) return { enrolled: false, currentLevel: 'aal1', factorId: null };
		const rows = await raw<{ verified: boolean }>(
			`select verified from auth.local_mfa where user_id = $1`,
			[current.userId]
		);
		return {
			enrolled: !!rows[0]?.verified,
			currentLevel: current.aal,
			factorId: rows.length ? 'local' : null
		};
	},
	async mfaEnroll() {
		if (!current) throw new ApiError('AUTH_REQUIRED');
		await raw(`insert into auth.local_mfa (user_id) values ($1) on conflict (user_id) do nothing`, [
			current.userId
		]);
		return {
			factorId: 'local',
			secret: 'LOCALDEMOSECRET',
			uri: 'otpauth://totp/Ta3lim:local?secret=LOCALDEMOSECRET',
			qrSvg: null
		};
	},
	async mfaVerify(_factorId, code) {
		if (!current) throw new ApiError('AUTH_REQUIRED');
		if (code !== '123456') throw new ApiError('INVALID_OTP');
		await raw(`update auth.local_mfa set verified = true where user_id = $1`, [current.userId]);
		await raw(`update auth.sessions set aal = 'aal2' where id = $1`, [current.sessionId]);
		setSession({ ...current, aal: 'aal2' });
	}
};

/* ───────────────────────── realtime (in-process bus + cross-tab) ───────────────────────── */

const watchers = new Map<number, { table: string; cb: () => void }>();
let watchSeq = 0;
let pending: ReturnType<typeof setTimeout> | null = null;
const channel =
	typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('ta3lim-local') : null;
channel?.addEventListener('message', () => fire(false));

function fire(broadcast = true) {
	if (pending) return;
	pending = setTimeout(() => {
		pending = null;
		for (const w of watchers.values()) w.cb();
	}, 60);
	if (broadcast) channel?.postMessage('change');
}

const realtime: RealtimeDriver = {
	watch(table, _filter, cb) {
		const id = ++watchSeq;
		watchers.set(id, { table, cb });
		return () => watchers.delete(id);
	}
};

/* ───────────────────────── db ───────────────────────── */

async function where(table: string, filters: Filter[] = [], params: unknown[]): Promise<string> {
	if (!filters.length) return '';
	const types = await columnTypes(table);
	const parts = filters.map((f) => {
		const col = ident(f.column);
		const type = types.get(col);
		const cast = type ? `::${type}` : '';
		switch (f.op) {
			case 'is':
				return f.value === null ? `${col} is null` : `${col} is ${f.value ? 'true' : 'false'}`;
			case 'in':
				params.push((f.value as unknown[]).map((v) => toParam(v, type)));
				return `${col} = any($${params.length}${type ? `::${type}[]` : ''})`;
			case 'ilike':
				params.push(f.value);
				return `${col}::text ilike $${params.length}`;
			default: {
				const op = { eq: '=', neq: '<>', gt: '>', gte: '>=', lt: '<', lte: '<=' }[f.op];
				params.push(toParam(f.value, type));
				return `${col} ${op} $${params.length}${cast}`;
			}
		}
	});
	return ` where ${parts.join(' and ')}`;
}

function columnsOf(cols?: string): string {
	if (!cols || cols.trim() === '*') return '*';
	return cols
		.split(',')
		.map((c) => ident(c.trim()))
		.join(', ');
}

async function run<T>(fn: () => Promise<T>, mutates: boolean): Promise<T> {
	try {
		const r = await fn();
		if (mutates) {
			fire();
		}
		return r;
	} catch (e) {
		throw toApiError(e);
	}
}

const db: DbDriver = {
	rpc<T>(fn: string, args: Record<string, unknown> = {}) {
		return run(
			async () => {
				const types = await functionArgTypes(fn);
				const keys = Object.keys(args).filter((k) => args[k] !== undefined);
				const params = keys.map((k) => toParam(args[k], types.get(k)));
				const call = `select public.${ident(fn)}(${keys.map((k, i) => `${ident(k)} => $${i + 1}::${types.get(k) ?? 'text'}`).join(', ')}) as r`;
				return asCaller(
					claims(),
					async (tx) => (await tx.query<{ r: T }>(call, params)).rows[0]?.r as T
				);
			},
			!/^(get_|me$|my_|search_suggest|subject_page|space_page|lesson_page|live_circles|live_list|live_join|live_heartbeat|game_state|game_me|game_leaderboard|game_history|bank_list|recommendations|admin_dashboard|admin_users|admin_user_detail|admin_payments|admin_subscriptions|admin_chat_overview|teacher_|grading_queue|submission_detail|late_students|my_deadlines|conversation_detail|server_time|ai_context|latest_release|release_history|quiz_start)/.test(
				fn
			)
		);
	},
	select<T>(table: string, q: SelectQuery = {}) {
		return run(async () => {
			const params: unknown[] = [];
			let sql = `select ${columnsOf(q.columns)} from public.${ident(table)}${await where(table, q.filters, params)}`;
			if (q.order?.length)
				sql += ` order by ${q.order.map((o) => `${ident(o.column)} ${o.ascending === false ? 'desc' : 'asc'}`).join(', ')}`;
			if (q.limit) sql += ` limit ${Math.max(0, Math.floor(q.limit))}`;
			if (q.offset) sql += ` offset ${Math.max(0, Math.floor(q.offset))}`;
			return asCaller(claims(), async (tx) => (await tx.query<T>(sql, params)).rows);
		}, false);
	},
	insert<T>(table: string, rows: Record<string, unknown> | Record<string, unknown>[]) {
		return run(async () => {
			const list = Array.isArray(rows) ? rows : [rows];
			if (!list.length) return [];
			const types = await columnTypes(table);
			const cols = [...new Set(list.flatMap((r) => Object.keys(r)))].map(ident);
			const params: unknown[] = [];
			const values = list
				.map(
					(r) =>
						`(${cols.map((c) => (r[c] === undefined ? 'default' : (params.push(toParam(r[c], types.get(c))), `$${params.length}::${types.get(c) ?? 'text'}`))).join(', ')})`
				)
				.join(', ');
			const sql = `insert into public.${ident(table)} (${cols.join(', ')}) values ${values} returning *`;
			return asCaller(claims(), async (tx) => (await tx.query<T>(sql, params)).rows);
		}, true);
	},
	update<T>(table: string, patch: Record<string, unknown>, filters: Filter[]) {
		return run(async () => {
			const types = await columnTypes(table);
			const params: unknown[] = [];
			const sets = Object.keys(patch)
				.map(ident)
				.map(
					(c) => (
						params.push(toParam(patch[c], types.get(c))),
						`${c} = $${params.length}::${types.get(c) ?? 'text'}`
					)
				);
			const sql = `update public.${ident(table)} set ${sets.join(', ')}${await where(table, filters, params)} returning *`;
			return asCaller(claims(), async (tx) => (await tx.query<T>(sql, params)).rows);
		}, true);
	},
	remove(table: string, filters: Filter[]) {
		return run(async () => {
			const params: unknown[] = [];
			const sql = `delete from public.${ident(table)}${await where(table, filters, params)}`;
			await asCaller(claims(), (tx) => tx.query(sql, params));
		}, true);
	}
};

/* ───────────────────────── files (blobs in IndexedDB, policies via storage.objects) ───────────────────────── */

const FILE_DB = 'ta3lim-local-files';
function filesDb(): Promise<IDBDatabase> {
	return new Promise((resolve, reject) => {
		const req = indexedDB.open(FILE_DB, 1);
		req.onupgradeneeded = () => req.result.createObjectStore('files');
		req.onsuccess = () => resolve(req.result);
		req.onerror = () => reject(req.error);
	});
}
async function blobGet(key: string): Promise<Blob | undefined> {
	const d = await filesDb();
	return new Promise((resolve, reject) => {
		const r = d.transaction('files').objectStore('files').get(key);
		r.onsuccess = () => resolve(r.result as Blob | undefined);
		r.onerror = () => reject(r.error);
	});
}
async function blobPut(key: string, blob: Blob | null): Promise<void> {
	const d = await filesDb();
	await new Promise<void>((resolve, reject) => {
		const tx = d.transaction('files', 'readwrite');
		if (blob) tx.objectStore('files').put(blob, key);
		else tx.objectStore('files').delete(key);
		tx.oncomplete = () => resolve();
		tx.onerror = () => reject(tx.error);
	});
}

async function canRead(bucket: string, path: string): Promise<boolean> {
	const rows = await asCaller(
		claims(),
		async (tx) =>
			(
				await tx.query(`select 1 from storage.objects where bucket_id = $1 and name = $2`, [
					bucket,
					path
				])
			).rows
	);
	return rows.length > 0;
}

const urlCache = new Map<string, string>();

const files: FilesDriver = {
	async upload(bucket, path, file, opts = {}) {
		try {
			const [b] = await raw<{
				file_size_limit: number | null;
				allowed_mime_types: string[] | null;
			}>(`select file_size_limit, allowed_mime_types from storage.buckets where id = $1`, [bucket]);
			if (b?.file_size_limit && file.size > b.file_size_limit) throw new ApiError('FILE_TOO_LARGE');
			const type = opts.contentType ?? file.type ?? 'application/octet-stream';
			if (b?.allowed_mime_types && !b.allowed_mime_types.includes(type))
				throw new ApiError('INVALID_FILE_TYPE');
			await asCaller(claims(), (tx) =>
				tx.query(
					opts.upsert
						? `insert into storage.objects (bucket_id, name, metadata) values ($1, $2, $3) on conflict (bucket_id, name) do update set metadata = excluded.metadata, updated_at = now()`
						: `insert into storage.objects (bucket_id, name, metadata) values ($1, $2, $3)`,
					[bucket, path, JSON.stringify({ size: file.size, mimetype: type })]
				)
			);
			// simulated chunked transfer so progress UIs behave like production
			const total = file.size || 1;
			const steps = Math.min(20, Math.max(2, Math.ceil(total / (512 * 1024))));
			for (let i = 1; i <= steps; i++) {
				if (opts.signal?.aborted) throw new ApiError('ABORTED');
				await new Promise((r) => setTimeout(r, 40));
				opts.onProgress?.(Math.round((total * i) / steps), total);
			}
			await blobPut(`${bucket}/${path}`, file);
			urlCache.delete(`${bucket}/${path}`);
			fire();
			return { path };
		} catch (e) {
			throw toApiError(e);
		}
	},
	async signedUrl(bucket, path) {
		const key = `${bucket}/${path}`;
		const cached = urlCache.get(key);
		if (cached) return cached;
		if (!(await canRead(bucket, path))) throw new ApiError('FORBIDDEN');
		const blob = await blobGet(key);
		let url: string;
		if (blob) url = URL.createObjectURL(blob);
		else if (path.includes('/demo/')) {
			const name = path.split('/demo/')[1];
			url = name === 'bbb.m3u8' ? DEMO_HLS : `/demo/${name}`;
		} else throw new ApiError('NOT_FOUND');
		urlCache.set(key, url);
		return url;
	},
	publicUrl(bucket, path) {
		return urlCache.get(`${bucket}/${path}`) ?? '';
	},
	async download(bucket, path) {
		if (!(await canRead(bucket, path))) throw new ApiError('FORBIDDEN');
		const blob = await blobGet(`${bucket}/${path}`);
		if (blob) return blob;
		const url = await files.signedUrl(bucket, path);
		const res = await fetch(url);
		if (!res.ok) throw new ApiError('NOT_FOUND');
		return res.blob();
	},
	async remove(bucket, paths) {
		for (const p of paths) {
			const rows = await asCaller(
				claims(),
				async (tx) =>
					(
						await tx.query(
							`delete from storage.objects where bucket_id = $1 and name = $2 returning name`,
							[bucket, p]
						)
					).rows
			);
			if (rows.length) await blobPut(`${bucket}/${p}`, null);
			urlCache.delete(`${bucket}/${p}`);
		}
	}
};

/* ───────────────────────── edge function emulation ───────────────────────── */

const functions: FunctionsDriver = {
	async invoke<T>(name: string, body: Record<string, unknown>): Promise<T> {
		try {
			if (name === 'ai-assistant') {
				const ctx = await db.rpc<Record<string, unknown>>('ai_context');
				const answer = localAi(String(body.question ?? ''), ctx);
				await db.rpc('ai_log', {
					p_question: String(body.question ?? ''),
					p_answer: answer,
					p_meta: { mock: true }
				});
				return { answer, mock: true } as T;
			}
			if (name === 'live-provider') {
				// only the live's teacher/admin may ask; then the "provider" (service role) attaches a demo stream
				const join = await db.rpc<{ can_moderate: boolean }>('live_join', { p_live: body.live_id });
				if (!join.can_moderate) throw new ApiError('FORBIDDEN');
				await asCaller({ role: 'service_role' }, (tx) =>
					tx.query(
						`select public.live_attach_stream($1, 'mock', 'local', $2, 'rtmps://live.example.invalid:443/live', $3)`,
						[body.live_id, DEMO_HLS, `demo-${crypto.randomUUID().slice(0, 8)}`]
					)
				);
				fire();
				return { ok: true, provider: 'mock' } as T;
			}
			if (name === 'push-dispatch') return { ok: true, skipped: 'local' } as T;
			throw new ApiError('NOT_FOUND', `function ${name}`);
		} catch (e) {
			throw toApiError(e);
		}
	}
};

/** Runs the scheduled jobs the way pg_cron would in production. */
export async function runLocalJobs(): Promise<void> {
	await asCaller({ role: 'service_role' }, (tx) => tx.query(`select public.run_scheduled_jobs()`));
	fire();
}

export const localBackend: Backend = {
	kind: 'local',
	auth,
	db,
	files,
	realtime,
	functions,
	reset: resetLocalDatabase
};

/**
 * Local backend engine: PGlite (Postgres compiled to WASM) persisted in IndexedDB, running the
 * exact production migrations plus a development seed. Used for demos/development without keys.
 * NEVER used in production builds (PUBLIC_BACKEND=supabase).
 */
import { PGlite, types, type Transaction } from '@electric-sql/pglite';
import { pg_trgm as pgTrgmBundle } from '@electric-sql/pglite/contrib/pg_trgm';
import type { Extension } from '@electric-sql/pglite';

/**
 * pg_trgm loaded from /pglite/pg_trgm.tar.gz.bin (copied by `pnpm icons`): a `.gz` URL makes many
 * static servers add `Content-Encoding: gzip`, which breaks PGlite's own gunzip (worst under the SW).
 */
const pg_trgm: Extension = {
	name: 'pg_trgm',
	setup: async (pg, opts) => {
		const r = await pgTrgmBundle.setup(pg, opts);
		return {
			...r,
			bundlePath: new URL(
				'/pglite/pg_trgm.tar.gz.bin',
				globalThis.location?.origin ?? 'http://localhost'
			)
		};
	}
};
import bootstrapSql from '../../../../../supabase/local/bootstrap.sql?raw';
import seedSql from '../../../../../supabase/seed/dev_seed.sql?raw';

const migrations = import.meta.glob('../../../../../supabase/migrations/*.sql', {
	query: '?raw',
	import: 'default',
	eager: true
}) as Record<string, string>;

export interface Claims {
	sub?: string;
	role: 'anon' | 'authenticated' | 'service_role';
	session_id?: string | null;
	aal?: string;
	email?: string | null;
}

const DATA_DIR = 'idb://ta3lim-local-v1';
let instance: Promise<PGlite> | null = null;

function isoTimestamp(v: string): string {
	// "2026-11-29 03:00:00.123+00" → ISO 8601
	const s = v.replace(' ', 'T');
	const withOffset = /[+-]\d\d$/.test(s) ? `${s}:00` : s;
	const d = new Date(withOffset);
	return Number.isNaN(d.getTime()) ? v : d.toISOString();
}

async function open(): Promise<PGlite> {
	const pg = await PGlite.create(DATA_DIR, {
		extensions: { pg_trgm },
		// fast path: reads/writes don't wait for IndexedDB; mutations call flush() explicitly (see index.ts)
		relaxedDurability: true,
		parsers: {
			[types.TIMESTAMPTZ]: isoTimestamp,
			[types.TIMESTAMP]: isoTimestamp,
			[types.NUMERIC]: (v: string) => Number(v),
			[types.INT8]: (v: string) => Number(v)
		}
	});
	await pg.exec(
		`create schema if not exists local_meta; create table if not exists local_meta.migrations (name text primary key, applied_at timestamptz default now());`
	);
	const done = new Set(
		(await pg.query<{ name: string }>(`select name from local_meta.migrations`)).rows.map(
			(r) => r.name
		)
	);
	// each step is atomic: a failure leaves the database exactly as before that step
	const step = async (name: string, sql: string) => {
		await pg.transaction(async (tx) => {
			await tx.exec(sql);
			await tx.query(`insert into local_meta.migrations (name) values ($1)`, [name]);
		});
	};
	if (!done.has('bootstrap')) await step('bootstrap', bootstrapSql);
	const ordered = Object.entries(migrations)
		.map(([path, sql]) => ({ name: path.split('/').pop()!, sql }))
		.sort((a, b) => a.name.localeCompare(b.name));
	for (const m of ordered) if (!done.has(m.name)) await step(m.name, m.sql);
	if (!done.has('seed')) await step('seed', seedSql);
	await pg.syncToFs();
	if (typeof window !== 'undefined') window.addEventListener('pagehide', () => void pg.syncToFs());
	return pg;
}

export function engine(): Promise<PGlite> {
	instance ??= open().catch((e) => {
		instance = null;
		throw e;
	});
	return instance;
}

/** Run inside a transaction impersonating the caller exactly like PostgREST does (RLS applies). */
export async function asCaller<T>(claims: Claims, fn: (tx: Transaction) => Promise<T>): Promise<T> {
	const pg = await engine();
	return pg.transaction(async (tx) => {
		await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(claims)]);
		if (claims.role === 'service_role')
			await tx.query(`select set_config('app.internal', 'on', true)`);
		await tx.exec(`set local role ${claims.role}`);
		return fn(tx);
	});
}

/** Persist pending writes to IndexedDB before resolving (a reload/navigation must never lose data). */
export async function flush(): Promise<void> {
	const pg = await engine();
	await pg.syncToFs();
}

/** Superuser access (local auth emulation only). */
export async function raw<T = Record<string, unknown>>(
	sql: string,
	params: unknown[] = []
): Promise<T[]> {
	const pg = await engine();
	return (await pg.query<T>(sql, params)).rows;
}

const IDENT = /^[a-z_][a-z0-9_]*$/;
export function ident(name: string): string {
	if (!IDENT.test(name)) throw new Error(`invalid identifier: ${name}`);
	return name;
}

const fnTypes = new Map<string, Map<string, string>>();
export async function functionArgTypes(fn: string): Promise<Map<string, string>> {
	const cached = fnTypes.get(fn);
	if (cached) return cached;
	const rows = await raw<{ names: string[] | null; types: string[] }>(
		`select p.proargnames as names, array(select format_type(t, null) from unnest(p.proargtypes) t) as types
		 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = $1`,
		[ident(fn)]
	);
	if (!rows.length) throw new Error(`NOT_FOUND: function ${fn}`);
	const map = new Map<string, string>();
	(rows[0].names ?? []).forEach((name, i) => map.set(name, rows[0].types[i]));
	fnTypes.set(fn, map);
	return map;
}

const colTypes = new Map<string, Map<string, string>>();
export async function columnTypes(table: string): Promise<Map<string, string>> {
	const cached = colTypes.get(table);
	if (cached) return cached;
	const rows = await raw<{ name: string; type: string }>(
		`select a.attname as name, format_type(a.atttypid, a.atttypmod) as type
		 from pg_attribute a join pg_class c on c.oid = a.attrelid join pg_namespace n on n.oid = c.relnamespace
		 where n.nspname = 'public' and c.relname = $1 and a.attnum > 0 and not a.attisdropped`,
		[ident(table)]
	);
	if (!rows.length) throw new Error(`NOT_FOUND: table ${table}`);
	const map = new Map(rows.map((r) => [r.name, r.type]));
	colTypes.set(table, map);
	return map;
}

/** Convert a JS value for a parameter of the given Postgres type. */
export function toParam(value: unknown, type: string | undefined): unknown {
	if (value === undefined || value === null) return null;
	if (type === 'jsonb' || type === 'json') return JSON.stringify(value);
	if (value instanceof Date) return value.toISOString();
	return value;
}

export async function resetLocalDatabase(): Promise<void> {
	const pg = instance ? await instance.catch(() => null) : null;
	await pg?.close();
	instance = null;
	await new Promise<void>((resolve) => {
		const req = indexedDB.deleteDatabase('/pglite/ta3lim-local-v1');
		req.onsuccess = req.onerror = req.onblocked = () => resolve();
	});
}

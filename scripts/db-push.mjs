#!/usr/bin/env node
/**
 * Applies supabase/migrations/*.sql to the Supabase Postgres in order, once each, each inside a
 * transaction, recording them in public.schema_migrations. Never applies the dev seed.
 *   pnpm db:push            apply pending migrations
 *   pnpm db:push -- --dry   list pending migrations only
 */
import pg from 'pg';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { loadEnv, requireEnv, root, arg } from './_env.mjs';

loadEnv();
const url = requireEnv(
	'SUPABASE_DB_URL',
	'Use the Session pooler connection string from Supabase > Connect.'
);
const dry = !!arg('dry', false);

const dir = join(root, 'supabase', 'migrations');
const files = readdirSync(dir)
	.filter((f) => /^\d{4}_.+\.sql$/.test(f))
	.sort();

const client = new pg.Client({
	connectionString: url,
	ssl: { rejectUnauthorized: false },
	application_name: 'ta3lim-db-push'
});
await client.connect();
try {
	await client.query(
		`create table if not exists public.schema_migrations (name text primary key, sha256 text not null, applied_at timestamptz not null default now())`
	);
	await client.query(`alter table public.schema_migrations enable row level security`);
	const applied = new Map(
		(await client.query(`select name, sha256 from public.schema_migrations`)).rows.map((r) => [
			r.name,
			r.sha256
		])
	);
	const pending = [];
	for (const f of files) {
		const sql = readFileSync(join(dir, f), 'utf8');
		const sha = createHash('sha256').update(sql).digest('hex');
		if (applied.has(f)) {
			if (applied.get(f) !== sha)
				console.warn(
					`⚠ ${f} changed after being applied (append a new migration instead of editing).`
				);
			continue;
		}
		pending.push({ f, sql, sha });
	}
	if (!pending.length) {
		console.log('✓ database is up to date');
	} else if (dry) {
		console.log('pending migrations:\n' + pending.map((p) => `  • ${p.f}`).join('\n'));
	} else {
		for (const p of pending) {
			process.stdout.write(`→ ${p.f} … `);
			await client.query('begin');
			try {
				await client.query(p.sql);
				await client.query(`insert into public.schema_migrations (name, sha256) values ($1, $2)`, [
					p.f,
					p.sha
				]);
				await client.query('commit');
				console.log('ok');
			} catch (e) {
				await client.query('rollback');
				console.log('FAILED');
				console.error(e.message);
				process.exitCode = 1;
				break;
			}
		}
	}
} finally {
	await client.end();
}

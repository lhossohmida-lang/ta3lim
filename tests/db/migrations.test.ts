import { describe, it, expect, afterAll, beforeAll } from 'vitest';
import { TestDb, migrationFiles } from './harness';

describe('migrations', () => {
	let db: TestDb;
	beforeAll(async () => {
		db = await TestDb.create();
	});
	afterAll(() => db.close());

	it('applies every migration on a clean database', async () => {
		const tables = await db.sql<{ n: number }>(
			`select count(*)::int as n from information_schema.tables where table_schema = 'public'`
		);
		expect(migrationFiles().length).toBeGreaterThanOrEqual(11);
		expect(tables[0].n).toBeGreaterThan(40);
	});

	it('enables RLS on every public table', async () => {
		const rows = await db.sql<{ relname: string }>(
			`select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
			 where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`
		);
		expect(rows.map((r) => r.relname)).toEqual([]);
	});

	it('pins search_path on every SECURITY DEFINER function', async () => {
		const rows = await db.sql<{ proname: string }>(
			`select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
			 where n.nspname in ('public', 'private') and p.prosecdef
			   and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')`
		);
		expect(rows.map((r) => r.proname)).toEqual([]);
	});
});

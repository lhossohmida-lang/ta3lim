import { describe, it, expect, afterAll, beforeAll } from 'vitest';
import { TestDb, migrationFiles, rejects } from './harness';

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

	it('visitors can call only what they need before signing in (D-049)', async () => {
		const anon = await db.sql<{ fn: string }>(
			`select p.oid::regprocedure::text as fn from pg_proc p join pg_namespace n on n.oid = p.pronamespace
			 where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'EXECUTE')
			   and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
			 order by 1`
		);
		expect(anon.map((r) => r.fn)).toEqual([
			'latest_release(text,text)',
			'release_history(text,text)',
			'server_time()'
		]);
		await rejects(db.rpc(null, 'me'), 'permission denied');
		expect(await db.rpc<{ now: string }>(null, 'server_time')).toHaveProperty('now');
	});

	it('internal functions are closed to signed-in users, the grant helper to every role', async () => {
		const closed = await db.sql<{ fn: string }>(
			`select p.proname as fn from pg_proc p join pg_namespace n on n.oid = p.pronamespace
			 where n.nspname = 'public' and not has_function_privilege('authenticated', p.oid, 'EXECUTE')
			   and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
			 order by 1`
		);
		expect(closed.map((r) => r.fn)).toEqual([
			'admin_dashboard_legacy',
			'live_attach_stream',
			'release_register',
			'run_scheduled_jobs',
			'teacher_dashboard_legacy'
		]);
		const helper = await db.sql<{ r: string }>(
			`select r from unnest(array['anon', 'authenticated', 'service_role']) r
			 where has_function_privilege(r, 'private.apply_api_grants()', 'EXECUTE')`
		);
		expect(helper).toEqual([]);
	});
});

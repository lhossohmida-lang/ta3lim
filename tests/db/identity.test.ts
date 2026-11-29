import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { TestDb, rejects } from './harness';

describe('identity, roles and devices', () => {
	let db: TestDb;
	beforeAll(async () => {
		db = await TestDb.create();
	});
	afterAll(() => db.close());

	it('creates a student profile for every new auth user', async () => {
		const u = await db.createUser('student', { name: 'سارة' });
		const me = await db.rpc<{
			role: string;
			full_name: string;
			subscribed: boolean;
			device_ok: boolean;
		}>(u, 'me');
		expect(me.role).toBe('student');
		expect(me.full_name).toBe('سارة');
		expect(me.subscribed).toBe(false);
		expect(me.device_ok).toBe(true);
	});

	it('forbids users from promoting themselves or unbanning', async () => {
		const u = await db.createUser();
		await rejects(
			db.as(u, (tx) => tx.query(`update public.profiles set role = 'admin' where id = auth.uid()`)),
			'PROFILE_FIELD_LOCKED'
		);
		await rejects(
			db.as(u, (tx) =>
				tx.query(
					`update public.profiles set is_banned = false, phone = '+213555000000' where id = auth.uid()`
				)
			),
			'PROFILE_FIELD_LOCKED'
		);
		// allowed fields still work
		await db.as(u, (tx) =>
			tx.query(`update public.profiles set full_name = 'X' where id = auth.uid()`)
		);
		const [p] = await db.sql<{ full_name: string; role: string }>(
			`select full_name, role from public.profiles where id = $1`,
			[u.id]
		);
		expect(p).toEqual({ full_name: 'X', role: 'student' });
	});

	it('hides other profiles from students and teachers', async () => {
		const a = await db.createUser();
		const b = await db.createUser();
		const t = await db.createUser('teacher');
		expect(await db.select(a, `select id from public.profiles where id = $1`, [b.id])).toHaveLength(
			0
		);
		expect(await db.select(t, `select id from public.profiles where id = $1`, [b.id])).toHaveLength(
			0
		);
		const admin = await db.createUser('admin');
		expect(
			await db.select(admin, `select id from public.profiles where id = $1`, [b.id])
		).toHaveLength(1);
	});

	it('anonymous callers only see public settings', async () => {
		const rows = await db.select<{ key: string }>(null, `select key from public.app_settings`);
		const keys = rows.map((r) => r.key);
		expect(keys).toContain('payment_info');
		expect(keys).not.toContain('admin_mfa_required');
		expect(await db.select(null, `select * from public.profiles`)).toHaveLength(0);
	});

	it('requires MFA (aal2) for admin powers when enabled', async () => {
		const admin = await db.createUser('admin', { aal: 'aal1' });
		await rejects(db.rpc(admin, 'admin_dashboard'), 'MFA_REQUIRED');
		const strong = { ...admin, aal: 'aal2' as const };
		const dash = await db.rpc<{ users: { admins: number } }>(strong, 'admin_dashboard');
		expect(dash.users.admins).toBeGreaterThanOrEqual(1);
	});

	it('limits accounts to 3 active devices and lets the user sign one out', async () => {
		const u = await db.createUser('student', { registerDevice: false });
		for (let i = 1; i <= 3; i++) {
			const r = await db.rpc<{ ok: boolean }>(
				{ ...u, session: crypto.randomUUID() },
				'register_device',
				{
					p_device_id: `device-000${i}`,
					p_platform: 'android',
					p_name: `Phone ${i}`
				}
			);
			expect(r.ok).toBe(true);
		}
		const fourth = await db.rpc<{ ok: boolean; code: string; devices: { id: string }[] }>(
			u,
			'register_device',
			{
				p_device_id: 'device-0004',
				p_platform: 'windows',
				p_name: 'PC'
			}
		);
		expect(fourth.ok).toBe(false);
		expect(fourth.code).toBe('DEVICE_LIMIT');
		expect(fourth.devices).toHaveLength(3);

		await db.rpc(u, 'revoke_device', { p_device: fourth.devices[0].id });
		const retry = await db.rpc<{ ok: boolean }>(u, 'register_device', {
			p_device_id: 'device-0004',
			p_platform: 'windows',
			p_name: 'PC'
		});
		expect(retry.ok).toBe(true);
	});

	it('a revoked session cannot re-register itself and loses device_ok', async () => {
		const u = await db.createUser();
		const [d] = await db.sql<{ id: string }>(`select id from public.devices where user_id = $1`, [
			u.id
		]);
		await db.rpc(u, 'revoke_device', { p_device: d.id });
		const me = await db.rpc<{ device_ok: boolean }>(u, 'me');
		expect(me.device_ok).toBe(false);
		const again = await db.rpc<{ ok: boolean; code: string }>(u, 'register_device', {
			p_device_id: `device-${u.session}`,
			p_platform: 'web',
			p_name: 'test'
		});
		expect(again).toMatchObject({ ok: false, code: 'DEVICE_REVOKED' });
		const sessions = await db.sql(`select id from auth.sessions where id = $1`, [u.session]);
		expect(sessions).toHaveLength(0);
	});

	it('users cannot revoke devices of other users', async () => {
		const a = await db.createUser();
		const b = await db.createUser();
		const [d] = await db.sql<{ id: string }>(`select id from public.devices where user_id = $1`, [
			b.id
		]);
		await rejects(db.rpc(a, 'revoke_device', { p_device: d.id }), 'FORBIDDEN');
	});
});

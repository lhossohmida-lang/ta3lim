import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { TestDb, type TestUser } from './harness';

const SEED = readFileSync(
	join(import.meta.dirname, '..', '..', 'supabase', 'seed', 'dev_seed.sql'),
	'utf8'
);
const user = (n: number, aal: 'aal1' | 'aal2' = 'aal1'): TestUser => ({
	id: `00000000-0000-4000-a000-00000000000${n}`,
	email: '',
	session: '',
	aal
});

describe('development seed (local driver)', () => {
	let db: TestDb;
	beforeAll(async () => {
		db = await TestDb.create();
		await db.pg.exec(SEED);
	});
	afterAll(() => db.close());

	it('loads demo accounts with the documented roles', async () => {
		const rows = await db.sql<{ email: string; role: string }>(
			`select u.email, p.role from auth.users u join public.profiles p on p.id = u.id order by u.email`
		);
		expect(rows.find((r) => r.email === 'admin@demo.local')?.role).toBe('admin');
		expect(rows.find((r) => r.email === 'teacher@demo.local')?.role).toBe('teacher');
		expect(rows.find((r) => r.email === 'student@demo.local')?.role).toBe('student');
	});

	it('gives the demo student a working home feed with an overdue subject', async () => {
		const student = user(4);
		const [s] = await db.sql<{ id: string }>(
			`insert into auth.sessions (user_id) values ($1) returning id`,
			[student.id]
		);
		student.session = s.id;
		await db.rpc(student, 'register_device', {
			p_device_id: 'device-seed-1',
			p_platform: 'web',
			p_name: 't'
		});
		const home = await db.rpc<{
			me: { subscribed: boolean };
			subjects: { overdue: boolean }[];
			lives: unknown[];
		}>(student, 'get_home');
		expect(home.me.subscribed).toBe(true);
		expect(home.subjects.some((x) => x.overdue)).toBe(true);
		expect(home.lives.length).toBeGreaterThan(0);
	});

	it('the free account sees the catalog but not the content', async () => {
		const free = user(5);
		const [s] = await db.sql<{ id: string }>(
			`insert into auth.sessions (user_id) values ($1) returning id`,
			[free.id]
		);
		free.session = s.id;
		await db.rpc(free, 'register_device', {
			p_device_id: 'device-seed-2',
			p_platform: 'web',
			p_name: 't'
		});
		const page = await db.rpc<{ access: boolean }>(free, 'lesson_page', {
			p_lesson: '40000000-0000-4000-a000-000000000001'
		});
		expect(page.access).toBe(false);
	});

	it('the admin dashboard works on seeded data', async () => {
		const admin = user(1, 'aal2');
		const dash = await db.rpc<{ payments: { pending: number }; subscriptions: { active: number } }>(
			admin,
			'admin_dashboard'
		);
		expect(dash.payments.pending).toBe(1);
		expect(dash.subscriptions.active).toBe(3);
	});
});

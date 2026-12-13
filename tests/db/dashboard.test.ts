import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { rejects, TestDb, type TestUser } from './harness';

describe('role dashboards use real, role-scoped data', () => {
	let db: TestDb;
	let teacher: TestUser;
	let admin: TestUser;
	let student: TestUser;

	beforeAll(async () => {
		db = await TestDb.create();
		teacher = await db.createUser('teacher', { name: 'Teacher Dashboard' });
		admin = await db.createUser('admin');
		student = await db.createUser('student', { name: 'Recent Dashboard Student' });
	});
	afterAll(() => db.close());

	it('returns teacher metrics and activity from owned lessons only', async () => {
		const space = await db.createSpace(teacher);
		const published = await db.createLesson(space.chapterId, 'video', {
			title: 'Published lesson',
			published: true
		});
		await db.createLesson(space.chapterId, 'video', { title: 'Draft lesson', published: false });
		await db.sql(
			`insert into public.lesson_view_days (user_id, lesson_id, day, watched_seconds) values ($1, $2, current_date, 180)`,
			[student.id, published]
		);

		const dash = await db.rpc<{
			active_students_30d: number;
			published_lessons: number;
			weekly_watch: { day: string; viewers: number; seconds: number }[];
			recent_activity: { kind: string; href: string }[];
		}>(teacher, 'teacher_dashboard');

		expect(dash.active_students_30d).toBe(1);
		expect(dash.published_lessons).toBe(1);
		expect(dash.weekly_watch).toContainEqual(expect.objectContaining({ viewers: 1, seconds: 180 }));
		expect(dash.weekly_watch).toHaveLength(7);
		expect(dash.recent_activity).toContainEqual(
			expect.objectContaining({ kind: 'lesson', href: `/teacher/lessons/${published}` })
		);
		await rejects(db.rpc(student, 'teacher_dashboard'), 'FORBIDDEN');
	});

	it('returns admin growth, pending payments and newest users from Postgres', async () => {
		const [previousMonth] = await db.sql<{ id: string }>(
			`insert into public.payments (user_id, payer_name, amount_dzd, receipt_path, receipt_sha256, transaction_ref, status, reviewed_at)
			 values ($1, 'Previous', 1000, 'previous.svg', repeat('a', 64), 'DASH-PREVIOUS', 'approved', date_trunc('month', now()) - interval '1 day') returning id`,
			[student.id]
		);
		const [currentMonth] = await db.sql<{ id: string }>(
			`insert into public.payments (user_id, payer_name, amount_dzd, receipt_path, receipt_sha256, transaction_ref, status, reviewed_at)
			 values ($1, 'Current', 1500, 'current.svg', repeat('b', 64), 'DASH-CURRENT', 'approved', now()) returning id`,
			[student.id]
		);
		const [pending] = await db.sql<{ id: string }>(
			`insert into public.payments (user_id, payer_name, amount_dzd, receipt_path, receipt_sha256, transaction_ref, status, reviewed_at)
			 values ($1, 'Pending', 2000, 'pending.svg', repeat('c', 64), 'DASH-PENDING', 'pending', null) returning id`,
			[student.id]
		);
		expect(previousMonth.id).toBeTruthy();
		expect(currentMonth.id).toBeTruthy();

		const dash = await db.rpc<{
			revenue: { month: number; previous_month: number; growth_percent: number };
			recent_users: { full_name: string }[];
			pending_payments: { id: string; amount_dzd: number }[];
		}>(admin, 'admin_dashboard');

		expect(dash.revenue.month).toBe(1500);
		expect(dash.revenue.previous_month).toBe(1000);
		expect(dash.revenue.growth_percent).toBe(50);
		expect(dash.recent_users.some((user) => user.full_name === 'Recent Dashboard Student')).toBe(
			true
		);
		expect(dash.pending_payments).toContainEqual(
			expect.objectContaining({ id: pending.id, amount_dzd: 2000 })
		);
		await rejects(db.rpc(teacher, 'admin_dashboard'), 'FORBIDDEN');
	});
});

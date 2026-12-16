import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import { TestDb, rejects, type TestUser } from './harness';

// 0016_rls_performance.sql (D-050). The first three tests are the rules the Supabase
// performance advisor checks, kept for every later migration. The last one pins the
// behaviour of the policies that were split or merged: who may read and write each row
// must not change.

/** Calls that give the same value for every row of a statement. */
const CONSTANT_CALL =
	/\b(?:auth\.(?:uid|jwt|role|email)\(\)|current_setting\(|private\.(?:is_admin|is_staff|is_teacher|is_signed_in|is_banned|role)\(\))/g;

const slug = (prefix: string) => `${prefix}-${randomUUID().slice(0, 8)}`;

describe('row level security at scale (D-050)', () => {
	let db: TestDb;
	beforeAll(async () => {
		db = await TestDb.create();
	});
	afterAll(() => db.close());

	it('evaluates auth.uid() and the role helpers once per statement, not once per row', async () => {
		const policies = await db.sql<{ policy: string; expr: string }>(
			`select tablename || '.' || policyname as policy,
			        coalesce(qual, '') || ' ' || coalesce(with_check, '') as expr
			 from pg_policies where schemaname = 'public'`
		);
		expect(policies.length).toBeGreaterThan(70);
		const perRow = policies
			.filter(({ expr }) =>
				[...expr.matchAll(CONSTANT_CALL)].some(
					(m) => !/select\s*$/i.test(expr.slice(0, m.index ?? 0))
				)
			)
			.map((p) => p.policy);
		expect(perRow).toEqual([]);
		// The rule reads the stored form, so a bare call would be caught.
		const own = policies.find((p) => p.policy === 'notifications.notifications_select');
		expect(own?.expr).toMatch(/SELECT auth\.uid\(\)/);
	});

	it('runs one permissive policy per table, role and action', async () => {
		const overlaps = await db.sql<{ k: string }>(
			`select p.tablename || ' ' || r.role || ' ' || a.action as k
			 from pg_policies p
			 cross join lateral unnest(case when 'public' = any (p.roles)
			   then array['anon', 'authenticated']::name[] else p.roles end) r(role)
			 cross join lateral unnest(case when p.cmd = 'ALL'
			   then array['SELECT', 'INSERT', 'UPDATE', 'DELETE'] else array[p.cmd] end) a(action)
			 where p.schemaname = 'public' and p.permissive = 'PERMISSIVE'
			 group by 1 having count(*) > 1 order by 1`
		);
		expect(overlaps.map((o) => o.k)).toEqual([]);
	});

	it('has an index starting with the columns of every foreign key', async () => {
		const fks = await db.sql<{ fk: string; covered: boolean }>(
			`select c.conrelid::regclass::text || '.' || c.conname as fk,
			        exists (select 1 from pg_index i
			                where i.indrelid = c.conrelid and i.indisvalid
			                  and (string_to_array(i.indkey::text, ' ')::smallint[])[1:array_length(c.conkey, 1)]
			                      = c.conkey) as covered
			 from pg_constraint c join pg_class t on t.oid = c.conrelid
			 join pg_namespace n on n.oid = t.relnamespace
			 where c.contype = 'f' and n.nspname = 'public' order by 1`
		);
		expect(fks.length).toBeGreaterThan(60);
		expect(fks.filter((f) => !f.covered).map((f) => f.fk)).toEqual([]);
	});

	it('split and merged policies keep who reads and writes', async () => {
		const admin = await db.createUser('admin');
		const owner = await db.createUser('teacher');
		const other = await db.createUser('teacher');
		const student = await db.createUser();
		const banned = await db.createUser();
		const { subjectId, spaceId, chapterId } = await db.createSpace(owner);
		const lesson = await db.createLesson(chapterId, 'pdf');
		const run = (u: TestUser, q: string, p: unknown[] = []) =>
			db.as(u, async (tx) => (await tx.query(q, p)).affectedRows ?? 0);
		const count = async (u: TestUser, q: string, p: unknown[] = []) =>
			(await db.select(u, q, p)).length;

		// profiles: a user updates their own row, an admin any row; banned users and other
		// users change nothing.
		const rename = `update public.profiles set full_name = $2 where id = $1`;
		expect(await run(student, rename, [student.id, 'A'])).toBe(1);
		expect(await run(student, rename, [owner.id, 'B'])).toBe(0);
		expect(await run(admin, rename, [student.id, 'C'])).toBe(1);
		await db.sql(`update public.profiles set is_banned = true where id = $1`, [banned.id]);
		expect(await run(banned, rename, [banned.id, 'D'])).toBe(0);
		const names = await db.sql<{ id: string; full_name: string }>(
			`select id, full_name from public.profiles where id in ($1, $2)`,
			[student.id, banned.id]
		);
		expect(names.find((n) => n.id === student.id)?.full_name).toBe('C');
		expect(names.find((n) => n.id === banned.id)?.full_name).not.toBe('D');

		// subjects: staff see drafts, students do not; only admins write.
		const [draft] = await db.sql<{ id: string }>(
			`insert into public.subjects (name_ar, slug) values ('مسودة', $1) returning id`,
			[slug('draft')]
		);
		const subjectById = `select id from public.subjects where id = $1`;
		expect(await count(student, subjectById, [draft.id])).toBe(0);
		expect(await count(owner, subjectById, [draft.id])).toBe(1);
		const newSubject = `insert into public.subjects (name_ar, slug) values ('مادة', $1)`;
		await rejects(run(owner, newSubject, [slug('t')]), 'row-level security');
		expect(await run(admin, newSubject, [slug('a')])).toBe(1);
		const retitle = `update public.subjects set name_ar = 'جديد' where id = $1`;
		expect(await run(owner, retitle, [draft.id])).toBe(0);
		expect(await run(admin, retitle, [draft.id])).toBe(1);
		expect(await run(owner, `delete from public.subjects where id = $1`, [draft.id])).toBe(0);
		expect(await run(admin, `delete from public.subjects where id = $1`, [draft.id])).toBe(1);

		// chapters: the space owner writes, another teacher does not.
		const newChapter = `insert into public.chapters (space_id, title) values ($1, 'الفصل 2')`;
		expect(await run(owner, newChapter, [spaceId])).toBe(1);
		await rejects(run(other, newChapter, [spaceId]), 'row-level security');
		const renameChapter = `update public.chapters set title = 'الفصل الأول' where id = $1`;
		expect(await run(other, renameChapter, [chapterId])).toBe(0);
		expect(await run(owner, renameChapter, [chapterId])).toBe(1);
		expect(await run(other, `delete from public.chapters where space_id = $1`, [spaceId])).toBe(0);

		// lesson assets: whoever manages the lesson writes.
		const newAsset = `insert into public.lesson_assets (lesson_id, kind, path) values ($1, 'pdf', $2)`;
		expect(await run(owner, newAsset, [lesson, `${lesson}/a.pdf`])).toBe(1);
		await rejects(run(student, newAsset, [lesson, `${lesson}/b.pdf`]), 'row-level security');
		await rejects(run(other, newAsset, [lesson, `${lesson}/c.pdf`]), 'row-level security');
		const dropAssets = `delete from public.lesson_assets where lesson_id = $1`;
		expect(await run(other, dropAssets, [lesson])).toBe(0);
		expect(
			await count(owner, `select id from public.lesson_assets where lesson_id = $1`, [lesson])
		).toBe(1);
		expect(await run(owner, dropAssets, [lesson])).toBe(1);

		// exam bank: admins write; a deleted exam stays visible to admins only; links to
		// lessons are readable by everyone signed in.
		const newExam = `insert into public.exam_bank (exam_type, year, subject_id, title)
		                 values ('BAC', $2, $1, 'بكالوريا') returning id`;
		await rejects(run(owner, newExam, [subjectId, 2023]), 'row-level security');
		const [exam] = await db.as(
			admin,
			async (tx) => (await tx.query<{ id: string }>(newExam, [subjectId, 2024])).rows
		);
		const link = `insert into public.exam_bank_lessons (exam_id, lesson_id) values ($1, $2)`;
		await rejects(run(owner, link, [exam.id, lesson]), 'row-level security');
		expect(await run(admin, link, [exam.id, lesson])).toBe(1);
		const linksOf = `select lesson_id from public.exam_bank_lessons where exam_id = $1`;
		expect(await count(student, linksOf, [exam.id])).toBe(1);
		const examById = `select id from public.exam_bank where id = $1`;
		expect(await count(student, examById, [exam.id])).toBe(1);
		expect(
			await run(owner, `update public.exam_bank set deleted_at = now() where id = $1`, [exam.id])
		).toBe(0);
		expect(
			await run(admin, `update public.exam_bank set deleted_at = now() where id = $1`, [exam.id])
		).toBe(1);
		expect(await count(student, examById, [exam.id])).toBe(0);
		expect(await count(admin, examById, [exam.id])).toBe(1);
		const unlink = `delete from public.exam_bank_lessons where exam_id = $1`;
		expect(await run(owner, unlink, [exam.id])).toBe(0);
		expect(await run(admin, unlink, [exam.id])).toBe(1);
	});
});

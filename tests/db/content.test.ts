import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { TestDb, rejects, json, type TestUser } from './harness';

describe('catalog, content access, QCM, paper exams, deadlines', () => {
	let db: TestDb;
	let teacher: TestUser, other: TestUser, sub: TestUser, free: TestUser, admin: TestUser;
	let ids: { subjectId: string; spaceId: string; chapterId: string };
	let video: string, quiz: string;

	beforeAll(async () => {
		db = await TestDb.create();
		teacher = await db.createUser('teacher', { name: 'أ. كريم' });
		other = await db.createUser('teacher', { name: 'أ. ليلى' });
		sub = await db.createUser('student', { name: 'أمين' });
		free = await db.createUser('student', { name: 'نور' });
		admin = await db.createUser('admin');
		await db.subscribe(sub);
		ids = await db.createSpace(teacher);
		await db.createSpace(other);
		video = await db.createLesson(ids.chapterId, 'video', { title: 'الدوال الأسية' });
		await db.sql(
			`insert into public.lesson_assets (lesson_id, kind, path) values ($1::uuid, 'video', $2)`,
			[video, `${video}/v.mp4`]
		);
		quiz = await db.createLesson(ids.chapterId, 'qcm', { title: 'اختبار الدوال' });
		await db.rpc(teacher, 'quiz_save', {
			p_lesson: quiz,
			p_questions: json([
				{ prompt: '2+2', points: 2, options: [{ label: '4', is_correct: true }, { label: '5' }] },
				{
					prompt: 'أعداد زوجية',
					multi_correct: true,
					points: 2,
					options: [
						{ label: '2', is_correct: true },
						{ label: '3' },
						{ label: '4', is_correct: true }
					]
				}
			])
		});
		for (const u of [sub, free])
			await db.rpc(u, 'follow_subjects', { p_subject_ids: [ids.subjectId] });
	});
	afterAll(() => db.close());

	it('everyone signed in sees the catalog, nobody anonymous does', async () => {
		expect(
			await db.select(free, `select id from public.lessons where id = $1`, [video])
		).toHaveLength(1);
		expect(await db.select(null, `select id from public.lessons`)).toHaveLength(0);
	});

	it('assets require an active subscription on a valid device', async () => {
		expect(
			await db.select(sub, `select id from public.lesson_assets where lesson_id = $1`, [video])
		).toHaveLength(1);
		expect(
			await db.select(free, `select id from public.lesson_assets where lesson_id = $1`, [video])
		).toHaveLength(0);
		const page = await db.rpc<{ access: boolean; assets: unknown[] }>(free, 'lesson_page', {
			p_lesson: video
		});
		expect(page.access).toBe(false);
		expect(page.assets).toEqual([]);
		// storage policy mirrors the table policy
		await db.sql(`insert into storage.objects (bucket_id, name) values ('lesson-content', $1)`, [
			`${video}/v.mp4`
		]);
		const q = `select name from storage.objects where bucket_id = 'lesson-content'`;
		expect(await db.select(sub, q)).toHaveLength(1);
		expect(await db.select(free, q)).toHaveLength(0);
	});

	it('hidden teacher spaces disappear for students but stay for the owner', async () => {
		await db.as(teacher, (tx) =>
			tx.query(`update public.teacher_spaces set is_hidden = true where id = $1`, [ids.spaceId])
		);
		expect(
			await db.select(sub, `select id from public.lessons where id = $1`, [video])
		).toHaveLength(0);
		expect(
			await db.select(teacher, `select id from public.lessons where id = $1`, [video])
		).toHaveLength(1);
		await db.as(teacher, (tx) =>
			tx.query(`update public.teacher_spaces set is_hidden = false where id = $1`, [ids.spaceId])
		);
	});

	it('a teacher cannot edit another teacher’s lessons', async () => {
		const r = await db.as(other, (tx) =>
			tx.query(`update public.lessons set title = 'hack' where id = $1`, [video])
		);
		expect(r.affectedRows).toBe(0);
		await rejects(db.rpc(other, 'soft_delete_lesson', { p_lesson: video }), 'FORBIDDEN');
		await rejects(
			db.as(other, (tx) =>
				tx.query(`insert into public.chapters (space_id, title) values ($1, 'x')`, [ids.spaceId])
			),
			'row-level security'
		);
	});

	it('students never read quiz answers before submitting', async () => {
		expect(await db.select(sub, `select * from public.quiz_options`)).toHaveLength(0);
		const start = await db.rpc<{ questions: { options: Record<string, unknown>[] }[] }>(
			sub,
			'quiz_start',
			{ p_lesson: quiz }
		);
		expect(start.questions).toHaveLength(2);
		for (const q of start.questions)
			for (const o of q.options) expect(o).not.toHaveProperty('is_correct');
		await rejects(db.rpc(free, 'quiz_start', { p_lesson: quiz }), 'SUBSCRIPTION_REQUIRED');
	});

	it('grades on the server with partial credit and is idempotent', async () => {
		const qs = await db.sql<{ id: string; prompt: string }>(
			`select id, prompt from public.quiz_questions where lesson_id = $1`,
			[quiz]
		);
		const opts = await db.sql<{ id: string; question_id: string; label: string }>(
			`select id, question_id, label from public.quiz_options`
		);
		const opt = (q: string, label: string) =>
			opts.find((o) => o.question_id === q && o.label === label)!.id;
		const q1 = qs.find((q) => q.prompt === '2+2')!.id;
		const q2 = qs.find((q) => q.prompt !== '2+2')!.id;
		const clientId = crypto.randomUUID();
		const answers = { [q1]: [opt(q1, '4')], [q2]: [opt(q2, '2')] };
		const r = await db.rpc<{ score: number; max_score: number; is_practice: boolean }>(
			sub,
			'quiz_submit',
			{
				p_lesson: quiz,
				p_answers: json(answers),
				p_client_id: clientId
			}
		);
		expect(Number(r.score)).toBe(3); // 2 + 2*(1/2)
		expect(Number(r.max_score)).toBe(4);
		expect(r.is_practice).toBe(false);
		const again = await db.rpc<{ attempt_id: string }>(sub, 'quiz_submit', {
			p_lesson: quiz,
			p_answers: json({}),
			p_client_id: clientId
		});
		const rows = await db.sql(`select id from public.quiz_attempts where user_id = $1`, [sub.id]);
		expect(rows).toHaveLength(1);
		expect(again.attempt_id).toBeTruthy();
		const second = await db.rpc<{ is_practice: boolean }>(sub, 'quiz_submit', {
			p_lesson: quiz,
			p_answers: json(answers),
			p_client_id: crypto.randomUUID()
		});
		expect(second.is_practice).toBe(true);
	});

	it('computes deadline states, red subject cards and the late list', async () => {
		const past = await db.createLesson(ids.chapterId, 'paper_exam', {
			title: 'فرض متأخر',
			due_at: new Date(Date.now() - 3600e3).toISOString()
		});
		const soon = await db.createLesson(ids.chapterId, 'qcm', {
			title: 'قريب',
			due_at: new Date(Date.now() + 5 * 3600e3).toISOString()
		});
		const deadlines = await db.rpc<{ id: string; state: string }[]>(sub, 'my_deadlines');
		expect(deadlines.find((d) => d.id === past)?.state).toBe('late');
		expect(deadlines.find((d) => d.id === soon)?.state).toBe('soon');
		const home = await db.rpc<{ subjects: { id: string; overdue: boolean }[] }>(sub, 'get_home');
		expect(home.subjects.find((s) => s.id === ids.subjectId)?.overdue).toBe(true);

		const late = await db.rpc<{ user_id: string; lesson_id: string }[]>(teacher, 'late_students');
		expect(late.some((l) => l.user_id === sub.id && l.lesson_id === past)).toBe(true);
		expect(late.some((l) => l.user_id === free.id)).toBe(false); // not subscribed ⇒ not counted
		expect(await db.rpc<unknown[]>(other, 'late_students')).toEqual([]);

		await db.rpc(teacher, 'exempt_student', { p_lesson: past, p_user: sub.id, p_reason: 'مرض' });
		const late2 = await db.rpc<{ lesson_id: string }[]>(teacher, 'late_students');
		expect(late2.some((l) => l.lesson_id === past)).toBe(false);
	});

	it('paper exam: submit, grade with annotations, return and resubmit', async () => {
		const exam = await db.createLesson(ids.chapterId, 'paper_exam', { title: 'امتحان' });
		await rejects(
			db.rpc(sub, 'exam_submit', {
				p_lesson: exam,
				p_pages: json([{ path: `${free.id}/x/1.jpg` }]),
				p_client_id: crypto.randomUUID()
			}),
			'INVALID_PAGE_PATH'
		);
		const cid = crypto.randomUUID();
		const s = await db.rpc<{ submission_id: string }>(sub, 'exam_submit', {
			p_lesson: exam,
			p_pages: json([{ path: `${sub.id}/${cid}/1.jpg`, width: 1000, height: 1400 }]),
			p_client_id: cid
		});
		const dup = await db.rpc<{ duplicate: boolean }>(sub, 'exam_submit', {
			p_lesson: exam,
			p_pages: json([]),
			p_client_id: cid
		});
		expect(dup.duplicate).toBe(true);
		await rejects(
			db.rpc(other, 'exam_grade', {
				p_submission: s.submission_id,
				p_score: 10,
				p_note: '',
				p_voice_path: null,
				p_pages: json([])
			}),
			'FORBIDDEN'
		);
		const detail = await db.rpc<{ pages: { id: string }[] }>(teacher, 'submission_detail', {
			p_submission: s.submission_id
		});
		await rejects(
			db.rpc(teacher, 'exam_grade', {
				p_submission: s.submission_id,
				p_score: 25,
				p_note: '',
				p_voice_path: null,
				p_pages: json([])
			}),
			'INVALID_SCORE'
		);
		await db.rpc(teacher, 'exam_grade', {
			p_submission: s.submission_id,
			p_score: 15.5,
			p_note: 'جيد',
			p_voice_path: null,
			p_pages: json([{ id: detail.pages[0].id, annotations: [{ t: 'pen', pts: [1, 2, 3, 4] }] }])
		});
		const [row] = await db.sql<{ status: string; score: string }>(
			`select status, score from public.exam_submissions where id = $1`,
			[s.submission_id]
		);
		expect(row).toEqual({ status: 'graded', score: '15.50' });
		const notes = await db.select<{ type: string }>(
			sub,
			`select type from public.notifications where type = 'grade'`
		);
		expect(notes.length).toBeGreaterThan(0);
		// student can read their own page file; another student cannot
		await db.sql(`insert into storage.objects (bucket_id, name) values ('submissions', $1)`, [
			`${sub.id}/${cid}/1.jpg`
		]);
		const q = `select name from storage.objects where bucket_id = 'submissions'`;
		expect(await db.select(sub, q)).toHaveLength(1);
		expect(await db.select(teacher, q)).toHaveLength(1);
		expect(await db.select(free, q)).toHaveLength(0);
	});

	it('closing an assessment blocks new submissions on the server', async () => {
		const exam = await db.createLesson(ids.chapterId, 'paper_exam', { title: 'مغلق' });
		await db.rpc(teacher, 'close_assessment', { p_lesson: exam, p_closed: true });
		const cid = crypto.randomUUID();
		await rejects(
			db.rpc(sub, 'exam_submit', {
				p_lesson: exam,
				p_pages: json([{ path: `${sub.id}/${cid}/1.jpg` }]),
				p_client_id: cid
			}),
			'ASSESSMENT_CLOSED'
		);
	});

	it('progress keeps the max percent and completes at 90%', async () => {
		await db.rpc(sub, 'save_progress', {
			p_lesson: video,
			p_position: 300,
			p_percent: 95,
			p_watched_seconds: 300
		});
		await db.rpc(sub, 'save_progress', {
			p_lesson: video,
			p_position: 10,
			p_percent: 5,
			p_watched_seconds: 10
		});
		const [p] = await db.sql<{ percent: string; completed: boolean }>(
			`select percent, completed_at is not null as completed from public.lesson_progress where user_id = $1 and lesson_id = $2`,
			[sub.id, video]
		);
		expect(p).toEqual({ percent: '95.00', completed: true });
		await rejects(
			db.rpc(free, 'save_progress', { p_lesson: video, p_position: 1, p_percent: 1 }),
			'SUBSCRIPTION_REQUIRED'
		);
	});

	it('soft delete, restore and admin purge', async () => {
		const l = await db.createLesson(ids.chapterId, 'pdf', { title: 'للحذف' });
		await db.rpc(teacher, 'soft_delete_lesson', { p_lesson: l });
		expect(await db.select(sub, `select id from public.lessons where id = $1`, [l])).toHaveLength(
			0
		);
		await db.rpc(teacher, 'restore_lesson', { p_lesson: l });
		expect(await db.select(sub, `select id from public.lessons where id = $1`, [l])).toHaveLength(
			1
		);
		await db.rpc(teacher, 'soft_delete_lesson', { p_lesson: l });
		await rejects(db.rpc(teacher, 'purge_lesson', { p_lesson: l }), 'FORBIDDEN');
		await db.rpc(admin, 'purge_lesson', { p_lesson: l });
		expect(await db.sql(`select id from public.lessons where id = $1`, [l])).toHaveLength(0);
	});

	it('reorders chapters atomically', async () => {
		const [c2] = await db.sql<{ id: string }>(
			`insert into public.chapters (space_id, title, order_index) values ($1, 'الفصل 2', 1) returning id`,
			[ids.spaceId]
		);
		await db.rpc(teacher, 'reorder_chapters', {
			p_space: ids.spaceId,
			p_ids: [c2.id, ids.chapterId]
		});
		const rows = await db.sql<{ id: string }>(
			`select id from public.chapters where space_id = $1 order by order_index`,
			[ids.spaceId]
		);
		expect(rows.map((r) => r.id)).toEqual([c2.id, ids.chapterId]);
	});

	it('search finds lessons with Arabic normalisation', async () => {
		const r = await db.rpc<{ lessons: { id: string }[] }>(sub, 'search_all', {
			p_q: 'الدوال الاسية'
		});
		expect(r.lessons.some((l) => l.id === video)).toBe(true);
		const hist = await db.select(sub, `select query from public.search_history`);
		expect(hist.length).toBeGreaterThan(0);
	});
});

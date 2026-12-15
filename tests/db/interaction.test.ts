import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { TestDb, rejects, json, type TestUser } from './harness';

const sha = (n: number) => n.toString(16).padStart(64, '0');

describe('payments & subscriptions', () => {
	let db: TestDb;
	let admin: TestUser, student: TestUser;
	beforeAll(async () => {
		db = await TestDb.create();
		admin = await db.createUser('admin');
		student = await db.createUser();
	});
	afterAll(() => db.close());

	it('refuses payments until the admin configures the price', async () => {
		await rejects(
			db.rpc(student, 'payment_submit', {
				p_amount: 5000,
				p_receipt_path: `${student.id}/r.jpg`,
				p_receipt_sha256: sha(1),
				p_transaction_ref: 'T1',
				p_payer_name: 'x'
			}),
			'PAYMENTS_NOT_CONFIGURED'
		);
		await rejects(
			db.rpc(student, 'admin_update_setting', {
				p_key: 'subscription_price_dzd',
				p_value: json(1)
			}),
			'FORBIDDEN'
		);
		await db.rpc(admin, 'admin_update_setting', {
			p_key: 'subscription_price_dzd',
			p_value: json(5000)
		});
	});

	it('validates receipt ownership, duplicates and one pending payment', async () => {
		const base = { p_amount: 5000, p_transaction_ref: 'CCP-001', p_payer_name: 'Amine' };
		await rejects(
			db.rpc(student, 'payment_submit', {
				...base,
				p_receipt_path: `${admin.id}/r.jpg`,
				p_receipt_sha256: sha(2)
			}),
			'INVALID_RECEIPT_PATH'
		);
		await db.rpc(student, 'payment_submit', {
			...base,
			p_receipt_path: `${student.id}/r.jpg`,
			p_receipt_sha256: sha(2)
		});
		await rejects(
			db.rpc(student, 'payment_submit', {
				...base,
				p_transaction_ref: 'X',
				p_receipt_path: `${student.id}/r2.jpg`,
				p_receipt_sha256: sha(3)
			}),
			'PAYMENT_ALREADY_PENDING'
		);
		const other = await db.createUser();
		await rejects(
			db.rpc(other, 'payment_submit', {
				...base,
				p_receipt_path: `${other.id}/r.jpg`,
				p_receipt_sha256: sha(2),
				p_transaction_ref: 'new'
			}),
			'DUPLICATE_RECEIPT'
		);
		await rejects(
			db.rpc(other, 'payment_submit', {
				...base,
				p_receipt_path: `${other.id}/r.jpg`,
				p_receipt_sha256: sha(4),
				p_transaction_ref: ' ccp-001 '
			}),
			'DUPLICATE_TRANSACTION'
		);
		// the student cannot approve their own payment, not even by writing the table
		const r = await db.as(student, (tx) =>
			tx.query(`update public.payments set status = 'approved'`)
		);
		expect(r.affectedRows).toBe(0);
	});

	it('approval grants 365 days; renewal stacks after the current end', async () => {
		const [p] = await db.sql<{ id: string }>(
			`select id from public.payments where user_id = $1 and status = 'pending'`,
			[student.id]
		);
		await rejects(
			db.rpc(admin, 'payment_review', { p_payment: p.id, p_approve: false, p_reason: '' }),
			'REASON_REQUIRED'
		);
		await db.rpc(admin, 'payment_review', { p_payment: p.id, p_approve: true });
		const s1 = await db.rpc<{ active: boolean; ends_at: string }>(student, 'my_subscription');
		expect(s1.active).toBe(true);
		const days = (new Date(s1.ends_at).getTime() - Date.now()) / 86400e3;
		expect(Math.round(days)).toBe(365);
		await rejects(
			db.rpc(admin, 'payment_review', { p_payment: p.id, p_approve: true }),
			'ALREADY_REVIEWED'
		);

		await db.rpc(student, 'payment_submit', {
			p_amount: 5000,
			p_receipt_path: `${student.id}/r3.jpg`,
			p_receipt_sha256: sha(9),
			p_transaction_ref: 'CCP-002',
			p_payer_name: ''
		});
		const [p2] = await db.sql<{ id: string }>(
			`select id from public.payments where user_id = $1 and status = 'pending'`,
			[student.id]
		);
		await db.rpc(admin, 'payment_review', { p_payment: p2.id, p_approve: true });
		const s2 = await db.rpc<{ ends_at: string }>(student, 'my_subscription');
		expect(Math.round((new Date(s2.ends_at).getTime() - Date.now()) / 86400e3)).toBe(730);
		const notes = await db.select<{ title: string }>(
			student,
			`select title from public.notifications where type = 'payment'`
		);
		expect(notes.length).toBe(2);
	});

	it('expired subscription locks content again', async () => {
		await db.sql(
			`update public.subscriptions set ends_at = now() - interval '1 minute', starts_at = now() - interval '2 days' where user_id = $1`,
			[student.id]
		);
		const s = await db.rpc<{ active: boolean }>(student, 'my_subscription');
		expect(s.active).toBe(false);
	});

	it('scheduled jobs are service-only and send renewal reminders once', async () => {
		await rejects(db.rpc(student, 'run_scheduled_jobs'), 'permission denied');
		const u = await db.createUser();
		await db.sql(
			`insert into public.subscriptions (user_id, starts_at, ends_at, source) values ($1, now() - interval '360 days', now() + interval '2 days', 'manual')`,
			[u.id]
		);
		const svc = await db.as(
			null,
			async (tx) =>
				(await tx.query<{ r: { reminders: number } }>(`select public.run_scheduled_jobs() as r`))
					.rows[0].r,
			{ service: true }
		);
		expect(svc.reminders).toBeGreaterThanOrEqual(1);
		await db.as(null, (tx) => tx.query(`select public.run_scheduled_jobs()`), { service: true });
		const n = await db.select(u, `select id from public.notifications where type = 'renewal'`);
		expect(n).toHaveLength(1);
	});
});

describe('live sessions', () => {
	let db: TestDb;
	let teacher: TestUser, sub: TestUser, free: TestUser, liveId: string;
	beforeAll(async () => {
		db = await TestDb.create();
		teacher = await db.createUser('teacher', { name: 'أ. سليم' });
		sub = await db.createUser();
		free = await db.createUser();
		await db.subscribe(sub);
		const { spaceId, subjectId } = await db.createSpace(teacher);
		await db.rpc(sub, 'follow_subjects', { p_subject_ids: [subjectId] });
		const live = await db.rpc<{ id: string }>(teacher, 'live_schedule', {
			p_space: spaceId,
			p_title: 'مراجعة',
			p_description: '',
			p_scheduled_at: new Date(Date.now() + 600e3).toISOString()
		});
		liveId = live.id;
	});
	afterAll(() => db.close());

	it('only the provider (service role) attaches stream credentials; students never see them', async () => {
		await rejects(
			db.rpc(teacher, 'live_attach_stream', {
				p_live: liveId,
				p_provider: 'x',
				p_ref: 'r',
				p_playback: 'p',
				p_ingest: 'i',
				p_key: 'k'
			}),
			'permission denied'
		);
		await db.as(
			null,
			(tx) =>
				tx.query(
					`select public.live_attach_stream($1, 'mock', 'ref', 'https://hls/x.m3u8', 'rtmps://ingest', 'secret-key')`,
					[liveId]
				),
			{ service: true }
		);
		expect(await db.select(sub, `select stream_key from public.live_streams`)).toHaveLength(0);
		const t = await db.rpc<{ ingest: { key: string } }>(teacher, 'live_join', { p_live: liveId });
		expect(t.ingest.key).toBe('secret-key');
	});

	it('playback needs a subscription and the live to be on air', async () => {
		await rejects(db.rpc(free, 'live_join', { p_live: liveId }), 'SUBSCRIPTION_REQUIRED');
		const before = await db.rpc<{ playback_url: string | null }>(sub, 'live_join', {
			p_live: liveId
		});
		expect(before.playback_url).toBeNull();
		await db.rpc(teacher, 'live_set_status', { p_live: liveId, p_status: 'live' });
		const on = await db.rpc<{ playback_url: string; ingest: unknown }>(sub, 'live_join', {
			p_live: liveId
		});
		expect(on.playback_url).toBe('https://hls/x.m3u8');
		expect(on.ingest).toBeNull();
		const notes = await db.select<{ title: string }>(
			sub,
			`select title from public.notifications where type = 'live'`
		);
		expect(notes.some((n) => n.title.startsWith('مباشر الآن'))).toBe(true);
		const noOpPeakUpdate = await db.sql<{ id: string }>(
			`update public.live_sessions set peak_viewers = peak_viewers where id = $1 returning id`,
			[liveId]
		);
		expect(noOpPeakUpdate).toHaveLength(0);
	});

	it('chat enforces filtering, slow mode and mutes on the server', async () => {
		const send = (u: TestUser, body: string) =>
			db.as(u, (tx) =>
				tx.query(`insert into public.live_messages (live_id, body) values ($1, $2)`, [liveId, body])
			);
		await rejects(send(free, 'hi'), 'SUBSCRIPTION_REQUIRED');
		await send(sub, 'اتصل بي 0555 12 34 56 أو www.example.com');
		const [m] = await db.sql<{ body: string; was_filtered: boolean; author_name: string }>(
			`select body, was_filtered, author_name from public.live_messages order by id desc limit 1`
		);
		expect(m.was_filtered).toBe(true);
		expect(m.body).not.toContain('0555');
		expect(m.body).not.toContain('example.com');
		await db.rpc(teacher, 'live_moderate', { p_live: liveId, p_action: 'slow_mode', p_value: 30 });
		await rejects(send(sub, 'again'), 'SLOW_MODE');
		await db.rpc(teacher, 'live_moderate', { p_live: liveId, p_action: 'slow_mode', p_value: 0 });
		await db.rpc(teacher, 'live_moderate', {
			p_live: liveId,
			p_action: 'mute',
			p_user: sub.id,
			p_value: 5
		});
		await rejects(send(sub, 'muted?'), 'MUTED');
		await rejects(
			db.rpc(sub, 'live_moderate', { p_live: liveId, p_action: 'unmute', p_user: sub.id }),
			'FORBIDDEN'
		);
	});

	it('recording becomes a replay lesson', async () => {
		const r = await db.rpc<{ lesson_id: string }>(teacher, 'live_to_replay', {
			p_live: liveId,
			p_asset_path: `x/replay.mp4`,
			p_duration: 3600
		});
		const [l] = await db.sql<{ title: string; type: string; is_published: boolean }>(
			`select title, type, is_published from public.lessons where id = $1`,
			[r.lesson_id]
		);
		expect(l).toEqual({ title: 'إعادة: مراجعة', type: 'video', is_published: true });
	});
});

describe('chat', () => {
	let db: TestDb;
	let admin: TestUser, teacher: TestUser, sub: TestUser, conv: string;
	beforeAll(async () => {
		db = await TestDb.create();
		admin = await db.createUser('admin');
		teacher = await db.createUser('teacher');
		sub = await db.createUser();
		await db.subscribe(sub);
	});
	afterAll(() => db.close());

	it('requests need admin approval before a conversation exists', async () => {
		const free = await db.createUser();
		await rejects(
			db.rpc(free, 'chat_request_create', {
				p_teacher: teacher.id,
				p_subject: null,
				p_message: 'hi'
			}),
			'SUBSCRIPTION_REQUIRED'
		);
		const req = await db.rpc<{ id: string }>(sub, 'chat_request_create', {
			p_teacher: teacher.id,
			p_subject: null,
			p_message: 'سؤال'
		});
		await rejects(
			db.rpc(sub, 'chat_request_create', {
				p_teacher: teacher.id,
				p_subject: null,
				p_message: 'x'
			}),
			'REQUEST_ALREADY_PENDING'
		);
		await rejects(
			db.rpc(teacher, 'chat_request_review', { p_request: req.id, p_approve: true }),
			'FORBIDDEN'
		);
		const r = await db.rpc<{ conversation_id: string }>(admin, 'chat_request_review', {
			p_request: req.id,
			p_approve: true
		});
		conv = r.conversation_id;
		expect(conv).toBeTruthy();
	});

	it('messages are filtered, visible to both sides and to the admin, not to others', async () => {
		await db.as(sub, (tx) =>
			tx.query(
				`insert into public.messages (conversation_id, body) values ($1, 'رقمي +213 661 22 33 44')`,
				[conv]
			)
		);
		const [m] = await db.select<{ body: string }>(
			teacher,
			`select body from public.messages where conversation_id = $1`,
			[conv]
		);
		expect(m.body).toContain('[رقم محجوب]');
		expect(await db.select(admin, `select id from public.messages`)).toHaveLength(1);
		const stranger = await db.createUser();
		expect(await db.select(stranger, `select id from public.messages`)).toHaveLength(0);
		const list = await db.rpc<{ conversations: { unread: number }[] }>(teacher, 'my_conversations');
		expect(list.conversations[0].unread).toBe(1);
	});

	it('becomes read-only when the student subscription ends', async () => {
		await db.sql(
			`update public.subscriptions set ends_at = now() - interval '1 second' where user_id = $1`,
			[sub.id]
		);
		await rejects(
			db.as(sub, (tx) =>
				tx.query(`insert into public.messages (conversation_id, body) values ($1, 'x')`, [conv])
			),
			'CONVERSATION_READ_ONLY'
		);
		await rejects(
			db.as(teacher, (tx) =>
				tx.query(`insert into public.messages (conversation_id, body) values ($1, 'x')`, [conv])
			),
			'CONVERSATION_READ_ONLY'
		);
		const d = await db.rpc<{ read_only: boolean }>(sub, 'conversation_detail', { p_conv: conv });
		expect(d.read_only).toBe(true);
	});
});

describe('games', () => {
	let db: TestDb;
	let a: TestUser, b: TestUser;
	beforeAll(async () => {
		db = await TestDb.create();
		a = await db.createUser(); // not subscribed: games are open to everyone
		b = await db.createUser();
	});
	afterAll(() => db.close());

	it('blocks teacher and admin game RPCs at the database boundary', async () => {
		const teacher = await db.createUser('teacher');
		const admin = await db.createUser('admin');
		const match = '00000000-0000-0000-0000-000000000000';
		const calls: [string, Record<string, unknown>][] = [
			['set_game_profile', { p_nickname: 'NotAStudent', p_avatar_key: 'owl' }],
			['game_me', {}],
			['game_queue_join', { p_type: 'mental_math' }],
			['game_queue_leave', {}],
			['game_start_ghost', { p_type: 'mental_math' }],
			['game_state', { p_match: match }],
			['game_answer', { p_match: match, p_idx: 0, p_answer: json(0) }],
			['game_leaderboard', { p_type: null, p_scope: 'week' }],
			['game_history', {}]
		];

		for (const user of [teacher, admin]) {
			for (const [rpc, args] of calls) await rejects(db.rpc(user, rpc, args), 'FORBIDDEN');
		}
	});

	it('restricts direct game profile and badge reads to students', async () => {
		const student = await db.createUser();
		const teacher = await db.createUser('teacher');
		await db.rpc(student, 'set_game_profile', { p_nickname: 'StudentOnly_1', p_avatar_key: 'owl' });
		expect(await db.select(student, 'select user_id from public.game_profiles')).toHaveLength(1);
		expect(await db.select(teacher, 'select user_id from public.game_profiles')).toHaveLength(0);
		expect(await db.select(teacher, 'select key from public.badges')).toHaveLength(0);
	});

	it('uses pseudonyms only and validates nicknames', async () => {
		await rejects(db.rpc(a, 'game_queue_join', { p_type: 'mental_math' }), 'NEEDS_GAME_PROFILE');
		await rejects(
			db.rpc(a, 'set_game_profile', { p_nickname: 'a', p_avatar_key: 'owl' }),
			'INVALID_NICKNAME'
		);
		await rejects(
			db.rpc(a, 'set_game_profile', { p_nickname: 'tel0555123456', p_avatar_key: 'owl' }),
			'INVALID_NICKNAME'
		);
		await db.rpc(a, 'set_game_profile', { p_nickname: 'نجم_الرياضيات', p_avatar_key: 'fox' });
		await rejects(
			db.rpc(b, 'set_game_profile', { p_nickname: 'نجم_الرياضيات', p_avatar_key: 'owl' }),
			'NICKNAME_TAKEN'
		);
		await db.rpc(b, 'set_game_profile', { p_nickname: 'Brain_42', p_avatar_key: 'owl' });
	});

	it('matches two queued players and keeps answers server-side', async () => {
		const first = await db.rpc<{ status: string }>(a, 'game_queue_join', { p_type: 'mental_math' });
		expect(first.status).toBe('waiting');
		const second = await db.rpc<{ status: string; match_id: string }>(b, 'game_queue_join', {
			p_type: 'mental_math'
		});
		expect(second.status).toBe('matched');
		const m = second.match_id;
		expect(await db.select(a, `select * from public.game_rounds`)).toHaveLength(0);
		// fast-forward: round 0 started 1s ago
		await db.sql(
			`update public.game_rounds set starts_at = starts_at - interval '4 seconds', ends_at = ends_at - interval '4 seconds' where match_id = $1`,
			[m]
		);
		const st = await db.rpc<{
			round: { idx: number; payload: { options: number[] } };
			players: { nickname: string }[];
		}>(a, 'game_state', { p_match: m });
		expect(st.round.idx).toBe(0);
		expect(JSON.stringify(st)).not.toContain('"answer":{"value"');
		expect(st.players.map((p) => p.nickname).sort()).toEqual(['Brain_42', 'نجم_الرياضيات'].sort());
		const [{ answer }] = await db.sql<{ answer: { value: number } }>(
			`select answer from public.game_rounds where match_id = $1 and idx = 0`,
			[m]
		);
		const ok = await db.rpc<{ is_correct: boolean; points: number }>(a, 'game_answer', {
			p_match: m,
			p_idx: 0,
			p_answer: json(answer.value)
		});
		expect(ok.is_correct).toBe(true);
		expect(ok.points).toBeGreaterThanOrEqual(100);
		await rejects(
			db.rpc(a, 'game_answer', { p_match: m, p_idx: 0, p_answer: json(answer.value) }),
			'ALREADY_ANSWERED'
		);
		await rejects(
			db.rpc(a, 'game_answer', { p_match: m, p_idx: 3, p_answer: json(1) }),
			'ROUND_NOT_STARTED'
		);
		const outsider = await db.createUser();
		await rejects(db.rpc(outsider, 'game_state', { p_match: m }), 'FORBIDDEN');
	});

	it('rejects inhumanly fast answers and answers after the round', async () => {
		const [{ match_id }] = await db.sql<{ match_id: string }>(
			`select match_id from public.game_match_players where user_id = $1 limit 1`,
			[a.id]
		);
		await db.sql(
			`update public.game_rounds set starts_at = now(), ends_at = now() + interval '10 seconds' where match_id = $1 and idx = 1`,
			[match_id]
		);
		await rejects(
			db.rpc(b, 'game_answer', { p_match: match_id, p_idx: 1, p_answer: json(1) }),
			'TOO_FAST'
		);
		await db.sql(
			`update public.game_rounds set starts_at = now() - interval '20 seconds', ends_at = now() - interval '10 seconds' where match_id = $1 and idx = 1`,
			[match_id]
		);
		await rejects(
			db.rpc(b, 'game_answer', { p_match: match_id, p_idx: 1, p_answer: json(1) }),
			'ROUND_OVER'
		);
	});

	it('finishes the match, awards points, badges and ranks the weekly board', async () => {
		const [{ match_id }] = await db.sql<{ match_id: string }>(
			`select match_id from public.game_match_players where user_id = $1 limit 1`,
			[a.id]
		);
		await db.sql(
			`update public.game_rounds set starts_at = now() - interval '200 seconds', ends_at = now() - interval '190 seconds' where match_id = $1`,
			[match_id]
		);
		const st = await db.rpc<{ match: { status: string } }>(a, 'game_state', { p_match: match_id });
		expect(st.match.status).toBe('finished');
		const me = await db.rpc<{
			profile: { total_points: number; matches_won: number };
			badges: { key: string; awarded_at: string | null }[];
		}>(a, 'game_me');
		expect(me.profile.total_points).toBeGreaterThanOrEqual(100);
		expect(me.profile.matches_won).toBe(1);
		expect(me.badges.find((x) => x.key === 'first_win')?.awarded_at).toBeTruthy();
		const board = await db.rpc<{ rows: { nickname: string; rank: number }[] }>(
			b,
			'game_leaderboard',
			{ p_type: null, p_scope: 'week' }
		);
		expect(board.rows[0].nickname).toBe('نجم_الرياضيات');
	});

	it('plays against a ghost replay of a real match when nobody is waiting', async () => {
		const c = await db.createUser();
		await db.rpc(c, 'set_game_profile', { p_nickname: 'Ghostbuster', p_avatar_key: 'cat' });
		const g = await db.rpc<{ match_id: string; ghost: boolean }>(c, 'game_start_ghost', {
			p_type: 'mental_math'
		});
		expect(g.ghost).toBe(true);
		const players = await db.sql<{ is_ghost: boolean; nickname: string }>(
			`select is_ghost, nickname from public.game_match_players where match_id = $1`,
			[g.match_id]
		);
		expect(players.find((p) => p.is_ghost)?.nickname).toBeTruthy();
		// ghost answers are hidden until their replay time
		const st = await db.rpc<{ players: { is_ghost: boolean; score: number }[] }>(c, 'game_state', {
			p_match: g.match_id
		});
		expect(st.players.find((p) => p.is_ghost)?.score).toBe(0);
	});

	it('culture questions come from the bank and never repeat inside a match', async () => {
		const d = await db.createUser();
		await db.rpc(d, 'set_game_profile', { p_nickname: 'Culture_1', p_avatar_key: 'owl' });
		const g = await db.rpc<{ match_id: string }>(d, 'game_start_ghost', { p_type: 'culture' });
		const rounds = await db.sql<{ prompt: string }>(
			`select payload->>'prompt' as prompt from public.game_rounds where match_id = $1`,
			[g.match_id]
		);
		expect(rounds).toHaveLength(8);
		expect(new Set(rounds.map((r) => r.prompt)).size).toBe(8);
	});
});

/**
 * The only module screens use to reach the backend. Each function maps 1:1 to a Postgres
 * RPC / RLS-protected table, so authorization always happens on the server.
 */
import { backend } from './backend';
import type { Filter, SelectQuery } from './driver/types';
import type {
	BankItem,
	ChatMessage,
	ConversationItem,
	DeadlineItem,
	DeviceRow,
	GameProfile,
	GameState,
	GameType,
	Home,
	LessonPage,
	LiveCircle,
	LiveJoin,
	LiveMessage,
	LiveSession,
	Me,
	MySubscription,
	NotificationRow,
	Payment,
	PlatformKind,
	QuizResult,
	QuizStart,
	RegisterDeviceResult,
	SpacePage,
	SpaceCard,
	Subject,
	SubmissionDetail,
	TeacherProfile
} from './types';

const rpc = async <T>(fn: string, args?: Record<string, unknown>) =>
	(await backend()).db.rpc<T>(fn, args);
const select = async <T>(table: string, q?: SelectQuery) =>
	(await backend()).db.select<T>(table, q);
const insert = async <T>(
	table: string,
	rows: Record<string, unknown> | Record<string, unknown>[]
) => (await backend()).db.insert<T>(table, rows);
const update = async <T>(table: string, patch: Record<string, unknown>, filters: Filter[]) =>
	(await backend()).db.update<T>(table, patch, filters);
const remove = async (table: string, filters: Filter[]) =>
	(await backend()).db.remove(table, filters);
const eq = (column: string, value: unknown): Filter => ({ column, op: 'eq', value });

export const api = {
	/* identity */
	me: () => rpc<Me | null>('me'),
	serverTime: () => rpc<{ now: string }>('server_time'),
	updateProfile: (p: {
		full_name?: string;
		locale?: string;
		level?: string;
		stream?: string | null;
		wilaya?: string | null;
	}) =>
		rpc<Me>('update_my_profile', {
			p_full_name: p.full_name ?? null,
			p_locale: p.locale ?? null,
			p_level: p.level ?? null,
			p_stream: p.stream ?? null,
			p_wilaya: p.wilaya ?? null
		}),
	registerDevice: (deviceId: string, platform: PlatformKind, name: string) =>
		rpc<RegisterDeviceResult>('register_device', {
			p_device_id: deviceId,
			p_platform: platform,
			p_name: name
		}),
	revokeDevice: (id: string) => rpc('revoke_device', { p_device: id }),
	myDevices: () => rpc<DeviceRow[]>('my_devices'),
	touchDevice: () => rpc<{ ok: boolean }>('touch_device'),
	requestDeletion: () => rpc('request_account_deletion'),
	reportError: (message: string, route: string, platform: string, version: string) =>
		insert('client_errors', {
			message: message.slice(0, 1000),
			route: route.slice(0, 300),
			platform,
			app_version: version
		}),

	/* catalog */
	home: () => rpc<Home>('get_home'),
	subjects: () =>
		select<Subject>('subjects', {
			filters: [{ column: 'deleted_at', op: 'is', value: null }],
			order: [{ column: 'order_index' }]
		}),
	followSubjects: (ids: string[]) => rpc('follow_subjects', { p_subject_ids: ids }),
	myFollows: () => select<{ subject_id: string }>('subject_follows', { columns: 'subject_id' }),
	subjectPage: (id: string) =>
		rpc<{ subject: Subject; subscribed: boolean; spaces: SpaceCard[] }>('subject_page', {
			p_subject: id
		}),
	spacePage: (id: string) => rpc<SpacePage>('space_page', { p_space: id }),
	lessonPage: (id: string) => rpc<LessonPage>('lesson_page', { p_lesson: id }),
	saveProgress: (
		lesson: string,
		position: number,
		percent: number,
		watched: number,
		complete = false
	) =>
		rpc('save_progress', {
			p_lesson: lesson,
			p_position: Math.round(position),
			p_percent: Math.round(percent * 100) / 100,
			p_watched_seconds: Math.round(watched),
			p_complete: complete
		}),
	deadlines: () => rpc<DeadlineItem[]>('my_deadlines'),
	recommendations: () =>
		rpc<
			{
				id: string;
				title: string;
				type: string;
				subject_name: string;
				reason: string;
				percent: number | null;
			}[]
		>('recommendations', { p_limit: 10 }),

	/* QCM & exams */
	quizStart: (lesson: string) => rpc<QuizStart>('quiz_start', { p_lesson: lesson }),
	quizSubmit: (
		lesson: string,
		answers: Record<string, string[]>,
		clientId: string,
		startedAt: string | null
	) =>
		rpc<QuizResult>('quiz_submit', {
			p_lesson: lesson,
			p_answers: answers,
			p_client_id: clientId,
			p_started_at: startedAt
		}),
	quizPracticeKey: (lesson: string) =>
		rpc<
			Record<
				string,
				{ correct: string[]; explanation: string; points: number; multi_correct: boolean }
			>
		>('quiz_practice_key', { p_lesson: lesson }),
	quizSave: (lesson: string, questions: unknown[]) =>
		rpc<{ ok: boolean; structure_locked?: boolean }>('quiz_save', {
			p_lesson: lesson,
			p_questions: questions
		}),
	quizEditorData: async (lesson: string) => {
		const questions = await select<{
			id: string;
			prompt: string;
			image_path: string | null;
			multi_correct: boolean;
			explanation: string;
			points: number;
			order_index: number;
		}>('quiz_questions', {
			filters: [eq('lesson_id', lesson)],
			order: [{ column: 'order_index' }]
		});
		const options = questions.length
			? await select<{
					id: string;
					question_id: string;
					label: string;
					image_path: string | null;
					is_correct: boolean;
					order_index: number;
				}>('quiz_options', {
					filters: [{ column: 'question_id', op: 'in', value: questions.map((q) => q.id) }],
					order: [{ column: 'order_index' }]
				})
			: [];
		return questions.map((q) => ({ ...q, options: options.filter((o) => o.question_id === q.id) }));
	},
	examSubmit: (
		lesson: string,
		pages: { path: string; width: number; height: number }[],
		clientId: string
	) =>
		rpc<{ ok: boolean; submission_id: string; is_late?: boolean; duplicate?: boolean }>(
			'exam_submit',
			{ p_lesson: lesson, p_pages: pages, p_client_id: clientId }
		),
	submissionDetail: (id: string) =>
		rpc<SubmissionDetail>('submission_detail', { p_submission: id }),
	gradingQueue: (status?: string) =>
		rpc<
			{
				id: string;
				lesson_id: string;
				lesson_title: string;
				subject_name: string;
				student_name: string;
				status: string;
				submitted_at: string;
				is_late: boolean;
				score: number | null;
				max_score: number;
				pages: number;
			}[]
		>('grading_queue', { p_status: status ?? null }),
	startReview: (id: string) => rpc('exam_start_review', { p_submission: id }),
	grade: (
		id: string,
		score: number | null,
		note: string,
		voicePath: string | null,
		pages: { id: string; annotations: unknown[] }[],
		returnToStudent = false
	) =>
		rpc('exam_grade', {
			p_submission: id,
			p_score: score,
			p_note: note,
			p_voice_path: voicePath,
			p_pages: pages,
			p_return: returnToStudent
		}),
	exempt: (lesson: string, user: string, reason: string, removeIt = false) =>
		rpc('exempt_student', { p_lesson: lesson, p_user: user, p_reason: reason, p_remove: removeIt }),
	closeAssessment: (lesson: string, closed: boolean) =>
		rpc('close_assessment', { p_lesson: lesson, p_closed: closed }),
	lateStudents: (subject?: string) =>
		rpc<
			{
				user_id: string;
				student_name: string;
				lesson_id: string;
				lesson_title: string;
				lesson_type: string;
				subject_name: string;
				due_at: string;
				hours_late: number;
			}[]
		>('late_students', { p_subject: subject ?? null }),

	/* teacher content management (RLS-protected tables) */
	teacherDashboard: () =>
		rpc<{
			profile: TeacherProfile | null;
			spaces: {
				id: string;
				title: string;
				is_hidden: boolean;
				subject_id: string;
				subject_name: string;
				subject_icon: string;
				chapters: number;
				lessons: number;
			}[];
			pending_grading: number;
			upcoming_lives: { id: string; title: string; status: string; scheduled_at: string }[];
			late_count: number;
			trash: { id: string; title: string; type: string; deleted_at: string }[];
			active_students_30d: number;
			published_lessons: number;
			weekly_watch: { day: string; viewers: number; seconds: number }[];
			recent_activity: {
				kind: 'lesson' | 'submission';
				title: string;
				occurred_at: string;
				href: string;
			}[];
		}>('teacher_dashboard'),
	teacherStats: (teacher?: string) =>
		rpc<Record<string, unknown>>('teacher_stats', { p_teacher: teacher ?? null }),
	createChapter: (space: string, title: string, order: number) =>
		insert<{ id: string }>('chapters', { space_id: space, title, order_index: order }),
	updateChapter: (id: string, patch: Record<string, unknown>) =>
		update('chapters', patch, [eq('id', id)]),
	deleteChapter: (id: string, restore = false) =>
		rpc('soft_delete_chapter', { p_chapter: id, p_restore: restore }),
	reorderChapters: (space: string, ids: string[]) =>
		rpc('reorder_chapters', { p_space: space, p_ids: ids }),
	reorderLessons: (chapter: string, ids: string[]) =>
		rpc('reorder_lessons', { p_chapter: chapter, p_ids: ids }),
	createLesson: (chapter: string, type: string, title: string) =>
		insert<{ id: string }>('lessons', { chapter_id: chapter, type, title }),
	updateLesson: (id: string, patch: Record<string, unknown>) =>
		update('lessons', patch, [eq('id', id)]),
	deleteLesson: (id: string) => rpc('soft_delete_lesson', { p_lesson: id }),
	restoreLesson: (id: string) => rpc('restore_lesson', { p_lesson: id }),
	purgeLesson: (id: string) => rpc<{ paths: string[] }>('purge_lesson', { p_lesson: id }),
	lessonAssets: (lesson: string) =>
		select<import('./types').Asset>('lesson_assets', {
			filters: [eq('lesson_id', lesson)],
			order: [{ column: 'order_index' }]
		}),
	addAsset: (row: Record<string, unknown>) => insert('lesson_assets', row),
	removeAsset: (id: string) => remove('lesson_assets', [eq('id', id)]),
	updateSpace: (id: string, patch: Record<string, unknown>) =>
		update('teacher_spaces', patch, [eq('id', id)]),
	updateTeacherProfile: (userId: string, patch: Record<string, unknown>) =>
		update('teacher_profiles', patch, [eq('user_id', userId)]),

	/* payments */
	mySubscription: () => rpc<MySubscription>('my_subscription'),
	submitPayment: (p: {
		amount: number;
		receiptPath: string;
		sha256: string;
		transactionRef: string;
		payerName: string;
	}) =>
		rpc('payment_submit', {
			p_amount: p.amount,
			p_receipt_path: p.receiptPath,
			p_receipt_sha256: p.sha256,
			p_transaction_ref: p.transactionRef || null,
			p_payer_name: p.payerName
		}),
	adminPayments: (status: string | null) =>
		rpc<Payment[]>('admin_payments', { p_status: status, p_limit: 200, p_offset: 0 }),
	reviewPayment: (id: string, approve: boolean, reason?: string) =>
		rpc('payment_review', { p_payment: id, p_approve: approve, p_reason: reason ?? null }),
	adminSubscriptions: (filter: string) =>
		rpc<
			(Record<string, unknown> & {
				id: string;
				user_id: string;
				user_name: string;
				starts_at: string;
				ends_at: string;
				source: string;
			})[]
		>('admin_subscriptions', { p_filter: filter }),
	grantSubscription: (user: string, days: number, source: 'manual' | 'gift', note: string) =>
		rpc('subscription_grant', { p_user: user, p_days: days, p_source: source, p_note: note }),
	cancelSubscription: (id: string, note: string) =>
		rpc('subscription_cancel', { p_subscription: id, p_note: note }),

	/* live */
	liveCircles: () => rpc<LiveCircle[]>('live_circles'),
	liveList: (scope: 'upcoming' | 'past' | 'mine') =>
		rpc<LiveSession[]>('live_list', { p_scope: scope }),
	liveSchedule: (space: string, title: string, description: string, at: string) =>
		rpc<LiveSession>('live_schedule', {
			p_space: space,
			p_title: title,
			p_description: description,
			p_scheduled_at: at
		}),
	liveJoin: (id: string) => rpc<LiveJoin>('live_join', { p_live: id }),
	liveHeartbeat: (id: string, seconds: number) =>
		rpc<{ viewers: number }>('live_heartbeat', { p_live: id, p_seconds: seconds }),
	liveSetStatus: (id: string, status: 'live' | 'ended' | 'cancelled') =>
		rpc('live_set_status', { p_live: id, p_status: status }),
	liveModerate: (
		id: string,
		action: string,
		opts: { message?: number; user?: string; value?: number } = {}
	) =>
		rpc('live_moderate', {
			p_live: id,
			p_action: action,
			p_message: opts.message ?? null,
			p_user: opts.user ?? null,
			p_value: opts.value ?? null
		}),
	liveMessages: (id: string) =>
		select<LiveMessage>('live_messages', {
			filters: [eq('live_id', id)],
			order: [{ column: 'id', ascending: false }],
			limit: 150
		}),
	liveSend: (id: string, body: string) => insert('live_messages', { live_id: id, body }),
	liveToReplay: (id: string, path: string, duration: number, size: number) =>
		rpc<{ lesson_id: string }>('live_to_replay', {
			p_live: id,
			p_asset_path: path,
			p_duration: duration,
			p_size: size
		}),
	liveProvision: async (id: string) =>
		(await backend()).functions.invoke<{ ok: boolean; provider: string }>('live-provider', {
			action: 'create',
			live_id: id
		}),

	/* chat */
	conversations: () =>
		rpc<{
			conversations: ConversationItem[];
			requests: {
				id: string;
				teacher_id: string;
				teacher_name: string;
				status: string;
				reject_reason: string | null;
				created_at: string;
			}[];
		}>('my_conversations'),
	conversation: (id: string) =>
		rpc<{
			conversation: {
				id: string;
				student_id: string;
				teacher_id: string;
				student_name: string;
				teacher_name: string;
			};
			read_only: boolean;
			monitored: boolean;
			viewer_is_admin: boolean;
			me: string;
		}>('conversation_detail', { p_conv: id }),
	messages: (conv: string) =>
		select<ChatMessage>('messages', {
			filters: [eq('conversation_id', conv)],
			order: [{ column: 'id', ascending: false }],
			limit: 200
		}),
	sendMessage: (conv: string, body: string, imagePath: string | null) =>
		insert('messages', { conversation_id: conv, body, image_path: imagePath }),
	markRead: (conv: string) => rpc('chat_mark_read', { p_conv: conv }),
	report: (message: number, reason: string) =>
		rpc('chat_report', { p_message: message, p_reason: reason }),
	requestChat: (teacher: string, subject: string | null, message: string) =>
		rpc('chat_request_create', { p_teacher: teacher, p_subject: subject, p_message: message }),
	teachers: () =>
		select<TeacherProfile>('teacher_profiles', { order: [{ column: 'display_name' }] }),
	adminChatOverview: () =>
		rpc<{
			requests: {
				id: string;
				student_name: string;
				teacher_name: string;
				message: string;
				created_at: string;
				subscribed: boolean;
			}[];
			reports: {
				id: string;
				reason: string;
				body: string;
				conversation_id: string;
				sender_name: string;
				message_id: number;
				created_at: string;
			}[];
			conversations: {
				id: string;
				student_name: string;
				teacher_name: string;
				last_message_at: string | null;
				closed_at: string | null;
			}[];
		}>('admin_chat_overview'),
	reviewChatRequest: (id: string, approve: boolean, reason?: string) =>
		rpc('chat_request_review', { p_request: id, p_approve: approve, p_reason: reason ?? null }),
	adminChatAction: (action: string, id: string, value?: string) =>
		rpc('admin_chat_action', { p_action: action, p_id: id, p_value: value ?? null }),

	/* games */
	gameMe: () =>
		rpc<{
			profile: GameProfile | null;
			badges: {
				key: string;
				name_ar: string;
				name_fr: string;
				description_ar: string;
				icon: string;
				awarded_at: string | null;
			}[];
			active_match: string | null;
			subscribed: boolean;
		}>('game_me'),
	setGameProfile: (nickname: string, avatar: string) =>
		rpc<GameProfile>('set_game_profile', { p_nickname: nickname, p_avatar_key: avatar }),
	queueJoin: (type: GameType) =>
		rpc<{ status: 'waiting' | 'matched'; match_id?: string; since?: string }>('game_queue_join', {
			p_type: type
		}),
	queueLeave: () => rpc('game_queue_leave'),
	startGhost: (type: GameType) =>
		rpc<{ status: 'matched'; match_id: string; ghost: boolean }>('game_start_ghost', {
			p_type: type
		}),
	gameState: (match: string) => rpc<GameState>('game_state', { p_match: match }),
	gameAnswer: (match: string, idx: number, answer: unknown) =>
		rpc<{ is_correct: boolean; points: number; correct_value: unknown; explanation?: string }>(
			'game_answer',
			{ p_match: match, p_idx: idx, p_answer: answer }
		),
	leaderboard: (type: GameType | null, scope: 'week' | 'all') =>
		rpc<{
			rows: {
				rank: number;
				nickname: string;
				avatar_key: string;
				points: number;
				matches: number;
				is_me: boolean;
			}[];
		}>('game_leaderboard', { p_type: type, p_scope: scope }),
	gameHistory: () =>
		rpc<
			{
				id: string;
				game_type: GameType;
				status: string;
				is_ghost: boolean;
				started_at: string;
				score: number;
				correct: number;
				rounds: number;
				opponent: string;
				opponent_score: number;
			}[]
		>('game_history'),

	/* notifications */
	notifications: (limit = 50) =>
		select<NotificationRow>('notifications', {
			order: [{ column: 'created_at', ascending: false }],
			limit
		}),
	markNotificationsRead: (ids?: number[]) => rpc('notifications_mark_read', { p_ids: ids ?? null }),
	notificationPrefs: async () =>
		(await select<Record<string, boolean>>('notification_prefs'))[0] ?? null,
	setNotificationPref: (userId: string, key: string, value: boolean) =>
		update('notification_prefs', { [key]: value, updated_at: new Date().toISOString() }, [
			eq('user_id', userId)
		]),
	registerPushToken: (token: string, platform: PlatformKind) =>
		rpc('register_push_token', { p_token: token, p_platform: platform }),
	broadcast: (audience: string, subject: string | null, title: string, body: string) =>
		rpc<{ recipients: number }>('broadcast_notification', {
			p_audience: audience,
			p_subject: subject,
			p_title: title,
			p_body: body
		}),

	/* search & bank */
	search: (q: string, subject?: string | null, save = true) =>
		rpc<{
			subjects: { id: string; name_ar: string; name_fr: string; icon: string }[];
			lessons: {
				id: string;
				title: string;
				type: string;
				subject_name: string;
				teacher_name: string;
				snippet: string | null;
			}[];
			bank: { id: string; title: string; exam_type: string; year: number }[];
		}>('search_all', { p_q: q, p_subject: subject ?? null, p_types: null, p_save: save }),
	suggest: (q: string) => rpc<string[]>('search_suggest', { p_q: q }),
	searchHistory: () =>
		select<{ id: number; query: string; created_at: string }>('search_history', {
			order: [{ column: 'created_at', ascending: false }],
			limit: 10
		}),
	clearSearchHistory: (userId: string) => remove('search_history', [eq('user_id', userId)]),
	bank: (
		f: {
			type?: string | null;
			subject?: string | null;
			year?: number | null;
			stream?: string | null;
			lesson?: string | null;
		} = {}
	) =>
		rpc<{
			subscribed: boolean;
			exam_dates: { BAC: string | null; BEM: string | null };
			items: BankItem[];
			years: number[];
			streams: string[];
		}>('bank_list', {
			p_type: f.type ?? null,
			p_subject: f.subject ?? null,
			p_year: f.year ?? null,
			p_stream: f.stream ?? null,
			p_lesson: f.lesson ?? null
		}),
	bankItem: async (id: string) =>
		(
			await select<{
				id: string;
				exam_type: string;
				year: number;
				session: string;
				subject_id: string;
				stream: string;
				title: string;
				statement_path: string | null;
				solution_path: string | null;
				solution_video_path: string | null;
				downloadable: boolean;
				tags: string[];
			}>('exam_bank', { filters: [eq('id', id)] })
		)[0] ?? null,
	bankUpsert: (row: Record<string, unknown>) =>
		row.id ? update('exam_bank', row, [eq('id', row.id)]) : insert('exam_bank', row),
	bankDelete: (id: string) =>
		update('exam_bank', { deleted_at: new Date().toISOString() }, [eq('id', id)]),

	/* offline */
	issueLicense: (lesson: string, deviceId: string) =>
		rpc<{ expires_at: string }>('issue_offline_license', {
			p_lesson: lesson,
			p_device_id: deviceId
		}),
	refreshLicenses: (deviceId: string, lessons: string[]) =>
		rpc<{ licenses: Record<string, string | null>; server_now: string }>(
			'refresh_offline_licenses',
			{ p_device_id: deviceId, p_lessons: lessons }
		),

	/* admin */
	adminDashboard: () =>
		rpc<{
			users: {
				students: number;
				teachers: number;
				admins: number;
				banned: number;
				deletion_requests: number;
			};
			subscriptions: { active: number; expiring_30d: number };
			payments: { pending: number; oldest_pending_at: string | null };
			revenue: {
				month: number;
				year: number;
				total: number;
				by_month: { month: string; amount: number }[];
				previous_month: number;
				growth_percent: number | null;
			};
			content: {
				videos: number;
				video_seconds: number;
				lessons: number;
				completion_rate: number | null;
			};
			live_hours_by_teacher: {
				teacher_id: string;
				teacher_name: string;
				hours: number;
				lives: number;
			}[];
			grading_speed_by_teacher: {
				teacher_id: string;
				teacher_name: string;
				hours_avg: number | null;
				pending: number;
			}[];
			top_lessons: {
				id: string;
				title: string;
				type: string;
				subject_name: string;
				watch_seconds: number;
				viewers: number;
				completion_rate: number | null;
			}[];
			late_students: number;
			open_reports: number;
			pending_chat_requests: number;
			server_now: string;
			recent_users: {
				id: string;
				full_name: string;
				role: 'student' | 'teacher' | 'admin';
				created_at: string;
			}[];
			pending_payments: {
				id: string;
				user_id: string;
				full_name: string | null;
				amount_dzd: number;
				created_at: string;
			}[];
		}>('admin_dashboard'),
	adminUsers: (q: string | null, role: string | null) =>
		rpc<
			{
				id: string;
				full_name: string;
				phone: string | null;
				role: string;
				email: string;
				subscribed: boolean;
				is_banned: boolean;
				devices: number;
				created_at: string;
				deletion_requested_at: string | null;
				level: string | null;
			}[]
		>('admin_users', { p_q: q, p_role: role, p_limit: 100, p_offset: 0 }),
	adminUser: (id: string) => rpc<Record<string, any>>('admin_user_detail', { p_user: id }), // eslint-disable-line @typescript-eslint/no-explicit-any
	setRole: (id: string, role: string, displayName?: string) =>
		rpc('admin_set_role', { p_user: id, p_role: role, p_display_name: displayName ?? null }),
	banUser: (id: string, ban: boolean) => rpc('admin_ban_user', { p_user: id, p_ban: ban }),
	deleteUserData: (id: string) =>
		rpc<{ paths: string[] }>('admin_delete_user_data', { p_user: id }),
	upsertSubject: (row: Record<string, unknown>) =>
		row.id
			? update<Subject>('subjects', row, [eq('id', row.id)])
			: insert<Subject>('subjects', row),
	assignTeacher: (subject: string, teacher: string, title: string) =>
		insert('teacher_spaces', { subject_id: subject, teacher_id: teacher, title }),
	allSpaces: () =>
		select<{
			id: string;
			subject_id: string;
			teacher_id: string;
			title: string;
			is_hidden: boolean;
		}>('teacher_spaces'),
	settings: () => select<{ key: string; value: unknown; is_public: boolean }>('app_settings'),
	updateSetting: (key: string, value: unknown) =>
		rpc('admin_update_setting', { p_key: key, p_value: value }),
	audit: (limit = 100) =>
		select<{
			id: number;
			actor_id: string | null;
			action: string;
			entity: string;
			entity_id: string | null;
			data: unknown;
			created_at: string;
		}>('audit_log', { order: [{ column: 'created_at', ascending: false }], limit }),
	clientErrors: () =>
		select<{
			id: number;
			message: string;
			route: string;
			platform: string;
			app_version: string;
			created_at: string;
		}>('client_errors', { order: [{ column: 'created_at', ascending: false }], limit: 100 }),
	gameBank: () =>
		select<{
			id: string;
			game_type: string;
			difficulty: number;
			prompt: string;
			options: string[];
			answer: string;
			explanation: string;
			is_active: boolean;
		}>('game_bank', { order: [{ column: 'created_at', ascending: false }] }),
	gameBankUpsert: (row: Record<string, unknown>) =>
		row.id ? update('game_bank', row, [eq('id', row.id)]) : insert('game_bank', row),

	/* AI */
	askAi: async (question: string) =>
		(await backend()).functions.invoke<{ answer: string; mock?: boolean; model?: string }>(
			'ai-assistant',
			{ question }
		),
	aiHistory: () =>
		select<{ id: number; role: 'user' | 'assistant'; content: string; created_at: string }>(
			'ai_messages',
			{ order: [{ column: 'id', ascending: false }], limit: 40 }
		),

	/* releases */
	releaseHistory: (platform: string, channel = 'stable') =>
		rpc<{ version: string; notes: string; published_at: string; is_active: boolean }[]>(
			'release_history',
			{ p_platform: platform, p_channel: channel }
		),
	allReleases: () =>
		select<{
			id: string;
			platform: string;
			channel: string;
			version: string;
			version_code: number;
			notes: string;
			is_active: boolean;
			published_at: string;
			size_bytes: number | null;
		}>('releases', { order: [{ column: 'published_at', ascending: false }] }),
	setReleaseActive: (id: string, active: boolean) =>
		update('releases', { is_active: active }, [eq('id', id)])
};

export type Api = typeof api;

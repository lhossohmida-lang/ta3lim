/** Shapes returned by the Postgres API (supabase/migrations). Keep in sync with the SQL. */

export type Role = 'admin' | 'teacher' | 'student';
export type LessonType = 'video' | 'pdf' | 'images' | 'files' | 'qcm' | 'paper_exam';
export type DeadlineState = 'open' | 'soon' | 'late' | 'done' | 'exempt' | 'closed' | 'none';
export type PlatformKind = 'android' | 'android_tv' | 'windows' | 'web' | 'ios_pwa';
export type GameType = 'mental_math' | 'logic' | 'memory' | 'pattern' | 'culture';

export interface Me {
	id: string;
	role: Role;
	full_name: string;
	phone: string | null;
	phone_verified: boolean;
	avatar_path: string | null;
	locale: 'ar' | 'fr';
	level: string | null;
	stream: string | null;
	wilaya: string | null;
	onboarded: boolean;
	is_banned: boolean;
	is_admin_effective: boolean;
	subscribed: boolean;
	device_ok: boolean;
	server_now: string;
}

export interface DeviceRow {
	id: string;
	device_id?: string;
	name: string;
	platform: PlatformKind;
	created_at?: string;
	last_seen_at: string;
	current?: boolean;
}

export type RegisterDeviceResult =
	| { ok: true; device: DeviceRow }
	| { ok: false; code: 'DEVICE_LIMIT'; max: number; devices: DeviceRow[] }
	| { ok: false; code: 'DEVICE_REVOKED' };

export interface Subject {
	id: string;
	name_ar: string;
	name_fr: string;
	slug: string;
	icon: string;
	color: string;
	levels: string[];
	order_index: number;
	is_published: boolean;
	deleted_at?: string | null;
}

export interface HomeSubject {
	id: string;
	name_ar: string;
	name_fr: string;
	icon: string;
	followed: boolean;
	lessons: number;
	completed: number;
	overdue: boolean;
	due_soon: boolean;
}

export interface LiveCircle {
	id: string;
	title: string;
	status: 'scheduled' | 'live' | 'ended' | 'cancelled';
	scheduled_at: string;
	teacher_id: string;
	teacher_name: string;
	teacher_photo: string | null;
	subject_name: string;
}

export interface DeadlineItem {
	id: string;
	title: string;
	type: LessonType;
	due_at: string;
	subject_id: string;
	subject_name: string;
	state: DeadlineState;
	is_closed: boolean;
}

export interface Home {
	me: Me;
	lives: LiveCircle[];
	subjects: HomeSubject[];
	continue: {
		id: string;
		title: string;
		type: LessonType;
		subject_name: string;
		percent: number;
		position_seconds: number;
		duration_seconds: number;
	}[];
	deadlines: DeadlineItem[];
	unread_notifications: number;
	exam_dates: { BAC: string | null; BEM: string | null } | null;
}

export interface SpaceCard {
	id: string;
	title: string;
	description: string;
	is_hidden: boolean;
	teacher_id: string;
	teacher_name: string;
	teacher_bio: string;
	teacher_photo: string | null;
	teacher_cover: string | null;
	lessons: number;
	live_now: boolean;
	overdue: boolean;
}

export interface LessonCard {
	id: string;
	title: string;
	type: LessonType;
	order_index: number;
	is_published: boolean;
	duration_seconds: number;
	due_at: string | null;
	is_closed: boolean;
	downloadable: boolean;
	deleted_at: string | null;
	state: DeadlineState;
	progress: { percent: number; position: number; completed: boolean } | null;
}

export interface ChapterBlock {
	id: string;
	title: string;
	order_index: number;
	is_published: boolean;
	is_replays: boolean;
	lessons: LessonCard[];
}

export interface TeacherProfile {
	user_id: string;
	display_name: string;
	bio: string;
	photo_path: string | null;
	cover_path: string | null;
}

export interface SpacePage {
	space: {
		id: string;
		subject_id: string;
		teacher_id: string;
		title: string;
		description: string;
		is_hidden: boolean;
	};
	subject: { id: string; name_ar: string; name_fr: string; icon: string };
	teacher: TeacherProfile;
	can_manage: boolean;
	subscribed: boolean;
	chapters: ChapterBlock[];
	lives: { id: string; title: string; status: string; scheduled_at: string }[];
}

export interface Asset {
	id: string;
	lesson_id: string;
	kind: 'video' | 'pdf' | 'image' | 'file' | 'audio';
	path: string;
	file_name: string;
	mime: string;
	size_bytes: number;
	duration_seconds: number;
	order_index: number;
}

export interface Lesson {
	id: string;
	chapter_id: string;
	space_id: string;
	subject_id: string;
	type: LessonType;
	title: string;
	description: string;
	body_text: string;
	order_index: number;
	is_published: boolean;
	downloadable: boolean;
	duration_seconds: number;
	due_at: string | null;
	allow_late: boolean;
	is_closed: boolean;
	practice_offline: boolean;
	max_score: number;
	deleted_at: string | null;
	created_at: string;
}

export interface LessonPage {
	lesson: Lesson;
	subject: { id: string; name_ar: string; name_fr: string };
	space: { id: string; teacher_id: string; teacher_name: string; teacher_photo: string | null };
	chapter: { id: string; title: string };
	access: boolean;
	can_manage: boolean;
	subscribed: boolean;
	device_ok: boolean;
	state: DeadlineState;
	server_now: string;
	assets: Asset[];
	progress: { position_seconds: number; percent: number; completed_at: string | null } | null;
	quiz: {
		questions: number;
		attempts: {
			id: string;
			score: number;
			max_score: number;
			submitted_at: string;
			is_late: boolean;
			is_practice: boolean;
		}[];
	} | null;
	submission: {
		id: string;
		status: 'submitted' | 'in_review' | 'graded' | 'returned';
		score: number | null;
		submitted_at: string;
		is_late: boolean;
		graded_at: string | null;
	} | null;
	siblings: { id: string; title: string; type: LessonType }[];
}

export interface QuizQuestion {
	id: string;
	prompt: string;
	image_path: string | null;
	multi_correct: boolean;
	points: number;
	options: { id: string; label: string; image_path: string | null }[];
}

export interface QuizStart {
	lesson: {
		id: string;
		title: string;
		description: string;
		due_at: string | null;
		is_closed: boolean;
		allow_late: boolean;
		practice_offline: boolean;
	};
	server_now: string;
	state: DeadlineState;
	attempts: number;
	questions: QuizQuestion[];
}

export interface QuizResult {
	attempt_id: string;
	score: number;
	max_score: number;
	is_late: boolean;
	is_practice: boolean;
	results: {
		question_id: string;
		chosen: string[];
		correct: string[];
		score: number;
		points: number;
		is_correct: boolean;
		explanation: string;
	}[];
}

export interface Annotation {
	t: 'pen' | 'highlight' | 'text' | 'check' | 'cross';
	color?: string;
	pts?: number[];
	x?: number;
	y?: number;
	text?: string;
	w?: number;
}

export interface SubmissionDetail {
	submission: {
		id: string;
		lesson_id: string;
		user_id: string;
		student_name: string;
		status: 'submitted' | 'in_review' | 'graded' | 'returned';
		submitted_at: string;
		is_late: boolean;
		score: number | null;
		teacher_note: string;
		voice_note_path: string | null;
		graded_at: string | null;
	};
	lesson: { id: string; title: string; max_score: number; due_at: string | null };
	pages: {
		id: string;
		path: string;
		order_index: number;
		width: number;
		height: number;
		annotations: Annotation[];
	}[];
}

export interface Payment {
	id: string;
	user_id: string | null;
	payer_name: string;
	amount_dzd: number;
	receipt_path: string;
	transaction_ref: string | null;
	status: 'pending' | 'approved' | 'rejected';
	reject_reason: string | null;
	reviewed_at: string | null;
	created_at: string;
	user_name?: string;
	user_phone?: string | null;
	user_subscribed?: boolean;
}

export interface MySubscription {
	active: boolean;
	current: { id: string; starts_at: string; ends_at: string; source: string } | null;
	ends_at: string | null;
	price_dzd: number | null;
	days: number;
	payment_info: { rip: string; holder: string; bank: string; instructions: string };
	require_phone: boolean;
	payments: Payment[];
	server_now: string;
}

export interface LiveSession {
	id: string;
	space_id: string;
	subject_id: string;
	teacher_id: string;
	teacher_name: string;
	title: string;
	description: string;
	scheduled_at: string;
	started_at: string | null;
	ended_at: string | null;
	status: 'scheduled' | 'live' | 'ended' | 'cancelled';
	chat_enabled: boolean;
	slow_mode_seconds: number;
	replay_lesson_id: string | null;
	peak_viewers: number;
	subject_name?: string;
}

export interface LiveJoin {
	live: LiveSession;
	playback_url: string | null;
	replay_lesson_id: string | null;
	can_moderate: boolean;
	ingest: { url: string | null; key: string | null; provider: string } | null;
	muted_until: string | null;
	server_now: string;
}

export interface LiveMessage {
	id: number;
	live_id: string;
	user_id: string;
	author_name: string;
	author_role: Role;
	body: string;
	is_pinned: boolean;
	deleted_at: string | null;
	created_at: string;
}

export interface ConversationItem {
	id: string;
	student_id: string;
	teacher_id: string;
	title: string;
	photo: string | null;
	last_message_at: string | null;
	read_only: boolean;
	last_message: string | null;
	unread: number;
}

export interface ChatMessage {
	id: number;
	conversation_id: string;
	sender_id: string;
	body: string;
	image_path: string | null;
	was_filtered: boolean;
	created_at: string;
}

export interface GameProfile {
	user_id: string;
	nickname: string;
	avatar_key: string;
	total_points: number;
	matches_played: number;
	matches_won: number;
}

export interface GamePlayer {
	id: string;
	nickname: string;
	avatar_key: string;
	is_ghost: boolean;
	is_me: boolean;
	score: number;
	correct: number;
}

export interface GameState {
	match: {
		id: string;
		game_type: GameType;
		status: 'waiting' | 'active' | 'finished' | 'abandoned';
		rounds: number;
		round_seconds: number;
		is_ghost: boolean;
		started_at: string;
		ended_at: string | null;
	};
	server_now: string;
	me: string;
	players: GamePlayer[];
	round: {
		idx: number;
		starts_at: string;
		ends_at: string;
		payload: {
			prompt: string;
			options: (string | number)[];
			sequence?: (string | number)[];
			reveal_ms?: number;
		} | null;
		my_answer: { answer: unknown; is_correct: boolean; points: number } | null;
	} | null;
	previous: { idx: number; answer: { value: unknown; explanation?: string } } | null;
	next_starts_at: string | null;
}

export interface BankItem {
	id: string;
	exam_type: 'BAC' | 'BEM';
	year: number;
	session: 'normal' | 'rattrapage' | 'blanc';
	subject_id: string;
	subject_name: string;
	stream: string;
	title: string;
	downloadable: boolean;
	has_statement: boolean;
	has_solution: boolean;
	has_video: boolean;
	tags: string[];
}

export interface NotificationRow {
	id: number;
	type: string;
	title: string;
	body: string;
	data: { route?: string } & Record<string, unknown>;
	read_at: string | null;
	created_at: string;
}

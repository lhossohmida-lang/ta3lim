import type { QuizQuestion, QuizResult } from '../services/types';

export type PracticeKey = Record<
	string,
	{ correct: string[]; explanation: string; points: number; multi_correct: boolean }
>;

/**
 * Local grading for OFFLINE PRACTICE only (teacher enabled `practice_offline`).
 * Mirrors public.quiz_submit(): single = exact match; multi = points × max(0, (good − bad) / |correct|).
 * The official score is always the server's, computed when the queued attempt is synced.
 */
export function gradeLocally(
	questions: QuizQuestion[],
	key: PracticeKey,
	answers: Record<string, string[]>
): QuizResult {
	let score = 0;
	let max = 0;
	const results = questions.map((q) => {
		const k = key[q.id] ?? {
			correct: [],
			explanation: '',
			points: q.points,
			multi_correct: q.multi_correct
		};
		const chosen = [...new Set(answers[q.id] ?? [])].filter((id) =>
			q.options.some((o) => o.id === id)
		);
		const good = chosen.filter((c) => k.correct.includes(c)).length;
		const bad = chosen.length - good;
		const points = Number(k.points);
		let s: number;
		if (k.multi_correct)
			s = k.correct.length === 0 ? 0 : points * Math.max(0, (good - bad) / k.correct.length);
		else s = good === 1 && bad === 0 ? points : 0;
		score += s;
		max += points;
		return {
			question_id: q.id,
			chosen,
			correct: k.correct,
			score: Math.round(s * 100) / 100,
			points,
			is_correct: s === points,
			explanation: k.explanation
		};
	});
	return {
		attempt_id: 'local',
		score: Math.round(score * 100) / 100,
		max_score: max,
		is_late: false,
		is_practice: true,
		results
	};
}

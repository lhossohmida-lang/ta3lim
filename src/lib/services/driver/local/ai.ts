/**
 * Deterministic stand-in for the AI assistant when no OpenRouter key is configured.
 * It answers from the same role-scoped `ai_context()` data the real Edge Function sends to the model.
 */
type Ctx = Record<string, unknown>;

interface LessonRow {
	title: string;
	type: string;
	subject: string;
	watch_seconds: number;
	viewers: number;
	quiz_avg_pct: number | null;
	submissions: number;
	is_published: boolean;
}
interface LateRow {
	student_name: string;
	lesson_title: string;
	subject_name: string;
	hours_late: number;
}

const mins = (s: number) => Math.round((Number(s) || 0) / 60);

export function localAi(question: string, ctx: Ctx): string {
	const q = question.replace(/[أإآ]/g, 'ا');
	const lessons = (ctx.lessons as LessonRow[]) ?? [];
	const late = (ctx.late_students as LateRow[]) ?? [];
	const queue = (ctx.grading_queue as unknown[]) ?? [];
	const platform = ctx.platform as Record<string, Record<string, number>> | null;
	const lines: string[] = [];

	if (/متاخر|تاخر|late/i.test(q)) {
		if (!late.length) return 'لا يوجد تلاميذ متأخرون حالياً في نطاق صلاحياتك.';
		lines.push(`يوجد ${late.length} حالة تأخر:`);
		for (const l of late.slice(0, 10))
			lines.push(
				`• ${l.student_name} — «${l.lesson_title}» (${l.subject_name})، متأخر ${l.hours_late} ساعة`
			);
		if (late.length > 10)
			lines.push(`… و${late.length - 10} حالات أخرى (القائمة الكاملة في صفحة «المتأخرون»).`);
		return lines.join('\n');
	}
	if (/تصحيح|امتحان|ورق/i.test(q)) {
		return (
			`ينتظر ${queue.length} تسليم التصحيح.` +
			(queue.length ? ' افتح «التصحيح» للبدء بالأقدم.' : '')
		);
	}
	if (/مشاهد|شاهد|view|فيديو/i.test(q)) {
		const sorted = [...lessons].sort((a, b) => b.watch_seconds - a.watch_seconds);
		const least = /اقل|ضعيف/.test(q);
		const list = least ? sorted.filter((l) => l.is_published).reverse() : sorted;
		lines.push(least ? 'الدروس الأقل مشاهدة:' : 'الدروس الأكثر مشاهدة:');
		for (const l of list.slice(0, 5))
			lines.push(
				`• «${l.title}» (${l.subject}) — ${mins(l.watch_seconds)} دقيقة مشاهدة، ${l.viewers} مشاهد`
			);
		return list.length ? lines.join('\n') : 'لا توجد بيانات مشاهدة بعد.';
	}
	if (/نتيج|معدل|qcm|اختبار/i.test(q)) {
		const quizzes = lessons.filter((l) => l.quiz_avg_pct !== null);
		if (!quizzes.length) return 'لا توجد محاولات اختبارات محتسبة بعد.';
		lines.push('متوسط النتائج في الاختبارات:');
		for (const l of quizzes
			.sort((a, b) => (a.quiz_avg_pct ?? 0) - (b.quiz_avg_pct ?? 0))
			.slice(0, 6))
			lines.push(`• «${l.title}»: ${l.quiz_avg_pct}%`);
		return lines.join('\n');
	}
	if (platform && /دخل|مال|اشتراك|دفع|revenue/i.test(q)) {
		return [
			`الاشتراكات النشطة: ${platform.subscriptions?.active ?? 0}`,
			`تنتهي خلال 30 يوماً: ${platform.subscriptions?.expiring_30d ?? 0}`,
			`الدفعات المعلقة: ${platform.payments?.pending ?? 0}`,
			`دخل هذا الشهر: ${platform.revenue?.month ?? 0} دج — هذه السنة: ${platform.revenue?.year ?? 0} دج`
		].join('\n');
	}
	const totalWatch = lessons.reduce((s, l) => s + (Number(l.watch_seconds) || 0), 0);
	lines.push('ملخص سريع من بيانات المنصة:');
	lines.push(`• عدد الدروس في نطاقك: ${lessons.length}`);
	lines.push(`• إجمالي وقت المشاهدة: ${mins(totalWatch)} دقيقة`);
	lines.push(`• حالات التأخر: ${late.length}`);
	lines.push(`• تسليمات تنتظر التصحيح: ${queue.length}`);
	if (platform)
		lines.push(
			`• الاشتراكات النشطة: ${platform.subscriptions?.active ?? 0}، الدفعات المعلقة: ${platform.payments?.pending ?? 0}`
		);
	lines.push('اسألني مثلاً عن «المتأخرين» أو «أكثر الدروس مشاهدة» أو «نتائج الاختبارات».');
	return lines.join('\n');
}

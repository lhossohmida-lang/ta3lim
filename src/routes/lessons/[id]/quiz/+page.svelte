<script lang="ts">
	import { page } from '$app/state';
	import { CircleCheck, CircleX, WifiOff } from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import ProgressBar from '#lib/components/ui/ProgressBar.svelte';
	import MediaImage from '#lib/components/ui/MediaImage.svelte';
	import { t, fmtDateTime } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { query } from '#lib/stores/query.svelte.ts';
	import { toasts } from '#lib/stores/toasts.svelte.ts';
	import { connectivity } from '#lib/stores/connectivity.svelte.ts';
	import { cached } from '#lib/offline/cache.ts';
	import { enqueue } from '#lib/offline/outbox.ts';
	import { offlineDb } from '#lib/offline/db.ts';
	import { gradeLocally } from '#lib/domain/quiz.ts';
	import type { QuizResult } from '#lib/services/types.ts';

	const id = $derived(page.params.id ?? '');
	const quiz = query(() => cached(`quiz:${id}`, () => api.quizStart(id)));
	const key = query(async () => {
		const q = await cached(`quiz:${id}`, () => api.quizStart(id));
		return q.lesson.practice_offline
			? cached(`quizkey:${id}`, () => api.quizPracticeKey(id))
			: null;
	});

	const storageKey = $derived(`ta3lim.quiz.${id}`);
	let answers = $state<Record<string, string[]>>({});
	let clientId = $state('');
	let startedAt = $state('');
	let result = $state<QuizResult | null>(null);
	let queued = $state(false);
	let busy = $state(false);

	$effect(() => {
		// resume an unfinished attempt after a reload / app restart
		const saved = sessionStorage.getItem(storageKey);
		if (saved) {
			const s = JSON.parse(saved) as {
				answers: Record<string, string[]>;
				clientId: string;
				startedAt: string;
			};
			answers = s.answers;
			clientId = s.clientId;
			startedAt = s.startedAt;
		} else {
			clientId = crypto.randomUUID();
			startedAt = new Date().toISOString();
		}
	});

	function persist() {
		sessionStorage.setItem(storageKey, JSON.stringify({ answers, clientId, startedAt }));
	}

	function choose(qid: string, oid: string, multi: boolean) {
		const cur = answers[qid] ?? [];
		answers = {
			...answers,
			[qid]: multi ? (cur.includes(oid) ? cur.filter((x) => x !== oid) : [...cur, oid]) : [oid]
		};
		persist();
	}

	const answeredCount = $derived(Object.values(answers).filter((a) => a.length).length);

	async function submit() {
		if (!quiz.data || !confirm(t('quiz.confirmSubmit'))) return;
		busy = true;
		// a plain copy: IndexedDB cannot store a $state proxy (DataCloneError broke offline submits)
		const payload = { lessonId: id, answers: $state.snapshot(answers), clientId, startedAt };
		try {
			if (!connectivity.online) throw Object.assign(new Error('offline'), { code: 'NETWORK' });
			result = await api.quizSubmit(id, answers, clientId, startedAt);
			sessionStorage.removeItem(storageKey);
		} catch (e) {
			if ((e as { code?: string }).code === 'NETWORK') {
				await enqueue('quiz_submit', `quiz:${clientId}`, payload);
				queued = true;
				sessionStorage.removeItem(storageKey);
				if (key.data) result = gradeLocally(quiz.data.questions, key.data, answers);
			} else toasts.error(e);
		} finally {
			busy = false;
		}
	}

	// Once the outbox has sent a queued attempt, show the server's grade instead of the
	// "will be sent" notice (the outbox stores it in quizResults under the attempt's clientId).
	$effect(() => {
		if (!queued || !connectivity.online || connectivity.pending > 0) return;
		const attempt = clientId;
		void offlineDb.quizResults.get(attempt).then((rec) => {
			if (rec && queued && attempt === clientId) {
				result = rec.result as QuizResult; // stored by the outbox from api.quizSubmit
				queued = false;
			}
		});
	});

	function restart() {
		result = null;
		queued = false;
		answers = {};
		clientId = crypto.randomUUID();
		startedAt = new Date().toISOString();
		void quiz.reload();
	}

	const resultFor = (qid: string) => result?.results.find((r) => r.question_id === qid);
</script>

<div class="page narrow student-quiz-page">
	{#if quiz.loading && !quiz.data}
		<Skeleton h={40} w="60%" />
		<Skeleton h={180} count={3} r="var(--r-md)" />
	{:else if quiz.error && !quiz.data}
		<ErrorState error={quiz.error} onretry={quiz.reload} />
	{:else if quiz.data}
		{@const q = quiz.data}
		<PageHeader title={q.lesson.title} back="/lessons/{id}" large={false} />
		<div class="row wrap">
			{#if q.lesson.due_at}<span class="footnote muted">
					{t('deadline.dueAt')}: {fmtDateTime(q.lesson.due_at)}
				</span>{/if}
			{#if q.attempts > 0}<Badge>{t('quiz.practice')}</Badge>{/if}
			{#if q.state === 'late'}<Badge tone="late">{t('deadline.late')}</Badge>{/if}
		</div>

		{#if result || queued}
			<!-- queued offline without a practice key: no local score, but the student must still see that the answers are saved -->
			<Card tone={queued ? 'muted' : 'brand'} pad="lg">
				<div class="score" role="status">
					{#if queued}<WifiOff size={24} />
						<p>{t('quiz.queuedOffline')}</p>{/if}
					{#if result}
						<span class="big num">{result.score} / {result.max_score}</span>
						<span class="muted">{t('quiz.score')}</span>
						{#if result.is_practice}<Badge>{t('quiz.practice')}</Badge>{/if}
						{#if result.is_late}<Badge tone="late">{t('quiz.late')}</Badge>{/if}
					{/if}
				</div>
			</Card>
		{:else if !q.questions.length}
			<Card tone="muted"><p class="muted">{t('common.empty')}</p></Card>
		{:else}
			<ProgressBar
				value={(answeredCount / q.questions.length) * 100}
				label={t('quiz.answeredProgress')}
			/>
		{/if}

		{#each q.questions as question, i (question.id)}
			{@const r = resultFor(question.id)}
			<Card pad="lg">
				<fieldset class="q" disabled={!!result || queued}>
					<legend>
						<span class="qn footnote muted">
							{t('quiz.question')}
							{i + 1} · {question.points}
							{t('games.points')}
						</span>
						<span class="prompt">{question.prompt}</span>
						<span class="footnote faint">
							{question.multi_correct ? t('quiz.multi') : t('quiz.single')}
						</span>
					</legend>
					{#if question.image_path}<MediaImage
							bucket="lesson-content"
							path={question.image_path}
							class="q-img"
						/>{/if}
					<div class="opts">
						{#each question.options as o (o.id)}
							{@const chosen = (answers[question.id] ?? []).includes(o.id)}
							{@const correct = r?.correct.includes(o.id)}
							<label
								class="opt"
								class:chosen
								class:correct={r && correct}
								class:wrong={r && chosen && !correct}
							>
								<input
									type={question.multi_correct ? 'checkbox' : 'radio'}
									name={question.id}
									checked={chosen}
									onchange={() => choose(question.id, o.id, question.multi_correct)}
								/>
								<span class="label">{o.label}</span>
								{#if r && correct}<CircleCheck size={18} />{:else if r && chosen}<CircleX
										size={18}
									/>{/if}
							</label>
						{/each}
					</div>
					{#if r}
						<div class="expl">
							<Badge tone={r.is_correct ? 'done' : r.score > 0 ? 'soon' : 'late'}>
								{r.is_correct
									? t('quiz.correct')
									: r.score > 0
										? t('quiz.partial')
										: t('quiz.wrong')} · {r.score}/{r.points}
							</Badge>
							{#if r.explanation}<p>
									<strong>{t('quiz.explanation')}:</strong>
									{r.explanation}
								</p>{/if}
						</div>
					{/if}
				</fieldset>
			</Card>
		{/each}

		{#if q.questions.length}
			{#if result || queued}
				<div class="row wrap">
					<Button variant="secondary" onclick={restart}>{t('quiz.retry')}</Button>
					<Button variant="ghost" href="/lessons/{id}">{t('common.back')}</Button>
				</div>
			{:else}
				<Button size="lg" block loading={busy} disabled={answeredCount === 0} onclick={submit}>
					{t('quiz.submit')} ({answeredCount}/{q.questions.length})
				</Button>
			{/if}
		{/if}
	{/if}
</div>

<style>
	.score {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--s-2);
		text-align: center;
	}
	.big {
		font: var(--t-display);
		color: var(--c-brand);
	}
	.page.student-quiz-page :global(.bar) {
		position: sticky;
		inset-block-start: var(--s-2);
		z-index: 2;
		padding: var(--s-2) var(--s-3);
		border: 1px solid var(--c-border);
		border-radius: var(--r-md);
		background: color-mix(in srgb, var(--c-surface) 92%, transparent);
		backdrop-filter: blur(12px);
	}
	.q {
		border: 0;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: var(--s-3);
		min-inline-size: 0;
	}
	legend {
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 0;
		margin-block-end: var(--s-2);
	}
	.prompt {
		font: var(--t-title-3);
	}
	.q :global(.q-img) {
		max-block-size: 260px;
		border-radius: var(--r-sm);
	}
	.opts {
		display: flex;
		flex-direction: column;
		gap: var(--s-2);
	}
	.opt {
		display: flex;
		align-items: center;
		gap: var(--s-3);
		min-block-size: 52px;
		padding: var(--s-2) var(--s-4);
		border: 1px solid var(--c-border);
		border-radius: var(--r-md);
		cursor: pointer;
		transition:
			border-color var(--d-fast),
			background var(--d-fast);
	}
	.opt:hover:not(.chosen, .correct, .wrong) {
		border-color: var(--c-brand);
		background: var(--c-brand-soft);
	}
	.opt:has(input:focus-visible) {
		outline: 3px solid var(--c-focus);
		outline-offset: 2px;
	}
	.opt input {
		inline-size: 20px;
		block-size: 20px;
		accent-color: var(--c-brand);
	}
	.label {
		flex: 1;
	}
	.opt.chosen {
		border-color: var(--c-brand);
		background: var(--c-brand-soft);
	}
	.opt.correct {
		border-color: var(--c-success);
		background: var(--c-success-soft);
		color: var(--c-success);
	}
	.opt.wrong {
		border-color: var(--c-danger);
		background: var(--c-danger-soft);
		color: var(--c-danger);
	}
	.expl {
		display: flex;
		flex-direction: column;
		gap: var(--s-2);
		padding: var(--s-3);
		border-radius: var(--r-md);
		background: var(--c-surface-2);
	}
	@media (prefers-reduced-motion: reduce) {
		.opt {
			transition: none;
		}
	}
</style>

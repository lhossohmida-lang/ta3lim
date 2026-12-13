<script lang="ts">
	import { Sparkles } from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import ProgressBar from '#lib/components/ui/ProgressBar.svelte';
	import LiveCircles from '#lib/components/LiveCircles.svelte';
	import SubjectCard from '#lib/components/SubjectCard.svelte';
	import LessonIcon from '#lib/components/LessonIcon.svelte';
	import DeadlineBadge from '#lib/components/DeadlineBadge.svelte';
	import ProgressRing from '#lib/components/ui/ProgressRing.svelte';
	import { t, fmtDateTime } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { query } from '#lib/stores/query.svelte.ts';
	import { session } from '#lib/stores/session.svelte.ts';
	import { cached } from '#lib/offline/cache.ts';
	import { daysUntil } from '#lib/domain/time.ts';

	const home = query(() => cached('home', () => api.home()), {
		watch: [{ table: 'live_sessions' }],
		poll: 120_000
	});
	const recs = query(() => cached('recs', () => api.recommendations()));

	const firstName = $derived((session.me?.full_name ?? '').split(' ')[0]);
	const countdown = $derived.by(() => {
		const d = home.data?.exam_dates;
		const level = session.me?.level ?? '';
		const target = level === '4AM' ? d?.BEM : d?.BAC;
		const days = target ? daysUntil(target) : null;
		return days !== null && days >= 0 ? { days, exam: level === '4AM' ? 'BEM' : 'BAC' } : null;
	});
	const progress = $derived.by(() => {
		const subjects = home.data?.subjects ?? [];
		const completed = subjects.reduce((n, subject) => n + subject.completed, 0);
		const lessons = subjects.reduce((n, subject) => n + subject.lessons, 0);
		return { completed, lessons, percent: lessons ? Math.round((completed / lessons) * 100) : 0 };
	});
</script>

<div class="page student-home">
	<PageHeader
		title="{t('home.greeting')}{firstName ? `${t('common.comma')}${firstName}` : ''}"
		subtitle={t('app.tagline')}
	/>

	{#if home.loading && !home.data}
		<div class="row"><Skeleton h={64} w={64} r="50%" count={4} /></div>
		<div class="grid" style:--min="180px"><Skeleton h={150} r="var(--r-md)" count={6} /></div>
	{:else if home.error && !home.data}
		<ErrorState error={home.error} onretry={home.reload} />
	{:else if home.data}
		{@const h = home.data}
		<div class="student-hero">
			<Card class="progress-card" pad="lg">
				<div class="progress-content">
					<div class="stack">
						<span class="eyebrow">{t('home.progressTitle')}</span>
						<p class="progress-count num">
							{progress.completed} / {progress.lessons}
							{t('home.lessonsCount')}
						</p>
						<ProgressBar value={progress.percent} label={t('common.progress')} />
					</div>
					<ProgressRing value={progress.percent} label={t('common.progress')} />
				</div>
			</Card>
			{#if countdown}
				<Card href="/bank" class="exam-card" pad="lg">
					<span class="eyebrow">{t('home.examCountdown')} {countdown.exam}</span>
					<span class="num days">{countdown.days}</span>
					<span class="footnote muted">{t('nav.bank')}</span>
				</Card>
			{/if}
		</div>
		<LiveCircles lives={h.lives} />

		{#if !session.subscribed}
			<Card tone="brand">
				<div class="row">
					<Sparkles size={22} />
					<p class="spacer">{t('home.freeBanner')}</p>
					<Button size="sm" href="/subscription">{t('common.subscribe')}</Button>
				</div>
			</Card>
		{/if}

		{#if h.deadlines.length}
			<section class="stack">
				<div class="section-head">
					<h2>{t('home.deadlines')}</h2>
					<a href="/deadlines" class="footnote touch">{t('common.seeAll')}</a>
				</div>
				<Card pad="none">
					{#each h.deadlines.slice(0, 4) as d (d.id)}
						<a class="dl" href="/lessons/{d.id}">
							<LessonIcon type={d.type} />
							<span class="spacer">
								<strong>{d.title}</strong>
								<span class="footnote muted">
									{d.subject_name} · {t('deadline.dueAt')}: {fmtDateTime(d.due_at)}
								</span>
							</span>
							<DeadlineBadge state={d.state} />
						</a>
					{/each}
				</Card>
			</section>
		{/if}

		{#if h.continue.length}
			<section class="stack">
				<h2>{t('home.continue')}</h2>
				<div class="hscroll">
					{#each h.continue as c (c.id)}
						<Card href="/lessons/{c.id}" class="cont">
							<div class="stack">
								<LessonIcon type={c.type} />
								<strong class="clamp">{c.title}</strong>
								<span class="footnote muted">{c.subject_name}</span>
								<ProgressBar value={c.percent} label={t('common.progress')} />
							</div>
						</Card>
					{/each}
				</div>
			</section>
		{/if}

		<section class="stack">
			<h2>{t('home.yourSubjects')}</h2>
			{#if h.subjects.length}
				<div class="grid" style:--min="170px">
					{#each h.subjects as s (s.id)}<SubjectCard subject={s} />{/each}
				</div>
			{:else}
				<EmptyState title={t('home.noSubjects')} />
			{/if}
		</section>

		{#if recs.data?.length}
			<section class="stack">
				<h2>{t('home.recommendations')}</h2>
				<Card pad="none">
					{#each recs.data.slice(0, 6) as r (r.id)}
						<a class="dl" href="/lessons/{r.id}">
							<LessonIcon type={r.type} />
							<span class="spacer">
								<strong>{r.title}</strong>
								<span class="footnote muted">{r.subject_name}</span>
							</span>
						</a>
					{/each}
				</Card>
			</section>
		{/if}
	{/if}
</div>

<style>
	.student-hero {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 190px;
		gap: var(--s-4);
	}
	:global(.progress-card) {
		background: linear-gradient(125deg, var(--c-brand-soft), var(--c-surface)) !important;
	}
	.progress-content {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--s-5);
	}
	.eyebrow {
		font: var(--t-caption);
		font-weight: 600;
		color: var(--c-brand);
	}
	.progress-count {
		font: var(--t-title-3);
		font-weight: 600;
	}
	:global(.exam-card) {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		justify-content: center;
		gap: var(--s-1);
		background: linear-gradient(145deg, var(--c-accent-soft), var(--c-surface)) !important;
	}
	.days {
		font: var(--t-display);
		color: var(--c-accent-text);
	}
	.dl {
		display: flex;
		align-items: center;
		gap: var(--s-3);
		padding: var(--s-3) var(--s-4);
		color: inherit;
		border-block-end: 1px solid var(--c-border);
	}
	.dl:last-child {
		border-block-end: 0;
	}
	.dl:hover {
		background: var(--c-surface-2);
	}
	.dl .spacer {
		display: flex;
		flex-direction: column;
		min-inline-size: 0;
	}
	.hscroll {
		display: grid;
		grid-auto-flow: column;
		grid-auto-columns: minmax(200px, 240px);
		gap: var(--s-3);
		overflow-x: auto;
		padding-block-end: var(--s-2);
		scrollbar-width: thin;
	}
	.clamp {
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	@media (max-width: 680px) {
		.student-hero {
			grid-template-columns: 1fr;
		}
		.progress-content {
			gap: var(--s-3);
		}
		:global(.exam-card) {
			min-block-size: 120px;
		}
	}
</style>

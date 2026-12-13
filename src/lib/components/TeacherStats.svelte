<script lang="ts">
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import StatTile from '#lib/components/ui/StatTile.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import LessonIcon from '#lib/components/LessonIcon.svelte';
	import { t, fmtNumber } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { query } from '#lib/stores/query.svelte.ts';

	let { teacher, adminView = false }: { teacher?: string; adminView?: boolean } = $props();
	const s = query(() => api.teacherStats(teacher));
	type Stats = {
		videos: { count: number; seconds: number };
		lessons: number;
		watch_seconds_30d: number;
		viewers_30d: number;
		completion_rate: number | null;
		live_seconds: number;
		lives: number;
		grading_hours_avg: number | null;
		pending_grading: number;
		top_lessons: {
			id: string;
			title: string;
			type: string;
			watch_seconds: number;
			viewers: number;
			completion_rate: number | null;
		}[];
	};
	const d = $derived(s.data as unknown as Stats | undefined);
	const h = (sec: number) => fmtNumber(Math.round((Number(sec) / 3600) * 10) / 10);
</script>

<div class="page">
	<PageHeader
		title={adminView ? t('admin.teacherPerformance') : t('teacher.stats')}
		back={adminView ? '/admin/teachers' : '/teacher'}
	/>
	{#if s.loading && !s.data}
		<div class="grid" style:--min="170px"><Skeleton h={96} count={6} r="var(--r-md)" /></div>
	{:else if s.error}
		<ErrorState error={s.error} onretry={s.reload} />
	{:else if d}
		<div class="grid" style:--min="170px">
			<StatTile
				label={t('admin.videos')}
				value={fmtNumber(d.videos.count)}
				hint="{h(d.videos.seconds)} {t('common.hours')}"
			/>
			<StatTile
				label={t('teacher.watchTime')}
				value="{h(d.watch_seconds_30d)} {t('common.hours')}"
				hint="30 {t('common.days')}"
			/>
			<StatTile
				label={t('teacher.viewers')}
				value={fmtNumber(d.viewers_30d)}
				hint="30 {t('common.days')}"
			/>
			<StatTile label={t('teacher.completion')} value="{d.completion_rate ?? 0}%" tone="brand" />
			<StatTile
				label={t('teacher.liveHours')}
				value={h(d.live_seconds)}
				hint="{d.lives} {t('live.title')}"
			/>
			<StatTile
				label={t('teacher.gradingSpeed')}
				value="{d.grading_hours_avg ?? '—'} {t('common.hours')}"
				hint="{d.pending_grading} {t('teacher.queue')}"
				tone={d.pending_grading ? 'warning' : 'default'}
			/>
		</div>
		<section class="stack">
			<h2>{t('teacher.topLessons')}</h2>
			<Card pad="none">
				{#each d.top_lessons as l (l.id)}
					<a class="row line" href="/lessons/{l.id}">
						<LessonIcon type={l.type} />
						<span class="spacer">{l.title}</span>
						<span class="footnote muted num">
							{h(l.watch_seconds)}
							{t('common.hours')} · {l.viewers} · {l.completion_rate ?? 0}%
						</span>
					</a>
				{/each}
			</Card>
		</section>
	{/if}
</div>

<style>
	.line {
		padding: var(--s-3) var(--s-4);
		border-block-end: 1px solid var(--c-border);
		color: inherit;
	}
	.line:last-child {
		border-block-end: 0;
	}
</style>

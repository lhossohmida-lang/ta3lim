<script lang="ts">
	import {
		ClipboardCheck,
		Radio,
		ChartColumn,
		Bot,
		Trash2,
		CircleAlert,
		UserRound,
		CalendarPlus,
		Users,
		BookOpen,
		Activity,
		Plus
	} from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import StatTile from '#lib/components/ui/StatTile.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import SubjectIcon from '#lib/components/ui/SubjectIcon.svelte';
	import ListRow from '#lib/components/ui/ListRow.svelte';
	import { t, fmtDateTime, fmtRelative, fmtNumber } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { query } from '#lib/stores/query.svelte.ts';

	const dash = query(() => api.teacherDashboard(), {
		watch: [{ table: 'live_sessions' }],
		poll: 120_000
	});
	const maxDailyWatch = $derived(
		Math.max(1, ...(dash.data?.weekly_watch ?? []).map((day) => Number(day.seconds)))
	);
</script>

<div class="page teacher-dashboard">
	<PageHeader title={t('teacher.dashboard')} subtitle={dash.data?.profile?.display_name} />
	{#if dash.loading && !dash.data}
		<div class="grid" style:--min="160px"><Skeleton h={96} count={4} r="var(--r-md)" /></div>
	{:else if dash.error}
		<ErrorState error={dash.error} onretry={dash.reload} />
	{:else if dash.data}
		{@const d = dash.data}
		<div class="grid teacher-kpis" style:--min="160px">
			<StatTile
				label={t('teacher.queue')}
				value={d.pending_grading}
				tone={d.pending_grading ? 'warning' : 'default'}
				href="/teacher/grading"
			>
				{#snippet icon()}<ClipboardCheck size={16} />{/snippet}
			</StatTile>
			<StatTile
				label={t('teacher.late')}
				value={d.late_count}
				tone={d.late_count ? 'danger' : 'default'}
				href="/teacher/late"
			>
				{#snippet icon()}<CircleAlert size={16} />{/snippet}
			</StatTile>
			<StatTile label={t('live.upcoming')} value={d.upcoming_lives.length} href="/teacher/live">
				{#snippet icon()}<Radio size={16} />{/snippet}
			</StatTile>
			<StatTile
				label={t('teacher.activeStudents30d')}
				value={fmtNumber(d.active_students_30d)}
				href="/teacher/stats"
			>
				{#snippet icon()}<Users size={16} />{/snippet}
			</StatTile>
			<StatTile
				label={t('teacher.publishedLessons')}
				value={fmtNumber(d.published_lessons)}
				href="/teacher/stats"
			>
				{#snippet icon()}<BookOpen size={16} />{/snippet}
			</StatTile>
			<StatTile label={t('teacher.trash')} value={d.trash.length} href="/teacher/trash">
				{#snippet icon()}<Trash2 size={16} />{/snippet}
			</StatTile>
		</div>

		<section class="stack teacher-spaces-section">
			<h2>{t('teacher.mySpaces')}</h2>
			{#if !d.spaces.length}
				<EmptyState title={t('common.empty')} body={t('admin.assignTeacher')} />
			{:else}
				<div class="grid teacher-spaces" style:--min="240px">
					{#each d.spaces as s (s.id)}
						<Card href="/teacher/spaces/{s.id}" pad="lg">
							<div class="stack">
								<div class="row">
									<span class="ic"><SubjectIcon name={s.subject_icon} /></span><strong
										class="spacer"
									>
										{s.subject_name}
									</strong>{#if s.is_hidden}<Badge>{t('common.hidden')}</Badge>{/if}
								</div>
								<span class="footnote muted">{s.title}</span>
								<span class="footnote muted num">
									{s.chapters}
									{t('teacher.chapters')} · {s.lessons}
									{t('home.lessonsCount')}
								</span>
							</div>
						</Card>
					{/each}
				</div>
			{/if}
		</section>

		<div class="grid teacher-insights" style:--min="280px">
			<Card pad="lg">
				<div class="row">
					<h2 class="spacer">{t('teacher.weeklyWatch')}</h2>
					<Activity size={18} aria-hidden="true" />
				</div>
				{#if !d.weekly_watch.length}
					<EmptyState title={t('common.empty')} />
				{:else}
					<div class="watch-chart" role="list" aria-label={t('teacher.weeklyWatch')}>
						{#each d.weekly_watch as day (day.day)}
							<div
								class="watch-day"
								role="listitem"
								title="{fmtNumber(day.viewers)} {t('teacher.viewers')} · {fmtNumber(
									Math.round(day.seconds / 60)
								)} {t('teacher.minutesWatched')}"
							>
								<span
									class="watch-bar"
									style:block-size="{Math.max(5, (day.seconds / maxDailyWatch) * 100)}%"
								></span>
								<span class="caption num">{day.day.slice(5)}</span>
							</div>
						{/each}
					</div>
					<div class="watch-summary footnote muted">
						{fmtNumber(
							d.weekly_watch.reduce((total, day) => total + Math.round(day.seconds / 60), 0)
						)}
						{t('teacher.minutesWatched')}
					</div>
				{/if}
			</Card>
			<Card pad="none">
				<h2 class="activity-heading">{t('teacher.recentActivity')}</h2>
				{#each d.recent_activity as item, index (`${item.kind}-${item.href}-${index}`)}
					<ListRow
						href={item.href}
						title={item.title}
						subtitle="{item.kind === 'lesson'
							? t('teacher.lessonCreated')
							: t('teacher.submissionReceived')} · {fmtRelative(item.occurred_at)}"
					>
						{#snippet leading()}<Activity size={18} />{/snippet}
					</ListRow>
				{:else}
					<div class="activity-empty"><EmptyState title={t('common.empty')} /></div>
				{/each}
			</Card>
		</div>

		{#if d.upcoming_lives.length}
			<section class="stack teacher-live-section">
				<h2>{t('live.upcoming')}</h2>
				<Card pad="none">
					{#each d.upcoming_lives as l (l.id)}
						<ListRow href="/live/{l.id}" title={l.title} subtitle={fmtDateTime(l.scheduled_at)}>
							{#snippet leading()}<Radio size={20} />{/snippet}
							{#snippet trailing()}{#if l.status === 'live'}<Badge tone="live">
										{t('live.now')}
									</Badge>{/if}{/snippet}
						</ListRow>
					{/each}
				</Card>
			</section>
		{/if}

		<Card pad="none" class="teacher-actions">
			{#if d.spaces.length}
				<ListRow href="/teacher/spaces/{d.spaces[0].id}" title={t('teacher.addLesson')}>
					{#snippet leading()}<Plus size={20} />{/snippet}
				</ListRow>
			{/if}
			<ListRow href="/teacher/live" title={t('live.schedule')}>
				{#snippet leading()}<CalendarPlus size={20} />{/snippet}
			</ListRow>
			<ListRow href="/teacher/stats" title={t('teacher.stats')}>
				{#snippet leading()}<ChartColumn size={20} />{/snippet}
			</ListRow>
			<ListRow href="/teacher/ai" title={t('ai.title')}>
				{#snippet leading()}<Bot size={20} />{/snippet}
			</ListRow>
			<ListRow href="/teacher/profile" title={t('teacher.editProfile')}>
				{#snippet leading()}<UserRound size={20} />{/snippet}
			</ListRow>
		</Card>
	{/if}
</div>

<style>
	.ic {
		display: grid;
		place-items: center;
		inline-size: 40px;
		block-size: 40px;
		border-radius: 12px;
		background: var(--c-brand-soft);
		color: var(--c-brand);
	}
	:global(:root[data-role='teacher'] .teacher-dashboard .tile .label) {
		flex-wrap: wrap;
	}
	.watch-chart {
		display: flex;
		align-items: flex-end;
		gap: var(--s-2);
		block-size: 152px;
		margin-block-start: var(--s-4);
	}
	.watch-day {
		flex: 1;
		min-inline-size: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		gap: var(--s-1);
		block-size: 100%;
	}
	.watch-bar {
		inline-size: min(100%, 32px);
		min-block-size: 4px;
		border-radius: 8px 8px 3px 3px;
		background: linear-gradient(180deg, var(--c-accent), var(--c-brand));
	}
	.watch-summary {
		margin-block-start: var(--s-3);
	}
	.activity-heading {
		margin: var(--s-4) var(--s-4) var(--s-2);
	}
	.activity-empty {
		padding: var(--s-4);
	}
	@media (min-width: 900px) {
		.teacher-insights {
			grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
		}
	}
</style>

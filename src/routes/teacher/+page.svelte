<script lang="ts">
	import {
		ClipboardCheck,
		Radio,
		ChartColumn,
		Bot,
		Trash2,
		CircleAlert,
		UserRound,
		CalendarPlus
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
	import { t, fmtDateTime } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { query } from '#lib/stores/query.svelte.ts';

	const dash = query(() => api.teacherDashboard(), { watch: [{ table: 'live_sessions' }] });
</script>

<div class="page">
	<PageHeader title={t('teacher.dashboard')} subtitle={dash.data?.profile?.display_name} />
	{#if dash.loading && !dash.data}
		<div class="grid" style:--min="160px"><Skeleton h={96} count={4} r="var(--r-md)" /></div>
	{:else if dash.error}
		<ErrorState error={dash.error} onretry={dash.reload} />
	{:else if dash.data}
		{@const d = dash.data}
		<div class="grid" style:--min="160px">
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
			<StatTile label={t('teacher.trash')} value={d.trash.length} href="/teacher/trash">
				{#snippet icon()}<Trash2 size={16} />{/snippet}
			</StatTile>
		</div>

		<section class="stack">
			<h2>{t('teacher.mySpaces')}</h2>
			{#if !d.spaces.length}
				<EmptyState title={t('common.empty')} body={t('admin.assignTeacher')} />
			{:else}
				<div class="grid" style:--min="240px">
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

		{#if d.upcoming_lives.length}
			<section class="stack">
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

		<Card pad="none">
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
</style>

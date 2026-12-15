<script lang="ts">
	import {
		Activity,
		Bot,
		BookOpen,
		CalendarDays,
		CalendarPlus,
		ChartColumn,
		CircleAlert,
		FileCheck,
		FileText,
		LayoutGrid,
		PenLine,
		Plus,
		Radio,
		Trash2,
		UserRound,
		Users,
		Video
	} from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import SectionHeader from '#lib/components/ui/SectionHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import StatTile from '#lib/components/ui/StatTile.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import SubjectIcon from '#lib/components/ui/SubjectIcon.svelte';
	import ListRow from '#lib/components/ui/ListRow.svelte';
	import { t, dayKey, fmtDate, fmtWhen, fmtRelative, fmtNumber } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { query } from '#lib/stores/query.svelte.ts';

	const dash = query(() => api.teacherDashboard(), {
		watch: [{ table: 'live_sessions' }],
		poll: 120_000
	});
	// design.md §3.8.12: the oldest submissions waiting for a first review
	const queue = query(() => api.gradingQueue('submitted'));

	const maxDailyWatch = $derived(
		Math.max(1, ...(dash.data?.weekly_watch ?? []).map((day) => Number(day.seconds)))
	);

	// design.md §3.8.11: five days starting today (platform time zone); today is selected and the
	// selection filters the upcoming lessons below.
	let selectedDay = $state(dayKey(new Date()));
	const days = $derived.by(() => {
		const lives = dash.data?.upcoming_lives ?? [];
		const now = Date.now();
		return Array.from({ length: 5 }, (_, i) => {
			const date = new Date(now + i * 86_400_000);
			const key = dayKey(date);
			return {
				key,
				weekday: fmtDate(date, { weekday: 'long' }),
				date: fmtDate(date, { day: 'numeric', month: 'long' }),
				count: lives.filter((l) => dayKey(l.scheduled_at) === key).length
			};
		});
	});
	const dayLives = $derived(
		(dash.data?.upcoming_lives ?? []).filter((l) => dayKey(l.scheduled_at) === selectedDay)
	);
</script>

<div class="page teacher-dashboard">
	<PageHeader title={t('teacher.dashboard')} subtitle={t('teacher.subtitle')} />
	{#if dash.loading && !dash.data}
		<div class="stats"><Skeleton h={90} count={3} r="var(--r-md)" /></div>
		<Skeleton h={148} r="var(--r-md)" />
		<Skeleton h={160} r="var(--r-md)" />
	{:else if dash.error}
		<ErrorState error={dash.error} onretry={dash.reload} />
	{:else if dash.data}
		{@const d = dash.data}
		<!-- 3 · stat cards (design.md §3.8.9). The reference's assignments count has no data source
		     yet (design.md §3.9.2, data gap); the late count, a real figure, takes that slot. -->
		<div class="stats">
			<StatTile
				centered
				label={t('teacher.queue')}
				value={fmtNumber(d.pending_grading)}
				href="/teacher/grading"
			>
				{#snippet icon()}<FileCheck size={22} />{/snippet}
			</StatTile>
			<StatTile
				centered
				label={t('teacher.late')}
				value={fmtNumber(d.late_count)}
				tone={d.late_count ? 'danger' : 'default'}
				href="/teacher/late"
			>
				{#snippet icon()}<CircleAlert size={22} />{/snippet}
			</StatTile>
			<StatTile
				centered
				label={t('teacher.activeStudents30d')}
				value={fmtNumber(d.active_students_30d)}
				href="/teacher/stats"
			>
				{#snippet icon()}<Users size={22} />{/snippet}
			</StatTile>
		</div>

		<!-- 4 · weekly schedule (design.md §3.8.11) -->
		<Card pad="sm" style="--card-bg: var(--c-surface-schedule)">
			<div class="stack">
				<SectionHeader icon={CalendarDays} title={t('teacher.weekSchedule')} />
				<fieldset class="days">
					<legend class="visually-hidden">{t('teacher.weekSchedule')}</legend>
					{#each days as day (day.key)}
						<label class="day" class:active={selectedDay === day.key}>
							<input
								class="visually-hidden"
								type="radio"
								name="week-day"
								value={day.key}
								bind:group={selectedDay}
							/>
							<span class="day-name">{day.weekday}</span>
							<span class="day-date num">{day.date}</span>
							<span class="dot" class:on={day.count > 0} aria-hidden="true"></span>
							{#if day.count}
								<span class="visually-hidden">{t('teacher.lessonsOnDay', { n: day.count })}</span>
							{/if}
						</label>
					{/each}
				</fieldset>
				{#if d.spaces.length}
					<Button size="pill" block href="/teacher/spaces/{d.spaces[0].id}">
						{#snippet icon()}<Plus size={18} />{/snippet}
						{t('teacher.createLesson')}
					</Button>
				{/if}
			</div>
		</Card>

		<!-- 5 · correction list (design.md §3.8.12) -->
		<Card pad="none" style="--card-bg: var(--c-surface-alt)">
			<div class="list-card">
				<div class="list-head">
					<SectionHeader
						icon={PenLine}
						title={t('teacher.gradingList')}
						href="/teacher/grading"
						linkLabel={t('common.seeAll')}
					/>
				</div>
				{#if queue.loading && !queue.data}
					<div class="list-pad"><Skeleton h={48} count={2} r="var(--r-sm)" /></div>
				{:else if queue.data?.length}
					<div class="divided">
						{#each queue.data.slice(0, 3) as s (s.id)}
							<ListRow
								href="/teacher/grading/{s.id}"
								chevron={false}
								title={s.lesson_title}
								subtitle="{s.subject_name} • {t('teacher.byStudent', { name: s.student_name })}"
							>
								{#snippet leading()}
									<span class="tile-icon"><FileText size={18} /></span>
								{/snippet}
								{#snippet trailing()}
									{#if s.is_late}
										<Badge tone="late">{t('teacher.urgent')}</Badge>
									{:else}
										<Badge tone="new">{t('teacher.newItem')}</Badge>
									{/if}
								{/snippet}
							</ListRow>
						{/each}
					</div>
				{:else}
					<p class="list-pad meta">{t('teacher.nothingToGrade')}</p>
				{/if}
			</div>
		</Card>

		<!-- 6 · upcoming lessons on the selected day (design.md §3.8.13) -->
		<Card pad="sm" style="--card-bg: var(--c-surface-2)">
			<div class="stack">
				<SectionHeader
					icon={Radio}
					title={t('teacher.upcomingLessons')}
					href="/teacher/live"
					linkLabel={t('common.seeAll')}
				/>
				{#if dayLives.length}
					<div class="rows">
						{#each dayLives as l (l.id)}
							<ListRow
								variant="card"
								href="/live/{l.id}"
								chevron={false}
								title={l.title}
								subtitle={fmtWhen(l.scheduled_at)}
							>
								{#snippet leading()}
									<span class="tile-icon video"><Video size={18} /></span>
								{/snippet}
								{#snippet trailing()}
									{#if l.status === 'live'}<Badge tone="live" pulse>{t('live.now')}</Badge>{/if}
								{/snippet}
							</ListRow>
						{/each}
					</div>
				{:else}
					<p class="meta">{t('teacher.noLessonsDay')}</p>
				{/if}
			</div>
		</Card>

		<!-- Existing blocks that are not in the reference keep their order (design.md §3.9 rules). -->
		<div class="more-stats">
			<StatTile label={t('live.upcoming')} value={d.upcoming_lives.length} href="/teacher/live">
				{#snippet icon()}<Radio size={16} />{/snippet}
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

		<section class="stack" aria-labelledby="teacher-spaces">
			<SectionHeader id="teacher-spaces" icon={LayoutGrid} title={t('teacher.mySpaces')} />
			{#if !d.spaces.length}
				<EmptyState title={t('common.empty')} body={t('admin.assignTeacher')} />
			{:else}
				<div class="spaces">
					{#each d.spaces as s (s.id)}
						<Card href="/teacher/spaces/{s.id}">
							<div class="space">
								<span class="ic"><SubjectIcon name={s.subject_icon} /></span>
								<span class="space-text">
									<span class="space-title">
										<strong>{s.subject_name}</strong>
										{#if s.is_hidden}<Badge>{t('common.hidden')}</Badge>{/if}
									</span>
									<span class="meta">{s.title}</span>
									<span class="meta num">
										{s.chapters}
										{t('teacher.chapters')} · {s.lessons}
										{t('home.lessonsCount')}
									</span>
								</span>
							</div>
						</Card>
					{/each}
				</div>
			{/if}
		</section>

		<div class="insights">
			<Card>
				<div class="row">
					<h2 class="spacer card-title">{t('teacher.weeklyWatch')}</h2>
					<span class="ic-plain" aria-hidden="true"><Activity size={18} /></span>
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
					<div class="watch-summary meta">
						{fmtNumber(
							d.weekly_watch.reduce((total, day) => total + Math.round(day.seconds / 60), 0)
						)}
						{t('teacher.minutesWatched')}
					</div>
				{/if}
			</Card>
			<Card pad="none">
				<h2 class="activity-heading card-title">{t('teacher.recentActivity')}</h2>
				<div class="divided">
					{#each d.recent_activity as item, index (`${item.kind}-${item.href}-${index}`)}
						<ListRow
							href={item.href}
							title={item.title}
							subtitle="{item.kind === 'lesson'
								? t('teacher.lessonCreated')
								: t('teacher.submissionReceived')} · {fmtRelative(item.occurred_at)}"
						>
							{#snippet leading()}<span class="tile-icon"><Activity size={18} /></span>{/snippet}
						</ListRow>
					{:else}
						<div class="list-pad"><EmptyState title={t('common.empty')} /></div>
					{/each}
				</div>
			</Card>
		</div>

		<Card pad="none">
			<div class="divided">
				<ListRow href="/teacher/live" title={t('live.schedule')}>
					{#snippet leading()}<span class="tile-icon"><CalendarPlus size={18} /></span>{/snippet}
				</ListRow>
				<ListRow href="/teacher/stats" title={t('teacher.stats')}>
					{#snippet leading()}<span class="tile-icon"><ChartColumn size={18} /></span>{/snippet}
				</ListRow>
				<ListRow href="/teacher/ai" title={t('ai.title')}>
					{#snippet leading()}<span class="tile-icon"><Bot size={18} /></span>{/snippet}
				</ListRow>
				<ListRow href="/teacher/profile" title={t('teacher.editProfile')}>
					{#snippet leading()}<span class="tile-icon"><UserRound size={18} /></span>{/snippet}
				</ListRow>
			</div>
		</Card>
	{/if}
</div>

<style>
	.teacher-dashboard {
		gap: var(--s-4);
	}
	.stats {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: var(--s-3);
	}
	.stats > :global(.tile) {
		min-block-size: 90px;
	}
	.meta {
		font: var(--t-meta);
		color: var(--c-text-3);
	}
	.card-title {
		font: var(--t-card-title);
		color: var(--c-ink);
	}
	/* week strip: native radios, so arrow keys and screen readers work without extra code */
	.days {
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		margin: 0;
		padding: 0;
		border: 0;
		min-inline-size: 0;
	}
	.day {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 2px;
		min-block-size: 56px;
		padding: var(--s-1) 2px;
		border-radius: var(--r-sm);
		color: var(--c-day);
		text-align: center;
		cursor: pointer;
	}
	.day:not(:first-of-type)::before {
		content: '';
		position: absolute;
		inset-block: 10px;
		inset-inline-start: 0;
		inline-size: 1px;
		background: var(--c-chip-divider);
	}
	.day:hover {
		background: color-mix(in srgb, var(--c-chip-active) 50%, transparent);
	}
	.day.active {
		background: var(--c-chip-active);
		color: var(--c-day-active);
	}
	.day.active::before,
	.day.active + .day::before {
		display: none;
	}
	.day:has(input:focus-visible) {
		outline: 3px solid var(--c-focus);
		outline-offset: 2px;
	}
	.day-name {
		font: 600 0.8125rem/1.3 var(--font);
		white-space: nowrap;
	}
	.day-date {
		font: var(--t-caption);
		white-space: nowrap;
	}
	.dot {
		inline-size: 6px;
		block-size: 6px;
		border-radius: 50%;
	}
	.dot.on {
		background: var(--c-dot);
	}
	.day.active .dot.on {
		background: var(--c-dot-active);
	}
	.list-card {
		display: flex;
		flex-direction: column;
	}
	.list-head {
		padding: var(--s-3) var(--s-3) var(--s-1);
	}
	.list-pad {
		padding: var(--s-2) var(--s-3) var(--s-3);
	}
	.divided > :global(.row-item:not(:last-child)) {
		border-block-end: 1px solid var(--c-divider);
	}
	.tile-icon {
		display: grid;
		place-items: center;
		inline-size: 32px;
		block-size: 32px;
		border-radius: var(--r-sm);
		background: var(--c-surface-3);
		color: var(--c-brand-strong);
	}
	.tile-icon.video {
		inline-size: 36px;
		block-size: 36px;
		background: var(--c-tile-video);
		color: var(--c-brand);
	}
	.rows {
		display: flex;
		flex-direction: column;
		gap: var(--s-2);
	}
	.more-stats {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(150px, 100%), 1fr));
		gap: var(--s-3);
	}
	.spaces {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(260px, 100%), 1fr));
		gap: var(--s-3);
	}
	.space {
		display: flex;
		align-items: flex-start;
		gap: var(--s-3);
	}
	.space-text {
		display: flex;
		flex-direction: column;
		gap: 2px;
		min-inline-size: 0;
	}
	.space-title {
		display: flex;
		align-items: center;
		gap: var(--s-2);
		font: var(--t-row-title);
		color: var(--c-ink);
	}
	.ic {
		display: grid;
		place-items: center;
		flex: none;
		inline-size: 40px;
		block-size: 40px;
		border-radius: var(--r-sm);
		background: var(--c-brand-soft);
		color: var(--c-brand);
	}
	.ic-plain {
		display: inline-grid;
		color: var(--c-brand);
	}
	.insights {
		display: grid;
		gap: var(--s-3);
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
	@media (min-width: 900px) {
		.insights {
			grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
		}
	}
</style>

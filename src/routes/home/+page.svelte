<script lang="ts">
	import {
		BookOpen,
		CalendarDays,
		ChevronLeft,
		ChevronRight,
		ClipboardCheck,
		Clock,
		GraduationCap,
		History,
		Play,
		Radio,
		Sparkles,
		Trophy
	} from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import SectionHeader from '#lib/components/ui/SectionHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import ListRow from '#lib/components/ui/ListRow.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import ProgressBar from '#lib/components/ui/ProgressBar.svelte';
	import ProgressRing from '#lib/components/ui/ProgressRing.svelte';
	import LiveCircles from '#lib/components/LiveCircles.svelte';
	import SubjectCard from '#lib/components/SubjectCard.svelte';
	import LessonIcon from '#lib/components/LessonIcon.svelte';
	import DeadlineBadge from '#lib/components/DeadlineBadge.svelte';
	import { t, i18n, fmtDateTime, fmtWhen } from '#lib/i18n/index.svelte.ts';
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
	/** «متابعة التعلّم»: the lesson to resume, else the first unfinished subject. */
	const continueHref = $derived.by(() => {
		const h = home.data;
		if (!h) return null;
		if (h.continue[0]) return `/lessons/${h.continue[0].id}`;
		const subject = h.subjects.find((s) => s.completed < s.lessons) ?? h.subjects[0];
		return subject ? `/subjects/${subject.id}` : null;
	});
	/** design.md §3.8.5: the session on air, else the next scheduled one; ended sessions are hidden. */
	const nextLive = $derived.by(() => {
		const lives = home.data?.lives ?? [];
		const at = (iso: string) => new Date(iso).getTime();
		return (
			lives.find((l) => l.status === 'live') ??
			lives
				.filter((l) => l.status === 'scheduled')
				.sort((a, b) => at(a.scheduled_at) - at(b.scheduled_at))[0] ??
			null
		);
	});
</script>

<div class="page student-home">
	<PageHeader
		title="{t('home.greeting')}{firstName ? `${t('common.comma')}${firstName}` : ''}"
		subtitle={t('home.subtitle')}
	/>

	{#if home.loading && !home.data}
		<div class="hero-row">
			<Skeleton h={115} r="var(--r-md)" />
			<Skeleton h={117} r="var(--r-md)" />
		</div>
		<div class="subjects"><Skeleton h={95} r="var(--r-md)" count={4} /></div>
	{:else if home.error && !home.data}
		<ErrorState error={home.error} onretry={home.reload} />
	{:else if home.data}
		{@const h = home.data}
		<div class="hero-row">
			<!-- 3 · learning progress (design.md §3.8.4) -->
			<Card pad="none" class="progress-card" style="--card-bg-image: var(--g-hero-card)">
				<section class="progress" aria-labelledby="progress-title">
					<span class="art" aria-hidden="true"><GraduationCap size={32} /></span>
					<div class="progress-text">
						<h2 id="progress-title">{t('home.progressTitle')}</h2>
						<p class="meta">{t('home.progressDone', { n: progress.percent })}</p>
						{#if continueHref}
							<Button variant="bright" size="pill" href={continueHref}>
								{#snippet icon()}
									{#if i18n.dir === 'rtl'}<ChevronLeft size={16} />{:else}<ChevronRight
											size={16}
										/>{/if}
								{/snippet}
								{t('home.continueCta')}
							</Button>
						{/if}
					</div>
					<span class="divider" aria-hidden="true"></span>
					<span class="ring-zone">
						<ProgressRing value={progress.percent} label={t('common.progress')} />
					</span>
				</section>
			</Card>

			<!-- 4 · upcoming live lesson (design.md §3.8.5) -->
			{#if nextLive}
				{@const onAir = nextLive.status === 'live'}
				<Card pad="none" class="live-card">
					<section class="live" aria-labelledby="next-live-title">
						<div class="live-head">
							<h2 id="next-live-title">
								<span class="ic" aria-hidden="true"><Radio size={20} /></span>
								{t('home.nextLive')}
							</h2>
							{#if onAir}<Badge tone="live" pulse>{t('live.now')}</Badge>{/if}
						</div>
						<div class="live-body">
							<span class="art sm" aria-hidden="true"><CalendarDays size={26} /></span>
							<div class="live-text">
								<p class="live-title">
									{nextLive.subject_name ? `${nextLive.subject_name}: ` : ''}{nextLive.title}
								</p>
								<p class="time">
									<Clock size={16} aria-hidden="true" />
									<span class="num">{fmtWhen(nextLive.scheduled_at)}</span>
								</p>
							</div>
							<Button size="pill" variant={onAir ? 'primary' : 'tinted'} href="/live/{nextLive.id}">
								{#snippet icon()}
									{#if onAir}<Play size={14} fill="currentColor" aria-hidden="true" />{/if}
								{/snippet}
								{onAir ? t('home.joinNow') : t('home.liveDetails')}
							</Button>
						</div>
					</section>
				</Card>
			{/if}
		</div>

		<!-- 5 · subjects (design.md §3.8.6 + §3.8.7) -->
		<section class="block">
			<SectionHeader icon={BookOpen} title={t('home.yourSubjects')} />
			{#if h.subjects.length}
				<div class="subjects">
					{#each h.subjects as s (s.id)}<SubjectCard subject={s} />{/each}
				</div>
			{:else}
				<EmptyState title={t('home.noSubjects')} />
			{/if}
		</section>

		<!-- 6 · upcoming homework (design.md §3.8.6 + §3.8.8) -->
		{#if h.deadlines.length}
			<section class="block">
				<SectionHeader
					icon={ClipboardCheck}
					title={t('home.deadlines')}
					href="/deadlines"
					linkLabel={t('common.seeAll')}
				/>
				<div class="rows">
					{#each h.deadlines.slice(0, 4) as d (d.id)}
						<ListRow
							variant="card"
							href="/lessons/{d.id}"
							chevron={false}
							title={d.title}
							subtitle="{d.subject_name} • {t('deadline.dueAt')}: {fmtDateTime(d.due_at)}"
						>
							{#snippet leading()}<LessonIcon type={d.type} size={18} box={32} />{/snippet}
							{#snippet trailing()}<DeadlineBadge state={d.state} />{/snippet}
						</ListRow>
					{/each}
				</div>
			</section>
		{/if}

		<!-- Existing blocks that are not in the reference keep their order (design.md §3.9 rules). -->
		{#if countdown}
			<Card href="/bank" class="exam-card">
				<div class="exam">
					<span class="art sm" aria-hidden="true"><Trophy size={24} /></span>
					<span class="num days">{countdown.days}</span>
					<span class="exam-text">
						<span class="eyebrow">{t('home.examCountdown')} {countdown.exam}</span>
						<span class="meta">{t('nav.bank')}</span>
					</span>
				</div>
			</Card>
		{/if}

		{#if h.lives.length}
			<section class="block">
				<SectionHeader
					icon={Radio}
					title={t('live.title')}
					href="/live"
					linkLabel={t('common.seeAll')}
				/>
				<LiveCircles lives={h.lives} />
			</section>
		{/if}

		{#if !session.subscribed}
			<Card tone="brand">
				<div class="row">
					<Sparkles size={22} />
					<p class="spacer">{t('home.freeBanner')}</p>
					<Button size="pill" href="/subscription">{t('common.subscribe')}</Button>
				</div>
			</Card>
		{/if}

		{#if h.continue.length}
			<section class="block">
				<SectionHeader icon={History} title={t('home.continue')} />
				<div class="hscroll">
					{#each h.continue as c (c.id)}
						<Card href="/lessons/{c.id}" pad="sm">
							<div class="stack cont">
								<LessonIcon type={c.type} size={18} box={32} />
								<strong class="clamp">{c.title}</strong>
								<span class="meta">{c.subject_name}</span>
								<ProgressBar value={c.percent} label={t('common.progress')} />
							</div>
						</Card>
					{/each}
				</div>
			</section>
		{/if}

		{#if recs.data?.length}
			<section class="block">
				<SectionHeader icon={Sparkles} title={t('home.recommendations')} />
				<div class="rows">
					{#each recs.data.slice(0, 6) as r (r.id)}
						<ListRow
							variant="card"
							href="/lessons/{r.id}"
							title={r.title}
							subtitle={r.subject_name}
						>
							{#snippet leading()}<LessonIcon type={r.type} size={18} box={32} />{/snippet}
						</ListRow>
					{/each}
				</div>
			</section>
		{/if}
	{/if}
</div>

<style>
	.student-home {
		gap: var(--s-4);
	}
	.hero-row {
		display: grid;
		gap: var(--s-3);
	}
	.block {
		display: flex;
		flex-direction: column;
		gap: var(--s-3);
		margin-block-start: var(--s-1);
	}
	/* Fallback for the 3D illustrations until licensed assets exist (design.md §3.8.24) */
	.art {
		position: relative;
		display: grid;
		place-items: center;
		flex: none;
		inline-size: 56px;
		block-size: 56px;
		border-radius: var(--r-md);
		color: var(--c-brand);
		isolation: isolate;
		overflow: hidden;
	}
	.art::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: -1;
		background-color: var(--c-brand);
		background-image: var(--g-brand);
		opacity: 0.15;
	}
	.art.sm {
		inline-size: 46px;
		block-size: 46px;
	}
	h2 {
		font: var(--t-card-title);
		color: var(--c-ink);
	}
	.meta {
		font: var(--t-meta);
		color: var(--c-text-3);
	}
	.progress {
		display: flex;
		align-items: center;
		gap: var(--s-3);
		min-block-size: 115px;
		padding: var(--s-3) var(--s-4);
	}
	.progress-text {
		flex: 1;
		min-inline-size: 0;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 4px;
	}
	.progress-text :global(.btn) {
		margin-block-start: var(--s-2);
	}
	.divider {
		flex: none;
		inline-size: 1px;
		block-size: 86px;
		background: rgb(255 255 255 / 0.6);
	}
	.ring-zone {
		display: grid;
		place-items: center;
		flex: none;
		padding-inline: var(--s-1);
	}
	.live {
		display: flex;
		flex-direction: column;
		gap: var(--s-3);
		min-block-size: 117px;
		padding: var(--s-3) var(--s-4);
	}
	.live-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--s-2);
	}
	.live-head h2 {
		display: flex;
		align-items: center;
		gap: var(--s-2);
		font: var(--t-label);
	}
	.ic {
		display: inline-grid;
		color: var(--c-brand);
	}
	.live-body {
		display: flex;
		align-items: center;
		gap: var(--s-3);
	}
	.live-text {
		flex: 1;
		min-inline-size: 0;
		display: flex;
		flex-direction: column;
		gap: var(--s-2);
	}
	.live-title {
		font: var(--t-card-title);
		color: var(--c-ink);
	}
	.time {
		display: flex;
		align-items: center;
		gap: 6px;
		font: var(--t-meta);
		font-weight: 600;
		color: var(--c-text-time);
	}
	.subjects {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(160px, 100%), 1fr));
		gap: var(--s-3);
	}
	.rows {
		display: flex;
		flex-direction: column;
		gap: var(--s-2);
	}
	.exam {
		display: flex;
		align-items: center;
		gap: var(--s-3);
	}
	.days {
		font: var(--t-figure-xl);
		font-size: 2rem;
		color: var(--c-accent-text);
	}
	.exam-text {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.eyebrow {
		font: var(--t-label);
		color: var(--c-ink);
	}
	.hscroll {
		display: grid;
		grid-auto-flow: column;
		grid-auto-columns: minmax(200px, 240px);
		gap: var(--s-3);
		overflow-x: auto;
		padding: 2px 2px var(--s-3);
		scrollbar-width: thin;
	}
	.cont {
		gap: var(--s-2);
	}
	.clamp {
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
		font: var(--t-row-title);
		color: var(--c-ink);
	}
	@media (min-width: 900px) {
		.hero-row {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			align-items: stretch;
		}
		.hero-row > :global(.card) {
			display: flex;
		}
		.hero-row > :global(.card > section) {
			flex: 1;
		}
	}
	@media (max-width: 380px) {
		.progress .art {
			display: none;
		}
	}
</style>

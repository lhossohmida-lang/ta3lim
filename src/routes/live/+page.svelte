<script lang="ts">
	import { Radio, PlayCircle, CalendarPlus } from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Segmented from '#lib/components/ui/Segmented.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import { t, fmtDateTime, fmtRelative } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { query } from '#lib/stores/query.svelte.ts';
	import { session } from '#lib/stores/session.svelte.ts';

	let scope = $state<'upcoming' | 'past'>('upcoming');
	const list = query(() => api.liveList(scope), { watch: [{ table: 'live_sessions' }] });
	const liveCount = $derived(list.data?.filter((item) => item.status === 'live').length ?? 0);
	const scheduledCount = $derived(
		list.data?.filter((item) => item.status !== 'ended' && item.status !== 'live').length ?? 0
	);
	$effect(() => {
		void scope;
		void list.reload();
	});
</script>

<div class="page narrow live-page">
	<PageHeader title={t('live.title')}>
		{#snippet actions()}
			{#if session.isStaff}<Button size="sm" href="/teacher/live">
					{#snippet icon()}<CalendarPlus size={16} />{/snippet}{t('live.schedule')}
				</Button>{/if}
		{/snippet}
	</PageHeader>
	<Segmented
		bind:value={scope}
		options={[
			{ value: 'upcoming', label: t('live.upcoming') },
			{ value: 'past', label: t('live.past') }
		]}
	/>
	{#if list.data?.length && scope === 'upcoming'}
		<div class="live-summary" aria-label={t('live.title')}>
			<Card class="live-metric active-metric" pad="sm">
				<span class="footnote muted">{t('live.now')}</span>
				<strong class="num">{liveCount}</strong>
			</Card>
			<Card class="live-metric" pad="sm">
				<span class="footnote muted">{t('live.upcoming')}</span>
				<strong class="num">{scheduledCount}</strong>
			</Card>
		</div>
	{/if}

	{#if list.loading && !list.data}
		<Skeleton h={88} count={4} r="var(--r-md)" />
	{:else if list.error}
		<ErrorState error={list.error} onretry={list.reload} />
	{:else if !list.data?.length}
		<EmptyState title={t('live.noLives')}>
			{#snippet icon()}<Radio size={40} />{/snippet}
		</EmptyState>
	{:else}
		<div class="live-grid">
			{#each list.data as l (l.id)}
				<Card
					href={l.status === 'ended' && l.replay_lesson_id
						? `/lessons/${l.replay_lesson_id}`
						: `/live/${l.id}`}
					class="live-card {l.status === 'live' ? 'is-live' : ''}"
					pad="lg"
				>
					<div class="row">
						<span class="ic" class:on={l.status === 'live'}>
							{#if l.status === 'ended'}<PlayCircle size={22} />{:else}<Radio size={22} />{/if}
						</span>
						<div class="spacer col">
							<strong>{l.title}</strong>
							<span class="footnote muted">{l.teacher_name} · {l.subject_name}</span>
							<span class="footnote muted">
								{fmtDateTime(l.scheduled_at)} · {fmtRelative(l.scheduled_at)}
							</span>
						</div>
						{#if l.status === 'live'}<Badge tone="live" pulse>{t('live.now')}</Badge>
						{:else if l.status === 'ended'}{#if l.replay_lesson_id}<Badge tone="brand">
									{t('live.replay')}
								</Badge>{:else}<Badge>{t('live.ended')}</Badge>{/if}{/if}
					</div>
				</Card>
			{/each}
		</div>
	{/if}
</div>

<style>
	.page.live-page {
		max-inline-size: 980px;
	}
	.live-summary {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: var(--s-3);
	}
	:global(.live-metric) {
		display: flex;
		align-items: center;
		justify-content: space-between;
		min-block-size: 68px;
		border-radius: var(--r-lg);
	}
	:global(.live-metric strong) {
		font-size: 1.35rem;
		color: var(--c-brand);
	}
	:global(.live-metric.active-metric) {
		border-color: color-mix(in srgb, var(--c-live) 35%, var(--c-border));
		background: color-mix(in srgb, var(--c-live) 8%, var(--c-surface));
	}
	:global(.live-metric.active-metric strong) {
		color: var(--c-live);
	}
	.live-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: var(--s-4);
	}
	:global(.live-card) {
		min-block-size: 132px;
		border-radius: var(--r-lg);
	}
	:global(.live-card.is-live) {
		border-color: color-mix(in srgb, var(--c-live) 42%, var(--c-border));
		background: linear-gradient(
			135deg,
			color-mix(in srgb, var(--c-live) 10%, var(--c-surface)),
			var(--c-surface)
		);
	}
	.ic {
		display: grid;
		place-items: center;
		inline-size: 44px;
		block-size: 44px;
		border-radius: 50%;
		background: var(--c-surface-2);
		color: var(--c-text-2);
	}
	.ic.on {
		background: var(--c-live);
		color: #fff;
	}
	.col {
		display: flex;
		flex-direction: column;
	}
	@media (max-width: 720px) {
		.live-grid {
			grid-template-columns: 1fr;
		}
	}
</style>

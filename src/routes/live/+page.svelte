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
	$effect(() => {
		void scope;
		void list.reload();
	});
</script>

<div class="page narrow">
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

	{#if list.loading && !list.data}
		<Skeleton h={88} count={4} r="var(--r-md)" />
	{:else if list.error}
		<ErrorState error={list.error} onretry={list.reload} />
	{:else if !list.data?.length}
		<EmptyState title={t('live.noLives')}>
			{#snippet icon()}<Radio size={40} />{/snippet}
		</EmptyState>
	{:else}
		{#each list.data as l (l.id)}
			<Card
				href={l.status === 'ended' && l.replay_lesson_id
					? `/lessons/${l.replay_lesson_id}`
					: `/live/${l.id}`}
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
	{/if}
</div>

<style>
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
</style>

<script lang="ts">
	import { CalendarCheck } from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import LessonIcon from '#lib/components/LessonIcon.svelte';
	import DeadlineBadge from '#lib/components/DeadlineBadge.svelte';
	import { t, fmtDateTime, fmtRelative } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { query } from '#lib/stores/query.svelte.ts';
	import { cached } from '#lib/offline/cache.ts';

	const data = query(() => cached('deadlines', () => api.deadlines()));
	const summary = $derived.by(() => {
		const rows = data.data ?? [];
		return [
			{ key: 'late', count: rows.filter((r) => r.state === 'late').length },
			{ key: 'soon', count: rows.filter((r) => r.state === 'soon').length },
			{ key: 'open', count: rows.filter((r) => r.state === 'open').length }
		];
	});
	const groups = $derived.by(() => {
		const rows = data.data ?? [];
		return [
			{ key: 'late', items: rows.filter((r) => r.state === 'late') },
			{ key: 'soon', items: rows.filter((r) => r.state === 'soon') },
			{ key: 'open', items: rows.filter((r) => r.state === 'open') }
		].filter((g) => g.items.length);
	});
</script>

<div class="page narrow deadline-page">
	<PageHeader title={t('nav.deadlines')} />
	{#if data.data?.length}
		<div class="deadline-summary" aria-label={t('nav.deadlines')}>
			{#each summary as item (item.key)}
				<Card pad="sm" class="summary-tile {item.key}">
					<span class="footnote muted">{t(`deadline.${item.key}`)}</span>
					<strong class="summary-count num">{item.count}</strong>
				</Card>
			{/each}
		</div>
	{/if}
	{#if data.loading && !data.data}
		<Skeleton h={64} count={5} />
	{:else if data.error && !data.data}
		<ErrorState error={data.error} onretry={data.reload} />
	{:else if !groups.length}
		<EmptyState title={t('deadline.none_title')}>
			{#snippet icon()}<CalendarCheck size={40} />{/snippet}
		</EmptyState>
	{:else}
		{#each groups as g (g.key)}
			<section class="stack deadline-group">
				<h2 class:late={g.key === 'late'}>{t(`deadline.${g.key}`)} · {g.items.length}</h2>
				<Card
					pad="none"
					tone={g.key === 'late' ? 'danger' : 'default'}
					class="deadline-list {g.key}"
				>
					{#each g.items as d (d.id)}
						<a class="row item deadline-item" href="/lessons/{d.id}">
							<LessonIcon type={d.type} />
							<span class="spacer col">
								<strong>{d.title}</strong>
								<span class="footnote muted">
									{d.subject_name} · {fmtDateTime(d.due_at)} ({fmtRelative(d.due_at)})
								</span>
							</span>
							<DeadlineBadge state={d.state} />
						</a>
					{/each}
				</Card>
			</section>
		{/each}
	{/if}
</div>

<style>
	.deadline-summary {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: var(--s-3);
	}
	:global(.deadline-summary .summary-tile) {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--s-2);
		min-block-size: 72px;
		border-radius: var(--r-lg);
	}
	:global(.deadline-summary .summary-tile.late) {
		border-color: color-mix(in srgb, var(--c-danger) 32%, var(--c-border));
		background: color-mix(in srgb, var(--c-danger-soft) 70%, var(--c-surface));
	}
	:global(.deadline-summary .summary-tile.soon) {
		border-color: color-mix(in srgb, var(--c-warning) 28%, var(--c-border));
		background: color-mix(in srgb, var(--c-warning-soft) 58%, var(--c-surface));
	}
	.summary-count {
		font-size: 1.35rem;
		color: var(--c-brand-strong);
	}
	:global(.deadline-summary .late .summary-count) {
		color: var(--c-danger);
	}
	.deadline-page > :global(.ph) {
		margin-block-end: var(--s-1);
	}
	.deadline-group {
		gap: var(--s-3);
	}
	.deadline-group h2 {
		font: var(--t-title-3);
	}
	.item {
		min-block-size: 76px;
		padding: var(--s-4);
		color: inherit;
		border-block-end: 1px solid var(--c-border);
		transition: background var(--d-fast) var(--ease);
	}
	.item:hover {
		background: color-mix(in srgb, var(--c-brand-soft) 54%, transparent);
	}
	.item:last-child {
		border-block-end: 0;
	}
	.col {
		display: flex;
		flex-direction: column;
	}
	h2.late {
		color: var(--c-danger);
	}
	@media (max-width: 520px) {
		.deadline-summary {
			gap: var(--s-2);
		}
		:global(.deadline-summary .summary-tile) {
			min-block-size: 64px;
			align-items: flex-start;
			flex-direction: column;
			padding: var(--s-2) var(--s-3);
		}
		.summary-count {
			font-size: 1.15rem;
		}
		.item {
			align-items: flex-start;
		}
	}
</style>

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
	const groups = $derived.by(() => {
		const rows = data.data ?? [];
		return [
			{ key: 'late', items: rows.filter((r) => r.state === 'late') },
			{ key: 'soon', items: rows.filter((r) => r.state === 'soon') },
			{ key: 'open', items: rows.filter((r) => r.state === 'open') }
		].filter((g) => g.items.length);
	});
</script>

<div class="page narrow">
	<PageHeader title={t('nav.deadlines')} />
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
			<section class="stack">
				<h2 class:late={g.key === 'late'}>{t(`deadline.${g.key}`)} · {g.items.length}</h2>
				<Card pad="none" tone={g.key === 'late' ? 'danger' : 'default'}>
					{#each g.items as d (d.id)}
						<a class="row item" href="/lessons/{d.id}">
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
	.item {
		padding: var(--s-3) var(--s-4);
		color: inherit;
		border-block-end: 1px solid var(--c-border);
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
</style>

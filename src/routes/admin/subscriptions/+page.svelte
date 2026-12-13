<script lang="ts">
	import { page } from '$app/state';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Segmented from '#lib/components/ui/Segmented.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import { t, fmtDate } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { query } from '#lib/stores/query.svelte.ts';
	import { toasts } from '#lib/stores/toasts.svelte.ts';
	import { daysUntil } from '#lib/domain/time.ts';

	let filter = $state<'active' | 'expiring' | 'expired' | 'all'>(
		(page.url.searchParams.get('f') as 'expiring') ?? 'active'
	);
	const list = query(() => api.adminSubscriptions(filter));
	$effect(() => {
		void filter;
		void list.reload();
	});

	async function cancel(id: string) {
		const note = prompt(t('common.reason'));
		if (note === null) return;
		await api.cancelSubscription(id, note).catch((e) => toasts.error(e));
		await list.reload();
	}
</script>

<div class="page admin-subscriptions-page">
	<PageHeader title={t('admin.subscriptions')} back="/admin" />
	<Segmented
		bind:value={filter}
		options={[
			{ value: 'active', label: t('admin.activeSubs') },
			{ value: 'expiring', label: t('admin.expiringSoon') },
			{ value: 'expired', label: t('downloads.expired') },
			{ value: 'all', label: t('common.all') }
		]}
	/>
	{#if list.loading && !list.data}
		<Skeleton h={56} count={6} />
	{:else if list.error && !list.data}
		<ErrorState error={list.error} onretry={list.reload} />
	{:else if !list.data?.length}
		<EmptyState title={t('common.empty')} />
	{:else}
		<Card pad="none" class="subscription-list">
			{#each list.data as s (s.id)}
				<div class="row line subscription-row">
					<a class="spacer col" href="/admin/users/{s.user_id}">
						<strong>{s.user_name}</strong><span class="footnote muted">
							{fmtDate(s.starts_at)} → {fmtDate(s.ends_at)}
						</span>
					</a>
					<Badge>{s.source}</Badge>
					{#if daysUntil(s.ends_at) >= 0}<span class="footnote num">
							{daysUntil(s.ends_at)}
							{t('common.days')}
						</span>{/if}
					{#if !s.cancelled_at && daysUntil(s.ends_at) >= 0}<Button
							size="sm"
							variant="ghost"
							onclick={() => cancel(s.id)}
						>
							{t('common.cancel')}
						</Button>{/if}
				</div>
			{/each}
		</Card>
	{/if}
</div>

<style>
	.page.admin-subscriptions-page {
		max-inline-size: 1120px;
	}
	:global(.subscription-list) {
		border-radius: var(--r-md);
		overflow: hidden;
	}
	.line {
		min-block-size: 72px;
		padding: var(--s-3) var(--s-4);
		border-block-end: 1px solid var(--c-border);
		transition: background var(--d-fast) var(--ease);
	}
	.subscription-row:hover {
		background: var(--c-surface-2);
	}
	.line:last-child {
		border-block-end: 0;
	}
	.col {
		display: flex;
		flex-direction: column;
		color: inherit;
	}
	@media (max-width: 620px) {
		.subscription-row {
			flex-wrap: wrap;
			row-gap: var(--s-2);
		}
		.subscription-row > .spacer {
			flex-basis: 100%;
		}
	}
</style>

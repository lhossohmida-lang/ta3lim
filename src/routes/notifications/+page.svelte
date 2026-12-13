<script lang="ts">
	import { goto } from '$app/navigation';
	import {
		Bell,
		Radio,
		ListChecks,
		CreditCard,
		MessageCircle,
		RefreshCw,
		Megaphone,
		Info,
		Settings2
	} from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import IconButton from '#lib/components/ui/IconButton.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import { t, fmtRelative } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { query } from '#lib/stores/query.svelte.ts';
	import type { NotificationRow } from '#lib/services/types.ts';

	const list = query(() => api.notifications(100), { watch: [{ table: 'notifications' }] });
	const icons: Record<string, typeof Bell> = {
		live: Radio,
		test: ListChecks,
		grade: ListChecks,
		payment: CreditCard,
		message: MessageCircle,
		renewal: RefreshCw,
		general: Megaphone,
		system: Info
	};

	async function open(n: NotificationRow) {
		if (!n.read_at) await api.markNotificationsRead([n.id]).catch(() => undefined);
		if (n.data?.route) await goto(n.data.route);
		else await list.reload();
	}
	async function markAll() {
		await api.markNotificationsRead();
		await list.reload();
	}
</script>

<div class="page narrow notifications-page">
	<PageHeader title={t('notif.title')}>
		{#snippet actions()}
			<Button size="sm" variant="ghost" onclick={markAll}>{t('notif.markAll')}</Button>
			<IconButton label={t('settings.notifications')} href="/settings/notifications">
				<Settings2 size={20} />
			</IconButton>
		{/snippet}
	</PageHeader>
	{#if list.loading && !list.data}
		<Skeleton h={64} count={6} />
	{:else if list.error}
		<ErrorState error={list.error} onretry={list.reload} />
	{:else if !list.data?.length}
		<EmptyState title={t('notif.empty')}>{#snippet icon()}<Bell size={40} />{/snippet}</EmptyState>
	{:else}
		<Card pad="none" class="notification-list">
			{#each list.data as n (n.id)}
				{@const Icon = icons[n.type] ?? Bell}
				<button type="button" class="n" class:unread={!n.read_at} onclick={() => open(n)}>
					<span class="ic"><Icon size={18} /></span>
					<span class="spacer col">
						<strong>{n.title}</strong>
						{#if n.body}<span class="footnote muted">{n.body}</span>{/if}
						<span class="footnote faint">{fmtRelative(n.created_at)}</span>
					</span>
					{#if !n.read_at}<span class="dot" aria-label="unread"></span>{/if}
				</button>
			{/each}
		</Card>
	{/if}
</div>

<style>
	.page.notifications-page {
		max-inline-size: 880px;
	}
	:global(.notification-list) {
		border-radius: var(--r-lg);
		overflow: hidden;
	}
	.n {
		display: flex;
		align-items: flex-start;
		gap: var(--s-3);
		inline-size: 100%;
		min-block-size: 78px;
		padding: var(--s-4);
		border: 0;
		border-block-end: 1px solid var(--c-border);
		background: none;
		color: inherit;
		font: inherit;
		text-align: start;
		cursor: pointer;
		transition: background var(--d-fast) var(--ease);
	}
	.n:hover {
		background: color-mix(in srgb, var(--c-brand-soft) 54%, var(--c-surface));
	}
	.n:last-child {
		border-block-end: 0;
	}
	.n.unread {
		background: color-mix(in srgb, var(--c-brand-soft) 72%, var(--c-surface));
	}
	.ic {
		display: grid;
		place-items: center;
		inline-size: 36px;
		block-size: 36px;
		border-radius: 50%;
		background: var(--c-surface-2);
		color: var(--c-text-2);
		flex: none;
	}
	.col {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.dot {
		inline-size: 10px;
		block-size: 10px;
		border-radius: 50%;
		background: var(--c-brand);
		margin-block-start: 6px;
	}
	@media (max-width: 520px) {
		.n {
			padding: var(--s-3);
		}
		.col {
			min-inline-size: 0;
		}
	}
</style>

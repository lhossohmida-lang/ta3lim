<script lang="ts">
	import { BellRing } from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Toggle from '#lib/components/ui/Toggle.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import { t } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { query } from '#lib/stores/query.svelte.ts';
	import { session } from '#lib/stores/session.svelte.ts';
	import { toasts } from '#lib/stores/toasts.svelte.ts';
	import { enablePush, type PushResult } from '#lib/platform/services.ts';
	import { can } from '#lib/platform/index.ts';

	const prefs = query(() => api.notificationPrefs());
	const keys = ['live', 'tests', 'payments', 'messages', 'renewals', 'general'] as const;
	let push = $state<PushResult | null>(null);
	let busy = $state(false);

	async function set(key: string, value: boolean) {
		if (!session.me) return;
		try {
			await api.setNotificationPref(session.me.id, key, value);
		} catch (e) {
			toasts.error(e);
			await prefs.reload();
		}
	}

	async function turnOnPush() {
		busy = true;
		push = await enablePush();
		busy = false;
	}
</script>

<div class="page narrow notification-preferences-page">
	<PageHeader title={t('notif.prefs')} back="/settings" />
	<Card pad="lg" class="push-card">
		<div class="stack">
			<div class="row">
				<BellRing size={20} /><span class="spacer">
					{push === 'enabled'
						? t('notif.pushEnabled')
						: push === 'unavailable'
							? t('notif.pushUnavailable')
							: t('notif.enablePush')}
				</span>
			</div>
			{#if push !== 'enabled'}<Button
					size="sm"
					loading={busy}
					disabled={!can.nativePush && !can.webPush}
					onclick={turnOnPush}
				>
					{t('notif.enablePush')}
				</Button>{/if}
		</div>
	</Card>
	{#if prefs.loading && !prefs.data}
		<Skeleton h={52} count={6} />
	{:else if prefs.data}
		<Card pad="lg" class="preference-list">
			{#each keys as k (k)}
				<Toggle
					label={t(`notif.types.${k}`)}
					checked={!!prefs.data[k]}
					onchange={(v) => set(k, v)}
				/>
			{/each}
		</Card>
	{/if}
</div>

<style>
	.page.notification-preferences-page {
		max-inline-size: 820px;
	}
	:global(.push-card),
	:global(.preference-list) {
		border-radius: var(--r-lg);
	}
	:global(.push-card) {
		background: linear-gradient(
			115deg,
			color-mix(in srgb, var(--c-brand-soft) 45%, var(--c-surface)),
			var(--c-surface)
		);
	}
	:global(.preference-list > .stack) {
		gap: 0;
	}
	:global(.preference-list .toggle) {
		padding-block: var(--s-3);
		border-block-end: 1px solid var(--c-border);
	}
	:global(.preference-list .toggle:last-child) {
		border-block-end: 0;
	}
</style>

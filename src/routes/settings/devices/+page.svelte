<script lang="ts">
	import { Smartphone, Monitor, Tv, Globe, Tablet } from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import { t, fmtRelative, fmtDate } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { query } from '#lib/stores/query.svelte.ts';
	import { toasts } from '#lib/stores/toasts.svelte.ts';

	const devices = query(() => api.myDevices());
	const icons = {
		android: Smartphone,
		android_tv: Tv,
		windows: Monitor,
		web: Globe,
		ios_pwa: Tablet
	};
	let busy = $state<string | null>(null);

	async function revoke(id: string) {
		busy = id;
		try {
			await api.revokeDevice(id);
			await devices.reload();
		} catch (e) {
			toasts.error(e);
		} finally {
			busy = null;
		}
	}
</script>

<div class="page narrow settings-devices-page">
	<PageHeader title={t('devices.title')} subtitle={t('devices.body')} back="/settings" />
	{#if devices.loading && !devices.data}
		<Skeleton h={72} count={3} r="var(--r-md)" />
	{:else if devices.error}
		<ErrorState error={devices.error} onretry={devices.reload} />
	{:else if !devices.data?.length}
		<EmptyState title={t('common.empty')}>
			{#snippet icon()}<Globe size={40} />{/snippet}
		</EmptyState>
	{:else}
		{#each devices.data ?? [] as d (d.id)}
			{@const Icon = icons[d.platform] ?? Globe}
			<Card>
				<div class="row">
					<Icon size={24} />
					<div class="spacer">
						<strong>{d.name || t(`devices.platforms.${d.platform}`)}</strong>
						<p class="footnote muted">
							{t(`devices.platforms.${d.platform}`)} · {t('devices.lastSeen')}
							{fmtRelative(d.last_seen_at)} · {fmtDate(d.created_at)}
						</p>
					</div>
					{#if d.current}<Badge tone="brand">{t('devices.current')}</Badge>{:else}<Button
							size="sm"
							variant="danger"
							loading={busy === d.id}
							onclick={() => revoke(d.id)}
						>
							{t('devices.signOutDevice')}
						</Button>{/if}
				</div>
			</Card>
		{/each}
	{/if}
</div>

<style>
	.page.settings-devices-page {
		max-inline-size: 820px;
	}
	.page.settings-devices-page :global(.card) {
		border-radius: var(--r-md);
	}
	@media (max-width: 620px) {
		.page.settings-devices-page .row {
			align-items: flex-start;
			flex-wrap: wrap;
		}
		.page.settings-devices-page .row .spacer {
			flex-basis: calc(100% - 44px);
		}
	}
</style>

<script lang="ts">
	import { RefreshCw, Sparkles } from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import { t, fmtDate } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { query } from '#lib/stores/query.svelte.ts';
	import { toasts } from '#lib/stores/toasts.svelte.ts';
	import { updater } from '#lib/platform/updater.svelte.ts';
	import { appVersion, kind, can } from '#lib/platform/index.ts';

	const platform =
		kind === 'android' || kind === 'android_tv'
			? 'android'
			: kind === 'windows'
				? 'windows'
				: 'web';
	const history = query(() => api.releaseHistory(platform));
	let checking = $state(false);

	async function check() {
		checking = true;
		const found = await updater.checkNow().catch(() => false);
		checking = false;
		if (!found) toasts.success(t('settings.upToDate'));
	}

	async function forceRefresh() {
		// unregister the service worker and drop app caches; IndexedDB (downloads, outbox) is untouched
		const regs = (await navigator.serviceWorker?.getRegistrations?.()) ?? [];
		await Promise.all(regs.map((r) => r.unregister()));
		for (const k of await caches.keys())
			if (k.startsWith('app-') || k.startsWith('runtime')) await caches.delete(k);
		location.reload();
	}
</script>

<div class="page narrow settings-about-page">
	<PageHeader title={t('settings.about')} back="/settings" />
	<Card pad="lg">
		<div class="stack center">
			<span class="logo" aria-hidden="true">ت</span>
			<h2>{t('app.name')}</h2>
			<p class="muted num">
				{t('settings.version')}
				{appVersion} · {t(`devices.platforms.${kind}`)}
			</p>
			<Button loading={checking} onclick={check}>
				{#snippet icon()}<RefreshCw size={16} />{/snippet}{t('settings.checkUpdates')}
			</Button>
			{#if updater.phase === 'available' || updater.phase === 'ready'}
				<Button variant="tinted" onclick={() => updater.install()}>
					{#snippet icon()}<Sparkles size={16} />{/snippet}{t('update.install')}
					{updater.version ?? ''}
				</Button>
			{/if}
			{#if can.serviceWorker}<Button size="sm" variant="ghost" onclick={forceRefresh}>
					{t('settings.forceRefresh')}
				</Button>{/if}
		</div>
	</Card>
	{#if history.loading && !history.data}
		<Skeleton h={92} count={3} r="var(--r-md)" />
	{:else if history.error && !history.data}
		<ErrorState error={history.error} onretry={history.reload} />
	{:else if history.data?.length}
		<section class="stack">
			<h3>{t('settings.releaseNotes')}</h3>
			{#each history.data as r (r.version)}
				<Card>
					<div class="stack">
						<div class="row">
							<strong class="num">{r.version}</strong><span class="spacer"></span><span
								class="footnote muted"
							>
								{fmtDate(r.published_at)}
							</span>
						</div>
						{#if r.notes}<p class="notes">{r.notes}</p>{/if}
					</div>
				</Card>
			{/each}
		</section>
	{/if}
</div>

<style>
	.page.settings-about-page {
		max-inline-size: 800px;
	}
	.page.settings-about-page :global(.card) {
		border-radius: var(--r-lg);
	}
	.center {
		align-items: center;
		text-align: center;
	}
	.logo {
		display: grid;
		place-items: center;
		inline-size: 64px;
		block-size: 64px;
		border-radius: 20px;
		background: var(--c-brand);
		box-shadow: var(--shadow-2);
		color: var(--c-on-brand);
		font-size: 2rem;
		font-weight: 700;
	}
	.notes {
		white-space: pre-wrap;
		color: var(--c-text-2);
	}
</style>

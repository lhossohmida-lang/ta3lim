<script lang="ts">
	import { Smartphone, Monitor, Tv, Laptop, Globe } from '@lucide/svelte';
	import AuthLayout from '#lib/components/AuthLayout.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import { t, fmtRelative } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { session } from '#lib/stores/session.svelte.ts';
	import { toasts } from '#lib/stores/toasts.svelte.ts';

	let busy = $state<string | null>(null);
	const icons = {
		android: Smartphone,
		android_tv: Tv,
		windows: Monitor,
		web: Globe,
		ios_pwa: Laptop
	};

	async function revoke(id: string) {
		busy = id;
		try {
			await api.revokeDevice(id);
			await session.refresh();
		} catch (e) {
			toasts.error(e);
		} finally {
			busy = null;
		}
	}
</script>

<AuthLayout title={t('devices.limitTitle')} subtitle={t('devices.limitBody')}>
	<div class="stack">
		{#each session.limitDevices as d (d.id)}
			{@const Icon = icons[d.platform] ?? Globe}
			<Card>
				<div class="row">
					<Icon size={24} />
					<div class="spacer">
						<strong>{d.name || t(`devices.platforms.${d.platform}`)}</strong>
						<p class="footnote muted">
							{t(`devices.platforms.${d.platform}`)} · {t('devices.lastSeen')}
							{fmtRelative(d.last_seen_at)}
						</p>
					</div>
					<Button size="sm" variant="danger" loading={busy === d.id} onclick={() => revoke(d.id)}>
						{t('devices.signOutDevice')}
					</Button>
				</div>
			</Card>
		{/each}
	</div>
	<Button variant="ghost" onclick={() => session.signOut()}>{t('auth.logout')}</Button>
</AuthLayout>

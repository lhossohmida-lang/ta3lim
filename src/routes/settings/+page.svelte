<script lang="ts">
	import {
		CreditCard,
		Smartphone,
		Bell,
		Shield,
		Info,
		LogOut,
		Download,
		Moon,
		Languages,
		Database,
		Trash2,
		UserRound
	} from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import ListRow from '#lib/components/ui/ListRow.svelte';
	import Segmented from '#lib/components/ui/Segmented.svelte';
	import Input from '#lib/components/ui/Input.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import { t, i18n, fmtDate } from '#lib/i18n/index.svelte.ts';
	import { theme, type ThemePref } from '#lib/stores/theme.svelte.ts';
	import { session } from '#lib/stores/session.svelte.ts';
	import { toasts } from '#lib/stores/toasts.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { backend, isLocalBackend } from '#lib/services/backend.ts';
	import { action } from '#lib/stores/query.svelte.ts';
	import type { Locale } from '#lib/i18n/index.svelte.ts';

	let name = $state(session.me?.full_name ?? '');
	let themePref = $state<ThemePref>(theme.pref);
	let locale = $state<Locale>(i18n.locale);

	const saveName = action(async () => {
		await api.updateProfile({ full_name: name });
		await session.reloadMe();
		toasts.success(t('common.saved'));
	});

	async function setLocale(l: Locale) {
		i18n.set(l);
		await api.updateProfile({ locale: l }).catch(() => undefined);
	}

	async function resetLocal() {
		if (!confirm(t('settings.resetLocal') + '?')) return;
		await (await backend()).reset?.();
		localStorage.removeItem('ta3lim.local.session');
		location.assign('/');
	}
</script>

<div class="page narrow settings-page">
	<PageHeader title={t('settings.title')} />

	<Card pad="lg" class="profile-settings-card">
		<div class="stack">
			<div class="row">
				<UserRound size={20} />
				<h3 class="spacer">{t('settings.profile')}</h3>
				{#if session.me?.role === 'student'}
					{#if session.me.subscribed}<Badge tone="done">{t('sub.active')}</Badge>{:else}<Badge>
							{t('sub.inactive')}
						</Badge>{/if}
				{:else if session.me}<Badge tone="brand">{session.me.role}</Badge>{/if}
			</div>
			<Input label={t('auth.fullName')} bind:value={name} />
			<Button
				size="sm"
				variant="secondary"
				loading={saveName.busy}
				disabled={name.trim() === session.me?.full_name}
				onclick={() => saveName.run()}
			>
				{t('common.save')}
			</Button>
		</div>
	</Card>

	<Card pad="none" class="settings-links-card">
		{#if session.me?.role === 'student'}
			<ListRow href="/subscription" title={t('nav.subscription')}>
				{#snippet leading()}<CreditCard size={20} />{/snippet}
			</ListRow>
		{/if}
		<ListRow href="/downloads" title={t('nav.downloads')}>
			{#snippet leading()}<Download size={20} />{/snippet}
		</ListRow>
		<ListRow href="/settings/devices" title={t('settings.devices')}>
			{#snippet leading()}<Smartphone size={20} />{/snippet}
		</ListRow>
		<ListRow href="/settings/notifications" title={t('settings.notifications')}>
			{#snippet leading()}<Bell size={20} />{/snippet}
		</ListRow>
		<ListRow href="/settings/security" title={t('settings.security')}>
			{#snippet leading()}<Shield size={20} />{/snippet}
		</ListRow>
		<ListRow href="/settings/about" title={t('settings.about')}>
			{#snippet leading()}<Info size={20} />{/snippet}
		</ListRow>
	</Card>

	<Card pad="lg" class="preferences-card">
		<div class="stack">
			<div class="row">
				<Moon size={20} />
				<h3>{t('settings.appearance')}</h3>
			</div>
			<Segmented
				bind:value={themePref}
				onchange={(v) => theme.set(v)}
				options={[
					{ value: 'system', label: t('settings.theme.system') },
					{ value: 'light', label: t('settings.theme.light') },
					{ value: 'dark', label: t('settings.theme.dark') }
				]}
			/>
			<div class="row">
				<Languages size={20} />
				<h3>{t('settings.language')}</h3>
			</div>
			<Segmented
				bind:value={locale}
				onchange={(v) => setLocale(v)}
				options={[
					{ value: 'ar', label: 'العربية' },
					{ value: 'fr', label: 'Français' }
				]}
			/>
		</div>
	</Card>

	{#if isLocalBackend}
		<Card tone="muted">
			<div class="stack">
				<p class="row footnote"><Database size={16} /> {t('settings.backendLocal')}</p>
				<Button size="sm" variant="danger" onclick={resetLocal}>
					{#snippet icon()}<Trash2 size={16} />{/snippet}{t('settings.resetLocal')}
				</Button>
			</div>
		</Card>
	{/if}

	<Button variant="danger" block onclick={() => session.signOut()}>
		{#snippet icon()}<LogOut size={18} />{/snippet}{t('auth.logout')}
	</Button>
	<p class="footnote faint center">{t('app.name')} · {fmtDate(new Date())}</p>
</div>

<style>
	.page.settings-page {
		max-inline-size: 860px;
	}
	:global(.profile-settings-card),
	:global(.preferences-card) {
		border-radius: var(--r-lg);
	}
	:global(.profile-settings-card) {
		background: linear-gradient(
			115deg,
			color-mix(in srgb, var(--c-brand-soft) 44%, var(--c-surface)),
			var(--c-surface)
		);
	}
	:global(.settings-links-card) {
		border-radius: var(--r-lg);
		overflow: hidden;
	}
	.center {
		text-align: center;
	}
</style>

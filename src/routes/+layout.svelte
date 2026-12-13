<script lang="ts">
	import '../app.css';
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { afterNavigate, goto } from '$app/navigation';
	import { session } from '#lib/stores/session.svelte.ts';
	import { theme } from '#lib/stores/theme.svelte.ts';
	import { connectivity } from '#lib/stores/connectivity.svelte.ts';
	import { apply, t } from '#lib/i18n/index.svelte.ts';
	import { guard, NEUTRAL_ROUTES, PUBLIC_ROUTES } from '#lib/domain/routing.ts';
	import { isTv, kind, appVersion } from '#lib/platform/index.ts';
	import { focusScreen, installSpatialNav } from '#lib/platform/spatial-nav.ts';
	import { api } from '#lib/services/api.ts';
	import { backend } from '#lib/services/backend.ts';
	import { startPlatformServices } from '#lib/platform/services.ts';
	import AppShell from '#lib/components/AppShell.svelte';
	import Toaster from '#lib/components/ui/Toaster.svelte';
	import Spinner from '#lib/components/ui/Spinner.svelte';
	import UpdatePrompt from '#lib/components/UpdatePrompt.svelte';

	let { children } = $props();
	let unread = $state(0);

	const path = $derived(page.url.pathname);
	const bare = $derived(
		path === '/' ||
			[...PUBLIC_ROUTES, ...NEUTRAL_ROUTES, '/onboarding', '/devices/limit', '/mfa'].some(
				(r) => path === r || path.startsWith(r + '/')
			)
	);

	// Android TV: every new screen gets a focused control for the D-pad
	afterNavigate(({ type }) => {
		if (isTv && type !== 'enter') focusScreen();
	});

	onMount(() => {
		theme.init();
		apply();
		connectivity.init();
		if (isTv) document.documentElement.dataset.tv = '';
		const stopNav = isTv ? installSpatialNav() : undefined;
		void session.start();
		// The outbox (IndexedDB via Dexie, ~30 KB gzip) loads after first paint: no screen needs it to
		// render, and pages that queue work import it themselves.
		let stopOutbox: (() => void) | undefined;
		let mounted = true;
		void import('#lib/offline/outbox.ts').then(({ startOutbox }) => {
			if (mounted) stopOutbox = startOutbox();
		});
		void startPlatformServices();

		const report = (message: string) => {
			if (session.status !== 'ready') return;
			void api.reportError(message, location.pathname, kind, appVersion).catch(() => undefined);
		};
		const onError = (e: ErrorEvent) => report(String(e.message ?? e.error));
		const onRejection = (e: PromiseRejectionEvent) => report(String(e.reason?.message ?? e.reason));
		window.addEventListener('error', onError);
		window.addEventListener('unhandledrejection', onRejection);
		return () => {
			stopNav?.();
			mounted = false;
			stopOutbox?.();
			window.removeEventListener('error', onError);
			window.removeEventListener('unhandledrejection', onRejection);
		};
	});

	$effect(() => {
		const target = guard(path, session.status, session.me);
		if (target && target !== path) void goto(target, { replace: true });
	});

	$effect(() => {
		if (session.role) document.documentElement.dataset.role = session.role;
		else delete document.documentElement.dataset.role;
	});

	// unread notifications badge (realtime)
	$effect(() => {
		if (session.status !== 'ready') return;
		let stop: (() => void) | undefined;
		let alive = true;
		const refresh = async () => {
			try {
				const rows = await api.notifications(100);
				if (alive) unread = rows.filter((r) => !r.read_at).length;
			} catch {
				/* offline */
			}
		};
		void refresh();
		void backend().then((b) => {
			if (alive)
				stop = b.realtime.watch(
					'notifications',
					`user_id=eq.${session.me?.id}`,
					() => void refresh()
				);
		});
		const timer = setInterval(refresh, 60_000);
		return () => {
			alive = false;
			stop?.();
			clearInterval(timer);
		};
	});
</script>

<svelte:head>
	<title>{t('app.name')}</title>
</svelte:head>

{#if session.status === 'loading' && !bare}
	<div class="splash" aria-busy="true">
		<span class="logo" aria-hidden="true">ت</span>
		<Spinner size={22} />
	</div>
{:else if bare || session.status !== 'ready'}
	{@render children()}
{:else}
	<AppShell {unread}>{@render children()}</AppShell>
{/if}

<Toaster />
<UpdatePrompt />

<style>
	.splash {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: var(--s-6);
		min-block-size: 100dvh;
		color: var(--c-text-3);
	}
	.logo {
		display: grid;
		place-items: center;
		inline-size: 64px;
		block-size: 64px;
		border-radius: 20px;
		background: var(--c-brand);
		color: var(--c-on-brand);
		font-size: 2rem;
		font-weight: 700;
	}
</style>

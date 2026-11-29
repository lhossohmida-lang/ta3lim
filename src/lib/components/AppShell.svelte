<script lang="ts">
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import {
		House,
		Radio,
		Gamepad2,
		MessageCircle,
		CircleUserRound,
		Search,
		Bell,
		Library,
		CalendarClock,
		Download,
		LayoutDashboard,
		GraduationCap,
		CreditCard
	} from '@lucide/svelte';
	import { t } from '../i18n/index.svelte';
	import { session } from '../stores/session.svelte';
	import IconButton from './ui/IconButton.svelte';
	import ConnectivityBar from './ConnectivityBar.svelte';

	let { children, unread = 0 }: { children: Snippet; unread?: number } = $props();

	interface Item {
		href: string;
		label: string;
		icon: typeof House;
		match?: string[];
	}

	const primary = $derived.by<Item[]>(() => {
		const role = session.role;
		if (role === 'admin')
			return [
				{ href: '/admin', label: t('nav.admin'), icon: LayoutDashboard },
				{ href: '/teacher', label: t('nav.teacher'), icon: GraduationCap },
				{ href: '/live', label: t('nav.live'), icon: Radio },
				{ href: '/chat', label: t('nav.chat'), icon: MessageCircle },
				{ href: '/settings', label: t('nav.account'), icon: CircleUserRound }
			];
		if (role === 'teacher')
			return [
				{ href: '/teacher', label: t('nav.teacher'), icon: GraduationCap },
				{
					href: '/home',
					label: t('nav.home'),
					icon: House,
					match: ['/subjects', '/spaces', '/lessons']
				},
				{ href: '/live', label: t('nav.live'), icon: Radio },
				{ href: '/chat', label: t('nav.chat'), icon: MessageCircle },
				{ href: '/settings', label: t('nav.account'), icon: CircleUserRound }
			];
		return [
			{
				href: '/home',
				label: t('nav.home'),
				icon: House,
				match: ['/subjects', '/spaces', '/lessons']
			},
			{ href: '/live', label: t('nav.live'), icon: Radio },
			{ href: '/games', label: t('nav.games'), icon: Gamepad2 },
			{ href: '/chat', label: t('nav.chat'), icon: MessageCircle },
			{
				href: '/settings',
				label: t('nav.account'),
				icon: CircleUserRound,
				match: ['/subscription', '/downloads']
			}
		];
	});

	const secondary = $derived.by<Item[]>(() => {
		const items: Item[] = [
			{ href: '/bank', label: t('nav.bank'), icon: Library },
			{ href: '/deadlines', label: t('nav.deadlines'), icon: CalendarClock },
			{ href: '/downloads', label: t('nav.downloads'), icon: Download },
			{ href: '/search', label: t('nav.search'), icon: Search },
			{ href: '/notifications', label: t('nav.notifications'), icon: Bell }
		];
		if (session.role !== 'student')
			items.unshift({ href: '/games', label: t('nav.games'), icon: Gamepad2 });
		if (session.role === 'student')
			items.push({ href: '/subscription', label: t('nav.subscription'), icon: CreditCard });
		return items;
	});

	function active(item: Item): boolean {
		const p = page.url.pathname;
		if (p === item.href || p.startsWith(item.href + '/')) return true;
		return (item.match ?? []).some((m) => p.startsWith(m));
	}
</script>

<div class="shell">
	<aside class="sidebar" aria-label="navigation">
		<a class="brand touch" href="/">
			<span class="logo" aria-hidden="true">ت</span>
			<span>{t('app.name')}</span>
		</a>
		<nav>
			{#each primary as item (item.href)}
				{@const Icon = item.icon}
				<a
					href={item.href}
					class:active={active(item)}
					aria-current={active(item) ? 'page' : undefined}
				>
					<Icon size={20} /><span>{item.label}</span>
				</a>
			{/each}
			<hr />
			{#each secondary as item (item.href)}
				{@const Icon = item.icon}
				<a
					href={item.href}
					class:active={active(item)}
					aria-current={active(item) ? 'page' : undefined}
				>
					<Icon size={20} /><span>{item.label}</span>
					{#if item.href === '/notifications' && unread > 0}<span class="pill num">
							{unread}
						</span>{/if}
				</a>
			{/each}
		</nav>
	</aside>

	<div class="main">
		<header class="topbar">
			<a class="brand small touch" href="/">
				<span class="logo" aria-hidden="true">ت</span><span>{t('app.name')}</span>
			</a>
			<div class="spacer"></div>
			<IconButton label={t('nav.search')} href="/search"><Search size={22} /></IconButton>
			<IconButton label={t('nav.notifications')} href="/notifications" badge={unread}>
				<Bell size={22} />
			</IconButton>
		</header>
		<ConnectivityBar />
		<main id="main">{@render children()}</main>
	</div>

	<nav class="tabbar" aria-label="tabs">
		{#each primary as item (item.href)}
			{@const Icon = item.icon}
			<a
				href={item.href}
				class:active={active(item)}
				aria-current={active(item) ? 'page' : undefined}
			>
				<Icon size={22} />
				<span>{item.label}</span>
			</a>
		{/each}
	</nav>
</div>

<style>
	.shell {
		min-block-size: 100dvh;
	}
	.main {
		min-inline-size: 0;
		padding-block-end: calc(var(--tabbar-h) + env(safe-area-inset-bottom));
	}
	.brand {
		display: flex;
		align-items: center;
		gap: var(--s-2);
		color: var(--c-text);
		font: var(--t-title-3);
		font-weight: 700;
	}
	.logo {
		display: grid;
		place-items: center;
		inline-size: 32px;
		block-size: 32px;
		border-radius: 10px;
		background: var(--c-brand);
		color: var(--c-on-brand);
		font-size: 1.1rem;
		font-weight: 700;
	}
	.topbar {
		position: sticky;
		inset-block-start: 0;
		z-index: 20;
		display: flex;
		align-items: center;
		gap: var(--s-1);
		padding: calc(var(--s-2) + env(safe-area-inset-top)) var(--page-pad) var(--s-2);
		background: color-mix(in srgb, var(--c-bg) 86%, transparent);
		backdrop-filter: saturate(1.6) blur(14px);
		-webkit-backdrop-filter: saturate(1.6) blur(14px);
	}
	.sidebar {
		display: none;
	}
	.tabbar {
		position: fixed;
		z-index: 30;
		inset-inline: 0;
		inset-block-end: 0;
		display: grid;
		grid-template-columns: repeat(5, 1fr);
		block-size: calc(var(--tabbar-h) + env(safe-area-inset-bottom));
		padding-block-end: env(safe-area-inset-bottom);
		background: color-mix(in srgb, var(--c-surface) 92%, transparent);
		backdrop-filter: saturate(1.6) blur(14px);
		-webkit-backdrop-filter: saturate(1.6) blur(14px);
		border-block-start: 1px solid var(--c-border);
	}
	.tabbar a {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 2px;
		color: var(--c-text-3);
		font: var(--t-caption);
		font-size: 0.6875rem;
	}
	.tabbar a.active {
		color: var(--c-brand);
	}

	@media (min-width: 768px) {
		.shell {
			display: grid;
			grid-template-columns: var(--sidebar-w) 1fr;
		}
		.tabbar {
			display: none;
		}
		.main {
			padding-block-end: 0;
		}
		.brand.small {
			display: none;
		}
		.sidebar {
			position: sticky;
			inset-block-start: 0;
			display: flex;
			flex-direction: column;
			gap: var(--s-6);
			block-size: 100dvh;
			padding: var(--s-6) var(--s-4);
			border-inline-end: 1px solid var(--c-border);
			background: var(--c-surface);
			overflow-y: auto;
		}
		.sidebar nav {
			display: flex;
			flex-direction: column;
			gap: 2px;
		}
		.sidebar nav a {
			display: flex;
			align-items: center;
			gap: var(--s-3);
			min-block-size: 44px;
			padding-inline: var(--s-3);
			border-radius: var(--r-md);
			color: var(--c-text-2);
			font: var(--t-callout);
		}
		.sidebar nav a:hover {
			background: var(--c-surface-2);
		}
		.sidebar nav a.active {
			background: var(--c-brand-soft);
			color: var(--c-brand);
			font-weight: 600;
		}
		hr {
			border: 0;
			border-block-start: 1px solid var(--c-border);
			margin: var(--s-3) var(--s-2);
		}
		.pill {
			margin-inline-start: auto;
			min-inline-size: 22px;
			padding-inline: 6px;
			border-radius: var(--r-full);
			background: var(--c-danger);
			color: #fff;
			font: var(--t-caption);
			text-align: center;
		}
		.topbar {
			padding-block-start: var(--s-3);
		}
	}
	:global(:root[data-tv]) .sidebar nav a:focus {
		background: var(--c-brand);
		color: var(--c-on-brand);
	}
</style>

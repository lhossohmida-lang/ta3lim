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
		CreditCard,
		Users,
		BookOpen,
		BadgeCheck,
		ScrollText,
		Bot,
		ChartColumn,
		Settings,
		Menu
	} from '@lucide/svelte';
	import { t } from '../i18n/index.svelte';
	import { session } from '../stores/session.svelte';
	import IconButton from './ui/IconButton.svelte';
	import Sheet from './ui/Sheet.svelte';
	import ConnectivityBar from './ConnectivityBar.svelte';

	let { children, unread = 0 }: { children: Snippet; unread?: number } = $props();
	let menuOpen = $state(false);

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
				{
					href: '/admin',
					label: t('nav.admin'),
					icon: LayoutDashboard,
					match: ['/admin/spaces', '/admin/lessons']
				},
				{ href: '/admin/users', label: t('admin.users'), icon: Users },
				{ href: '/admin/payments', label: t('admin.payments'), icon: CreditCard },
				{ href: '/admin/subscriptions', label: t('admin.subscriptions'), icon: BadgeCheck },
				{ href: '/admin/settings', label: t('admin.settings'), icon: Settings }
			];
		if (role === 'teacher')
			return [
				{
					href: '/teacher',
					label: t('nav.teacher'),
					icon: GraduationCap,
					match: ['/teacher/spaces', '/teacher/lessons']
				},
				{ href: '/teacher/grading', label: t('teacher.grading'), icon: ScrollText },
				{ href: '/teacher/late', label: t('teacher.late'), icon: CalendarClock },
				{ href: '/teacher/live', label: t('live.schedule'), icon: Radio },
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
		if (session.role === 'admin')
			return [
				{ href: '/admin/teachers', label: t('admin.teachers'), icon: GraduationCap },
				{ href: '/admin/subjects', label: t('admin.subjects'), icon: BookOpen },
				{ href: '/admin/chats', label: t('admin.chats'), icon: MessageCircle },
				{ href: '/admin/broadcast', label: t('admin.broadcast'), icon: Bell },
				{ href: '/admin/late', label: t('admin.late'), icon: CalendarClock },
				{ href: '/admin/audit', label: t('admin.audit'), icon: ScrollText },
				{ href: '/admin/ai', label: t('admin.ai'), icon: Bot },
				{ href: '/admin/games', label: t('admin.games'), icon: Gamepad2 },
				{ href: '/admin/bank', label: t('admin.bank'), icon: Library },
				{ href: '/admin/releases', label: t('admin.releases'), icon: Download },
				{ href: '/live', label: t('nav.live'), icon: Radio },
				{ href: '/notifications', label: t('nav.notifications'), icon: Bell },
				{ href: '/settings', label: t('nav.account'), icon: CircleUserRound }
			];
		if (session.role === 'teacher')
			return [
				{ href: '/teacher/stats', label: t('teacher.stats'), icon: ChartColumn },
				{ href: '/teacher/profile', label: t('teacher.editProfile'), icon: CircleUserRound },
				{ href: '/teacher/trash', label: t('teacher.trash'), icon: Download },
				{ href: '/teacher/ai', label: t('ai.title'), icon: Bot },
				{ href: '/live', label: t('nav.live'), icon: Radio },
				{ href: '/chat', label: t('nav.chat'), icon: MessageCircle },
				{ href: '/notifications', label: t('nav.notifications'), icon: Bell }
			];
		return [
			{ href: '/bank', label: t('nav.bank'), icon: Library },
			{ href: '/deadlines', label: t('nav.deadlines'), icon: CalendarClock },
			{ href: '/downloads', label: t('nav.downloads'), icon: Download },
			{ href: '/search', label: t('nav.search'), icon: Search },
			{ href: '/notifications', label: t('nav.notifications'), icon: Bell },
			{ href: '/subscription', label: t('nav.subscription'), icon: CreditCard }
		];
	});

	function active(item: Item): boolean {
		const p = page.url.pathname;
		if (p === item.href) return true;
		if (item.href !== '/admin' && item.href !== '/teacher' && p.startsWith(item.href + '/'))
			return true;
		return (item.match ?? []).some((m) => p.startsWith(m));
	}
</script>

<div class="shell">
	<aside class="sidebar" aria-label="navigation">
		<a class="brand touch" href="/">
			<span class="logo" aria-hidden="true"><GraduationCap size={22} /></span>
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
				<span class="logo" aria-hidden="true"><GraduationCap size={20} /></span><span>
					{t('app.name')}
				</span>
			</a>
			<div class="spacer"></div>
			{#if session.role === 'student'}<IconButton label={t('nav.search')} href="/search">
					<Search size={22} />
				</IconButton>{/if}
			<IconButton label={t('nav.notifications')} href="/notifications" badge={unread}>
				<Bell size={22} />
			</IconButton>
			<span class="mobile-more">
				<IconButton label={t('common.more')} onclick={() => (menuOpen = true)}>
					<Menu size={22} />
				</IconButton>
			</span>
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
				<span class="ic"><Icon size={22} /></span>
				<span>{item.label}</span>
			</a>
		{/each}
	</nav>
</div>

<Sheet bind:open={menuOpen} title={t('common.more')}>
	<nav class="more-nav" aria-label={t('common.more')}>
		{#each secondary as item (item.href)}
			{@const Icon = item.icon}
			<a
				href={item.href}
				onclick={() => (menuOpen = false)}
				aria-current={active(item) ? 'page' : undefined}
			>
				<Icon size={20} />
				<span>{item.label}</span>
				{#if item.href === '/notifications' && unread > 0}<span class="pill num">
						{unread}
					</span>{/if}
			</a>
		{/each}
	</nav>
</Sheet>

<style>
	.shell {
		min-block-size: 100dvh;
	}
	.main {
		min-inline-size: 0;
		padding-block-end: calc(var(--tabbar-h) + env(safe-area-inset-bottom));
	}
	/* design.md §3.8.1: logo tile + wordmark at inline-start, icon buttons at inline-end */
	.brand {
		display: flex;
		align-items: center;
		gap: var(--s-2);
		color: var(--c-wordmark);
		font: var(--t-wordmark);
	}
	.logo {
		display: grid;
		place-items: center;
		inline-size: 32px;
		block-size: 32px;
		border-radius: 8px;
		background: var(--g-logo);
		box-shadow: inset 0 0 0 1px var(--c-rim);
		color: #ffffff;
	}
	/* The header sits on the page gradient and scrolls with the page, as drawn */
	.topbar {
		display: flex;
		align-items: center;
		gap: var(--s-1);
		padding: calc(var(--s-3) + env(safe-area-inset-top)) var(--page-pad) var(--s-1);
	}
	.mobile-more {
		display: inline-flex;
	}
	.more-nav {
		display: flex;
		flex-direction: column;
		gap: var(--s-1);
	}
	.more-nav a {
		display: flex;
		align-items: center;
		gap: var(--s-3);
		min-block-size: 48px;
		padding-inline: var(--s-3);
		border-radius: var(--r-md);
		color: var(--c-text-2);
	}
	.more-nav a[aria-current='page'] {
		background: var(--c-brand-soft);
		color: var(--c-brand);
		font-weight: 600;
	}
	.more-nav .pill {
		margin-inline-start: auto;
		min-inline-size: 22px;
		padding-inline: 6px;
		border-radius: var(--r-full);
		background: var(--c-danger);
		color: #fff;
		font: var(--t-caption);
		text-align: center;
	}
	.sidebar {
		display: none;
	}
	/* design.md §3.8.21: opaque role-tinted bar, hairline + soft upward glow */
	.tabbar {
		position: fixed;
		z-index: 30;
		inset-inline: 0;
		inset-block-end: 0;
		display: grid;
		grid-template-columns: repeat(5, 1fr);
		block-size: calc(var(--tabbar-h) + env(safe-area-inset-bottom));
		padding-block-end: env(safe-area-inset-bottom);
		background: var(--c-nav-bg);
		border-block-start: 1px solid var(--c-nav-line);
		box-shadow:
			inset 0 1px 0 var(--c-rim-inner),
			var(--shadow-nav);
	}
	.tabbar a {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 2px;
		color: var(--c-nav-text);
		font: var(--t-caption);
	}
	.tabbar .ic {
		display: grid;
		place-items: center;
		inline-size: 40px;
		block-size: 28px;
		border-radius: var(--r-sm);
		transition:
			background-color var(--d-base) var(--ease),
			transform var(--d-base) var(--ease);
	}
	.tabbar a.active {
		color: var(--c-nav-active);
		font-weight: 700;
	}
	.tabbar a.active .ic {
		background: var(--c-nav-pill);
		color: var(--c-nav-active-icon);
	}
	.tabbar a.active .ic :global(svg) {
		fill: color-mix(in srgb, currentColor 18%, transparent);
	}

	@media (min-width: 768px) {
		.mobile-more {
			display: none;
		}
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
			border-inline-end: 1px solid var(--c-nav-line);
			background: var(--c-nav-bg);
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
			color: var(--c-nav-text);
			font: var(--t-callout);
		}
		.sidebar nav a:hover {
			background: var(--c-surface-2);
		}
		.sidebar nav a.active {
			background: var(--c-nav-pill);
			color: var(--c-nav-active);
			font-weight: 700;
		}
		:global(:root[data-role='student']) .sidebar nav a.active {
			background: var(--c-brand-soft);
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

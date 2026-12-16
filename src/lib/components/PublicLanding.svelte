<script lang="ts">
	import {
		BookOpen,
		ChevronRight,
		Gamepad2,
		GraduationCap,
		Library,
		ListChecks,
		LogIn,
		Play,
		Radio,
		UserPlus,
		WifiOff
	} from '@lucide/svelte';
	import BrandLogo from '#lib/components/BrandLogo.svelte';
	import { t, i18n } from '#lib/i18n/index.svelte.ts';
	import { isIos, isStandalone } from '#lib/platform/index.ts';

	// tone: colour of the icon tile (styles below). Every feature needs an account, so each card
	// leads to sign-up; returning users have the sign-in button.
	const features = $derived([
		{
			icon: Play,
			tone: 'violet',
			solid: true,
			title: t('lessonType.video'),
			body: t('sub.benefits.0')
		},
		{
			icon: ListChecks,
			tone: 'blue',
			solid: false,
			title: t('lessonType.qcm'),
			body: t('sub.benefits.1')
		},
		{ icon: Radio, tone: 'green', solid: false, title: t('live.title'), body: t('sub.benefits.2') },
		{
			icon: WifiOff,
			tone: 'orange',
			solid: false,
			title: t('nav.downloads'),
			body: t('sub.benefits.3')
		},
		{
			icon: Library,
			tone: 'pink',
			solid: false,
			title: t('bank.title'),
			body: t('sub.benefits.4')
		},
		{
			icon: Gamepad2,
			tone: 'cyan',
			solid: false,
			title: t('games.title'),
			body: t('games.subtitle')
		}
	]);
</script>

<div class="welcome">
	<!-- decoration only: vector shapes and gradients, never an image, so none can become the LCP -->
	<div class="backdrop" aria-hidden="true">
		<span class="bubble b1"></span>
		<span class="bubble b2"></span>
		<span class="bubble b3"></span>
		<span class="bubble b4"></span>
		<GraduationCap class="deco cap" size={104} strokeWidth={1.25} />
		<BookOpen class="deco book" size={92} strokeWidth={1.25} />
	</div>

	<!-- no entrance animation: the hero is the LCP element of the prerendered landing -->
	<section class="hero">
		<div class="logo"><BrandLogo height={112} alt={t('app.name')} /></div>
		<h1>
			<svg class="spark flip-rtl" viewBox="0 0 24 24" aria-hidden="true">
				<path d="M15 13 14 3M10 15 4 8" />
			</svg>
			{t('auth.welcomeTitle')}
		</h1>
		<p class="lead">{t('auth.welcomeBody')}</p>
		<svg class="swoosh" width="240" height="20" viewBox="0 0 240 20" aria-hidden="true">
			<defs>
				<linearGradient id="welcome-swoosh">
					<stop offset="0" stop-color="currentColor" stop-opacity="0.2" />
					<stop offset="0.55" stop-color="currentColor" />
					<stop offset="1" stop-color="currentColor" stop-opacity="0.25" />
				</linearGradient>
			</defs>
			<path d="M4 17C70 1 166-2 236 5 166 6 76 11 4 17Z" fill="url(#welcome-swoosh)" />
		</svg>
		<div class="cta">
			<a class="btn-cta primary" href="/register">
				<UserPlus size={22} />
				<span>{t('auth.register')}</span>
			</a>
			<a class="btn-cta outline" href="/login">
				<LogIn size={22} class="flip-rtl" />
				<span>{t('auth.login')}</span>
			</a>
		</div>
		{#if isIos && !isStandalone}
			<p class="ios footnote">
				📲 Safari: <strong>{t('auth.iosInstallSteps')}</strong>
				{t('auth.iosInstallWhy')}
			</p>
		{/if}
	</section>

	<section class="features">
		{#each features as f (f.title)}
			{@const Icon = f.icon}
			<a class="feature" href="/register">
				<span class="ic {f.tone}"><Icon size={24} fill={f.solid ? 'currentColor' : 'none'} /></span>
				<div class="text">
					<h2>{f.title}</h2>
					<p>{f.body}</p>
				</div>
				<ChevronRight class="chev flip-rtl" size={22} />
			</a>
		{/each}
	</section>

	<footer class="lang">
		<button
			type="button"
			class="touch"
			class:active={i18n.locale === 'ar'}
			onclick={() => i18n.set('ar')}
		>
			العربية
		</button>
		<button
			type="button"
			class="touch"
			class:active={i18n.locale === 'fr'}
			onclick={() => i18n.set('fr')}
		>
			Français
		</button>
	</footer>

	<svg class="wave" viewBox="0 0 1440 140" preserveAspectRatio="none" aria-hidden="true">
		<defs>
			<linearGradient id="welcome-wave">
				<stop offset="0" class="wa" />
				<stop offset="1" class="wb" />
			</linearGradient>
		</defs>
		<path class="back" d="M0 72C240 18 480 22 720 62s480 70 720-6V140H0Z" />
		<path d="M0 104C260 62 520 70 760 100s480 34 680-14V140H0Z" />
	</svg>
</div>

<style>
	.welcome {
		/* this screen's palette: the logo's violet (owner's design, D-052) */
		--w-bg: #f4f0fd;
		--w-glow: rgb(255 255 255 / 0.8);
		--w-ink: #2a1261;
		--w-ink-2: #4a3b7c;
		--w-accent: #6d28d9;
		--w-line: #8b5cf6;
		--w-card: #ffffff;
		--w-card-line: rgb(109 40 217 / 0.08);
		--w-shadow: 0 12px 30px rgb(76 29 149 / 0.08), 0 2px 6px rgb(76 29 149 / 0.05);
		--w-bubble: #e9e1fc;
		--w-deco: #b8a4ee;
		--w-deco-fill: #e4daf9;
		--w-wave-a: #c4b5fd;
		--w-wave-b: #7c3aed;
		position: relative;
		isolation: isolate;
		overflow: hidden;
		min-block-size: 100dvh;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--s-10);
		padding: calc(var(--s-10) + env(safe-area-inset-top)) var(--s-4)
			calc(6.5rem + env(safe-area-inset-bottom));
		background:
			radial-gradient(ellipse 30rem 18rem at 50% 8rem, var(--w-glow), transparent 70%), var(--w-bg);
		color: var(--w-ink);
	}

	.backdrop {
		position: absolute;
		inset: 0;
		z-index: -1;
		max-inline-size: 72rem;
		margin-inline: auto;
		pointer-events: none;
	}
	.bubble {
		position: absolute;
		border-radius: 50%;
		background: var(--w-bubble);
	}
	.b1 {
		inline-size: 12rem;
		block-size: 12rem;
		inset-block-start: -3.5rem;
		inset-inline-start: -5rem;
	}
	.b2 {
		inline-size: 4.5rem;
		block-size: 4.5rem;
		inset-block-start: 10rem;
		inset-inline-start: -2rem;
	}
	.b3 {
		inline-size: 2.75rem;
		block-size: 2.75rem;
		inset-block-start: 8.5rem;
		inset-inline-end: 4.75rem;
	}
	.b4 {
		inline-size: 1.5rem;
		block-size: 1.5rem;
		inset-block-start: 11rem;
		inset-inline-end: 1rem;
	}
	.backdrop :global(.deco) {
		position: absolute;
		color: var(--w-deco);
	}
	.backdrop :global(.cap) {
		inset-block-start: 4.25rem;
		inset-inline-end: -0.5rem;
		fill: var(--w-deco-fill);
		transform: rotate(-14deg);
	}
	.backdrop :global(.book) {
		inset-block-start: 6.5rem;
		inset-inline-start: -0.25rem;
		transform: rotate(12deg);
	}

	.hero {
		inline-size: 100%;
		max-inline-size: 30rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--s-3);
		text-align: center;
	}
	/* no filter here: a drop-shadow widens the image's painted area (blur 24px → 274×236 instead of
	   130×112), making the logo the largest paint; it loads after first paint and LCP would wait for it */
	.logo {
		margin-block-end: var(--s-2);
	}
	h1 {
		position: relative;
		font: var(--t-display);
		color: var(--w-ink);
	}
	.spark {
		position: absolute;
		inset-block-start: -1.1rem;
		inset-inline-start: -1.2rem;
		inline-size: 1.75rem;
		block-size: 1.75rem;
		fill: none;
		stroke: var(--w-accent);
		stroke-width: 3;
		stroke-linecap: round;
	}
	.lead {
		max-inline-size: 26rem;
		color: var(--w-ink-2);
		font-size: 1.0625rem;
		font-weight: 500;
		line-height: 1.8;
	}
	.swoosh {
		inline-size: 13rem;
		block-size: auto;
		margin-block-start: calc(-1 * var(--s-1));
		color: var(--w-line);
	}

	.cta {
		inline-size: 100%;
		display: grid;
		gap: var(--s-3);
		margin-block-start: var(--s-3);
	}
	.btn-cta {
		min-block-size: 3.5rem;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: var(--s-3);
		padding-inline: var(--s-6);
		border: 1.5px solid transparent;
		border-radius: 999px;
		font-size: 1.125rem;
		font-weight: 700;
		text-decoration: none;
		transition:
			transform 0.15s ease,
			box-shadow 0.2s ease,
			background-color 0.2s ease;
	}
	.primary {
		color: #fff;
		/* white text stays above 5.7:1 from #7c3aed onwards; the lighter start is under no text */
		background: linear-gradient(var(--g-dir), #8b5cf6 0%, #7c3aed 30%, #5b21b6 100%) border-box;
		box-shadow:
			0 12px 26px rgb(109 40 217 / 0.3),
			inset 0 1px 0 rgb(255 255 255 / 0.22);
	}
	.outline {
		border-color: var(--w-line);
		background: rgb(255 255 255 / 0.6);
		color: var(--w-ink);
	}
	.outline :global(svg) {
		color: var(--w-accent);
	}
	@media (hover: hover) {
		.btn-cta:hover {
			transform: translateY(-1px);
		}
		.primary:hover {
			box-shadow:
				0 16px 32px rgb(109 40 217 / 0.36),
				inset 0 1px 0 rgb(255 255 255 / 0.22);
		}
		.outline:hover {
			background: var(--w-card);
		}
	}
	.btn-cta:active {
		transform: scale(0.98);
	}
	.ios {
		padding: var(--s-3);
		border: 1px solid var(--w-card-line);
		border-radius: var(--r-md);
		background: var(--w-card);
		color: var(--w-ink-2);
	}

	.features {
		inline-size: 100%;
		max-inline-size: 60rem;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(17rem, 1fr));
		gap: var(--s-4);
	}
	.feature {
		display: flex;
		align-items: center;
		gap: var(--s-4);
		padding: var(--s-4);
		border: 1px solid var(--w-card-line);
		border-radius: 24px;
		background: var(--w-card);
		box-shadow: var(--w-shadow);
		color: inherit;
		text-decoration: none;
		transition:
			transform 0.15s ease,
			box-shadow 0.2s ease;
	}
	@media (hover: hover) {
		.feature:hover {
			transform: translateY(-2px);
			box-shadow: 0 16px 36px rgb(76 29 149 / 0.12);
		}
	}
	.ic {
		flex: none;
		display: grid;
		place-items: center;
		inline-size: 3.5rem;
		block-size: 3.5rem;
		border-radius: 18px;
		background: var(--tile);
		color: var(--tone);
	}
	.ic.violet {
		--tile: #efe8ff;
		--tone: #6d28d9;
	}
	.ic.blue {
		--tile: #e1ecff;
		--tone: #1d4ed8;
	}
	.ic.green {
		--tile: #dcf6e9;
		--tone: #047857;
	}
	.ic.orange {
		--tile: #ffedd9;
		--tone: #c2410c;
	}
	.ic.pink {
		--tile: #fde6f2;
		--tone: #be185d;
	}
	.ic.cyan {
		--tile: #d9f5fa;
		--tone: #0e7490;
	}
	.text {
		flex: 1;
		min-inline-size: 0;
		display: grid;
		gap: var(--s-1);
	}
	.text h2 {
		font: var(--t-title-3);
		font-weight: 700;
		color: var(--w-ink);
	}
	.text p {
		font: var(--t-callout);
		color: var(--w-ink-2);
	}
	.feature :global(.chev) {
		flex: none;
		color: var(--w-accent);
	}

	.lang {
		display: flex;
		gap: var(--s-3);
	}
	.lang button {
		border: 0;
		background: none;
		color: var(--w-ink-2);
		cursor: pointer;
		font: var(--t-footnote);
	}
	.lang .active {
		color: var(--w-accent);
		font-weight: 700;
	}

	.wave {
		position: absolute;
		inset-inline: 0;
		inset-block-end: 0;
		z-index: -1;
		inline-size: 100%;
		max-inline-size: none;
		block-size: 5.5rem;
	}
	.wave path {
		fill: url(#welcome-wave);
	}
	.wave .back {
		opacity: 0.35;
	}
	.wa {
		stop-color: var(--w-wave-a);
	}
	.wb {
		stop-color: var(--w-wave-b);
	}

	:global(:root[data-theme='dark']) .welcome {
		--w-bg: #100a22;
		--w-glow: rgb(124 58 237 / 0.18);
		--w-ink: #f3eeff;
		--w-ink-2: #c8bdee;
		--w-accent: #c4b5fd;
		--w-line: #8b5cf6;
		--w-card: #1b1336;
		--w-card-line: rgb(167 139 250 / 0.16);
		--w-shadow: 0 12px 32px rgb(0 0 0 / 0.35);
		--w-bubble: #1c1439;
		--w-deco: #4a3a82;
		--w-deco-fill: #1f1642;
		--w-wave-a: #4c1d95;
		--w-wave-b: #6d28d9;
	}
	:global(:root[data-theme='dark']) .outline {
		background: rgb(27 19 54 / 0.6);
	}
	:global(:root[data-theme='dark']) .ic.violet {
		--tile: rgb(139 92 246 / 0.2);
		--tone: #c4b5fd;
	}
	:global(:root[data-theme='dark']) .ic.blue {
		--tile: rgb(59 130 246 / 0.2);
		--tone: #93c5fd;
	}
	:global(:root[data-theme='dark']) .ic.green {
		--tile: rgb(16 185 129 / 0.18);
		--tone: #6ee7b7;
	}
	:global(:root[data-theme='dark']) .ic.orange {
		--tile: rgb(249 115 22 / 0.18);
		--tone: #fdba74;
	}
	:global(:root[data-theme='dark']) .ic.pink {
		--tile: rgb(236 72 153 / 0.18);
		--tone: #f9a8d4;
	}
	:global(:root[data-theme='dark']) .ic.cyan {
		--tile: rgb(6 182 212 / 0.18);
		--tone: #67e8f9;
	}
</style>

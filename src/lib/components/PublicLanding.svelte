<script lang="ts">
	import { PlayCircle, ListChecks, Radio, Gamepad2, Library, WifiOff } from '@lucide/svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import { t, i18n } from '#lib/i18n/index.svelte.ts';
	import { isIos, isStandalone } from '#lib/platform/index.ts';

	const features = $derived([
		{ icon: PlayCircle, title: t('lessonType.video'), body: t('sub.benefits.0') },
		{ icon: ListChecks, title: t('lessonType.qcm'), body: t('sub.benefits.1') },
		{ icon: Radio, title: t('live.title'), body: t('sub.benefits.2') },
		{ icon: WifiOff, title: t('nav.downloads'), body: t('sub.benefits.3') },
		{ icon: Library, title: t('bank.title'), body: t('sub.benefits.4') },
		{ icon: Gamepad2, title: t('games.title'), body: t('games.subtitle') }
	]);
</script>

<div class="welcome">
	<!-- no entrance animation: the hero is the LCP element of the prerendered landing -->
	<section class="hero">
		<span class="logo" aria-hidden="true">ت</span>
		<h1>{t('auth.welcomeTitle')}</h1>
		<p class="muted">{t('auth.welcomeBody')}</p>
		<div class="cta">
			<Button size="lg" href="/register" block>{t('auth.register')}</Button>
			<Button size="lg" variant="secondary" href="/login" block>{t('auth.login')}</Button>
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
			<div class="feature">
				<span class="ic"><Icon size={22} /></span>
				<div>
					<h3>{f.title}</h3>
					<p class="muted footnote">{f.body}</p>
				</div>
			</div>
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
</div>

<style>
	.welcome {
		min-block-size: 100dvh;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--s-10);
		padding: calc(var(--s-14) + env(safe-area-inset-top)) var(--s-4) var(--s-8);
	}
	.hero {
		max-inline-size: 460px;
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
		gap: var(--s-4);
	}
	.logo {
		display: grid;
		place-items: center;
		inline-size: 76px;
		block-size: 76px;
		border-radius: 24px;
		background: var(--c-brand);
		color: var(--c-on-brand);
		font-size: 2.3rem;
		font-weight: 700;
		margin-block-end: var(--s-2);
	}
	h1 {
		font: var(--t-display);
	}
	.cta {
		inline-size: 100%;
		display: flex;
		flex-direction: column;
		gap: var(--s-3);
		margin-block-start: var(--s-4);
	}
	.ios {
		padding: var(--s-3);
		border-radius: var(--r-md);
		background: var(--c-surface-2);
	}
	.features {
		inline-size: 100%;
		max-inline-size: 880px;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
		gap: var(--s-4);
	}
	.feature {
		display: flex;
		gap: var(--s-3);
		padding: var(--s-4);
		border-radius: var(--r-md);
		background: var(--c-surface);
		border: 1px solid var(--c-border);
	}
	.ic {
		flex: none;
		display: grid;
		place-items: center;
		inline-size: 40px;
		block-size: 40px;
		border-radius: 12px;
		background: var(--c-brand-soft);
		color: var(--c-brand);
	}
	.lang {
		display: flex;
		gap: var(--s-3);
	}
	.lang button {
		border: 0;
		background: none;
		color: var(--c-text-3);
		cursor: pointer;
		font: var(--t-footnote);
	}
	.lang .active {
		color: var(--c-brand);
		font-weight: 600;
	}
</style>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import { t, i18n } from '../i18n/index.svelte';
	let {
		title,
		subtitle,
		children,
		footer
	}: { title: string; subtitle?: string; children: Snippet; footer?: Snippet } = $props();
</script>

<svelte:head><title>{title} — {t('app.name')}</title></svelte:head>

<div class="auth">
	<div class="panel enter">
		<a class="brand touch" href="/welcome">
			<span class="logo" aria-hidden="true">ت</span><span>{t('app.name')}</span>
		</a>
		<div class="head">
			<h1>{title}</h1>
			{#if subtitle}<p class="muted">{subtitle}</p>{/if}
		</div>
		{@render children()}
		{#if footer}<p class="foot">{@render footer()}</p>{/if}
	</div>
	<div class="lang">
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
	</div>
</div>

<style>
	.auth {
		min-block-size: 100dvh;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: var(--s-6);
		padding: var(--s-6) var(--s-4);
		padding-block-start: calc(var(--s-6) + env(safe-area-inset-top));
	}
	.panel {
		inline-size: 100%;
		max-inline-size: 420px;
		display: flex;
		flex-direction: column;
		gap: var(--s-6);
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
		inline-size: 40px;
		block-size: 40px;
		border-radius: 12px;
		background: var(--c-brand);
		color: var(--c-on-brand);
		font-size: 1.3rem;
	}
	.head {
		display: flex;
		flex-direction: column;
		gap: var(--s-2);
	}
	.foot {
		text-align: center;
		font: var(--t-callout);
		font-weight: 400;
		color: var(--c-text-2);
	}
	.lang {
		display: flex;
		gap: var(--s-2);
	}
	.lang button {
		border: 0;
		background: none;
		color: var(--c-text-3);
		font: var(--t-footnote);
		cursor: pointer;
		padding: var(--s-2);
	}
	.lang .active {
		color: var(--c-brand);
		font-weight: 600;
	}
</style>

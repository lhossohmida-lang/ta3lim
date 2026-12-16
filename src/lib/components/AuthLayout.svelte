<script lang="ts">
	import type { Snippet } from 'svelte';
	import BrandLogo from './BrandLogo.svelte';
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
	<div class="auth-frame">
		<section class="auth-art" aria-hidden="true">
			<div class="art-glow"></div>
			<div class="art-logo"><BrandLogo height={240} lazy /></div>
			<p class="art-copy">{t('app.tagline')}</p>
		</section>
		<div class="panel enter">
			<a class="brand touch" href="/welcome"><BrandLogo height={56} alt={t('app.name')} /></a>
			<div class="head">
				<h1>{title}</h1>
				{#if subtitle}<p class="muted">{subtitle}</p>{/if}
			</div>
			{@render children()}
			{#if footer}<p class="foot">{@render footer()}</p>{/if}
		</div>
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
		padding: clamp(20px, 5vw, 64px) var(--s-4);
		padding-block-start: calc(clamp(20px, 5vw, 64px) + env(safe-area-inset-top));
		background:
			radial-gradient(ellipse at 16% 18%, rgb(95 129 245 / 0.14), transparent 26rem),
			radial-gradient(ellipse at 82% 88%, rgb(40 198 177 / 0.12), transparent 28rem),
			linear-gradient(145deg, #f6f8ff, #eefaf8);
	}
	.auth-frame {
		inline-size: min(100%, 1040px);
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(340px, 440px);
		align-items: center;
		gap: clamp(28px, 6vw, 76px);
		direction: ltr;
	}
	.panel {
		inline-size: 100%;
		max-inline-size: 440px;
		display: flex;
		flex-direction: column;
		gap: var(--s-6);
		padding: clamp(24px, 4vw, 40px);
		border: 1px solid rgb(139 155 214 / 0.2);
		border-radius: 28px;
		background: rgb(255 255 255 / 0.82);
		box-shadow: 0 24px 70px rgb(52 76 152 / 0.12);
		backdrop-filter: blur(22px) saturate(140%);
		-webkit-backdrop-filter: blur(22px) saturate(140%);
		direction: rtl;
	}
	.auth-art {
		position: relative;
		min-block-size: 430px;
		display: flex;
		flex-direction: column;
		justify-content: center;
		padding: clamp(24px, 5vw, 56px);
		border: 1px solid rgb(255 255 255 / 0.75);
		border-radius: 36px;
		background: linear-gradient(140deg, rgb(92 116 230 / 0.12), rgb(91 221 197 / 0.12));
		overflow: hidden;
		direction: rtl;
	}
	.art-glow {
		position: absolute;
		inset: 13% 12% 21%;
		border-radius: 50%;
		background: linear-gradient(135deg, #7c89ef 0%, #52cfbf 100%);
		filter: blur(2px);
		opacity: 0.32;
	}
	.art-logo {
		position: relative;
		min-block-size: 280px;
		display: grid;
		place-items: center;
	}
	.art-copy {
		position: relative;
		margin-block-start: var(--s-2);
		text-align: center;
		font: var(--t-title-3);
		color: #4c5d91;
	}
	:global(.auth .btn.primary) {
		background: linear-gradient(100deg, #148d9b, #4b5fdb);
		box-shadow: 0 10px 24px rgb(70 94 207 / 0.22);
	}
	:global(.auth .btn.primary:hover) {
		filter: brightness(1.04);
		background: linear-gradient(100deg, #117b88, #3d50c3);
	}
	.brand {
		display: flex;
		align-items: center;
		align-self: start;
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
	/* dark mode: the glass panel and light backdrop above would put light text on white */
	:global(:root[data-theme='dark']) .auth {
		background:
			radial-gradient(ellipse at 16% 18%, rgb(95 129 245 / 0.14), transparent 26rem),
			radial-gradient(ellipse at 82% 88%, rgb(40 198 177 / 0.1), transparent 28rem), var(--c-bg);
	}
	:global(:root[data-theme='dark']) .panel {
		border-color: var(--c-border);
		background: var(--c-surface);
		box-shadow: 0 24px 70px rgb(0 0 0 / 0.4);
	}
	:global(:root[data-theme='dark']) .auth-art {
		border-color: var(--c-border);
		background: linear-gradient(140deg, rgb(92 116 230 / 0.16), rgb(91 221 197 / 0.08));
	}
	:global(:root[data-theme='dark']) .art-copy {
		color: var(--c-text-2);
	}
	@media (max-width: 760px) {
		.auth-frame {
			grid-template-columns: minmax(0, 1fr);
		}
		.auth-art {
			display: none;
		}
		.panel {
			margin-inline: auto;
		}
	}
	@media (max-width: 420px) {
		.panel {
			padding: 22px;
			border-radius: 24px;
		}
		.auth {
			padding-inline: 12px;
		}
	}
</style>

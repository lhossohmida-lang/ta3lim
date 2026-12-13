<script lang="ts">
	import type { Snippet } from 'svelte';
	import { BookOpen, GraduationCap, Sparkles } from '@lucide/svelte';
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
			<div class="art-tiles">
				<div class="art-tile main-tile"><GraduationCap size={92} strokeWidth={1.35} /></div>
				<div class="art-tile book-tile"><BookOpen size={36} strokeWidth={1.7} /></div>
				<div class="art-tile sparkle-tile"><Sparkles size={26} /></div>
			</div>
			<div class="art-copy">
				<strong>{t('app.name')}</strong>
				<p>{t('app.tagline')}</p>
			</div>
		</section>
		<div class="panel enter">
			<a class="brand touch" href="/welcome">
				<span class="logo" aria-hidden="true"><GraduationCap size={24} /></span><span>
					{t('app.name')}
				</span>
			</a>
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
	.art-tiles {
		position: relative;
		min-block-size: 280px;
		display: grid;
		place-items: center;
	}
	.art-tile {
		position: absolute;
		display: grid;
		place-items: center;
		border: 1px solid rgb(255 255 255 / 0.8);
		color: #344dbb;
		background: rgb(255 255 255 / 0.68);
		box-shadow: 0 18px 46px rgb(59 75 152 / 0.14);
		backdrop-filter: blur(14px);
	}
	.main-tile {
		inline-size: 190px;
		block-size: 190px;
		border-radius: 56px;
		transform: rotate(-7deg);
	}
	.main-tile :global(svg) {
		color: #415fce;
	}
	.book-tile {
		inset-block-end: 30px;
		inset-inline-end: 8%;
		inline-size: 78px;
		block-size: 78px;
		border-radius: 24px;
		color: #078d83;
		transform: rotate(8deg);
	}
	.sparkle-tile {
		inset-block-start: 30px;
		inset-inline-start: 10%;
		inline-size: 58px;
		block-size: 58px;
		border-radius: 20px;
		color: #7a60d6;
		transform: rotate(-12deg);
	}
	.art-copy {
		position: relative;
		text-align: center;
		color: #26376f;
	}
	.art-copy strong {
		font: var(--t-title-1);
	}
	.art-copy p {
		margin-block-start: var(--s-2);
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
		border-radius: 14px;
		background: linear-gradient(145deg, #4964d5, #12a9a0);
		color: #fff;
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

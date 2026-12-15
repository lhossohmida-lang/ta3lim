<script lang="ts">
	import type { Snippet } from 'svelte';
	import { ArrowRight, ArrowLeft } from '@lucide/svelte';
	import { i18n, t } from '../../i18n/index.svelte';

	interface Props {
		title: string;
		subtitle?: string;
		back?: string | boolean;
		actions?: Snippet;
		large?: boolean;
	}
	let { title, subtitle, back, actions, large = true }: Props = $props();

	function goBack() {
		if (typeof back === 'string') location.assign(back);
		else history.back();
	}
</script>

<svelte:head><title>{title} — {t('app.name')}</title></svelte:head>

<header class="ph" class:large>
	{#if back}
		{#if typeof back === 'string'}
			<a class="back" href={back} aria-label={t('common.back')}>
				{#if i18n.dir === 'rtl'}<ArrowRight size={22} />{:else}<ArrowLeft size={22} />{/if}
			</a>
		{:else}
			<button class="back" type="button" onclick={goBack} aria-label={t('common.back')}>
				{#if i18n.dir === 'rtl'}<ArrowRight size={22} />{:else}<ArrowLeft size={22} />{/if}
			</button>
		{/if}
	{/if}
	<div class="titles">
		<h1>{title}</h1>
		{#if subtitle}<p class="muted">{subtitle}</p>{/if}
	</div>
	{#if actions}<div class="actions">{@render actions()}</div>{/if}
</header>

<style>
	.ph {
		display: flex;
		align-items: center;
		gap: var(--s-3);
		padding-block-start: var(--s-2);
	}
	.titles {
		flex: 1;
		min-inline-size: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	h1 {
		font: var(--t-title-2);
	}
	/* design.md §3.8.2: hero title + subtitle on the page background */
	.large h1 {
		font: var(--t-hero);
		color: var(--c-text);
	}
	.titles p {
		font: var(--t-subtitle);
		margin-block-start: 2px;
	}
	.back {
		display: grid;
		place-items: center;
		flex: none;
		inline-size: var(--touch);
		block-size: var(--touch);
		border: 0;
		border-radius: 50%;
		background: var(--c-surface-2);
		color: var(--c-text);
		cursor: pointer;
	}
	.actions {
		display: flex;
		align-items: center;
		gap: var(--s-2);
	}
</style>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import { ChevronLeft, ChevronRight } from '@lucide/svelte';
	import { i18n } from '../../i18n/index.svelte';

	interface Props {
		href?: string;
		onclick?: () => void;
		title: string;
		subtitle?: string;
		leading?: Snippet;
		trailing?: Snippet;
		chevron?: boolean;
		danger?: boolean;
	}
	let {
		href,
		onclick,
		title,
		subtitle,
		leading,
		trailing,
		chevron = !!href,
		danger = false
	}: Props = $props();
</script>

{#snippet content()}
	{#if leading}<span class="leading">{@render leading()}</span>{/if}
	<span class="text">
		<span class="title" class:danger>{title}</span>
		{#if subtitle}<span class="subtitle">{subtitle}</span>{/if}
	</span>
	{#if trailing}<span class="trailing">{@render trailing()}</span>{/if}
	{#if chevron}
		<span class="chev" aria-hidden="true">
			{#if i18n.dir === 'rtl'}<ChevronLeft size={18} />{:else}<ChevronRight size={18} />{/if}
		</span>
	{/if}
{/snippet}

{#if href}
	<a class="row-item" {href}>{@render content()}</a>
{:else if onclick}
	<button type="button" class="row-item" {onclick}>{@render content()}</button>
{:else}
	<div class="row-item">{@render content()}</div>
{/if}

<style>
	.row-item {
		display: flex;
		align-items: center;
		gap: var(--s-3);
		inline-size: 100%;
		min-block-size: 56px;
		padding: var(--s-2) var(--s-4);
		border: 0;
		background: transparent;
		color: inherit;
		font: inherit;
		text-align: start;
		text-decoration: none;
		cursor: default;
	}
	a.row-item,
	button.row-item {
		cursor: pointer;
	}
	a.row-item:hover,
	button.row-item:hover {
		background: var(--c-surface-2);
	}
	.leading {
		flex: none;
		display: grid;
		place-items: center;
		color: var(--c-text-2);
	}
	.text {
		flex: 1;
		min-inline-size: 0;
		display: flex;
		flex-direction: column;
	}
	.title {
		font: var(--t-callout);
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.title.danger {
		color: var(--c-danger);
	}
	.subtitle {
		font: var(--t-footnote);
		color: var(--c-text-2);
	}
	.trailing {
		flex: none;
		display: flex;
		align-items: center;
		gap: var(--s-2);
		color: var(--c-text-2);
	}
	.chev {
		flex: none;
		color: var(--c-text-3);
	}
</style>

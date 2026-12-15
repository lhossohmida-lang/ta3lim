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
		/** `card`: a standalone row card (design.md §3.8.8); `plain`: a row inside a list card. */
		variant?: 'plain' | 'card';
	}
	let {
		href,
		onclick,
		title,
		subtitle,
		leading,
		trailing,
		chevron = !!href,
		danger = false,
		variant = 'plain'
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
	<a class="row-item" class:row-card={variant === 'card'} {href}>{@render content()}</a>
{:else if onclick}
	<button type="button" class="row-item" class:row-card={variant === 'card'} {onclick}>
		{@render content()}
	</button>
{:else}
	<div class="row-item" class:row-card={variant === 'card'}>{@render content()}</div>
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
		background: color-mix(in srgb, var(--c-brand-soft) 50%, transparent);
	}
	.row-card {
		padding: 10px var(--s-3);
		border: 1px solid var(--c-rim);
		border-radius: var(--r-md);
		background: var(--c-surface-row);
		box-shadow: var(--shadow-1);
	}
	a.row-card:hover,
	button.row-card:hover {
		background: color-mix(in srgb, var(--c-brand-soft) 50%, var(--c-surface-row));
	}
	a.row-item:active,
	button.row-item:active {
		transform: scale(0.99);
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
	.text {
		gap: 2px;
	}
	.title {
		font: var(--t-row-title);
		color: var(--c-row-title);
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.title.danger {
		color: var(--c-danger);
	}
	.subtitle {
		font: var(--t-meta);
		color: var(--c-text-3);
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

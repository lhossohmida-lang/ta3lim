<script lang="ts">
	import type { Snippet } from 'svelte';
	let {
		label,
		value,
		hint,
		tone = 'default',
		href,
		icon
	}: {
		label: string;
		value: string | number;
		hint?: string;
		tone?: 'default' | 'danger' | 'brand' | 'warning';
		href?: string;
		icon?: Snippet;
	} = $props();
</script>

<svelte:element this={href ? 'a' : 'div'} {href} class="tile {tone}">
	<span class="label footnote">
		{#if icon}{@render icon()}{/if}{label}
	</span>
	<span class="value num">{value}</span>
	{#if hint}<span class="hint footnote">{hint}</span>{/if}
</svelte:element>

<style>
	.tile {
		display: flex;
		flex-direction: column;
		gap: var(--s-1);
		padding: var(--s-4);
		border-radius: var(--r-md);
		background: var(--c-surface);
		border: 1px solid var(--c-border);
		color: inherit;
	}
	a.tile:hover {
		box-shadow: var(--shadow-2);
	}
	.label {
		display: flex;
		align-items: center;
		gap: 6px;
		color: var(--c-text-2);
	}
	.value {
		font: var(--t-title-1);
	}
	.hint {
		color: var(--c-text-3);
	}
	.danger .value {
		color: var(--c-danger);
	}
	.brand .value {
		color: var(--c-brand);
	}
	.warning .value {
		color: var(--c-warning);
	}
</style>

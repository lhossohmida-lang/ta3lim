<script lang="ts">
	import type { Snippet } from 'svelte';
	let {
		label,
		value,
		hint,
		tone = 'default',
		href,
		icon,
		centered = false
	}: {
		label: string;
		value: string | number;
		hint?: string;
		tone?: 'default' | 'danger' | 'brand' | 'warning';
		href?: string;
		icon?: Snippet;
		/** Icon, label and figure stacked and centred (teacher stat cards). */
		centered?: boolean;
	} = $props();
</script>

<svelte:element this={href ? 'a' : 'div'} {href} class="tile {tone}" class:centered>
	<span class="label">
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
		padding: var(--s-3) var(--s-4);
		border-radius: var(--r-md);
		background: var(--c-surface);
		border: 1px solid var(--c-border);
		box-shadow: var(--shadow-1);
		color: inherit;
		text-decoration: none;
	}
	:global(:root[data-role]) .tile {
		border-color: var(--c-rim);
		box-shadow: var(--shadow-2);
	}
	a.tile {
		transition: transform var(--d-base) var(--ease);
	}
	@media (hover: hover) {
		a.tile:hover {
			transform: translateY(-2px);
		}
	}
	a.tile:active {
		transform: scale(0.98);
	}
	.label {
		display: flex;
		align-items: center;
		gap: 6px;
		font: var(--t-label);
		color: var(--c-kpi-label);
	}
	.label :global(svg) {
		flex: none;
		color: var(--c-brand);
	}
	.value {
		font: var(--t-figure-xl);
		color: var(--c-figure);
	}
	.centered {
		align-items: center;
		justify-content: center;
		padding: var(--s-3);
		text-align: center;
	}
	.centered .label {
		flex-direction: column;
	}
	.hint {
		font: var(--t-meta);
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

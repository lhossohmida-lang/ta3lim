<script lang="ts">
	import type { Snippet } from 'svelte';
	interface Props {
		href?: string;
		onclick?: (e: MouseEvent) => void;
		tone?: 'default' | 'danger' | 'brand' | 'warning' | 'muted';
		pad?: 'none' | 'sm' | 'md' | 'lg';
		children: Snippet;
		class?: string;
		/** Only for cards without visible text: an aria-label replaces the content as the accessible name. */
		label?: string;
		/** Inline custom properties, e.g. `--card-bg` / `--card-bg-image` for tinted cards. */
		style?: string;
	}
	let {
		href,
		onclick,
		tone = 'default',
		pad = 'md',
		children,
		class: cls = '',
		label,
		style
	}: Props = $props();
</script>

{#if href}
	<a {href} class="card interactive {tone} pad-{pad} {cls}" aria-label={label} {style}>
		{@render children()}
	</a>
{:else if onclick}
	<button
		type="button"
		class="card interactive {tone} pad-{pad} {cls}"
		{onclick}
		aria-label={label}
		{style}
	>
		{@render children()}
	</button>
{:else}
	<div class="card {tone} pad-{pad} {cls}" {style}>{@render children()}</div>
{/if}

<style>
	.card {
		display: block;
		inline-size: 100%;
		text-align: start;
		background-color: var(--card-bg, var(--c-surface));
		background-image: var(--card-bg-image, none);
		border: 1px solid var(--c-border);
		border-radius: var(--r-md);
		box-shadow: var(--shadow-1);
		color: inherit;
		font: inherit;
		text-decoration: none;
	}
	/* Reference 2 cards: white rim, inner top highlight and a role-tinted shadow (design.md §3.6) */
	:global(:root[data-role]) .card {
		border-color: var(--c-rim);
		box-shadow: var(--shadow-2);
	}
	.interactive {
		cursor: pointer;
		transition: transform var(--d-base) var(--ease);
	}
	@media (hover: hover) {
		.interactive:hover {
			transform: translateY(-2px);
		}
	}
	.interactive:active {
		transform: scale(0.98);
	}
	.pad-none {
		padding: 0;
	}
	.pad-sm {
		padding: var(--s-3);
	}
	.pad-md {
		padding: var(--s-4);
	}
	.pad-lg {
		padding: var(--s-6);
	}
	.danger {
		background: var(--c-danger-soft);
		border-color: color-mix(in srgb, var(--c-danger) 40%, transparent);
	}
	.brand {
		background: var(--c-brand-soft);
		border-color: transparent;
	}
	.warning {
		background: var(--c-warning-soft);
		border-color: transparent;
	}
	.muted {
		background: var(--c-surface-2);
		box-shadow: none;
	}
	:global(:root[data-role]) .muted {
		box-shadow: none;
	}
</style>

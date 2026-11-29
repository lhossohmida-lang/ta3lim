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
	}
	let {
		href,
		onclick,
		tone = 'default',
		pad = 'md',
		children,
		class: cls = '',
		label
	}: Props = $props();
</script>

{#if href}
	<a {href} class="card interactive {tone} pad-{pad} {cls}" aria-label={label}>
		{@render children()}
	</a>
{:else if onclick}
	<button
		type="button"
		class="card interactive {tone} pad-{pad} {cls}"
		{onclick}
		aria-label={label}
	>
		{@render children()}
	</button>
{:else}
	<div class="card {tone} pad-{pad} {cls}">{@render children()}</div>
{/if}

<style>
	.card {
		display: block;
		inline-size: 100%;
		text-align: start;
		background: var(--c-surface);
		border: 1px solid var(--c-border);
		border-radius: var(--r-md);
		box-shadow: var(--shadow-1);
		color: inherit;
		font: inherit;
		text-decoration: none;
	}
	.interactive {
		cursor: pointer;
		transition:
			transform var(--d-fast) var(--ease),
			border-color var(--d-fast),
			box-shadow var(--d-fast);
	}
	.interactive:hover {
		border-color: var(--c-surface-3);
		box-shadow: var(--shadow-2);
	}
	.interactive:active {
		transform: scale(0.985);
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
</style>

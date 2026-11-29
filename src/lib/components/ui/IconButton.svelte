<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	interface Props extends Omit<HTMLButtonAttributes, 'children'> {
		label: string;
		href?: string;
		tone?: 'neutral' | 'brand' | 'danger';
		children: Snippet;
		badge?: number;
	}
	let {
		label,
		href,
		tone = 'neutral',
		children,
		badge = 0,
		type = 'button',
		...rest
	}: Props = $props();
	// The accessible name comes from the content (hidden label + visible badge), never from an
	// aria-label that would hide the badge count (WCAG 2.5.3 label in name).
	const count = $derived(badge > 99 ? '99+' : String(badge));
</script>

{#if href}
	<a {href} class="icon-btn {tone}" title={label}>
		{@render children()}
		<span class="visually-hidden">{label}</span>
		{#if badge > 0}<span class="dot num">{count}</span>{/if}
	</a>
{:else}
	<button {type} class="icon-btn {tone}" title={label} {...rest}>
		{@render children()}
		<span class="visually-hidden">{label}</span>
		{#if badge > 0}<span class="dot num">{count}</span>{/if}
	</button>
{/if}

<style>
	.icon-btn {
		position: relative;
		display: inline-grid;
		place-items: center;
		flex: none;
		inline-size: var(--touch);
		block-size: var(--touch);
		border: 0;
		border-radius: var(--r-full);
		background: transparent;
		color: var(--c-text);
		cursor: pointer;
		transition: background var(--d-fast);
	}
	.icon-btn:hover {
		background: var(--c-surface-2);
	}
	.icon-btn:disabled {
		opacity: 0.4;
		cursor: not-allowed;
	}
	.brand {
		color: var(--c-brand);
	}
	.danger {
		color: var(--c-danger);
	}
	.dot {
		position: absolute;
		inset-block-start: 4px;
		inset-inline-end: 2px;
		min-inline-size: 18px;
		padding-inline: 4px;
		block-size: 18px;
		border-radius: var(--r-full);
		background: var(--c-danger);
		color: #fff;
		font: var(--t-caption);
		font-size: 0.6875rem;
		line-height: 18px;
		text-align: center;
	}
</style>

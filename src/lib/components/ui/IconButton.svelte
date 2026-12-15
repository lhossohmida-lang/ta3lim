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
		color: var(--c-ink);
		cursor: pointer;
		transition: background var(--d-fast);
	}
	@media (hover: hover) {
		.icon-btn:hover {
			background: color-mix(in srgb, var(--c-brand) 10%, transparent);
		}
	}
	.icon-btn:active :global(svg) {
		transform: scale(0.92);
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
	/* design.md §3.8.20: red count at the top inline-start corner of the glyph */
	.dot {
		position: absolute;
		inset-block-start: 7px;
		inset-inline-start: 7px;
		min-inline-size: 16px;
		padding-inline: 4px;
		block-size: 16px;
		border-radius: var(--r-full);
		background: var(--c-notify);
		box-shadow: 0 0 0 2px var(--c-bg);
		color: #fff;
		font: 700 0.6875rem/16px var(--font);
		text-align: center;
	}
</style>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import Spinner from './Spinner.svelte';

	interface Props extends Omit<HTMLButtonAttributes, 'children'> {
		variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'tinted';
		size?: 'sm' | 'md' | 'lg';
		loading?: boolean;
		block?: boolean;
		href?: string;
		icon?: Snippet;
		children?: Snippet;
	}
	let {
		variant = 'primary',
		size = 'md',
		loading = false,
		block = false,
		href,
		icon,
		children,
		disabled,
		type = 'button',
		...rest
	}: Props = $props();
</script>

{#if href}
	<a {href} class="btn touch {variant} {size}" class:block aria-disabled={disabled || loading}>
		{#if loading}<Spinner size={16} />{:else if icon}{@render icon()}{/if}
		{#if children}<span>{@render children()}</span>{/if}
	</a>
{:else}
	<button
		{type}
		class="btn touch {variant} {size}"
		class:block
		disabled={disabled || loading}
		aria-busy={loading}
		{...rest}
	>
		{#if loading}<Spinner size={16} />{:else if icon}{@render icon()}{/if}
		{#if children}<span>{@render children()}</span>{/if}
	</button>
{/if}

<style>
	.btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: var(--s-2);
		min-block-size: var(--control-h);
		padding-inline: var(--s-5);
		border: 1px solid transparent;
		border-radius: var(--r-md);
		font: var(--t-callout);
		font-weight: 600;
		cursor: pointer;
		user-select: none;
		white-space: nowrap;
		text-decoration: none;
		transition:
			background var(--d-fast) var(--ease),
			transform var(--d-fast) var(--ease),
			opacity var(--d-fast);
	}
	.btn:active:not(:disabled) {
		transform: scale(0.98);
	}
	.btn:disabled,
	.btn[aria-disabled='true'] {
		opacity: 0.45;
		cursor: not-allowed;
		pointer-events: none;
	}
	.block {
		inline-size: 100%;
	}
	.sm {
		min-block-size: 36px;
		padding-inline: var(--s-3);
		font: var(--t-footnote);
		font-weight: 600;
		border-radius: var(--r-sm);
	}
	.lg {
		min-block-size: 52px;
		padding-inline: var(--s-6);
		font-size: 1.0625rem;
	}
	.primary {
		background: var(--c-brand);
		color: var(--c-on-brand);
	}
	.primary:hover {
		background: var(--c-brand-strong);
	}
	.secondary {
		background: var(--c-surface-2);
		color: var(--c-text);
		border-color: var(--c-border);
	}
	.secondary:hover {
		background: var(--c-surface-3);
	}
	.tinted {
		background: var(--c-brand-soft);
		color: var(--c-brand);
	}
	.ghost {
		background: transparent;
		color: var(--c-brand);
	}
	.ghost:hover {
		background: var(--c-surface-2);
	}
	.danger {
		background: var(--c-danger-soft);
		color: var(--c-danger);
	}
	.danger:hover {
		background: var(--c-danger);
		color: #fff;
	}
</style>

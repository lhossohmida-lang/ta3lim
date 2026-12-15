<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import Spinner from './Spinner.svelte';

	interface Props extends Omit<HTMLButtonAttributes, 'children'> {
		variant?: 'primary' | 'bright' | 'secondary' | 'ghost' | 'danger' | 'tinted';
		size?: 'sm' | 'md' | 'lg' | 'pill';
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
		border-radius: var(--r-full);
		font: var(--t-button);
		cursor: pointer;
		user-select: none;
		white-space: nowrap;
		text-decoration: none;
		transition:
			background-color var(--d-fast) var(--ease),
			transform var(--d-fast) var(--ease),
			filter var(--d-fast),
			opacity var(--d-fast);
	}
	.btn:active:not(:disabled) {
		transform: scale(0.97);
		filter: brightness(0.94);
	}
	.btn:disabled,
	.btn[aria-disabled='true'] {
		opacity: 0.45;
		cursor: not-allowed;
		pointer-events: none;
		box-shadow: none;
	}
	.block {
		inline-size: 100%;
	}
	/* Reference 2 pills: 32 px visual height; .touch keeps the 44 px hit area (design.md §3.8.17) */
	.sm,
	.pill {
		min-block-size: var(--pill-h);
		padding-inline: var(--s-4);
		font: var(--t-label);
	}
	.pill {
		font: var(--t-button);
	}
	.lg {
		min-block-size: 52px;
		padding-inline: var(--s-6);
		font-size: 1.0625rem;
	}
	.primary,
	.bright {
		background-color: var(--c-brand);
		background-image: var(--g-gloss), var(--g-brand);
		color: var(--c-on-brand);
		box-shadow: var(--shadow-btn);
	}
	.bright {
		background-image: var(--g-gloss), var(--g-brand-bright);
	}
	@media (hover: hover) {
		.primary:hover,
		.bright:hover {
			background-color: var(--c-brand-strong);
			filter: brightness(1.06);
		}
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

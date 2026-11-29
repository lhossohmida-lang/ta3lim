<script lang="ts">
	import type { Snippet } from 'svelte';
	interface Props {
		tone?: 'neutral' | 'brand' | 'live' | 'soon' | 'late' | 'done' | 'accent';
		children: Snippet;
		pulse?: boolean;
	}
	let { tone = 'neutral', children, pulse = false }: Props = $props();
</script>

<span class="badge {tone}" class:pulse>{@render children()}</span>

<style>
	.badge {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		padding: 2px 8px;
		border-radius: var(--r-full);
		font: var(--t-caption);
		white-space: nowrap;
		background: var(--c-surface-2);
		color: var(--c-text-2);
	}
	.brand {
		background: var(--c-brand-soft);
		color: var(--c-brand);
	}
	.live {
		background: var(--c-live);
		color: #fff;
	}
	.soon {
		background: var(--c-warning-soft);
		color: var(--c-warning);
	}
	.late {
		background: var(--c-danger-soft);
		color: var(--c-danger);
	}
	.done {
		background: var(--c-success-soft);
		color: var(--c-success);
	}
	.accent {
		background: var(--c-accent-soft);
		color: var(--c-accent-text);
	}
	.pulse {
		animation: pulse 1.6s ease-in-out infinite;
	}
</style>

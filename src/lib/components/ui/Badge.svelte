<script lang="ts">
	import type { Snippet } from 'svelte';
	interface Props {
		tone?: 'neutral' | 'brand' | 'live' | 'soon' | 'late' | 'done' | 'accent' | 'new';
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
		gap: 6px;
		min-block-size: 22px;
		padding-inline: 10px;
		border-radius: var(--r-full);
		font: 700 0.75rem/1 var(--font);
		white-space: nowrap;
		background: var(--c-surface-2);
		color: var(--c-text-2);
	}
	.brand {
		background: var(--c-brand-soft);
		color: var(--c-brand);
	}
	/* «● مباشر»: pink chip with a leading red dot (design.md §3.8.18) */
	.live {
		background: var(--c-live-soft);
		color: var(--c-live-text);
	}
	.live::before {
		content: '';
		inline-size: 7px;
		block-size: 7px;
		border-radius: 50%;
		background: var(--c-live);
	}
	.soon,
	.late {
		background: var(--c-live-soft);
		color: var(--c-live-text);
	}
	.new {
		background: var(--c-new-soft);
		color: var(--c-new-text);
	}
	.done {
		background: var(--c-success-soft);
		color: var(--c-success);
	}
	.accent {
		background: var(--c-accent-soft);
		color: var(--c-accent-text);
	}
	.pulse:not(.live),
	.live.pulse::before {
		animation: pulse 1.6s ease-in-out infinite;
	}
</style>

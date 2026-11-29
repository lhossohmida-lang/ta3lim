<script lang="ts">
	let {
		h = 16,
		w = '100%',
		r = 'var(--r-sm)',
		count = 1
	}: { h?: number | string; w?: number | string; r?: string; count?: number } = $props();
	const size = (v: number | string) => (typeof v === 'number' ? `${v}px` : v);
</script>

{#each Array.from({ length: count }, (_, i) => i) as i (i)}
	<span
		class="sk"
		style:block-size={size(h)}
		style:inline-size={size(w)}
		style:border-radius={r}
		aria-hidden="true"
	></span>
{/each}

<style>
	.sk {
		display: block;
		background: var(--c-surface-2);
		animation: shimmer 1.4s ease-in-out infinite;
	}
</style>

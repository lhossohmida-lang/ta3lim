<script lang="ts">
	/** Tiny trend line (design.md §3.8.10). Time runs physically left → right in every direction. */
	let { values, color = 'var(--c-chart-1)' }: { values: number[]; color?: string } = $props();
	const W = 96;
	const H = 30;
	const path = $derived.by(() => {
		if (values.length < 2) return null;
		const max = Math.max(...values);
		const min = Math.min(...values);
		const span = max - min || 1;
		const pts = values.map((v, i) => [
			(i / (values.length - 1)) * W,
			H - 3 - ((v - min) / span) * (H - 8)
		]);
		const line = pts
			.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`)
			.join(' ');
		return { line, area: `${line} L${W} ${H} L0 ${H} Z` };
	});
</script>

{#if path}
	<svg
		class="spark"
		viewBox="0 0 {W} {H}"
		preserveAspectRatio="none"
		aria-hidden="true"
		style:--spark={color}
	>
		<path class="area" d={path.area} />
		<path class="line" d={path.line} />
	</svg>
{/if}

<style>
	.spark {
		display: block;
		inline-size: 96px;
		block-size: 30px;
		overflow: visible;
	}
	.area {
		fill: var(--spark);
		opacity: 0.14;
	}
	.line {
		fill: none;
		stroke: var(--spark);
		stroke-width: 2;
		stroke-linejoin: round;
		stroke-linecap: round;
		vector-effect: non-scaling-stroke;
	}
</style>

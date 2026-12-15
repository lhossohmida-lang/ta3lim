<script lang="ts">
	/** Single-series line chart, inline SVG (design.md §3.8.14). Axes read physically left → right;
	 * a visually hidden table is the text alternative. */
	interface Point {
		/** Short axis label, e.g. `12/26`. */
		label: string;
		value: number;
		/** Long label for the text alternative, e.g. the full month name. */
		full?: string;
	}
	let {
		points,
		name,
		format = (n: number) => String(n),
		color = 'var(--c-chart-1)'
	}: { points: Point[]; name: string; format?: (n: number) => string; color?: string } = $props();
	const W = 320;
	const H = 120;
	/** At most this many x labels, counted back from the latest point, so they never collide. */
	const MAX_LABELS = 6;
	const max = $derived(Math.max(1, ...points.map((p) => Number(p.value))));
	const xy = $derived(
		points.map((p, i) => [
			points.length > 1 ? (i / (points.length - 1)) * W : W / 2,
			H - 4 - (Number(p.value) / max) * (H - 12)
		])
	);
	const line = $derived(
		xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
	);
	const ticks = $derived([max, max / 2, 0]);
	const step = $derived(Math.max(1, Math.ceil(points.length / MAX_LABELS)));
	const pct = (v: number, of: number) => `${((v / of) * 100).toFixed(2)}%`;
</script>

<figure class="chart" style:--series={color}>
	<div class="plot" dir="ltr" aria-hidden="true">
		<div class="y">
			{#each ticks as v, i (i)}<span class="num">{format(Math.round(v))}</span>{/each}
		</div>
		<div>
			<div class="canvas">
				<svg viewBox="0 0 {W} {H}" preserveAspectRatio="none">
					{#if xy.length > 1}
						<path class="area" d="{line} L{W} {H} L0 {H} Z" />
						<path class="line" d={line} />
					{/if}
				</svg>
				{#each xy as [x, y], i (i)}
					<span class="dot" style:inset-inline-start={pct(x, W)} style:inset-block-start={pct(y, H)}
					></span>
				{/each}
			</div>
			<div class="x">
				{#each xy as [x], i (i)}
					{#if (points.length - 1 - i) % step === 0}
						<span
							class="num"
							class:first={x === 0 && points.length > 1}
							class:last={x === W}
							style:inset-inline-start={pct(x, W)}
						>
							{points[i].label}
						</span>
					{/if}
				{/each}
			</div>
		</div>
	</div>
	<table class="visually-hidden">
		<caption>{name}</caption>
		<tbody>
			{#each points as p, i (i)}
				<tr><th scope="row">{p.full ?? p.label}</th><td>{format(Number(p.value))}</td></tr>
			{/each}
		</tbody>
	</table>
</figure>

<style>
	.chart {
		margin: 0;
	}
	.plot {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: var(--s-2);
	}
	.y {
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		block-size: 120px;
		font: var(--t-axis);
		color: var(--c-axis);
		text-align: end;
	}
	svg {
		display: block;
		inline-size: 100%;
		block-size: 120px;
		overflow: visible;
	}
	.area {
		fill: var(--series);
		opacity: 0.12;
	}
	.line {
		fill: none;
		stroke: var(--series);
		stroke-width: 2.5;
		stroke-linejoin: round;
		stroke-linecap: round;
		vector-effect: non-scaling-stroke;
	}
	.canvas {
		position: relative;
	}
	/* Dots are HTML so the stretched SVG cannot turn them into ellipses. The plot is dir="ltr",
	   so inline-start is the physical left edge the coordinates are measured from. */
	.dot {
		position: absolute;
		inline-size: 8px;
		block-size: 8px;
		border-radius: 50%;
		background: var(--c-surface);
		border: 2px solid var(--series);
		transform: translate(-50%, -50%);
	}
	.x {
		position: relative;
		block-size: 1.5em;
		margin-block-start: var(--s-2);
		font: var(--t-axis);
		color: var(--c-axis);
	}
	.x span {
		position: absolute;
		inset-block-start: 0;
		transform: translateX(-50%);
		white-space: nowrap;
	}
	.x .first {
		transform: none;
	}
	.x .last {
		transform: translateX(-100%);
	}
</style>

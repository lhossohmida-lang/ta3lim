<script lang="ts">
	import { i18n } from '../../i18n/index.svelte';

	let { value, label, size = 92 }: { value: number; label: string; size?: number } = $props();
	const id = $props.id();
	const percent = $derived(Math.max(0, Math.min(100, Math.round(value))));
	const circumference = 2 * Math.PI * 40;
	const offset = $derived(circumference * (1 - percent / 100));
	// design.md §3.7.1 option B: the stroke runs from the accent at the top inline-start to the brand
	// at the bottom inline-end. The svg is turned -90°, so the vector is given before that turn.
	const vector = $derived(
		i18n.dir === 'rtl' ? { x1: 1, y1: 1, x2: 0, y2: 0 } : { x1: 1, y1: 0, x2: 0, y2: 1 }
	);
</script>

<div
	class="ring"
	style:--size="{size}px"
	role="meter"
	aria-label={label}
	aria-valuemin={0}
	aria-valuemax={100}
	aria-valuenow={percent}
>
	<svg viewBox="0 0 100 100" aria-hidden="true">
		<defs>
			<linearGradient id="ring-{id}" {...vector}>
				<stop offset="0" class="from" />
				<stop offset="1" class="to" />
			</linearGradient>
		</defs>
		<circle class="track" cx="50" cy="50" r="40" />
		<circle
			class="value"
			cx="50"
			cy="50"
			r="40"
			stroke="url(#ring-{id})"
			style:stroke-dasharray="{circumference}
			{circumference}"
			style:stroke-dashoffset={offset}
		/>
	</svg>
	<span class="num">{percent}%</span>
</div>

<style>
	.ring {
		position: relative;
		display: grid;
		place-items: center;
		inline-size: var(--size);
		block-size: var(--size);
		flex: none;
	}
	svg {
		inline-size: 100%;
		block-size: 100%;
		transform: rotate(-90deg);
	}
	circle {
		fill: none;
		stroke-width: 10;
	}
	.track {
		stroke: var(--c-ring-track);
	}
	.value {
		stroke-linecap: round;
		transition: stroke-dashoffset var(--d-slow) var(--ease);
	}
	.from {
		stop-color: var(--c-accent);
	}
	.to {
		stop-color: var(--c-brand);
	}
	span {
		position: absolute;
		font: var(--t-figure-m);
		color: var(--c-ring-text);
	}
</style>

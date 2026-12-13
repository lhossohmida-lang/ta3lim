<script lang="ts">
	let { value, label }: { value: number; label: string } = $props();
	const percent = $derived(Math.max(0, Math.min(100, Math.round(value))));
	const circumference = 2 * Math.PI * 40;
	const offset = $derived(circumference * (1 - percent / 100));
</script>

<div
	class="ring"
	role="meter"
	aria-label={label}
	aria-valuemin={0}
	aria-valuemax={100}
	aria-valuenow={percent}
>
	<svg viewBox="0 0 100 100" aria-hidden="true">
		<circle class="track" cx="50" cy="50" r="40" />
		<circle
			class="value"
			cx="50"
			cy="50"
			r="40"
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
		inline-size: 104px;
		block-size: 104px;
		flex: none;
	}
	svg {
		inline-size: 100%;
		block-size: 100%;
		transform: rotate(-90deg);
	}
	circle {
		fill: none;
		stroke-width: 9;
	}
	.track {
		stroke: var(--c-surface-3);
	}
	.value {
		stroke: var(--c-brand);
		stroke-linecap: round;
		transition: stroke-dashoffset var(--d-slow) var(--ease);
	}
	span {
		position: absolute;
		font: var(--t-title-2);
		color: var(--c-brand);
	}
</style>

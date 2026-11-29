<script lang="ts">
	/** `label` is required: every progress bar needs an accessible name (WCAG 4.1.2, axe aria-progressbar-name). */
	let {
		value = 0,
		label,
		tone = 'brand'
	}: { value?: number; label: string; tone?: 'brand' | 'success' | 'danger' } = $props();
	const pct = $derived(Math.max(0, Math.min(100, Number(value) || 0)));
</script>

<div
	class="bar"
	role="progressbar"
	aria-valuenow={Math.round(pct)}
	aria-valuemin={0}
	aria-valuemax={100}
	aria-label={label}
>
	<span class={tone} style:inline-size="{pct}%"></span>
</div>

<style>
	.bar {
		block-size: 4px;
		inline-size: 100%;
		border-radius: var(--r-full);
		background: var(--c-surface-3);
		overflow: hidden;
	}
	span {
		display: block;
		block-size: 100%;
		border-radius: inherit;
		transition: inline-size var(--d-base) var(--ease);
	}
	.brand {
		background: var(--c-brand);
	}
	.success {
		background: var(--c-success);
	}
	.danger {
		background: var(--c-danger);
	}
</style>

<script lang="ts">
	import type { Snippet } from 'svelte';
	let {
		label,
		hideLabel = false,
		hint,
		error,
		id,
		children
	}: {
		label?: string;
		/** keep the label for assistive technologies but hide it visually (filters, search boxes) */
		hideLabel?: boolean;
		hint?: string;
		error?: string | null;
		id?: string | null;
		children: Snippet;
	} = $props();
</script>

<div class="field">
	{#if label}<label for={id ?? undefined} class:visually-hidden={hideLabel}>{label}</label>{/if}
	{@render children()}
	{#if error}
		<p class="error" role="alert">{error}</p>
	{:else if hint}
		<p class="hint">{hint}</p>
	{/if}
</div>

<style>
	.field {
		display: flex;
		flex-direction: column;
		gap: var(--s-2);
		min-inline-size: 0;
	}
	label {
		font: var(--t-callout);
		color: var(--c-text);
	}
	.hint {
		font: var(--t-footnote);
		color: var(--c-text-3);
	}
	.error {
		font: var(--t-footnote);
		color: var(--c-danger);
	}
</style>

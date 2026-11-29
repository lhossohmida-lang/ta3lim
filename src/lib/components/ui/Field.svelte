<script lang="ts">
	import type { Snippet } from 'svelte';
	let {
		label,
		hint,
		error,
		id,
		children
	}: {
		label?: string;
		hint?: string;
		error?: string | null;
		id?: string | null;
		children: Snippet;
	} = $props();
</script>

<div class="field">
	{#if label}<label for={id ?? undefined}>{label}</label>{/if}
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

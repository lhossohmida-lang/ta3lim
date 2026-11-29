<script lang="ts">
	import type { HTMLSelectAttributes } from 'svelte/elements';
	import Field from './Field.svelte';
	interface Props extends Omit<HTMLSelectAttributes, 'value'> {
		/** required: every form control needs an accessible name (WCAG 1.3.1 / 4.1.2) */
		label: string;
		hideLabel?: boolean;
		hint?: string;
		value?: string | number | null;
		options: { value: string | number; label: string }[];
		placeholder?: string;
	}
	let {
		label,
		hideLabel = false,
		hint,
		value = $bindable(''),
		options,
		placeholder,
		id = `se-${Math.random().toString(36).slice(2, 9)}`,
		...rest
	}: Props = $props();
</script>

<Field {label} {hideLabel} {hint} {id}>
	<select {id} bind:value {...rest}>
		{#if placeholder !== undefined}<option value="">{placeholder}</option>{/if}
		{#each options as o (o.value)}<option value={o.value}>{o.label}</option>{/each}
	</select>
</Field>

<style>
	select {
		inline-size: 100%;
		min-block-size: 48px;
		padding-inline: var(--s-4);
		border: 1px solid var(--c-border);
		border-radius: var(--r-md);
		background: var(--c-surface);
		color: var(--c-text);
		font: var(--t-body);
	}
	select:focus {
		outline: none;
		border-color: var(--c-brand);
	}
</style>

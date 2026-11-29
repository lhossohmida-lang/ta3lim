<script lang="ts">
	import type { HTMLTextareaAttributes } from 'svelte/elements';
	import Field from './Field.svelte';
	interface Props extends Omit<HTMLTextareaAttributes, 'value'> {
		/** required: every form control needs an accessible name (WCAG 1.3.1 / 4.1.2) */
		label: string;
		hideLabel?: boolean;
		hint?: string;
		error?: string | null;
		value?: string | null;
	}
	let {
		label,
		hideLabel = false,
		hint,
		error,
		value = $bindable(''),
		rows = 4,
		id = `ta-${Math.random().toString(36).slice(2, 9)}`,
		...rest
	}: Props = $props();
</script>

<Field {label} {hideLabel} {hint} {error} {id}>
	<textarea {id} bind:value {rows} aria-invalid={!!error} {...rest}></textarea>
</Field>

<style>
	textarea {
		inline-size: 100%;
		padding: var(--s-3) var(--s-4);
		border: 1px solid var(--c-border);
		border-radius: var(--r-md);
		background: var(--c-surface);
		color: var(--c-text);
		font: var(--t-body);
		resize: vertical;
	}
	textarea:focus {
		outline: none;
		border-color: var(--c-brand);
		box-shadow: 0 0 0 3px var(--c-brand-soft);
	}
</style>

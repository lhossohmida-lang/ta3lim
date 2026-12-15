<script lang="ts">
	import type { HTMLInputAttributes } from 'svelte/elements';
	import Field from './Field.svelte';
	interface Props extends Omit<HTMLInputAttributes, 'value'> {
		/** required: every form control needs an accessible name (WCAG 1.3.1 / 4.1.2) */
		label: string;
		hideLabel?: boolean;
		hint?: string;
		error?: string | null;
		value?: string | number | null;
		ltr?: boolean;
	}
	let {
		label,
		hideLabel = false,
		hint,
		error,
		value = $bindable(''),
		ltr = false,
		id = `in-${Math.random().toString(36).slice(2, 9)}`,
		...rest
	}: Props = $props();
</script>

<Field {label} {hideLabel} {hint} {error} {id}>
	<input {id} bind:value class:ltr class:invalid={!!error} aria-invalid={!!error} {...rest} />
</Field>

<style>
	input {
		inline-size: 100%;
		min-block-size: 48px;
		padding-inline: var(--s-4);
		border: 1px solid var(--c-border);
		border-radius: var(--r-md);
		/* role field tint (design.md §3.2.6); surface-2 without a role */
		background: var(--c-field);
		color: var(--c-text);
		font: var(--t-body);
		transition: border-color var(--d-fast);
	}
	input:focus {
		outline: none;
		border-color: var(--c-brand);
		box-shadow: 0 0 0 3px var(--c-brand-soft);
	}
	input.invalid {
		border-color: var(--c-danger);
	}
	input.ltr {
		direction: ltr;
		text-align: start;
	}
</style>

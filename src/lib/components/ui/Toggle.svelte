<script lang="ts">
	interface Props {
		checked?: boolean;
		label: string;
		description?: string;
		disabled?: boolean;
		onchange?: (v: boolean) => void;
	}
	let {
		checked = $bindable(false),
		label,
		description,
		disabled = false,
		onchange
	}: Props = $props();
</script>

<label class="toggle" class:disabled>
	<span class="text">
		<span>{label}</span>
		{#if description}<span class="footnote muted">{description}</span>{/if}
	</span>
	<input
		type="checkbox"
		role="switch"
		bind:checked
		{disabled}
		onchange={() => onchange?.(checked)}
	/>
	<span class="track" aria-hidden="true"><span class="thumb"></span></span>
</label>

<style>
	.toggle {
		position: relative;
		display: flex;
		align-items: center;
		gap: var(--s-4);
		min-block-size: 52px;
		cursor: pointer;
	}
	.disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}
	.text {
		flex: 1;
		display: flex;
		flex-direction: column;
	}
	input {
		position: absolute;
		opacity: 0;
		inline-size: 1px;
		block-size: 1px;
	}
	.track {
		position: relative;
		flex: none;
		inline-size: 50px;
		block-size: 30px;
		border-radius: var(--r-full);
		background: var(--c-surface-3);
		transition: background var(--d-base) var(--ease);
	}
	.thumb {
		position: absolute;
		inset-block-start: 3px;
		inset-inline-start: 3px;
		inline-size: 24px;
		block-size: 24px;
		border-radius: 50%;
		background: #fff;
		box-shadow: 0 1px 3px rgb(0 0 0 / 0.2);
		transition: inset-inline-start var(--d-base) var(--ease);
	}
	input:checked + .track {
		background: var(--c-brand);
	}
	input:checked + .track .thumb {
		inset-inline-start: 23px;
	}
	input:focus-visible + .track {
		outline: 3px solid var(--c-focus);
		outline-offset: 2px;
	}
</style>

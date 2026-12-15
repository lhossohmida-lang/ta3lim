<script lang="ts" generics="T extends string">
	interface Props {
		value: T;
		options: { value: T; label: string; count?: number }[];
		label?: string;
		onchange?: (v: T) => void;
	}
	let { value = $bindable(), options, label, onchange }: Props = $props();
</script>

<div class="seg" role="tablist" aria-label={label}>
	{#each options as o (o.value)}
		<button
			type="button"
			role="tab"
			class="touch"
			aria-selected={value === o.value}
			class:active={value === o.value}
			onclick={() => {
				value = o.value;
				onchange?.(o.value);
			}}
		>
			{o.label}
			{#if o.count}<span class="count num">{o.count}</span>{/if}
		</button>
	{/each}
</div>

<style>
	.seg {
		display: flex;
		gap: 2px;
		padding: 3px;
		border-radius: var(--r-md);
		/* role field tint (design.md §3.2.6); surface-2 without a role */
		background: var(--c-field);
		overflow-x: auto;
		scrollbar-width: none;
	}
	button {
		flex: 1 0 auto;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
		/* 38 px + the 3 px padding of .seg: the .touch hit area (44 px) stays inside the scroll container */
		min-block-size: 38px;
		padding-inline: var(--s-3);
		border: 0;
		border-radius: calc(var(--r-md) - 3px);
		background: transparent;
		color: var(--c-text-2);
		font: var(--t-callout);
		cursor: pointer;
		white-space: nowrap;
	}
	.active {
		background: var(--c-surface);
		color: var(--c-text);
		font-weight: 600;
		box-shadow: var(--shadow-1);
	}
	.count {
		min-inline-size: 20px;
		padding-inline: 5px;
		border-radius: var(--r-full);
		background: var(--c-danger);
		color: #fff;
		font: var(--t-caption);
	}
</style>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import { X } from '@lucide/svelte';
	import { t } from '../../i18n/index.svelte';

	interface Props {
		open?: boolean;
		title: string;
		onclose?: () => void;
		children: Snippet;
		footer?: Snippet;
		wide?: boolean;
	}
	let { open = $bindable(false), title, onclose, children, footer, wide = false }: Props = $props();
	let dialog: HTMLDialogElement | undefined = $state();

	$effect(() => {
		if (!dialog) return;
		if (open && !dialog.open) dialog.showModal();
		if (!open && dialog.open) dialog.close();
	});

	function close() {
		open = false;
		onclose?.();
	}
</script>

<dialog
	bind:this={dialog}
	class:wide
	onclose={close}
	onclick={(e) => e.target === dialog && close()}
	aria-labelledby="sheet-title"
>
	{#if open}
		<div class="sheet">
			<header>
				<h2 id="sheet-title">{title}</h2>
				<button type="button" class="x" aria-label={t('common.close')} onclick={close}>
					<X size={22} />
				</button>
			</header>
			<div class="body">{@render children()}</div>
			{#if footer}<footer>{@render footer()}</footer>{/if}
		</div>
	{/if}
</dialog>

<style>
	dialog {
		inline-size: min(560px, 100vw);
		max-block-size: 92dvh;
		margin: auto auto 0;
		padding: 0;
		border: 0;
		border-start-start-radius: var(--r-lg);
		border-start-end-radius: var(--r-lg);
		background: var(--c-surface);
		color: var(--c-text);
		box-shadow: var(--shadow-2);
	}
	dialog.wide {
		inline-size: min(860px, 100vw);
	}
	dialog::backdrop {
		background: var(--c-overlay);
	}
	dialog[open] {
		animation: up var(--d-slow) var(--ease);
	}
	@media (min-width: 768px) {
		dialog {
			margin: auto;
			border-radius: var(--r-lg);
		}
	}
	@keyframes up {
		from {
			transform: translateY(24px);
			opacity: 0;
		}
	}
	.sheet {
		display: flex;
		flex-direction: column;
		max-block-size: 92dvh;
	}
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--s-3);
		padding: var(--s-4) var(--s-5) var(--s-2);
	}
	h2 {
		font: var(--t-title-3);
	}
	.x {
		display: grid;
		place-items: center;
		inline-size: 40px;
		block-size: 40px;
		border: 0;
		border-radius: 50%;
		background: var(--c-surface-2);
		color: var(--c-text-2);
		cursor: pointer;
	}
	.body {
		padding: var(--s-3) var(--s-5) var(--s-5);
		overflow: auto;
		display: flex;
		flex-direction: column;
		gap: var(--s-4);
	}
	footer {
		display: flex;
		gap: var(--s-3);
		justify-content: flex-end;
		padding: var(--s-3) var(--s-5) var(--s-5);
		border-block-start: 1px solid var(--c-border);
	}
</style>

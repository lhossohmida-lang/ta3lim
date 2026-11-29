<script lang="ts">
	import { toasts } from '../../stores/toasts.svelte';
</script>

<div class="toaster" role="status" aria-live="polite">
	{#each toasts.items as toast (toast.id)}
		<button type="button" class="toast {toast.tone}" onclick={() => toasts.dismiss(toast.id)}>
			{toast.text}
		</button>
	{/each}
</div>

<style>
	.toaster {
		position: fixed;
		z-index: 100;
		inset-inline: 0;
		inset-block-end: calc(var(--tabbar-h) + var(--s-4) + env(safe-area-inset-bottom));
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--s-2);
		pointer-events: none;
		padding-inline: var(--s-4);
	}
	@media (min-width: 768px) {
		.toaster {
			inset-block-end: var(--s-6);
		}
	}
	.toast {
		pointer-events: auto;
		max-inline-size: 480px;
		padding: var(--s-3) var(--s-5);
		border: 0;
		border-radius: var(--r-full);
		background: var(--c-text);
		color: var(--c-bg);
		font: var(--t-callout);
		box-shadow: var(--shadow-2);
		animation: fade-in var(--d-base) var(--ease);
		cursor: pointer;
	}
	.success {
		background: var(--c-success);
		color: #fff;
	}
	.danger {
		background: var(--c-danger);
		color: #fff;
	}
</style>

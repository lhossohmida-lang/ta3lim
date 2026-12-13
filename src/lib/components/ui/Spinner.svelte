<script lang="ts">
	import { t } from '#lib/i18n/index.svelte.ts';
	let { size = 20, label }: { size?: number; label?: string } = $props();
</script>

<span
	class="spinner"
	style:inline-size="{size}px"
	style:block-size="{size}px"
	role="status"
	aria-label={label ?? t('common.loading')}
></span>

<style>
	.spinner {
		display: inline-block;
		flex: none;
		border: 2px solid currentColor;
		border-inline-end-color: transparent;
		border-radius: 50%;
		animation: spin 0.8s linear infinite;
		opacity: 0.8;
	}
	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}
	/* essential motion: keeps turning (slower) when the user asks for reduced motion */
	@media (prefers-reduced-motion: reduce) {
		.spinner {
			animation-duration: 1.6s !important;
			animation-iteration-count: infinite !important;
		}
	}
</style>

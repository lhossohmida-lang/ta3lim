<script lang="ts">
	let { size = 20, label }: { size?: number; label?: string } = $props();
</script>

<span
	class="spinner"
	style:inline-size="{size}px"
	style:block-size="{size}px"
	role="status"
	aria-label={label ?? 'loading'}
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
</style>

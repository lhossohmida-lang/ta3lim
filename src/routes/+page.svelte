<script lang="ts">
	import Spinner from '#lib/components/ui/Spinner.svelte';
	// The root layout guard redirects to /welcome or the role's home.
</script>

<div class="center"><Spinner /></div>

<style>
	.center {
		display: grid;
		place-items: center;
		min-block-size: 100dvh;
		color: var(--c-text-3);
	}
</style>

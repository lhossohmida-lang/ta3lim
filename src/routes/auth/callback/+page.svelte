<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import Spinner from '#lib/components/ui/Spinner.svelte';
	import { backend } from '#lib/services/backend.ts';
	import { session } from '#lib/stores/session.svelte.ts';
	import { toasts } from '#lib/stores/toasts.svelte.ts';

	onMount(async () => {
		try {
			const b = await backend();
			await b.auth.handleRedirect(location.href);
			await session.refresh();
		} catch (e) {
			toasts.error(e);
		}
		await goto('/', { replaceState: true });
	});
</script>

<div class="center"><Spinner /></div>

<style>
	.center {
		display: grid;
		place-items: center;
		min-block-size: 100dvh;
	}
</style>

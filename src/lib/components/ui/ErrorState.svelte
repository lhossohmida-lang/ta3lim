<script lang="ts">
	import { CircleAlert, Lock, WifiOff } from '@lucide/svelte';
	import Button from './Button.svelte';
	import { errorMessage, t } from '../../i18n/index.svelte';
	import type { ApiError } from '../../services/driver/types';

	let { error, onretry }: { error: ApiError | null; onretry?: () => void } = $props();
	const locked = $derived(error?.code === 'SUBSCRIPTION_REQUIRED');
</script>

<div class="err">
	<span class="icon">
		{#if locked}<Lock size={36} />{:else if error?.code === 'NETWORK'}<WifiOff
				size={36}
			/>{:else}<CircleAlert size={36} />{/if}
	</span>
	<h3>{errorMessage(error?.code)}</h3>
	{#if locked}
		<Button href="/subscription">{t('common.subscribe')}</Button>
	{:else if onretry}
		<Button variant="secondary" onclick={onretry}>{t('common.retry')}</Button>
	{/if}
</div>

<style>
	.err {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--s-3);
		padding: var(--s-10) var(--s-4);
		text-align: center;
	}
	.icon {
		color: var(--c-text-3);
	}
</style>

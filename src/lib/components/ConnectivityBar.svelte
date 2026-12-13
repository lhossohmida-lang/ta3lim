<script lang="ts">
	import { WifiOff, RefreshCw } from '@lucide/svelte';
	import { connectivity } from '../stores/connectivity.svelte';
	import { t } from '../i18n/index.svelte';
</script>

{#if !connectivity.online}
	<div class="bar offline" role="status">
		<WifiOff size={16} />
		{t('common.offline')}{#if connectivity.pending}
			· {connectivity.pending} {t('common.pendingSync')}{/if}
	</div>
{:else if connectivity.syncing || connectivity.pending > 0}
	<div class="bar sync" role="status">
		<RefreshCw size={16} class="spin" />
		{t('common.syncing')}
		{#if connectivity.pending}({connectivity.pending}){/if}
	</div>
{/if}

<style>
	.bar {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: var(--s-2);
		padding: var(--s-2) var(--s-4);
		font: var(--t-footnote);
	}
	.offline {
		background: var(--c-surface-2);
		color: var(--c-text-2);
	}
	.sync {
		background: var(--c-brand-soft);
		color: var(--c-brand);
	}
	.bar :global(.spin) {
		animation: spin 1.2s linear infinite;
	}
	@media (prefers-reduced-motion: reduce) {
		.bar :global(.spin) {
			animation-duration: 2.4s !important;
			animation-iteration-count: infinite !important;
		}
	}
	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}
</style>

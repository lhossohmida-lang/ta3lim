<script lang="ts">
	import { Sparkles } from '@lucide/svelte';
	import { updater } from '../platform/updater.svelte';
	import { t, fmtBytes } from '../i18n/index.svelte';
	import Button from './ui/Button.svelte';
	import ProgressBar from './ui/ProgressBar.svelte';

	const visible = $derived(
		(updater.phase === 'available' ||
			updater.phase === 'ready' ||
			updater.phase === 'downloading' ||
			updater.phase === 'installing' ||
			updater.phase === 'permission' ||
			updater.phase === 'error') &&
			(!updater.dismissed || updater.mandatory)
	);
</script>

{#if visible}
	<div class="update" class:mandatory={updater.mandatory} role="alertdialog" aria-live="polite">
		<span class="icon"><Sparkles size={20} /></span>
		<div class="text">
			<strong>
				{#if updater.phase === 'downloading'}{t('update.downloading')} {updater.progress}%
				{:else if updater.phase === 'ready'}{t('update.ready')}
				{:else if updater.phase === 'error'}{t('update.failed')}
				{:else}{t('update.available')}{#if updater.version && updater.version !== 'web'}
						· {updater.version}{/if}{/if}
			</strong>
			{#if updater.mandatory}<span class="footnote">{t('update.mandatory')}</span>{/if}
			{#if updater.phase === 'permission'}<span class="footnote">
					{t('update.permission')}
				</span>{/if}
			{#if updater.size && updater.phase === 'available'}<span class="footnote muted">
					{t('update.size')}: {fmtBytes(updater.size)}
				</span>{/if}
			{#if updater.phase === 'downloading'}<ProgressBar
					value={updater.progress}
					label={t('update.downloading')}
				/>{/if}
		</div>
		{#if updater.phase !== 'downloading' && updater.phase !== 'installing'}
			<Button size="sm" onclick={() => updater.install()}>{t('update.install')}</Button>
			{#if !updater.mandatory}<Button
					size="sm"
					variant="ghost"
					onclick={() => (updater.dismissed = true)}
				>
					{t('update.later')}
				</Button>{/if}
		{/if}
	</div>
{/if}

<style>
	.update {
		position: fixed;
		z-index: 90;
		inset-inline: var(--s-4);
		inset-block-start: calc(var(--s-3) + env(safe-area-inset-top));
		margin-inline: auto;
		max-inline-size: 560px;
		display: flex;
		align-items: center;
		gap: var(--s-3);
		padding: var(--s-3) var(--s-4);
		border-radius: var(--r-lg);
		background: var(--c-surface);
		border: 1px solid var(--c-border);
		box-shadow: var(--shadow-2);
		animation: fade-in var(--d-base) var(--ease);
	}
	.mandatory {
		border-color: var(--c-brand);
	}
	.icon {
		color: var(--c-brand);
	}
	.text {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 4px;
		min-inline-size: 0;
	}
</style>

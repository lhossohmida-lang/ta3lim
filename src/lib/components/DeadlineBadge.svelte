<script lang="ts">
	import Badge from './ui/Badge.svelte';
	import { t } from '../i18n/index.svelte';
	import type { DeadlineState } from '../services/types';
	let { state }: { state: DeadlineState } = $props();
	const tone = $derived(
		(
			{
				late: 'late',
				soon: 'soon',
				done: 'done',
				exempt: 'neutral',
				closed: 'neutral',
				open: 'brand',
				none: 'neutral'
			} as const
		)[state] ?? 'neutral'
	);
</script>

{#if state !== 'none'}
	<Badge {tone}>{t(`deadline.${state}`)}</Badge>
{/if}

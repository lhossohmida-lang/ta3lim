<script lang="ts">
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Segmented from '#lib/components/ui/Segmented.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import { t, fmtDateTime } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { query } from '#lib/stores/query.svelte.ts';

	let tab = $state<'audit' | 'errors'>('audit');
	const audit = query(() => api.audit(200));
	const errors = query(() => api.clientErrors());
</script>

<div class="page">
	<PageHeader title={t('admin.audit')} back="/admin" />
	<Segmented
		bind:value={tab}
		options={[
			{ value: 'audit', label: t('admin.audit') },
			{ value: 'errors', label: t('common.error') }
		]}
	/>
	{#if tab === 'audit'}
		{#if !audit.data?.length}<EmptyState title={t('common.empty')} />{:else}
			<Card pad="none">
				{#each audit.data as a (a.id)}
					<div class="row line">
						<Badge tone="brand">{a.action}</Badge>
						<span class="spacer footnote ltr mono">
							{a.entity}{a.entity_id ? `:${a.entity_id.slice(0, 8)}` : ''}
							{JSON.stringify(a.data).slice(0, 120)}
						</span>
						<span class="footnote faint">{fmtDateTime(a.created_at)}</span>
					</div>
				{/each}
			</Card>
		{/if}
	{:else if !errors.data?.length}
		<EmptyState title={t('common.empty')} />
	{:else}
		<Card pad="none">
			{#each errors.data as e (e.id)}
				<div class="row line">
					<Badge>{e.platform} {e.app_version}</Badge><span class="spacer footnote ltr mono">
						{e.route} — {e.message}
					</span><span class="footnote faint">{fmtDateTime(e.created_at)}</span>
				</div>
			{/each}
		</Card>
	{/if}
</div>

<style>
	.line {
		padding: var(--s-2) var(--s-4);
		border-block-end: 1px solid var(--c-border);
	}
	.mono {
		font-family: ui-monospace, monospace;
		word-break: break-all;
	}
</style>

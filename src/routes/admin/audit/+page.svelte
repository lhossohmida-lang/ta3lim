<script lang="ts">
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Segmented from '#lib/components/ui/Segmented.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import { t, fmtDateTime } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { query } from '#lib/stores/query.svelte.ts';

	let tab = $state<'audit' | 'errors'>('audit');
	const audit = query(() => api.audit(200));
	const errors = query(() => api.clientErrors());
</script>

<div class="page admin-audit-page">
	<PageHeader title={t('admin.audit')} back="/admin" />
	<Segmented
		bind:value={tab}
		options={[
			{ value: 'audit', label: t('admin.audit') },
			{ value: 'errors', label: t('common.error') }
		]}
	/>
	{#if tab === 'audit'}
		{#if audit.loading && !audit.data}
			<Skeleton h={64} count={6} />
		{:else if audit.error && !audit.data}
			<ErrorState error={audit.error} onretry={audit.reload} />
		{:else if !audit.data?.length}<EmptyState title={t('common.empty')} />{:else}
			<Card pad="none" class="audit-list">
				{#each audit.data as a (a.id)}
					<div class="row line audit-row">
						<Badge tone="brand">{a.action}</Badge>
						<span class="spacer footnote ltr mono event-detail">
							{a.entity}{a.entity_id ? `:${a.entity_id.slice(0, 8)}` : ''}
							{JSON.stringify(a.data).slice(0, 120)}
						</span>
						<span class="footnote faint event-date">{fmtDateTime(a.created_at)}</span>
					</div>
				{/each}
			</Card>
		{/if}
	{:else if errors.loading && !errors.data}
		<Skeleton h={64} count={6} />
	{:else if errors.error && !errors.data}
		<ErrorState error={errors.error} onretry={errors.reload} />
	{:else if !errors.data?.length}
		<EmptyState title={t('common.empty')} />
	{:else}
		<Card pad="none" class="error-list">
			{#each errors.data as e (e.id)}
				<div class="row line audit-row">
					<Badge>{e.platform} {e.app_version}</Badge><span
						class="spacer footnote ltr mono event-detail"
					>
						{e.route} — {e.message}
					</span><span class="footnote faint event-date">{fmtDateTime(e.created_at)}</span>
				</div>
			{/each}
		</Card>
	{/if}
</div>

<style>
	.page.admin-audit-page {
		max-inline-size: 1240px;
	}
	:global(.audit-list),
	:global(.error-list) {
		border-radius: var(--r-md);
		overflow: hidden;
	}
	.line {
		min-block-size: 62px;
		padding: var(--s-3) var(--s-4);
		border-block-end: 1px solid var(--c-border);
	}
	.audit-row {
		align-items: flex-start;
		flex-wrap: wrap;
	}
	.event-detail {
		min-inline-size: min(360px, 100%);
		overflow-wrap: anywhere;
	}
	.event-date {
		white-space: nowrap;
		margin-inline-start: auto;
	}
	.mono {
		font-family: ui-monospace, monospace;
		word-break: break-all;
	}
	@media (max-width: 640px) {
		.line {
			padding-inline: var(--s-3);
		}
		.event-detail {
			flex-basis: 100%;
		}
	}
</style>

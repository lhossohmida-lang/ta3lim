<script lang="ts">
	import { Download, Trash2, ShieldCheck, RefreshCw } from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import IconButton from '#lib/components/ui/IconButton.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import LessonIcon from '#lib/components/LessonIcon.svelte';
	import { t, fmtBytes, fmtDate } from '#lib/i18n/index.svelte.ts';
	import { query, action } from '#lib/stores/query.svelte.ts';
	import { toasts } from '#lib/stores/toasts.svelte.ts';
	import { connectivity } from '#lib/stores/connectivity.svelte.ts';
	import {
		listDownloads,
		removeDownload,
		refreshLicenses,
		storageEstimate
	} from '#lib/offline/downloads.ts';

	const list = query(() => listDownloads());
	const storage = query(() => storageEstimate());
	const renew = action(async () => {
		const r = await refreshLicenses();
		toasts.success(`${t('downloads.renewAll')}: ${r.renewed}`);
		await list.reload();
	});
	const total = $derived((list.data ?? []).reduce((s, d) => s + d.bytes, 0));
</script>

<div class="page narrow student-downloads-page">
	<PageHeader title={t('downloads.title')}>
		{#snippet actions()}
			<Button
				size="sm"
				variant="secondary"
				loading={renew.busy}
				disabled={!connectivity.online || !list.data?.length}
				onclick={() => renew.run()}
			>
				{#snippet icon()}<RefreshCw size={16} />{/snippet}{t('downloads.renewAll')}
			</Button>
		{/snippet}
	</PageHeader>
	<p class="footnote muted row"><ShieldCheck size={16} /> {t('downloads.encrypted')}</p>
	{#if storage.data}
		<p class="footnote muted">
			{t('downloads.storageUsed')}: {fmtBytes(total)} / {fmtBytes(storage.data.quota)}
		</p>
	{/if}
	{#if list.loading && !list.data}
		<Skeleton h={76} count={5} r="var(--r-md)" />
	{:else if list.error && !list.data}
		<ErrorState error={list.error} onretry={list.reload} />
	{:else if !list.data?.length}
		<EmptyState title={t('downloads.title')} body={t('downloads.empty')}>
			{#snippet icon()}<Download size={40} />{/snippet}
		</EmptyState>
	{:else}
		<Card pad="none" class="downloads-list">
			{#each list.data as d (d.lessonId)}
				<div class="row line">
					<LessonIcon type={d.type} />
					<a class="spacer col" href="/lessons/{d.lessonId}">
						<strong>{d.title}</strong>
						<span class="footnote muted">{d.subjectName} · {fmtBytes(d.bytes)}</span>
						{#if d.valid}<span class="footnote faint">
								{t('downloads.expires')}
								{fmtDate(d.licenseExpiresAt)}
							</span>{:else}<Badge tone="late">{t('downloads.expired')}</Badge>{/if}
					</a>
					<IconButton
						label={t('downloads.remove')}
						tone="danger"
						onclick={async () => {
							await removeDownload(d.lessonId);
							await list.reload();
						}}
					>
						<Trash2 size={18} />
					</IconButton>
				</div>
			{/each}
		</Card>
	{/if}
</div>

<style>
	.page.student-downloads-page {
		max-inline-size: 900px;
	}
	:global(.downloads-list) {
		border-radius: var(--r-lg);
		overflow: hidden;
		box-shadow: var(--shadow-1);
	}
	.line {
		min-block-size: 82px;
		padding: var(--s-3) var(--s-4);
		border-block-end: 1px solid var(--c-border);
		transition: background var(--d-fast) var(--ease);
	}
	.line:hover {
		background: var(--c-surface-2);
	}
	.line:last-child {
		border-block-end: 0;
	}
	.col {
		display: flex;
		flex-direction: column;
		gap: 2px;
		color: inherit;
		align-items: flex-start;
	}
	@media (max-width: 540px) {
		.line {
			align-items: flex-start;
			padding-inline: var(--s-3);
		}
	}
</style>

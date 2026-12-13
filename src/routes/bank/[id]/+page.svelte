<script lang="ts">
	import { page } from '$app/state';
	import { Lock } from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Segmented from '#lib/components/ui/Segmented.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import PdfViewer from '#lib/components/lesson/PdfViewer.svelte';
	import VideoPlayer from '#lib/components/lesson/VideoPlayer.svelte';
	import { t } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { backend } from '#lib/services/backend.ts';
	import { query } from '#lib/stores/query.svelte.ts';
	import { session } from '#lib/stores/session.svelte.ts';

	const id = $derived(page.params.id ?? '');
	const item = query(() => api.bankItem(id));
	let tab = $state<'statement' | 'solution' | 'video'>('statement');
	let url = $state<string | null>(null);
	let denied = $state(false);

	$effect(() => {
		const it = item.data;
		if (!it) return;
		const path =
			tab === 'statement'
				? it.statement_path
				: tab === 'solution'
					? it.solution_path
					: it.solution_video_path;
		url = null;
		denied = false;
		if (!path) return;
		void backend()
			.then((b) => b.files.signedUrl('exam-bank', path))
			.then((u) => (url = u))
			.catch(() => (denied = true));
	});
</script>

<div class="page bank-detail-page">
	{#if item.loading && !item.data}
		<Skeleton h={420} r="var(--r-md)" />
	{:else if item.error || !item.data}
		<ErrorState error={item.error} onretry={item.reload} />
	{:else}
		{@const it = item.data}
		<PageHeader
			title={it.title}
			subtitle="{it.exam_type} {it.year}{it.stream ? ` · ${it.stream}` : ''}"
			back="/bank"
			large={false}
		/>
		<Segmented
			bind:value={tab}
			options={[
				{ value: 'statement', label: t('bank.statement') },
				...(it.solution_path ? [{ value: 'solution' as const, label: t('bank.solution') }] : []),
				...(it.solution_video_path ? [{ value: 'video' as const, label: t('bank.video') }] : [])
			]}
		/>
		{#if denied || (!session.subscribed && !url)}
			<Card tone="brand" pad="lg">
				<div class="locked">
					<Lock size={28} />
					<p>{t('common.subscribeToUnlock')}</p>
					<Button href="/subscription">{t('common.subscribe')}</Button>
				</div>
			</Card>
		{:else if !url}
			<Skeleton h={420} r="var(--r-md)" />
		{:else if tab === 'video'}
			<VideoPlayer src={url} />
		{:else}
			<PdfViewer src={url} />
			{#if it.downloadable}<Button variant="secondary" href={url}>
					{t('common.download')}
				</Button>{/if}
		{/if}
	{/if}
</div>

<style>
	.page.bank-detail-page {
		max-inline-size: 1120px;
	}
	:global(.bank-detail-page .player) {
		border-radius: var(--r-lg);
		box-shadow: var(--shadow-2);
	}
	:global(.bank-detail-page .pdf) {
		border-radius: var(--r-lg);
	}
	.locked {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--s-3);
		text-align: center;
	}
</style>

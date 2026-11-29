<script lang="ts">
	import { Check, X, Receipt } from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Segmented from '#lib/components/ui/Segmented.svelte';
	import Sheet from '#lib/components/ui/Sheet.svelte';
	import Textarea from '#lib/components/ui/Textarea.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import MediaImage from '#lib/components/ui/MediaImage.svelte';
	import { t, fmtMoney, fmtDateTime } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { backend } from '#lib/services/backend.ts';
	import { query } from '#lib/stores/query.svelte.ts';
	import { toasts } from '#lib/stores/toasts.svelte.ts';
	import type { Payment } from '#lib/services/types.ts';

	let status = $state<'pending' | 'approved' | 'rejected' | 'all'>('pending');
	const list = query(() => api.adminPayments(status === 'all' ? null : status), {
		watch: [{ table: 'payments' }]
	});
	$effect(() => {
		void status;
		void list.reload();
	});

	let viewing = $state<Payment | null>(null);
	let open = $state(false);
	let reason = $state('');
	let busy = $state(false);

	async function review(p: Payment, approve: boolean) {
		busy = true;
		try {
			await api.reviewPayment(p.id, approve, approve ? undefined : reason);
			toasts.success(approve ? t('admin.approve') : t('admin.reject'));
			open = false;
			reason = '';
			await list.reload();
		} catch (e) {
			toasts.error(e);
		} finally {
			busy = false;
		}
	}

	async function openPdf(path: string) {
		const b = await backend();
		window.open(await b.files.signedUrl('receipts', path, 300), '_blank', 'noopener');
	}
</script>

<div class="page">
	<PageHeader title={t('admin.payments')} back="/admin" />
	<Segmented
		bind:value={status}
		options={[
			{ value: 'pending', label: t('sub.pending') },
			{ value: 'approved', label: t('sub.approved') },
			{ value: 'rejected', label: t('sub.rejected') },
			{ value: 'all', label: t('common.all') }
		]}
	/>
	{#if list.loading && !list.data}
		<Skeleton h={72} count={5} r="var(--r-md)" />
	{:else if list.error}
		<ErrorState error={list.error} onretry={list.reload} />
	{:else if !list.data?.length}
		<EmptyState title={t('common.empty')}>
			{#snippet icon()}<Receipt size={40} />{/snippet}
		</EmptyState>
	{:else}
		{#each list.data as p (p.id)}
			<Card>
				<div class="row wrap">
					<div class="spacer col">
						<strong>{p.user_name || p.payer_name}</strong>
						<span class="footnote muted ltr">
							{p.user_phone ?? ''}
							{p.transaction_ref ? `· ${p.transaction_ref}` : ''}
						</span>
						<span class="footnote faint">{fmtDateTime(p.created_at)}</span>
						{#if p.reject_reason}<span class="footnote reject">{p.reject_reason}</span>{/if}
					</div>
					<strong class="num">{fmtMoney(p.amount_dzd)}</strong>
					<Badge
						tone={p.status === 'approved' ? 'done' : p.status === 'rejected' ? 'late' : 'soon'}
					>
						{t(`sub.${p.status}`)}
					</Badge>
					{#if p.user_subscribed}<Badge tone="brand">{t('sub.active')}</Badge>{/if}
					<Button
						size="sm"
						variant="secondary"
						onclick={() => {
							viewing = p;
							open = true;
						}}
					>
						{t('admin.viewReceipt')}
					</Button>
					{#if p.status === 'pending'}
						<Button size="sm" loading={busy} onclick={() => review(p, true)}>
							{#snippet icon()}<Check size={14} />{/snippet}{t('admin.approve')}
						</Button>
					{/if}
				</div>
			</Card>
		{/each}
	{/if}
</div>

<Sheet bind:open title={t('admin.receipt')} wide>
	{#if viewing}
		{#if viewing.receipt_path.endsWith('.pdf')}
			<Button variant="secondary" onclick={() => openPdf(viewing!.receipt_path)}>
				{t('common.open')} PDF
			</Button>
		{:else}
			<MediaImage bucket="receipts" path={viewing.receipt_path} class="receipt" />
		{/if}
		<p>
			<strong class="num">{fmtMoney(viewing.amount_dzd)}</strong> — {viewing.payer_name}
			{viewing.transaction_ref ? `· ${viewing.transaction_ref}` : ''}
		</p>
		{#if viewing.status === 'pending'}
			<Textarea label={t('admin.rejectReason')} bind:value={reason} rows={2} />
		{/if}
	{/if}
	{#snippet footer()}
		{#if viewing?.status === 'pending'}
			<Button
				variant="danger"
				loading={busy}
				disabled={!reason.trim()}
				onclick={() => viewing && review(viewing, false)}
			>
				{#snippet icon()}<X size={14} />{/snippet}{t('admin.reject')}
			</Button>
			<Button loading={busy} onclick={() => viewing && review(viewing, true)}>
				{#snippet icon()}<Check size={14} />{/snippet}{t('admin.approve')}
			</Button>
		{/if}
	{/snippet}
</Sheet>

<style>
	.col {
		display: flex;
		flex-direction: column;
	}
	.reject {
		color: var(--c-danger);
	}
	:global(.receipt) {
		max-block-size: 60dvh;
		margin-inline: auto;
		border-radius: var(--r-md);
	}
</style>

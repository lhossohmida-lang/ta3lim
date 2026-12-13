<script lang="ts">
	import { Copy, CircleCheck, Upload, Receipt, Phone } from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Input from '#lib/components/ui/Input.svelte';
	import IconButton from '#lib/components/ui/IconButton.svelte';
	import ProgressBar from '#lib/components/ui/ProgressBar.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import {
		t,
		tList,
		fmtMoney,
		fmtDate,
		fmtDateTime,
		errorMessage
	} from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { backend } from '#lib/services/backend.ts';
	import { query } from '#lib/stores/query.svelte.ts';
	import { session } from '#lib/stores/session.svelte.ts';
	import { toasts } from '#lib/stores/toasts.svelte.ts';
	import { toApiError } from '#lib/services/driver/types.ts';
	import { sha256Hex } from '#lib/offline/crypto.ts';
	import { compressImage } from '#lib/domain/image.ts';

	const sub = query(() => api.mySubscription(), {
		watch: [{ table: 'payments' }, { table: 'subscriptions' }]
	});
	let file = $state<File | null>(null);
	let txRef = $state('');
	let payer = $state(session.me?.full_name ?? '');
	let amount = $state<number | string>('');
	let progress = $state(0);
	let busy = $state(false);
	let fileInput: HTMLInputElement | undefined = $state();

	$effect(() => {
		if (sub.data?.price_dzd && !amount) amount = sub.data.price_dzd;
	});

	function copy(v: string) {
		void navigator.clipboard.writeText(v).then(() => toasts.success(t('common.copied')));
	}

	const pending = $derived(sub.data?.payments.find((p) => p.status === 'pending'));

	async function submit() {
		if (!file || !session.me) return;
		busy = true;
		try {
			const blob = file.type.startsWith('image/')
				? (await compressImage(file, 2000, 0.9)).blob
				: file;
			const hash = await sha256Hex(file); // hash of the ORIGINAL file: the same receipt can never be reused
			const ext = blob.type === 'application/pdf' ? 'pdf' : 'jpg';
			const path = `${session.me.id}/${hash.slice(0, 16)}.${ext}`;
			const b = await backend();
			await b.files.upload('receipts', path, blob, {
				contentType: blob.type || 'image/jpeg',
				upsert: true,
				onProgress: (s, tot) => (progress = (s / tot) * 100)
			});
			await api.submitPayment({
				amount: Number(amount),
				receiptPath: path,
				sha256: hash,
				transactionRef: txRef.trim(),
				payerName: payer.trim()
			});
			toasts.success(t('sub.submitDone'));
			file = null;
			txRef = '';
			await sub.reload();
		} catch (e) {
			toasts.show(errorMessage(toApiError(e).code), 'danger');
		} finally {
			busy = false;
			progress = 0;
		}
	}
</script>

<div class="page narrow subscription-page">
	<PageHeader title={t('sub.title')} />
	{#if sub.loading && !sub.data}
		<Skeleton h={140} r="var(--r-md)" count={2} />
	{:else if sub.error}
		<ErrorState error={sub.error} onretry={sub.reload} />
	{:else if sub.data}
		{@const s = sub.data}
		<Card tone={s.active ? 'brand' : 'default'} pad="lg" class="plan-card">
			<div class="stack">
				<div class="row">
					{#if s.active}<CircleCheck size={24} />{/if}
					<h2 class="spacer">{s.active ? t('sub.active') : t('sub.inactive')}</h2>
				</div>
				{#if s.ends_at && s.active}<p>
						{t('sub.until')} <strong>{fmtDate(s.ends_at)}</strong>
					</p>{/if}
				<p class="price">
					<span class="num">{s.price_dzd ? fmtMoney(s.price_dzd) : '—'}</span>
					<span class="muted footnote">{t('sub.perYear')}</span>
				</p>
				<ul class="benefits">
					{#each tList('sub.benefits') as b (b)}<li><CircleCheck size={16} /> {b}</li>{/each}
				</ul>
			</div>
		</Card>

		{#if !s.price_dzd}
			<Card tone="muted"><p>{t('sub.notConfigured')}</p></Card>
		{:else}
			<section class="stack">
				<h3>{t('sub.howTo')}</h3>
				<ol class="steps footnote">
					<li>{t('sub.step1')}</li>
					<li>{t('sub.step2')}</li>
					<li>{t('sub.step3')}</li>
				</ol>
				<Card pad="none" class="payment-instructions">
					{#each [[t('sub.rip'), s.payment_info.rip], [t('sub.holder'), s.payment_info.holder], [t('sub.bank'), s.payment_info.bank], [t('sub.amount'), String(s.price_dzd)]] as [label, value] (label)}
						<div class="row kv">
							<span class="muted footnote label">{label}</span>
							<bdi class="spacer value num">{value || '—'}</bdi>
							{#if value}<IconButton label="{t('common.copy')} {label}" onclick={() => copy(value)}>
									<Copy size={18} />
								</IconButton>{/if}
						</div>
					{/each}
				</Card>
				{#if s.payment_info.instructions}<p class="footnote muted">
						{s.payment_info.instructions}
					</p>{/if}
			</section>

			{#if pending}
				<Card tone="warning">
					<div class="row">
						<Receipt size={20} /><span class="spacer">
							{t('sub.pending')} — {fmtMoney(pending.amount_dzd)} · {fmtDateTime(
								pending.created_at
							)}
						</span>
					</div>
				</Card>
			{:else}
				<Card pad="lg" class="receipt-upload-card">
					<div class="stack">
						<h3>{t('sub.uploadReceipt')}</h3>
						{#if s.require_phone && !session.me?.phone_verified}
							<div class="row">
								<Phone size={18} /><span class="spacer">{t('sub.phoneRequired')}</span><Button
									size="sm"
									href="/settings/security"
								>
									{t('auth.verify')}
								</Button>
							</div>
						{/if}
						<input
							bind:this={fileInput}
							class="visually-hidden"
							tabindex="-1"
							aria-hidden="true"
							type="file"
							accept="image/*,application/pdf"
							onchange={(e) => (file = e.currentTarget.files?.[0] ?? null)}
						/>
						<Button variant="secondary" onclick={() => fileInput?.click()}>
							{#snippet icon()}<Upload size={18} />{/snippet}{file
								? file.name
								: t('sub.chooseFile')}
						</Button>
						<Input
							label={t('sub.amount')}
							type="number"
							inputmode="numeric"
							ltr
							bind:value={amount}
						/>
						<Input label={t('sub.payerName')} bind:value={payer} />
						<Input label={t('sub.txRef')} ltr bind:value={txRef} hint={t('common.optional')} />
						{#if busy && progress}<ProgressBar
								value={progress}
								label={t('teacher.uploading')}
							/>{/if}
						<Button size="lg" loading={busy} disabled={!file || !Number(amount)} onclick={submit}>
							{t('common.send')}
						</Button>
					</div>
				</Card>
			{/if}
		{/if}

		{#if s.payments.length}
			<section class="stack">
				<h3>{t('sub.history')}</h3>
				<Card pad="none">
					{#each s.payments as p (p.id)}
						<div class="row kv">
							<span class="spacer col">
								<strong class="num">{fmtMoney(p.amount_dzd)}</strong><span class="footnote muted">
									{fmtDateTime(p.created_at)}
								</span>{#if p.reject_reason}<span class="footnote reject">
										{p.reject_reason}
									</span>{/if}
							</span>
							<Badge
								tone={p.status === 'approved' ? 'done' : p.status === 'rejected' ? 'late' : 'soon'}
							>
								{t(`sub.${p.status}`)}
							</Badge>
						</div>
					{/each}
				</Card>
			</section>
		{/if}
	{/if}
</div>

<style>
	.page.subscription-page {
		max-inline-size: 900px;
	}
	:global(.plan-card) {
		border-radius: var(--r-lg);
		background: linear-gradient(
			122deg,
			color-mix(in srgb, #6578e5 18%, var(--c-surface)),
			color-mix(in srgb, #27b4a3 12%, var(--c-surface))
		);
		box-shadow: var(--shadow-2);
	}
	:global(.payment-instructions),
	:global(.receipt-upload-card) {
		border-radius: var(--r-lg);
	}
	:global(.receipt-upload-card) {
		border-color: color-mix(in srgb, var(--c-brand) 20%, var(--c-border));
	}
	.price {
		font: var(--t-title-2);
	}
	.benefits {
		list-style: none;
		padding: 0;
		margin: 0;
		display: grid;
		gap: var(--s-2);
	}
	.benefits li {
		display: flex;
		align-items: center;
		gap: var(--s-2);
	}
	.steps {
		margin: 0;
		padding-inline-start: var(--s-5);
		display: grid;
		gap: var(--s-1);
		color: var(--c-text-2);
	}
	.kv {
		padding: var(--s-2) var(--s-4);
		border-block-end: 1px solid var(--c-border);
	}
	.kv:last-child {
		border-block-end: 0;
	}
	.label {
		min-inline-size: 90px;
	}
	.value {
		direction: ltr;
		text-align: end;
		font-weight: 600;
	}
	.col {
		display: flex;
		flex-direction: column;
	}
	.reject {
		color: var(--c-danger);
	}
</style>

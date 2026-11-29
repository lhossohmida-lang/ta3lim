<script lang="ts">
	import { FileText, PlayCircle, Lock } from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Segmented from '#lib/components/ui/Segmented.svelte';
	import Select from '#lib/components/ui/Select.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import { t, fmtDate } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { query } from '#lib/stores/query.svelte.ts';
	import { cached } from '#lib/offline/cache.ts';
	import { daysUntil } from '#lib/domain/time.ts';

	let examType = $state<'BAC' | 'BEM'>('BAC');
	let subject = $state('');
	let year = $state('');
	let stream = $state('');
	const subjects = query(() => cached('subjects', () => api.subjects()));
	const bank = query(() =>
		cached(`bank:${examType}:${subject}:${year}:${stream}`, () =>
			api.bank({
				type: examType,
				subject: subject || null,
				year: year ? Number(year) : null,
				stream: stream || null
			})
		)
	);
	$effect(() => {
		void [examType, subject, year, stream];
		void bank.reload();
	});
	const examDate = $derived(bank.data?.exam_dates?.[examType] ?? null);
</script>

<div class="page">
	<PageHeader title={t('bank.title')} />
	<Segmented
		bind:value={examType}
		options={[
			{ value: 'BAC', label: t('bank.bac') },
			{ value: 'BEM', label: t('bank.bem') }
		]}
	/>

	{#if examDate && daysUntil(examDate) >= 0}
		<Card tone="brand">
			<div class="row">
				<span class="num big">{daysUntil(examDate)}</span><span>
					{t('bank.countdown')}
					{examType} · {fmtDate(examDate)}
				</span>
			</div>
		</Card>
	{/if}

	<div class="filters">
		<Select
			label={t('bank.subject')}
			bind:value={subject}
			placeholder={t('common.all')}
			options={(subjects.data ?? []).map((s) => ({ value: s.id, label: s.name_ar }))}
		/>
		<Select
			label={t('bank.year')}
			bind:value={year}
			placeholder={t('common.all')}
			options={(bank.data?.years ?? []).map((y) => ({ value: String(y), label: String(y) }))}
		/>
		{#if examType === 'BAC'}
			<Select
				label={t('bank.stream')}
				bind:value={stream}
				placeholder={t('common.all')}
				options={(bank.data?.streams ?? []).map((s) => ({ value: s, label: s }))}
			/>
		{/if}
	</div>

	{#if bank.loading && !bank.data}
		<Skeleton h={72} count={5} r="var(--r-md)" />
	{:else if bank.error && !bank.data}
		<ErrorState error={bank.error} onretry={bank.reload} />
	{:else if !bank.data?.items.length}
		<EmptyState title={t('bank.empty')} />
	{:else}
		{#if !bank.data.subscribed}
			<Card tone="brand">
				<div class="row">
					<Lock size={18} /><span class="spacer">{t('common.subscribeToUnlock')}</span><Button
						size="sm"
						href="/subscription"
					>
						{t('common.subscribe')}
					</Button>
				</div>
			</Card>
		{/if}
		<div class="grid" style:--min="280px">
			{#each bank.data.items as e (e.id)}
				<Card href="/bank/{e.id}">
					<div class="stack">
						<div class="row wrap">
							<Badge tone="brand">{e.exam_type} {e.year}</Badge>{#if e.stream}<Badge>
									{e.stream}
								</Badge>{/if}{#if e.session !== 'normal'}<Badge>
									{t(`bank.sessions.${e.session}`)}
								</Badge>{/if}
						</div>
						<strong>{e.title}</strong>
						<div class="row footnote muted">
							{#if e.has_statement}<span><FileText size={14} /> {t('bank.statement')}</span>{/if}
							{#if e.has_solution}<span><FileText size={14} /> {t('bank.solution')}</span>{/if}
							{#if e.has_video}<span><PlayCircle size={14} /> {t('bank.video')}</span>{/if}
						</div>
					</div>
				</Card>
			{/each}
		</div>
	{/if}
</div>

<style>
	.filters {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
		gap: var(--s-3);
	}
	.big {
		font: var(--t-title-1);
		color: var(--c-brand);
	}
</style>

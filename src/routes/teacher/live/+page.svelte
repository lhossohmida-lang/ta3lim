<script lang="ts">
	import { goto } from '$app/navigation';
	import { Radio } from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Input from '#lib/components/ui/Input.svelte';
	import Textarea from '#lib/components/ui/Textarea.svelte';
	import Select from '#lib/components/ui/Select.svelte';
	import ListRow from '#lib/components/ui/ListRow.svelte';
	import { t, fmtDateTime, fmtNumber } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { query, action } from '#lib/stores/query.svelte.ts';

	const dash = query(() => api.teacherDashboard());
	const mine = query(() => api.liveList('mine'), { watch: [{ table: 'live_sessions' }] });
	let space = $state('');
	let title = $state('');
	let description = $state('');
	let at = $state('');

	$effect(() => {
		if (!space && dash.data?.spaces[0]) space = dash.data.spaces[0].id;
	});

	const schedule = action(async () => {
		const live = await api.liveSchedule(
			space,
			title.trim(),
			description.trim(),
			new Date(at).toISOString()
		);
		await api.liveProvision(live.id).catch(() => undefined); // provider credentials (mock locally)
		await goto(`/live/${live.id}`);
	});
</script>

<div class="page narrow teacher-live-page">
	<PageHeader title={t('live.schedule')} back="/teacher" />
	<Card pad="lg" class="schedule-card">
		<div class="stack">
			<Select
				label={t('teacher.mySpaces')}
				bind:value={space}
				options={(dash.data?.spaces ?? []).map((s) => ({
					value: s.id,
					label: `${s.subject_name} — ${s.title}`
				}))}
			/>
			<Input label={t('common.title')} bind:value={title} maxlength={160} />
			<Textarea label={t('common.description')} bind:value={description} rows={2} />
			<Input label={t('live.startsAt')} type="datetime-local" bind:value={at} ltr />
			<Button
				size="lg"
				loading={schedule.busy}
				disabled={!space || !title.trim() || !at}
				onclick={() => schedule.run()}
			>
				{t('live.schedule')}
			</Button>
		</div>
	</Card>
	{#if mine.data?.length}
		<Card pad="none" class="scheduled-lives">
			{#each mine.data as l (l.id)}
				<ListRow
					href="/live/{l.id}"
					title={l.title}
					subtitle="{fmtDateTime(l.scheduled_at)} · {fmtNumber(l.peak_viewers)} {t('live.viewers')}"
				>
					{#snippet leading()}<Radio size={20} />{/snippet}
					{#snippet trailing()}<Badge
							tone={l.status === 'live' ? 'live' : l.status === 'ended' ? 'neutral' : 'brand'}
						>
							{l.status === 'live'
								? t('live.now')
								: l.status === 'ended'
									? t('live.ended')
									: t('live.upcoming')}
						</Badge>{/snippet}
				</ListRow>
			{/each}
		</Card>
	{/if}
</div>

<style>
	.page.teacher-live-page {
		max-inline-size: 920px;
	}
	:global(.schedule-card) {
		border-radius: var(--r-lg);
		background: linear-gradient(
			120deg,
			color-mix(in srgb, var(--c-brand-soft) 32%, var(--c-surface)),
			var(--c-surface)
		);
	}
	:global(.scheduled-lives) {
		border-radius: var(--r-lg);
		overflow: hidden;
	}
</style>

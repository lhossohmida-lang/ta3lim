<script lang="ts">
	import { ClipboardCheck } from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Segmented from '#lib/components/ui/Segmented.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import { t, fmtRelative } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { query } from '#lib/stores/query.svelte.ts';

	let status = $state<'submitted' | 'in_review' | 'graded' | 'returned'>('submitted');
	const q = query(() => api.gradingQueue(status));
	$effect(() => {
		void status;
		void q.reload();
	});
</script>

<div class="page narrow">
	<PageHeader title={t('teacher.grading')} back="/teacher" />
	<Segmented
		bind:value={status}
		options={[
			{ value: 'submitted', label: t('exam.submitted') },
			{ value: 'in_review', label: t('exam.in_review') },
			{ value: 'graded', label: t('exam.graded') },
			{ value: 'returned', label: t('exam.returned') }
		]}
	/>
	{#if q.loading && !q.data}
		<Skeleton h={64} count={5} />
	{:else if q.error}
		<ErrorState error={q.error} onretry={q.reload} />
	{:else if !q.data?.length}
		<EmptyState title={t('common.empty')}>
			{#snippet icon()}<ClipboardCheck size={40} />{/snippet}
		</EmptyState>
	{:else}
		<Card pad="none">
			{#each q.data as s (s.id)}
				<a class="row item" href="/teacher/grading/{s.id}">
					<span class="spacer col">
						<strong>{s.student_name}</strong>
						<span class="footnote muted">{s.lesson_title} · {s.subject_name}</span>
						<span class="footnote faint">
							{fmtRelative(s.submitted_at)} · {s.pages}
							{t('exam.pages')}
						</span>
					</span>
					{#if s.is_late}<Badge tone="late">{t('quiz.late')}</Badge>{/if}
					{#if s.score !== null}<strong class="num">{s.score}/{s.max_score}</strong>{/if}
				</a>
			{/each}
		</Card>
	{/if}
</div>

<style>
	.item {
		padding: var(--s-3) var(--s-4);
		border-block-end: 1px solid var(--c-border);
		color: inherit;
	}
	.item:last-child {
		border-block-end: 0;
	}
	.col {
		display: flex;
		flex-direction: column;
	}
</style>

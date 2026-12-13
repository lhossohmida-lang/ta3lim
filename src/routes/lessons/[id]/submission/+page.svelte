<script lang="ts">
	import { page } from '$app/state';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import Annotator from '#lib/components/Annotator.svelte';
	import { t, fmtDateTime } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { backend } from '#lib/services/backend.ts';
	import { query } from '#lib/stores/query.svelte.ts';

	const lessonId = $derived(page.params.id ?? '');
	const subId = $derived(page.url.searchParams.get('s') ?? '');
	const data = query(() => api.submissionDetail(subId));
	let urls = $state<Record<string, string>>({});
	let voice = $state<string | null>(null);

	$effect(() => {
		const d = data.data;
		if (!d) return;
		void (async () => {
			const b = await backend();
			const next: Record<string, string> = {};
			for (const p of d.pages)
				next[p.id] = await b.files.signedUrl('submissions', p.path).catch(() => '');
			urls = next;
			voice = d.submission.voice_note_path
				? await b.files.signedUrl('voice-notes', d.submission.voice_note_path).catch(() => null)
				: null;
		})();
	});
</script>

<div class="page narrow student-submission-page">
	<PageHeader
		title={data.data?.lesson.title ?? t('exam.submitted')}
		back="/lessons/{lessonId}"
		large={false}
	/>
	{#if data.loading && !data.data}
		<Skeleton h={400} r="var(--r-md)" />
	{:else if data.error}
		<ErrorState error={data.error} onretry={data.reload} />
	{:else if data.data}
		{@const d = data.data}
		<Card pad="lg">
			<div class="stack">
				<div class="row wrap">
					<Badge
						tone={d.submission.status === 'graded'
							? 'done'
							: d.submission.status === 'returned'
								? 'late'
								: 'brand'}
					>
						{t(`exam.${d.submission.status}`)}
					</Badge>
					{#if d.submission.is_late}<Badge tone="late">{t('quiz.late')}</Badge>{/if}
					<span class="footnote muted">{fmtDateTime(d.submission.submitted_at)}</span>
				</div>
				{#if d.submission.score !== null}<p class="score num">
						{d.submission.score} / {d.lesson.max_score}
					</p>{/if}
				{#if d.submission.teacher_note}<p>
						<strong>{t('exam.teacherNote')}:</strong>
						{d.submission.teacher_note}
					</p>{/if}
				{#if voice}
					<p class="footnote muted">{t('exam.voiceNote')}</p>
					<audio controls src={voice}></audio>
				{/if}
			</div>
		</Card>
		{#each d.pages as p (p.id)}
			{#if urls[p.id]}<Annotator src={urls[p.id]} annotations={p.annotations} />{:else}<Skeleton
					h={500}
					r="var(--r-md)"
				/>{/if}
		{/each}
	{/if}
</div>

<style>
	.page.student-submission-page {
		max-inline-size: 960px;
	}
	.page.student-submission-page :global(.card) {
		border-radius: var(--r-lg);
	}
	.score {
		font: var(--t-display);
		color: var(--c-brand);
	}
	audio {
		inline-size: 100%;
	}
</style>

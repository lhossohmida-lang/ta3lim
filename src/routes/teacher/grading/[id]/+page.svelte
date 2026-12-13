<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Input from '#lib/components/ui/Input.svelte';
	import Textarea from '#lib/components/ui/Textarea.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import Annotator from '#lib/components/Annotator.svelte';
	import VoiceRecorder from '#lib/components/teacher/VoiceRecorder.svelte';
	import { t, fmtDateTime } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { backend } from '#lib/services/backend.ts';
	import { query } from '#lib/stores/query.svelte.ts';
	import { toasts } from '#lib/stores/toasts.svelte.ts';
	import type { Annotation } from '#lib/services/types.ts';

	const id = $derived(page.params.id ?? '');
	const data = query(() => api.submissionDetail(id));
	let urls = $state<Record<string, string>>({});
	let marks = $state<Record<string, Annotation[]>>({});
	let score = $state<number | string>('');
	let note = $state('');
	let voice = $state<Blob | null>(null);
	let existingVoice = $state<string | null>(null);
	let busy = $state(false);

	onMount(() => void api.startReview(id).catch(() => undefined));

	$effect(() => {
		const d = data.data;
		if (!d) return;
		score = d.submission.score ?? '';
		note = d.submission.teacher_note;
		marks = Object.fromEntries(d.pages.map((p) => [p.id, p.annotations ?? []]));
		void (async () => {
			const b = await backend();
			const next: Record<string, string> = {};
			for (const p of d.pages)
				next[p.id] = await b.files.signedUrl('submissions', p.path).catch(() => '');
			urls = next;
			existingVoice = d.submission.voice_note_path
				? await b.files.signedUrl('voice-notes', d.submission.voice_note_path).catch(() => null)
				: null;
		})();
	});

	async function finish(returnIt: boolean) {
		const d = data.data;
		if (!d) return;
		busy = true;
		try {
			let voicePath = d.submission.voice_note_path;
			if (voice) {
				const b = await backend();
				voicePath = `${id}/${Date.now()}.${voice.type.includes('mp4') ? 'm4a' : voice.type.includes('ogg') ? 'ogg' : 'webm'}`;
				await b.files.upload('voice-notes', voicePath, voice, {
					contentType: voice.type.split(';')[0]
				});
			}
			await api.grade(
				id,
				returnIt ? null : Number(score),
				note,
				voicePath,
				d.pages.map((p) => ({ id: p.id, annotations: marks[p.id] ?? [] })),
				returnIt
			);
			toasts.success(t('common.saved'));
			await goto('/teacher/grading');
		} catch (e) {
			toasts.error(e);
		} finally {
			busy = false;
		}
	}
</script>

<div class="page teacher-review-page">
	{#if data.loading && !data.data}
		<Skeleton h={500} r="var(--r-md)" />
	{:else if data.error}
		<ErrorState error={data.error} onretry={data.reload} />
	{:else if data.data}
		{@const d = data.data}
		<PageHeader
			title={d.submission.student_name}
			subtitle={d.lesson.title}
			back="/teacher/grading"
			large={false}
		/>
		<div class="row wrap">
			<Badge tone="brand">{t(`exam.${d.submission.status}`)}</Badge>
			{#if d.submission.is_late}<Badge tone="late">{t('quiz.late')}</Badge>{/if}
			<span class="footnote muted">{fmtDateTime(d.submission.submitted_at)}</span>
		</div>
		<div class="layout">
			<div class="stack pages">
				{#each d.pages as p (p.id)}
					{#if urls[p.id]}
						<Annotator src={urls[p.id]} bind:annotations={marks[p.id]} editable />
					{:else}
						<Skeleton h={600} r="var(--r-md)" />
					{/if}
				{/each}
			</div>
			<aside>
				<Card pad="lg">
					<div class="stack">
						<Input
							label="{t('teacher.score')} / {d.lesson.max_score}"
							type="number"
							min="0"
							max={d.lesson.max_score}
							step="0.25"
							inputmode="decimal"
							bind:value={score}
							ltr
						/>
						<Textarea label={t('teacher.note')} bind:value={note} rows={4} maxlength={4000} />
						<VoiceRecorder bind:blob={voice} existingUrl={existingVoice} />
						<Button
							size="lg"
							block
							loading={busy}
							disabled={score === '' || Number(score) < 0 || Number(score) > d.lesson.max_score}
							onclick={() => finish(false)}
						>
							{t('teacher.grade')}
						</Button>
						<Button variant="secondary" block disabled={busy} onclick={() => finish(true)}>
							{t('teacher.returnToStudent')}
						</Button>
					</div>
				</Card>
			</aside>
		</div>
	{/if}
</div>

<style>
	.page.teacher-review-page {
		max-inline-size: 1440px;
	}
	.layout {
		display: grid;
		gap: var(--s-4);
	}
	@media (min-width: 1024px) {
		.layout {
			grid-template-columns: minmax(0, 1fr) minmax(300px, 360px);
			align-items: start;
		}
		aside {
			position: sticky;
			inset-block-start: 80px;
		}
	}
	@media (max-width: 640px) {
		.page.teacher-review-page :global(.page-header) {
			align-items: flex-start;
		}
		.layout aside :global(.card) {
			padding: var(--s-4);
		}
	}
</style>

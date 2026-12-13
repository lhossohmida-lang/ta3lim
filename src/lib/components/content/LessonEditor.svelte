<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { Trash2, Eye, Lock, LockOpen, FileText, Film, Image, Paperclip } from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import IconButton from '#lib/components/ui/IconButton.svelte';
	import Input from '#lib/components/ui/Input.svelte';
	import Textarea from '#lib/components/ui/Textarea.svelte';
	import Toggle from '#lib/components/ui/Toggle.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import Uploader from '#lib/components/teacher/Uploader.svelte';
	import QuizBuilder from '#lib/components/teacher/QuizBuilder.svelte';
	import { t, fmtBytes, fmtDuration } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { backend } from '#lib/services/backend.ts';
	import { query, action } from '#lib/stores/query.svelte.ts';
	import { toasts } from '#lib/stores/toasts.svelte.ts';

	let { adminView = false }: { adminView?: boolean } = $props();
	const editorBase = $derived(adminView ? '/admin' : '/teacher');

	const id = $derived(page.params.id ?? '');
	const data = query(() => api.lessonPage(id));
	const assets = query(() => api.lessonAssets(id));

	let title = $state('');
	let description = $state('');
	let bodyText = $state('');
	let published = $state(false);
	let downloadable = $state(true);
	let dueAt = $state('');
	let allowLate = $state(true);
	let practice = $state(false);
	let maxScore = $state<number | string>(20);

	$effect(() => {
		const l = data.data?.lesson;
		if (!l) return;
		title = l.title;
		description = l.description;
		bodyText = l.body_text;
		published = l.is_published;
		downloadable = l.downloadable;
		dueAt = l.due_at ? toLocalInput(l.due_at) : '';
		allowLate = l.allow_late;
		practice = l.practice_offline;
		maxScore = l.max_score;
	});

	function toLocalInput(iso: string): string {
		const d = new Date(iso);
		const pad = (n: number) => String(n).padStart(2, '0');
		return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
	}

	const save = action(async () => {
		await api.updateLesson(id, {
			title: title.trim(),
			description,
			body_text: bodyText,
			is_published: published,
			downloadable,
			due_at: dueAt ? new Date(dueAt).toISOString() : null,
			allow_late: allowLate,
			practice_offline: practice,
			max_score: Number(maxScore) || 20
		});
		toasts.success(t('common.saved'));
		await data.reload();
	});

	async function removeAsset(assetId: string, path: string) {
		if (!confirm(t('common.delete') + '?')) return;
		try {
			await api.removeAsset(assetId);
			const b = await backend();
			await b.files.remove('lesson-content', [path]).catch(() => undefined);
			await assets.reload();
		} catch (e) {
			toasts.error(e);
		}
	}

	async function del() {
		if (!confirm(t('common.delete') + '?')) return;
		await api.deleteLesson(id).catch((e) => toasts.error(e));
		await goto(`${editorBase}/spaces/${data.data?.space.id}`);
	}

	async function toggleClosed() {
		await api.closeAssessment(id, !data.data?.lesson.is_closed).catch((e) => toasts.error(e));
		await data.reload();
	}

	const assessment = $derived(
		data.data?.lesson.type === 'qcm' || data.data?.lesson.type === 'paper_exam'
	);
	const acceptFor: Record<string, string> = {
		video: 'video/*',
		pdf: 'application/pdf',
		images: 'image/*',
		files: '*/*',
		paper_exam: 'application/pdf,image/*',
		qcm: 'image/*'
	};
	const kindIcon = { video: Film, pdf: FileText, image: Image, file: Paperclip, audio: Paperclip };
</script>

<div class="page narrow teacher-lesson-editor">
	{#if data.loading && !data.data}
		<Skeleton h={300} r="var(--r-md)" />
	{:else if data.error}
		<ErrorState error={data.error} onretry={data.reload} />
	{:else if data.data}
		{@const d = data.data}
		<PageHeader
			title={t('teacher.lessonEditor')}
			subtitle="{t(`lessonType.${d.lesson.type}`)} · {d.chapter.title}"
			back="{editorBase}/spaces/{d.space.id}"
			large={false}
		>
			{#snippet actions()}<Button size="sm" variant="secondary" href="/lessons/{id}">
					{#snippet icon()}<Eye size={16} />{/snippet}{t('common.open')}
				</Button>{/snippet}
		</PageHeader>

		<Card pad="lg" class="lesson-properties">
			<div class="stack">
				<Input label={t('common.title')} bind:value={title} maxlength={200} />
				<Textarea
					label={t('common.description')}
					bind:value={description}
					rows={3}
					maxlength={4000}
				/>
				<Textarea label={t('teacher.bodyText')} bind:value={bodyText} rows={4} />
				<Toggle label={t('teacher.publish')} bind:checked={published} />
				<Toggle label={t('teacher.downloadable')} bind:checked={downloadable} />
				{#if assessment}
					<Input label={t('teacher.dueAt')} type="datetime-local" bind:value={dueAt} ltr />
					<Toggle label={t('teacher.allowLate')} bind:checked={allowLate} />
					{#if d.lesson.type === 'qcm'}<Toggle
							label={t('teacher.practiceOffline')}
							bind:checked={practice}
						/>{/if}
					{#if d.lesson.type === 'paper_exam'}<Input
							label={t('teacher.maxScore')}
							type="number"
							min="1"
							bind:value={maxScore}
							ltr
						/>{/if}
				{/if}
				<div class="row wrap">
					<Button loading={save.busy} disabled={!title.trim()} onclick={() => save.run()}>
						{t('common.save')}
					</Button>
					{#if assessment}
						<Button variant="secondary" onclick={toggleClosed}>
							{#snippet icon()}{#if d.lesson.is_closed}<LockOpen size={16} />{:else}<Lock
										size={16}
									/>{/if}{/snippet}{d.lesson.is_closed
								? t('teacher.reopen')
								: t('teacher.closeAssessment')}
						</Button>
					{/if}
					<span class="spacer"></span>
					<Button variant="danger" onclick={del}>
						{#snippet icon()}<Trash2 size={16} />{/snippet}{t('common.delete')}
					</Button>
				</div>
			</div>
		</Card>

		{#if d.lesson.type === 'qcm'}
			<section class="stack">
				<h2>{t('teacher.questions')}</h2>
				<QuizBuilder lessonId={id} />
			</section>
		{/if}

		<section class="stack">
			<h2>{d.lesson.type === 'paper_exam' ? t('exam.statement') : t('lesson.attachments')}</h2>
			{#if assets.data?.length}
				<Card pad="none" class="asset-list">
					{#each assets.data as a (a.id)}
						{@const Icon = kindIcon[a.kind] ?? Paperclip}
						<div class="row asset">
							<Icon size={18} />
							<span class="spacer name">{a.file_name || a.path.split('/').pop()}</span>
							<span class="footnote muted num">
								{fmtBytes(a.size_bytes)}{#if a.duration_seconds}
									· {fmtDuration(a.duration_seconds)}{/if}
							</span>
							<Badge>{a.kind}</Badge>
							<IconButton
								label={t('common.delete')}
								tone="danger"
								onclick={() => removeAsset(a.id, a.path)}
							>
								<Trash2 size={16} />
							</IconButton>
						</div>
					{/each}
				</Card>
			{/if}
			<Uploader
				lessonId={id}
				accept={acceptFor[d.lesson.type] ?? '*/*'}
				onuploaded={() => assets.reload()}
			/>
		</section>
	{/if}
</div>

<style>
	.page.teacher-lesson-editor {
		max-inline-size: 940px;
	}
	:global(.lesson-properties) {
		border-radius: var(--r-lg);
		box-shadow: var(--shadow-2);
	}
	:global(.asset-list) {
		border-radius: var(--r-lg);
		overflow: hidden;
	}
	.asset {
		min-block-size: 60px;
		padding: var(--s-3) var(--s-4);
		border-block-end: 1px solid var(--c-border);
		flex-wrap: wrap;
	}
	.asset:last-child {
		border-block-end: 0;
	}
	.name {
		min-inline-size: 120px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	@media (max-width: 540px) {
		.asset {
			padding-inline: var(--s-3);
		}
		.asset .name {
			flex-basis: 60%;
		}
	}
</style>

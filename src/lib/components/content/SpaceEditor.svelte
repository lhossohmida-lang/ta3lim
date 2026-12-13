<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import {
		Plus,
		GripVertical,
		ArrowUp,
		ArrowDown,
		Trash2,
		Pencil,
		Eye,
		EyeOff
	} from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import IconButton from '#lib/components/ui/IconButton.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Sheet from '#lib/components/ui/Sheet.svelte';
	import Input from '#lib/components/ui/Input.svelte';
	import Select from '#lib/components/ui/Select.svelte';
	import Toggle from '#lib/components/ui/Toggle.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import LessonIcon from '#lib/components/LessonIcon.svelte';
	import { t } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { query, action } from '#lib/stores/query.svelte.ts';
	import { toasts } from '#lib/stores/toasts.svelte.ts';
	import type { ChapterBlock } from '#lib/services/types.ts';

	let { adminView = false }: { adminView?: boolean } = $props();
	const editorBase = $derived(adminView ? '/admin' : '/teacher');

	const id = $derived(page.params.id ?? '');
	const data = query(() => api.spacePage(id));
	let chapters = $state<ChapterBlock[]>([]);
	$effect(() => {
		if (data.data) chapters = data.data.chapters;
	});

	let chapterSheet = $state(false);
	let chapterTitle = $state('');
	let editChapter = $state<ChapterBlock | null>(null);
	let lessonSheet = $state(false);
	let lessonChapter = $state('');
	let lessonType = $state('video');
	let lessonTitle = $state('');
	let dragFrom = $state<number | null>(null);

	const saveChapter = action(async () => {
		if (editChapter) await api.updateChapter(editChapter.id, { title: chapterTitle.trim() });
		else await api.createChapter(id, chapterTitle.trim(), chapters.length);
		chapterSheet = false;
		chapterTitle = '';
		editChapter = null;
		await data.reload();
	});

	const createLesson = action(async () => {
		const [row] = await api.createLesson(lessonChapter, lessonType, lessonTitle.trim());
		lessonSheet = false;
		await goto(`${editorBase}/lessons/${row.id}`);
	});

	async function reorder(next: ChapterBlock[]) {
		chapters = next;
		try {
			await api.reorderChapters(
				id,
				next.map((c) => c.id)
			);
		} catch (e) {
			toasts.error(e);
			await data.reload();
		}
	}
	function moveChapter(i: number, d: number) {
		const j = i + d;
		if (j < 0 || j >= chapters.length) return;
		const next = [...chapters];
		[next[i], next[j]] = [next[j], next[i]];
		void reorder(next);
	}
	function dropOn(i: number) {
		if (dragFrom === null || dragFrom === i) return;
		const next = [...chapters];
		const [m] = next.splice(dragFrom, 1);
		next.splice(i, 0, m);
		dragFrom = null;
		void reorder(next);
	}
	async function moveLesson(c: ChapterBlock, i: number, d: number) {
		const j = i + d;
		if (j < 0 || j >= c.lessons.length) return;
		const ls = [...c.lessons];
		[ls[i], ls[j]] = [ls[j], ls[i]];
		c.lessons = ls;
		chapters = [...chapters];
		await api
			.reorderLessons(
				c.id,
				ls.map((l) => l.id)
			)
			.catch((e) => toasts.error(e));
	}
	async function toggleChapter(c: ChapterBlock) {
		await api.updateChapter(c.id, { is_published: !c.is_published }).catch((e) => toasts.error(e));
		await data.reload();
	}
	async function deleteChapter(c: ChapterBlock) {
		if (!confirm(`${t('common.delete')}: ${c.title}?`)) return;
		await api.deleteChapter(c.id).catch((e) => toasts.error(e));
		await data.reload();
	}
	async function toggleSpaceHidden(hidden: boolean) {
		await api.updateSpace(id, { is_hidden: hidden }).catch((e) => toasts.error(e));
		await data.reload();
	}
	const types = ['video', 'pdf', 'images', 'files', 'qcm', 'paper_exam'];
</script>

<div class="page teacher-space-editor">
	{#if data.loading && !data.data}
		<Skeleton h={80} count={4} r="var(--r-md)" />
	{:else if data.error}
		<ErrorState error={data.error} onretry={data.reload} />
	{:else if data.data}
		{@const d = data.data}
		<PageHeader title={d.subject.name_ar} subtitle={d.space.title} back={editorBase}>
			{#snippet actions()}
				<Button size="sm" variant="secondary" href="/spaces/{d.space.id}">
					{#snippet icon()}<Eye size={16} />{/snippet}{t('common.open')}
				</Button>
			{/snippet}
		</PageHeader>
		<Card>
			<Toggle
				label={t('common.hidden')}
				description={t('teacher.reorderHint')}
				checked={d.space.is_hidden}
				onchange={toggleSpaceHidden}
			/>
		</Card>
		<div class="row wrap">
			<Button
				onclick={() => {
					editChapter = null;
					chapterTitle = '';
					chapterSheet = true;
				}}
			>
				{#snippet icon()}<Plus size={16} />{/snippet}{t('teacher.addChapter')}
			</Button>
			<Button
				variant="secondary"
				disabled={!chapters.length}
				onclick={() => {
					lessonChapter = chapters[0]?.id ?? '';
					lessonTitle = '';
					lessonSheet = true;
				}}
			>
				{#snippet icon()}<Plus size={16} />{/snippet}{t('teacher.addLesson')}
			</Button>
		</div>
		<p class="footnote muted">{t('teacher.reorderHint')}</p>

		{#each chapters as c, i (c.id)}
			<section
				class="chapter"
				draggable="true"
				ondragstart={() => (dragFrom = i)}
				ondragover={(e) => e.preventDefault()}
				ondrop={() => dropOn(i)}
				aria-label={c.title}
			>
				<div class="row head">
					<span class="grip" aria-hidden="true"><GripVertical size={18} /></span>
					<h3 class="spacer">{c.title}</h3>
					{#if !c.is_published}<Badge>{t('teacher.draft')}</Badge>{/if}
					<IconButton label="↑" onclick={() => moveChapter(i, -1)} disabled={i === 0}>
						<ArrowUp size={16} />
					</IconButton>
					<IconButton
						label="↓"
						onclick={() => moveChapter(i, 1)}
						disabled={i === chapters.length - 1}
					>
						<ArrowDown size={16} />
					</IconButton>
					<IconButton
						label={c.is_published ? t('teacher.unpublish') : t('teacher.publish')}
						onclick={() => toggleChapter(c)}
					>
						{#if c.is_published}<EyeOff size={16} />{:else}<Eye size={16} />{/if}
					</IconButton>
					<IconButton
						label={t('common.edit')}
						onclick={() => {
							editChapter = c;
							chapterTitle = c.title;
							chapterSheet = true;
						}}
					>
						<Pencil size={16} />
					</IconButton>
					<IconButton label={t('common.delete')} tone="danger" onclick={() => deleteChapter(c)}>
						<Trash2 size={16} />
					</IconButton>
				</div>
				<Card pad="none">
					{#each c.lessons as l, k (l.id)}
						<div class="row lesson">
							<LessonIcon type={l.type} />
							<a class="spacer" href="{editorBase}/lessons/{l.id}">{l.title}</a>
							{#if !l.is_published}<Badge>{t('teacher.draft')}</Badge>{:else}<Badge tone="done">
									{t('teacher.published')}
								</Badge>{/if}
							<IconButton label="↑" onclick={() => moveLesson(c, k, -1)} disabled={k === 0}>
								<ArrowUp size={14} />
							</IconButton>
							<IconButton
								label="↓"
								onclick={() => moveLesson(c, k, 1)}
								disabled={k === c.lessons.length - 1}
							>
								<ArrowDown size={14} />
							</IconButton>
						</div>
					{:else}
						<p class="footnote muted empty">{t('common.empty')}</p>
					{/each}
					<button
						type="button"
						class="add-lesson"
						onclick={() => {
							lessonChapter = c.id;
							lessonTitle = '';
							lessonSheet = true;
						}}
					>
						<Plus size={14} />
						{t('teacher.addLesson')}
					</button>
				</Card>
			</section>
		{/each}
	{/if}
</div>

<Sheet bind:open={chapterSheet} title={editChapter ? t('common.edit') : t('teacher.addChapter')}>
	<Input label={t('teacher.chapterTitle')} bind:value={chapterTitle} maxlength={160} />
	{#snippet footer()}<Button
			loading={saveChapter.busy}
			disabled={!chapterTitle.trim()}
			onclick={() => saveChapter.run()}
		>
			{t('common.save')}
		</Button>{/snippet}
</Sheet>

<Sheet bind:open={lessonSheet} title={t('teacher.addLesson')}>
	<Select
		label={t('lesson.chapter')}
		bind:value={lessonChapter}
		options={chapters.map((c) => ({ value: c.id, label: c.title }))}
	/>
	<Select
		label={t('common.status')}
		bind:value={lessonType}
		options={types.map((x) => ({ value: x, label: t(`lessonType.${x}`) }))}
	/>
	<Input label={t('common.title')} bind:value={lessonTitle} maxlength={200} />
	{#snippet footer()}<Button
			loading={createLesson.busy}
			disabled={!lessonTitle.trim() || !lessonChapter}
			onclick={() => createLesson.run()}
		>
			{t('common.create')}
		</Button>{/snippet}
</Sheet>

<style>
	.chapter {
		display: flex;
		flex-direction: column;
		gap: var(--s-3);
		padding: var(--s-4);
		border: 1px solid var(--c-border);
		border-radius: var(--r-lg);
		background: color-mix(in srgb, var(--c-brand-soft) 28%, var(--c-surface));
	}
	.head {
		gap: var(--s-2);
		flex-wrap: wrap;
		min-block-size: 44px;
	}
	.head h3 {
		min-inline-size: 140px;
	}
	.grip {
		color: var(--c-text-3);
		cursor: grab;
	}
	.lesson {
		padding: var(--s-2) var(--s-4);
		border-block-end: 1px solid var(--c-border);
		flex-wrap: wrap;
	}
	.lesson a {
		color: inherit;
		min-inline-size: 120px;
	}
	.lesson a:hover {
		color: var(--c-brand);
	}
	.empty {
		padding: var(--s-3) var(--s-4);
	}
	.add-lesson {
		display: flex;
		align-items: center;
		gap: var(--s-2);
		inline-size: 100%;
		padding: var(--s-3) var(--s-4);
		border: 0;
		background: none;
		color: var(--c-brand);
		cursor: pointer;
		font: var(--t-footnote);
		min-block-size: 44px;
		border-block-start: 1px solid var(--c-border);
		text-align: start;
	}
	.add-lesson:hover {
		background: color-mix(in srgb, var(--c-brand-soft) 58%, transparent);
	}
	@media (max-width: 600px) {
		.chapter {
			padding: var(--s-3);
		}
		.head h3 {
			flex: 1 1 100%;
		}
		.lesson {
			padding-inline: var(--s-3);
		}
	}
</style>

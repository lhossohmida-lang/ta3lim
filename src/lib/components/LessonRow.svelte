<script lang="ts">
	import { Lock, CircleCheck } from '@lucide/svelte';
	import LessonIcon from './LessonIcon.svelte';
	import DeadlineBadge from './DeadlineBadge.svelte';
	import ProgressBar from './ui/ProgressBar.svelte';
	import Badge from './ui/Badge.svelte';
	import { t, fmtDuration, fmtDateTime } from '../i18n/index.svelte';
	import type { LessonCard } from '../services/types';

	let {
		lesson,
		locked = false,
		href
	}: { lesson: LessonCard; locked?: boolean; href?: string } = $props();
</script>

<a class="lr" href={href ?? `/lessons/${lesson.id}`}>
	<LessonIcon type={lesson.type} />
	<span class="body">
		<span class="title">{lesson.title}</span>
		<span class="meta footnote muted">
			{t(`lessonType.${lesson.type}`)}
			{#if lesson.duration_seconds}· {fmtDuration(lesson.duration_seconds)}{/if}
			{#if lesson.due_at}· {t('deadline.dueAt')}: {fmtDateTime(lesson.due_at)}{/if}
		</span>
		{#if lesson.progress && !lesson.progress.completed && lesson.progress.percent > 0}
			<ProgressBar value={lesson.progress.percent} label={t('common.progress')} />
		{/if}
	</span>
	<span class="end">
		{#if !lesson.is_published}<Badge>{t('teacher.draft')}</Badge>{/if}
		<DeadlineBadge state={lesson.state} />
		{#if lesson.progress?.completed}<span class="done"><CircleCheck size={20} /></span>{/if}
		{#if locked}<span class="lock"><Lock size={18} /></span>{/if}
	</span>
</a>

<style>
	.lr {
		display: flex;
		align-items: center;
		gap: var(--s-3);
		padding: var(--s-3) var(--s-4);
		color: inherit;
		border-block-end: 1px solid var(--c-border);
	}
	.lr:last-child {
		border-block-end: 0;
	}
	.lr:hover,
	.lr:focus-visible {
		background: var(--c-surface-2);
	}
	.body {
		flex: 1;
		min-inline-size: 0;
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.title {
		font: var(--t-callout);
	}
	.end {
		display: flex;
		align-items: center;
		gap: var(--s-2);
	}
	.done {
		color: var(--c-success);
	}
	.lock {
		color: var(--c-text-3);
	}
</style>

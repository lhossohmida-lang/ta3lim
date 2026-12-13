<script lang="ts">
	import { CircleCheck, UserCheck } from '@lucide/svelte';
	import Card from './ui/Card.svelte';
	import Button from './ui/Button.svelte';
	import Skeleton from './ui/Skeleton.svelte';
	import EmptyState from './ui/EmptyState.svelte';
	import ErrorState from './ui/ErrorState.svelte';
	import LessonIcon from './LessonIcon.svelte';
	import { t, fmtDateTime } from '../i18n/index.svelte';
	import { api } from '../services/api';
	import { query } from '../stores/query.svelte';
	import { toasts } from '../stores/toasts.svelte';

	const late = query(() => api.lateStudents());

	async function exempt(lesson: string, user: string) {
		const reason = prompt(t('common.reason'));
		if (reason === null) return;
		try {
			await api.exempt(lesson, user, reason);
			await late.reload();
		} catch (e) {
			toasts.error(e);
		}
	}
</script>

{#if late.loading && !late.data}
	<Skeleton h={64} count={5} />
{:else if late.error}
	<ErrorState error={late.error} onretry={late.reload} />
{:else if !late.data?.length}
	<EmptyState title={t('common.empty')}>
		{#snippet icon()}<CircleCheck size={40} />{/snippet}
	</EmptyState>
{:else}
	<Card pad="none" class="late-list">
		{#each late.data as l (l.user_id + l.lesson_id)}
			<div class="row line">
				<LessonIcon type={l.lesson_type} />
				<span class="spacer col">
					<strong>{l.student_name}</strong>
					<span class="footnote muted">{l.lesson_title} · {l.subject_name}</span>
					<span class="footnote late">
						{t('deadline.dueAt')}: {fmtDateTime(l.due_at)} · {l.hours_late}
						{t('common.hours')}
					</span>
				</span>
				<Button size="sm" variant="secondary" onclick={() => exempt(l.lesson_id, l.user_id)}>
					{#snippet icon()}<UserCheck size={14} />{/snippet}{t('teacher.exempt')}
				</Button>
			</div>
		{/each}
	</Card>
{/if}

<style>
	:global(.late-list) {
		border-radius: var(--r-lg);
		overflow: hidden;
	}
	.line {
		min-block-size: 80px;
		padding: var(--s-3) var(--s-4);
		border-block-end: 1px solid var(--c-border);
		transition: background var(--d-fast) var(--ease);
	}
	.line:hover {
		background: var(--c-surface-2);
	}
	.line:last-child {
		border-block-end: 0;
	}
	.col {
		display: flex;
		flex-direction: column;
	}
	.late {
		color: var(--c-danger);
	}
	@media (max-width: 600px) {
		.line {
			flex-wrap: wrap;
			row-gap: var(--s-2);
		}
		.line > .spacer {
			flex-basis: calc(100% - 48px);
		}
	}
</style>

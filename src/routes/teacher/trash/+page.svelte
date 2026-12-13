<script lang="ts">
	import { Trash2, Undo2 } from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import LessonIcon from '#lib/components/LessonIcon.svelte';
	import { t, fmtRelative } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { backend } from '#lib/services/backend.ts';
	import { query } from '#lib/stores/query.svelte.ts';
	import { session } from '#lib/stores/session.svelte.ts';
	import { toasts } from '#lib/stores/toasts.svelte.ts';

	const dash = query(() => api.teacherDashboard());

	async function restore(id: string) {
		await api.restoreLesson(id).catch((e) => toasts.error(e));
		await dash.reload();
	}
	async function purge(id: string) {
		if (!confirm(t('teacher.purge') + '?')) return;
		try {
			const r = await api.purgeLesson(id);
			const b = await backend();
			if (r.paths.length) await b.files.remove('lesson-content', r.paths).catch(() => undefined);
			await dash.reload();
		} catch (e) {
			toasts.error(e);
		}
	}
</script>

<div class="page narrow teacher-trash-page">
	<PageHeader title={t('teacher.trash')} back="/teacher" />
	{#if dash.loading && !dash.data}
		<Skeleton h={72} count={5} />
	{:else if dash.error && !dash.data}
		<ErrorState error={dash.error} onretry={dash.reload} />
	{:else if !dash.data?.trash.length}
		<EmptyState title={t('common.empty')}>
			{#snippet icon()}<Trash2 size={40} />{/snippet}
		</EmptyState>
	{:else}
		<Card pad="none" class="trash-list">
			{#each dash.data.trash as l (l.id)}
				<div class="row line trash-row">
					<LessonIcon type={l.type} />
					<span class="spacer col">
						<strong>{l.title}</strong><span class="footnote muted">
							{fmtRelative(l.deleted_at)}
						</span>
					</span>
					<Button size="sm" variant="secondary" onclick={() => restore(l.id)}>
						{#snippet icon()}<Undo2 size={14} />{/snippet}{t('teacher.restore')}
					</Button>
					{#if session.isAdmin}<Button size="sm" variant="danger" onclick={() => purge(l.id)}>
							{t('teacher.purge')}
						</Button>{/if}
				</div>
			{/each}
		</Card>
	{/if}
</div>

<style>
	.page.teacher-trash-page {
		max-inline-size: 900px;
	}
	:global(.trash-list) {
		border-radius: var(--r-lg);
		overflow: hidden;
	}
	.line {
		min-block-size: 72px;
		padding: var(--s-3) var(--s-4);
		border-block-end: 1px solid var(--c-border);
	}
	.trash-row {
		transition: background var(--d-fast) var(--ease);
	}
	.trash-row:hover {
		background: var(--c-surface-2);
	}
	.line:last-child {
		border-block-end: 0;
	}
	.col {
		display: flex;
		flex-direction: column;
	}
	@media (max-width: 640px) {
		.trash-row {
			flex-wrap: wrap;
			row-gap: var(--s-2);
		}
		.trash-row > .spacer {
			flex-basis: calc(100% - 48px);
		}
	}
</style>

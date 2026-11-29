<script lang="ts">
	import { Trash2, Undo2 } from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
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

<div class="page narrow">
	<PageHeader title={t('teacher.trash')} back="/teacher" />
	{#if !dash.data?.trash.length}
		<EmptyState title={t('common.empty')}>
			{#snippet icon()}<Trash2 size={40} />{/snippet}
		</EmptyState>
	{:else}
		<Card pad="none">
			{#each dash.data.trash as l (l.id)}
				<div class="row line">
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
	.line {
		padding: var(--s-3) var(--s-4);
		border-block-end: 1px solid var(--c-border);
	}
	.line:last-child {
		border-block-end: 0;
	}
	.col {
		display: flex;
		flex-direction: column;
	}
</style>

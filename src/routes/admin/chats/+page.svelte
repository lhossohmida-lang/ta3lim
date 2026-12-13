<script lang="ts">
	import { Check, X, Trash2, Eye } from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Segmented from '#lib/components/ui/Segmented.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import { t, fmtRelative } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { query } from '#lib/stores/query.svelte.ts';
	import { toasts } from '#lib/stores/toasts.svelte.ts';

	let tab = $state<'requests' | 'reports' | 'conversations'>('requests');
	const data = query(() => api.adminChatOverview(), { watch: [{ table: 'messages' }] });

	async function act(fn: () => Promise<unknown>) {
		try {
			await fn();
			await data.reload();
		} catch (e) {
			toasts.error(e);
		}
	}
</script>

<div class="page narrow admin-chat-page">
	<PageHeader title={t('admin.chats')} back="/admin" />
	<Segmented
		bind:value={tab}
		options={[
			{ value: 'requests', label: t('admin.chatRequests'), count: data.data?.requests.length },
			{ value: 'reports', label: t('admin.openReports'), count: data.data?.reports.length },
			{ value: 'conversations', label: t('chat.title') }
		]}
	/>
	{#if data.loading && !data.data}
		<Skeleton h={64} count={4} />
	{:else if data.error && !data.data}
		<ErrorState error={data.error} onretry={data.reload} />
	{:else if data.data}
		{#if tab === 'requests'}
			{#each data.data.requests as r (r.id)}
				<Card>
					<div class="stack">
						<div class="row wrap">
							<strong class="spacer">
								{r.student_name} ⇐ {r.teacher_name}
							</strong>{#if !r.subscribed}<Badge tone="late">{t('sub.inactive')}</Badge>{/if}<span
								class="footnote faint"
							>
								{fmtRelative(r.created_at)}
							</span>
						</div>
						{#if r.message}<p class="muted">{r.message}</p>{/if}
						<div class="row">
							<Button size="sm" onclick={() => act(() => api.reviewChatRequest(r.id, true))}>
								{#snippet icon()}<Check size={14} />{/snippet}{t('admin.approve')}
							</Button>
							<Button
								size="sm"
								variant="danger"
								onclick={() => {
									const reason = prompt(t('admin.rejectReason'));
									if (reason !== null) void act(() => api.reviewChatRequest(r.id, false, reason));
								}}
							>
								{#snippet icon()}<X size={14} />{/snippet}{t('admin.reject')}
							</Button>
						</div>
					</div>
				</Card>
			{:else}<EmptyState title={t('common.empty')} />{/each}
		{:else if tab === 'reports'}
			{#each data.data.reports as r (r.id)}
				<Card>
					<div class="stack">
						<p><strong>{r.sender_name}:</strong> {r.body}</p>
						<p class="footnote muted">
							{t('common.reason')}: {r.reason} · {fmtRelative(r.created_at)}
						</p>
						<div class="row wrap">
							<Button size="sm" variant="secondary" href="/chat/{r.conversation_id}">
								{#snippet icon()}<Eye size={14} />{/snippet}{t('common.open')}
							</Button>
							<Button
								size="sm"
								variant="danger"
								onclick={() =>
									act(async () => {
										await api.adminChatAction('delete_message', String(r.message_id));
										await api.adminChatAction('resolve_report', r.id, 'resolved');
									})}
							>
								{#snippet icon()}<Trash2 size={14} />{/snippet}{t('common.delete')}
							</Button>
							<Button
								size="sm"
								variant="ghost"
								onclick={() => act(() => api.adminChatAction('resolve_report', r.id, 'dismissed'))}
							>
								{t('common.close')}
							</Button>
						</div>
					</div>
				</Card>
			{:else}<EmptyState title={t('common.empty')} />{/each}
		{:else}
			<Card pad="none">
				{#each data.data.conversations as c (c.id)}
					<div class="row line">
						<a class="spacer" href="/chat/{c.id}">{c.student_name} ↔ {c.teacher_name}</a>
						{#if c.last_message_at}<span class="footnote faint">
								{fmtRelative(c.last_message_at)}
							</span>{/if}
						{#if c.closed_at}
							<Button
								size="sm"
								variant="ghost"
								onclick={() => act(() => api.adminChatAction('reopen_conversation', c.id))}
							>
								{t('teacher.reopen')}
							</Button>
						{:else}
							<Button
								size="sm"
								variant="ghost"
								onclick={() => act(() => api.adminChatAction('close_conversation', c.id))}
							>
								{t('common.close')}
							</Button>
						{/if}
					</div>
				{:else}<EmptyState title={t('common.empty')} />{/each}
			</Card>
		{/if}
	{/if}
</div>

<style>
	.page.admin-chat-page {
		max-inline-size: 980px;
	}
	.line {
		min-block-size: 58px;
		padding: var(--s-3) var(--s-4);
		border-block-end: 1px solid var(--c-border);
		flex-wrap: wrap;
	}
	.line a {
		color: inherit;
	}
	@media (max-width: 560px) {
		.line {
			align-items: flex-start;
			padding-inline: var(--s-3);
		}
		.line > .spacer {
			flex-basis: 100%;
		}
	}
</style>

<script lang="ts">
	import { page } from '$app/state';
	import { MessageCirclePlus, MessageCircle, Lock } from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Avatar from '#lib/components/ui/Avatar.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Sheet from '#lib/components/ui/Sheet.svelte';
	import Select from '#lib/components/ui/Select.svelte';
	import Textarea from '#lib/components/ui/Textarea.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import { t, fmtRelative } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { query, action } from '#lib/stores/query.svelte.ts';
	import { session } from '#lib/stores/session.svelte.ts';
	import { toasts } from '#lib/stores/toasts.svelte.ts';

	const list = query(() => api.conversations(), {
		watch: [{ table: 'messages' }, { table: 'conversations' }]
	});
	const teachers = query(() => api.teachers());

	let open = $state(!!page.url.searchParams.get('teacher'));
	let teacher = $state(page.url.searchParams.get('teacher') ?? '');
	let reason = $state('');
	const subject = page.url.searchParams.get('subject');

	const request = action(async () => {
		await api.requestChat(teacher, subject, reason);
		toasts.success(t('chat.pending'));
		open = false;
		reason = '';
		await list.reload();
	});
</script>

<div class="page narrow chat-inbox-page">
	<PageHeader title={t('chat.title')}>
		{#snippet actions()}
			{#if session.me?.role === 'student'}
				<Button size="sm" onclick={() => (open = true)} disabled={!session.subscribed}>
					{#snippet icon()}<MessageCirclePlus size={16} />{/snippet}{t('chat.request')}
				</Button>
			{/if}
		{/snippet}
	</PageHeader>

	{#if session.me?.role === 'student' && !session.subscribed}
		<Card tone="brand">
			<div class="row">
				<Lock size={18} /><span class="spacer">{t('common.subscribeToUnlock')}</span><Button
					size="sm"
					href="/subscription"
				>
					{t('common.subscribe')}
				</Button>
			</div>
		</Card>
	{/if}

	{#if list.loading && !list.data}
		<Skeleton h={72} count={4} r="var(--r-md)" />
	{:else if list.error}
		<ErrorState error={list.error} onretry={list.reload} />
	{:else if list.data}
		{#if list.data.requests.some((r) => r.status !== 'approved')}
			<Card tone="muted" pad="none" class="request-list">
				{#each list.data.requests.filter((r) => r.status !== 'approved') as r (r.id)}
					<div class="row req">
						<span class="spacer">{r.teacher_name}</span>
						<Badge tone={r.status === 'pending' ? 'soon' : 'late'}>{t(`chat.${r.status}`)}</Badge>
						{#if r.reject_reason}<span class="footnote muted">{r.reject_reason}</span>{/if}
					</div>
				{/each}
			</Card>
		{/if}
		{#if !list.data.conversations.length}
			<EmptyState title={t('chat.noConversations')}>
				{#snippet icon()}<MessageCircle size={40} />{/snippet}
			</EmptyState>
		{:else}
			<Card pad="none" class="conversation-list">
				{#each list.data.conversations as c (c.id)}
					<a class="conv" href="/chat/{c.id}">
						<Avatar name={c.title} path={c.photo} size={48} />
						<span class="spacer col">
							<strong>{c.title}</strong>
							<span class="footnote muted clip">{c.last_message ?? ''}</span>
						</span>
						<span class="end">
							{#if c.last_message_at}<span class="footnote faint">
									{fmtRelative(c.last_message_at)}
								</span>{/if}
							{#if c.unread}<span class="unread num">{c.unread}</span>{/if}
							{#if c.read_only}<Lock size={14} />{/if}
						</span>
					</a>
				{/each}
			</Card>
		{/if}
	{/if}
</div>

<Sheet bind:open title={t('chat.request')}>
	<Select
		label={t('chat.chooseTeacher')}
		bind:value={teacher}
		options={(teachers.data ?? []).map((x) => ({ value: x.user_id, label: x.display_name }))}
		placeholder="—"
	/>
	<Textarea label={t('chat.requestReason')} bind:value={reason} maxlength={500} rows={3} />
	<p class="footnote muted">{t('chat.monitoredNotice')}</p>
	{#snippet footer()}
		<Button variant="ghost" onclick={() => (open = false)}>{t('common.cancel')}</Button>
		<Button loading={request.busy} disabled={!teacher} onclick={() => request.run()}>
			{t('common.send')}
		</Button>
	{/snippet}
</Sheet>

<style>
	.page.chat-inbox-page {
		max-inline-size: 920px;
	}
	:global(.request-list),
	:global(.conversation-list) {
		border-radius: var(--r-lg);
		overflow: hidden;
	}
	.conv {
		display: flex;
		align-items: center;
		gap: var(--s-3);
		min-block-size: 78px;
		padding: var(--s-4);
		color: inherit;
		border-block-end: 1px solid var(--c-border);
		transition: background var(--d-fast) var(--ease);
	}
	.conv:last-child {
		border-block-end: 0;
	}
	.conv:hover {
		background: var(--c-surface-2);
	}
	.col {
		display: flex;
		flex-direction: column;
		min-inline-size: 0;
	}
	.clip {
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.end {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 4px;
		color: var(--c-text-3);
	}
	.unread {
		min-inline-size: 22px;
		padding-inline: 6px;
		border-radius: var(--r-full);
		background: var(--c-brand);
		color: var(--c-on-brand);
		font: var(--t-caption);
		text-align: center;
	}
	.req {
		min-block-size: 56px;
		padding: var(--s-3) var(--s-4);
		flex-wrap: wrap;
	}
	@media (max-width: 540px) {
		.conv {
			padding: var(--s-3);
			align-items: flex-start;
		}
		.end {
			align-items: flex-end;
			flex: none;
		}
	}
</style>

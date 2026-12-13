<script lang="ts">
	import { page } from '$app/state';
	import { tick as svelteTick } from 'svelte';
	import { Send, ImagePlus, Flag, ShieldAlert, Lock } from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import IconButton from '#lib/components/ui/IconButton.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import MediaImage from '#lib/components/ui/MediaImage.svelte';
	import { t, fmtTime, errorMessage } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { backend } from '#lib/services/backend.ts';
	import { query } from '#lib/stores/query.svelte.ts';
	import { toasts } from '#lib/stores/toasts.svelte.ts';
	import { toApiError } from '#lib/services/driver/types.ts';
	import { compressImage } from '#lib/domain/image.ts';

	const id = $derived(page.params.id ?? '');
	const conv = query(() => api.conversation(id));
	const msgs = query(() => api.messages(id), {
		watch: () => [{ table: 'messages', filter: `conversation_id=eq.${id}` }]
	});
	const sorted = $derived([...(msgs.data ?? [])].reverse());

	let text = $state('');
	let busy = $state(false);
	let list: HTMLDivElement | undefined = $state();
	let fileInput: HTMLInputElement | undefined = $state();

	$effect(() => {
		void sorted.length;
		void svelteTick().then(() => list?.scrollTo({ top: list.scrollHeight }));
		if (conv.data && !conv.data.viewer_is_admin) void api.markRead(id).catch(() => undefined);
	});

	async function send(e?: SubmitEvent, imagePath: string | null = null) {
		e?.preventDefault();
		const body = text.trim();
		if (!body && !imagePath) return;
		busy = true;
		try {
			await api.sendMessage(id, body, imagePath);
			text = '';
			await msgs.reload();
		} catch (err) {
			toasts.show(errorMessage(toApiError(err).code), 'danger');
		} finally {
			busy = false;
		}
	}

	async function attach(files: FileList | null) {
		const f = files?.[0];
		if (!f) return;
		busy = true;
		try {
			const c = await compressImage(f, 1280);
			const path = `${id}/${crypto.randomUUID()}.jpg`;
			const b = await backend();
			await b.files.upload('chat-images', path, c.blob, { contentType: 'image/jpeg' });
			await send(undefined, path);
		} catch (e) {
			toasts.error(e);
		} finally {
			busy = false;
		}
	}

	async function report(messageId: number) {
		const reason = prompt(t('chat.report'));
		if (!reason) return;
		try {
			await api.report(messageId, reason);
			toasts.success(t('chat.reported'));
		} catch (e) {
			toasts.error(e);
		}
	}
</script>

<div class="page narrow chat-page">
	{#if conv.loading && !conv.data}
		<Skeleton h={48} w="50%" />
	{:else if conv.error}
		<ErrorState error={conv.error} onretry={conv.reload} />
	{:else if conv.data}
		{@const c = conv.data}
		{@const me = c.me}
		<PageHeader
			title={me === c.conversation.student_id
				? c.conversation.teacher_name
				: c.conversation.student_name}
			back="/chat"
			large={false}
		/>
		<p class="notice footnote">
			<ShieldAlert size={16} />
			{c.viewer_is_admin ? t('chat.adminView') : t('chat.monitoredNotice')}
		</p>

		<div class="msgs" bind:this={list} role="log" aria-live="polite">
			{#each sorted as m (m.id)}
				<div class="bubble" class:mine={m.sender_id === me}>
					{#if m.image_path}<MediaImage bucket="chat-images" path={m.image_path} class="img" />{/if}
					{#if m.body}<p>{m.body}</p>{/if}
					<span class="meta footnote">
						{fmtTime(m.created_at)}
						{#if m.sender_id !== me && !c.viewer_is_admin}<button
								type="button"
								class="report"
								onclick={() => report(m.id)}
								aria-label={t('chat.report')}
							>
								<Flag size={12} />
							</button>{/if}
					</span>
				</div>
			{/each}
		</div>

		{#if c.read_only}
			<p class="ro footnote"><Lock size={14} /> {t('chat.readOnly')}</p>
		{:else if !c.viewer_is_admin}
			<form class="composer" onsubmit={send}>
				<input
					class="visually-hidden"
					tabindex="-1"
					aria-hidden="true"
					type="file"
					accept="image/*"
					bind:this={fileInput}
					onchange={(e) => attach(e.currentTarget.files)}
				/>
				<IconButton label={t('chat.attach')} onclick={() => fileInput?.click()} disabled={busy}>
					<ImagePlus size={20} />
				</IconButton>
				<textarea
					bind:value={text}
					rows="1"
					maxlength={2000}
					placeholder={t('chat.typeMessage')}
					aria-label={t('chat.typeMessage')}
					onkeydown={(e) => {
						if (e.key === 'Enter' && !e.shiftKey) {
							e.preventDefault();
							void send();
						}
					}}></textarea>
				<IconButton
					type="submit"
					label={t('common.send')}
					tone="brand"
					disabled={busy || !text.trim()}
				>
					<Send size={20} class="flip-rtl" />
				</IconButton>
			</form>
		{/if}
	{/if}
</div>

<style>
	.chat-page {
		block-size: calc(100dvh - 140px);
		min-block-size: min(520px, calc(100dvh - 100px));
		max-inline-size: 1120px;
		gap: var(--s-3);
	}
	:global(.chat-page .card) {
		border-radius: var(--r-lg);
	}
	.notice {
		display: flex;
		align-items: center;
		gap: var(--s-2);
		padding: var(--s-2) var(--s-3);
		border-radius: var(--r-sm);
		background: var(--c-warning-soft);
		color: var(--c-warning);
	}
	.msgs {
		flex: 1;
		overflow-y: auto;
		display: flex;
		flex-direction: column;
		gap: var(--s-2);
		padding-block: var(--s-2);
	}
	.bubble {
		max-inline-size: 78%;
		align-self: flex-end;
		padding: var(--s-2) var(--s-3);
		border-radius: var(--r-lg);
		border-end-end-radius: 4px;
		background: var(--c-surface);
		border: 1px solid var(--c-border);
	}
	.bubble.mine {
		align-self: flex-start;
		background: var(--c-brand);
		color: var(--c-on-brand);
		border-color: transparent;
		border-end-end-radius: var(--r-lg);
		border-end-start-radius: 4px;
	}
	.bubble p {
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	.bubble :global(.img) {
		max-block-size: 260px;
		border-radius: var(--r-md);
		margin-block-end: var(--s-1);
	}
	.meta {
		display: flex;
		align-items: center;
		gap: var(--s-2);
		opacity: 0.9; /* ≥ 4.5:1 on the brand bubble too */
		font-size: 0.6875rem;
	}
	.report {
		border: 0;
		background: none;
		color: inherit;
		cursor: pointer;
		padding: 2px;
	}
	.composer {
		display: flex;
		align-items: flex-end;
		gap: var(--s-2);
	}
	.composer textarea {
		flex: 1;
		min-block-size: 44px;
		max-block-size: 140px;
		padding: var(--s-2) var(--s-3);
		border: 1px solid var(--c-border);
		border-radius: var(--r-lg);
		background: var(--c-surface);
		color: var(--c-text);
		resize: none;
	}
	.ro {
		display: flex;
		align-items: center;
		gap: var(--s-2);
		justify-content: center;
		padding: var(--s-3);
		border-radius: var(--r-md);
		background: var(--c-surface-2);
		color: var(--c-text-2);
	}
	@media (max-width: 767px) {
		.chat-page {
			block-size: calc(100dvh - var(--tabbar-h) - 76px - env(safe-area-inset-top));
			min-block-size: 420px;
		}
	}
</style>

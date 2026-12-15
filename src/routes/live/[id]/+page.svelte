<script lang="ts">
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import {
		Pin,
		PinOff,
		Trash2,
		VolumeX,
		Send,
		Users,
		Copy,
		Eye,
		EyeOff,
		Timer,
		Radio,
		Square,
		MessageCircleOff
	} from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import IconButton from '#lib/components/ui/IconButton.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import Select from '#lib/components/ui/Select.svelte';
	import VideoPlayer from '#lib/components/lesson/VideoPlayer.svelte';
	import { t, fmtDateTime, fmtTime, errorMessage } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { query } from '#lib/stores/query.svelte.ts';
	import { session } from '#lib/stores/session.svelte.ts';
	import { toasts } from '#lib/stores/toasts.svelte.ts';
	import { toApiError } from '#lib/services/driver/types.ts';
	import { setSecureScreen } from '#lib/platform/services.ts';
	import { countdownText, msUntil, setServerOffset } from '#lib/domain/time.ts';

	const id = $derived(page.params.id ?? '');
	const live = query(() => api.liveJoin(id), {
		watch: () => [{ table: 'live_sessions', filter: `id=eq.${id}` }],
		poll: 30_000
	});
	const messages = query(() => api.liveMessages(id), {
		watch: () => [{ table: 'live_messages', filter: `live_id=eq.${id}` }],
		enabled: () => !!live.data
	});

	let text = $state('');
	let sending = $state(false);
	let showKey = $state(false);
	let viewers = $state(0);
	let tick = $state(0);
	const sorted = $derived([...(messages.data ?? [])].reverse());
	const pinned = $derived((messages.data ?? []).find((m) => m.is_pinned && !m.deleted_at));

	onMount(() => {
		void setSecureScreen(true);
		const clock = setInterval(() => tick++, 1000);
		const beat = setInterval(async () => {
			if (live.data?.live.status === 'live' && !live.data.can_moderate) {
				viewers = (await api.liveHeartbeat(id, 30).catch(() => ({ viewers }))).viewers;
			}
		}, 30_000);
		return () => {
			void setSecureScreen(false);
			clearInterval(clock);
			clearInterval(beat);
		};
	});

	$effect(() => {
		if (live.data?.server_now) setServerOffset(live.data.server_now);
	});

	async function send(e: SubmitEvent) {
		e.preventDefault();
		const body = text.trim();
		if (!body) return;
		sending = true;
		try {
			await api.liveSend(id, body);
			text = '';
			await messages.reload();
		} catch (err) {
			toasts.show(errorMessage(toApiError(err).code), 'danger');
		} finally {
			sending = false;
		}
	}

	async function moderate(
		action: string,
		opts: { message?: number; user?: string; value?: number } = {}
	) {
		try {
			await api.liveModerate(id, action, opts);
			await Promise.all([messages.reload(), live.reload()]);
		} catch (e) {
			toasts.error(e);
		}
	}

	async function setStatus(status: 'live' | 'ended') {
		try {
			await api.liveSetStatus(id, status);
			await live.reload();
		} catch (e) {
			toasts.error(e);
		}
	}

	async function provision() {
		try {
			await api.liveProvision(id);
			await live.reload();
		} catch (e) {
			toasts.error(e);
		}
	}

	function copy(v: string | null) {
		if (!v) return;
		void navigator.clipboard.writeText(v).then(() => toasts.success(t('common.copied')));
	}
</script>

<div class="page live-room-page">
	{#if live.loading && !live.data}
		<Skeleton h={360} r="var(--r-md)" />
	{:else if live.error && !live.data}
		<ErrorState error={live.error} onretry={live.reload} />
	{:else if live.data}
		{@const L = live.data.live}
		<PageHeader title={L.title} subtitle={L.teacher_name} back="/live" large={false} />
		<div class="layout">
			<div class="stage stack">
				{#if L.status === 'live' && live.data.playback_url}
					<VideoPlayer src={live.data.playback_url} live />
					<div class="row wrap">
						<Badge tone="live" pulse><Radio size={12} /> {t('live.now')}</Badge>
						{#if viewers}<span class="footnote muted">
								<Users size={14} />
								{viewers}
								{t('live.viewers')}
							</span>{/if}
						{#if L.slow_mode_seconds}<Badge>
								<Timer size={12} />
								{t('live.slowMode')}
								{L.slow_mode_seconds}s
							</Badge>{/if}
					</div>
				{:else if L.status === 'scheduled'}
					<Card tone="muted" pad="lg">
						<div class="waiting">
							<Radio size={36} />
							<p>{t('live.notStarted')}</p>
							<p class="num big">{countdownText(msUntil(L.scheduled_at) + tick * 0)}</p>
							<p class="footnote muted">{fmtDateTime(L.scheduled_at)}</p>
						</div>
					</Card>
				{:else}
					<Card tone="muted" pad="lg">
						<div class="waiting">
							<p>{t('live.ended')}</p>
							{#if live.data.replay_lesson_id}<Button href="/lessons/{live.data.replay_lesson_id}">
									{t('live.replay')}
								</Button>{/if}
						</div>
					</Card>
				{/if}
				{#if L.description}<p class="muted">{L.description}</p>{/if}

				{#if live.data.can_moderate}
					<Card pad="lg">
						<div class="stack">
							<h3>{t('live.ingest')}</h3>
							{#if live.data.ingest?.url}
								<div class="kv">
									<code class="ltr">{live.data.ingest.url}</code>
									<IconButton
										label={t('common.copy')}
										onclick={() => copy(live.data?.ingest?.url ?? null)}
									>
										<Copy size={18} />
									</IconButton>
								</div>
								<span class="footnote muted">{t('live.streamKey')}</span>
								<div class="kv">
									<code class="ltr">{showKey ? live.data.ingest.key : '••••••••••••••'}</code>
									<IconButton label={t('common.show')} onclick={() => (showKey = !showKey)}>
										{#if showKey}<EyeOff size={18} />{:else}<Eye size={18} />{/if}
									</IconButton>
									<IconButton
										label={t('common.copy')}
										onclick={() => copy(live.data?.ingest?.key ?? null)}
									>
										<Copy size={18} />
									</IconButton>
								</div>
								<p class="footnote faint">{t('live.keySecret')} · {t('live.obsHelp')}</p>
								{#if live.data.ingest.provider === 'mock'}<p class="footnote faint">
										{t('live.mockNotice')}
									</p>{/if}
							{:else}
								<Button variant="secondary" onclick={provision}>{t('live.ingest')}</Button>
							{/if}
							<div class="row wrap">
								{#if L.status === 'scheduled'}<Button onclick={() => setStatus('live')}>
										{#snippet icon()}<Radio size={16} />{/snippet}{t('live.goLive')}
									</Button>{/if}
								{#if L.status === 'live'}<Button
										variant="danger"
										onclick={() => setStatus('ended')}
									>
										{#snippet icon()}<Square size={16} />{/snippet}{t('live.end')}
									</Button>{/if}
								<Select
									label={t('live.slowMode')}
									value={String(L.slow_mode_seconds)}
									options={[0, 5, 15, 30, 60].map((s) => ({
										value: String(s),
										label: s ? `${s}s` : '—'
									}))}
									onchange={(e) =>
										moderate('slow_mode', {
											value: Number((e.currentTarget as HTMLSelectElement).value)
										})}
								/>
								<Button
									variant="secondary"
									onclick={() => moderate('chat', { value: L.chat_enabled ? 0 : 1 })}
								>
									{#snippet icon()}<MessageCircleOff size={16} />{/snippet}{L.chat_enabled
										? t('live.chatClosed')
										: t('live.chat')}
								</Button>
							</div>
						</div>
					</Card>
				{/if}
			</div>

			<aside class="chat">
				<header class="chat-head">
					<h3>{t('live.chat')}</h3>
					{#if !L.chat_enabled}<Badge>{t('live.chatClosed')}</Badge>{/if}
				</header>
				{#if pinned}
					<div class="pinned">
						<Pin size={14} /> <strong>{pinned.author_name}:</strong>
						{pinned.body}
					</div>
				{/if}
				<div class="msgs" role="log" aria-live="polite">
					{#each sorted as m (m.id)}
						<div
							class="msg"
							class:deleted={!!m.deleted_at}
							class:staff={m.author_role !== 'student'}
						>
							<span class="who">
								{m.author_name}{#if m.author_role !== 'student'}
									✓{/if}
							</span>
							<span class="body">{m.deleted_at ? '—' : m.body}</span>
							<span class="time footnote faint">{fmtTime(m.created_at)}</span>
							{#if live.data.can_moderate && !m.deleted_at}
								<span class="mod">
									<IconButton
										label={m.is_pinned ? t('live.unpin') : t('live.pin')}
										onclick={() => moderate(m.is_pinned ? 'unpin' : 'pin', { message: m.id })}
									>
										{#if m.is_pinned}<PinOff size={14} />{:else}<Pin size={14} />{/if}
									</IconButton>
									<IconButton
										label={t('common.delete')}
										onclick={() => moderate('delete', { message: m.id })}
									>
										<Trash2 size={14} />
									</IconButton>
									{#if m.user_id !== session.me?.id}<IconButton
											label={t('live.mute')}
											onclick={() => moderate('mute', { user: m.user_id, value: 10 })}
										>
											<VolumeX size={14} />
										</IconButton>{/if}
								</span>
							{/if}
						</div>
					{/each}
				</div>
				{#if live.data.muted_until}<p class="footnote muted">{t('live.muted')}</p>{/if}
				<form class="send" onsubmit={send}>
					<input
						bind:value={text}
						maxlength={500}
						placeholder={t('live.saySomething')}
						disabled={L.status !== 'live' && !live.data.can_moderate}
						aria-label={t('live.saySomething')}
					/>
					<IconButton
						type="submit"
						label={t('common.send')}
						tone="brand"
						disabled={sending || !text.trim()}
					>
						<Send size={20} class="flip-rtl" />
					</IconButton>
				</form>
			</aside>
		</div>
	{/if}
</div>

<style>
	.page.live-room-page {
		max-inline-size: 1480px;
	}
	.layout {
		display: grid;
		gap: var(--s-4);
	}
	.stage {
		min-inline-size: 0;
	}
	@media (min-width: 1024px) {
		.layout {
			grid-template-columns: 1fr 360px;
			align-items: start;
		}
	}
	.waiting {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--s-2);
		text-align: center;
		color: var(--c-text-2);
	}
	.big {
		font: var(--t-title-1);
		color: var(--c-text);
	}
	.kv {
		display: flex;
		align-items: center;
		gap: var(--s-2);
	}
	.kv code {
		flex: 1;
		/* a URL or key box reads like an LTR input: start at its left edge */
		text-align: start;
		padding: var(--s-2) var(--s-3);
		border-radius: var(--r-sm);
		background: var(--c-surface-2);
		overflow-x: auto;
		white-space: nowrap;
		font-size: 0.8125rem;
	}
	.chat {
		display: flex;
		flex-direction: column;
		block-size: min(70dvh, 640px);
		border: 1px solid var(--c-border);
		border-radius: var(--r-md);
		background: var(--c-surface);
		overflow: hidden;
		box-shadow: var(--shadow-1);
	}
	.chat-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: var(--s-3) var(--s-4);
		border-block-end: 1px solid var(--c-border);
	}
	.pinned {
		padding: var(--s-2) var(--s-4);
		background: var(--c-accent-soft);
		font: var(--t-footnote);
	}
	.msgs {
		flex: 1;
		overflow-y: auto;
		display: flex;
		flex-direction: column;
		gap: var(--s-2);
		padding: var(--s-3) var(--s-4);
	}
	.msg {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 4px 8px;
		font: var(--t-callout);
		font-weight: 400;
	}
	.who {
		font-weight: 600;
		color: var(--c-text-2);
	}
	.staff .who {
		color: var(--c-brand);
	}
	.deleted {
		opacity: 0.5;
	}
	.mod {
		display: flex;
		margin-inline-start: auto;
	}
	.mod :global(.icon-btn) {
		inline-size: 30px;
		block-size: 30px;
	}
	.send {
		display: flex;
		gap: var(--s-2);
		padding: var(--s-2) var(--s-3);
		border-block-start: 1px solid var(--c-border);
	}
	.send input {
		flex: 1;
		min-block-size: 44px;
		padding-inline: var(--s-3);
		border: 1px solid var(--c-border);
		border-radius: var(--r-full);
		background: var(--c-surface-2);
		color: var(--c-text);
	}
	.send input:focus-visible {
		outline: 3px solid var(--c-focus);
		outline-offset: 1px;
	}
	@media (max-width: 680px) {
		.chat {
			block-size: min(58dvh, 520px);
			min-block-size: 320px;
		}
		.chat-head {
			padding-inline: var(--s-3);
		}
		.msgs {
			padding-inline: var(--s-3);
		}
	}
</style>

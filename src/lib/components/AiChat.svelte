<script lang="ts">
	import { Bot, Send, Info } from '@lucide/svelte';
	import Card from './ui/Card.svelte';
	import Button from './ui/Button.svelte';
	import IconButton from './ui/IconButton.svelte';
	import Spinner from './ui/Spinner.svelte';
	import Skeleton from './ui/Skeleton.svelte';
	import ErrorState from './ui/ErrorState.svelte';
	import EmptyState from './ui/EmptyState.svelte';
	import { t, tList } from '../i18n/index.svelte';
	import { api } from '../services/api';
	import { query } from '../stores/query.svelte';
	import { toasts } from '../stores/toasts.svelte';

	const history = query(() => api.aiHistory());
	let question = $state('');
	let busy = $state(false);
	let mock = $state(false);
	const items = $derived([...(history.data ?? [])].reverse());

	async function ask(q = question) {
		if (!q.trim()) return;
		busy = true;
		try {
			const r = await api.askAi(q.trim());
			mock = !!r.mock;
			question = '';
			await history.reload();
		} catch (e) {
			toasts.error(e);
		} finally {
			busy = false;
		}
	}
</script>

<div class="stack ai-chat">
	<Card tone="muted"><p class="row footnote"><Info size={16} /> {t('ai.body')}</p></Card>
	{#if mock}<p class="footnote faint">{t('ai.mockNotice')}</p>{/if}
	<div class="row wrap">
		{#each tList('ai.examples') as ex (ex)}<Button
				size="sm"
				variant="secondary"
				onclick={() => ask(ex)}
			>
				{ex}
			</Button>{/each}
	</div>
	{#if history.loading && !history.data}
		<Skeleton h={68} count={3} r="var(--r-lg)" />
	{:else if history.error && !history.data}
		<ErrorState error={history.error} onretry={history.reload} />
	{:else if items.length}
		<div class="thread">
			{#each items as m (m.id)}
				<div class="msg {m.role}">
					{#if m.role === 'assistant'}<span class="bot"><Bot size={16} /></span>{/if}
					<p>{m.content}</p>
				</div>
			{/each}
			{#if busy}<div class="msg assistant"><Spinner size={16} /></div>{/if}
		</div>
	{:else}
		<EmptyState title={t('ai.title')} body={t('ai.body')}>
			{#snippet icon()}<Bot size={36} />{/snippet}
		</EmptyState>
	{/if}
	<form
		class="ask"
		onsubmit={(e) => {
			e.preventDefault();
			void ask();
		}}
	>
		<textarea
			bind:value={question}
			rows="2"
			placeholder={t('ai.placeholder')}
			aria-label={t('ai.placeholder')}></textarea>
		<IconButton type="submit" label={t('ai.ask')} tone="brand" disabled={busy || !question.trim()}>
			<Send size={20} class="flip-rtl" />
		</IconButton>
	</form>
</div>

<style>
	.ai-chat {
		--ai-message-max: 72ch;
	}
	.thread {
		display: flex;
		flex-direction: column;
		gap: var(--s-3);
		max-block-size: min(58dvh, 680px);
		overflow-y: auto;
		padding: var(--s-1);
	}
	.msg {
		display: flex;
		gap: var(--s-2);
		max-inline-size: min(92%, var(--ai-message-max));
		padding: var(--s-3) var(--s-4);
		border-radius: var(--r-lg);
		box-shadow: var(--shadow-1);
	}
	.msg p {
		white-space: pre-wrap;
	}
	.msg.user {
		align-self: flex-start;
		background: var(--c-brand);
		color: var(--c-on-brand);
	}
	.msg.assistant {
		align-self: flex-end;
		background: var(--c-surface);
		border: 1px solid var(--c-border);
	}
	.bot {
		color: var(--c-brand);
		flex: none;
	}
	.ask {
		display: flex;
		gap: var(--s-2);
		align-items: flex-end;
	}
	.ask textarea {
		flex: 1;
		padding: var(--s-3);
		border: 1px solid var(--c-border);
		border-radius: var(--r-md);
		background: var(--c-surface);
		color: var(--c-text);
		resize: vertical;
	}
	.ask textarea:focus-visible {
		outline: 3px solid var(--c-focus);
		outline-offset: 2px;
	}
	@media (max-width: 560px) {
		.msg {
			max-inline-size: 100%;
		}
		.ask {
			position: sticky;
			inset-block-end: var(--s-2);
			padding: var(--s-2);
			border: 1px solid var(--c-border);
			border-radius: var(--r-lg);
			background: var(--c-surface);
			box-shadow: var(--shadow-2);
		}
	}
</style>

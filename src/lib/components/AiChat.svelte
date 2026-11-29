<script lang="ts">
	import { Bot, Send, Info } from '@lucide/svelte';
	import Card from './ui/Card.svelte';
	import Button from './ui/Button.svelte';
	import IconButton from './ui/IconButton.svelte';
	import Spinner from './ui/Spinner.svelte';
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

<div class="stack">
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
	<div class="thread">
		{#each items as m (m.id)}
			<div class="msg {m.role}">
				{#if m.role === 'assistant'}<span class="bot"><Bot size={16} /></span>{/if}
				<p>{m.content}</p>
			</div>
		{/each}
		{#if busy}<div class="msg assistant"><Spinner size={16} /></div>{/if}
	</div>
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
	.thread {
		display: flex;
		flex-direction: column;
		gap: var(--s-3);
	}
	.msg {
		display: flex;
		gap: var(--s-2);
		max-inline-size: 92%;
		padding: var(--s-3) var(--s-4);
		border-radius: var(--r-lg);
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
</style>

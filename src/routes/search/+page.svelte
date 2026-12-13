<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { Search, History, X, Library } from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Spinner from '#lib/components/ui/Spinner.svelte';
	import SubjectIcon from '#lib/components/ui/SubjectIcon.svelte';
	import LessonIcon from '#lib/components/LessonIcon.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import Select from '#lib/components/ui/Select.svelte';
	import { t } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { query } from '#lib/stores/query.svelte.ts';
	import { session } from '#lib/stores/session.svelte.ts';
	import { toasts } from '#lib/stores/toasts.svelte.ts';

	let q = $state(page.url.searchParams.get('q') ?? '');
	let subject = $state('');
	let results = $state<Awaited<ReturnType<typeof api.search>> | null>(null);
	let suggestions = $state<string[]>([]);
	let busy = $state(false);
	const history = query(() => api.searchHistory());
	const subjects = query(() => api.subjects());
	let timer: ReturnType<typeof setTimeout> | undefined;

	function onInput() {
		clearTimeout(timer);
		timer = setTimeout(async () => {
			suggestions = q.trim().length >= 2 ? await api.suggest(q).catch(() => []) : [];
		}, 250);
	}

	async function run(text = q, save = true) {
		q = text;
		suggestions = [];
		if (text.trim().length < 2) return;
		busy = true;
		try {
			results = await api.search(text, subject || null, save);
			void goto(`/search?q=${encodeURIComponent(text)}`, { replace: true });
			void history.reload();
		} catch (e) {
			toasts.error(e);
		} finally {
			busy = false;
		}
	}

	$effect(() => {
		if (q && !results) void run(q, false);
	});

	async function clearHistory() {
		if (!session.me) return;
		await api.clearSearchHistory(session.me.id);
		await history.reload();
	}

	const empty = $derived(
		results && !results.subjects.length && !results.lessons.length && !results.bank.length
	);
</script>

<div class="page narrow student-search-page">
	<PageHeader title={t('nav.search')} />
	<form
		class="search"
		role="search"
		onsubmit={(e) => {
			e.preventDefault();
			void run();
		}}
	>
		<Search size={20} />
		<input
			type="search"
			bind:value={q}
			oninput={onInput}
			placeholder={t('search.placeholder')}
			aria-label={t('search.placeholder')}
			enterkeyhint="search"
		/>
		{#if busy}<Spinner size={18} />{/if}
	</form>
	{#if suggestions.length}
		<Card pad="none">
			{#each suggestions as s (s)}<button type="button" class="sugg" onclick={() => run(s)}>
					{s}
				</button>{/each}
		</Card>
	{/if}
	<Select
		bind:value={subject}
		label={t('bank.subject')}
		hideLabel
		placeholder={t('common.all')}
		options={(subjects.data ?? []).map((s) => ({ value: s.id, label: s.name_ar }))}
		onchange={() => q && run(q, false)}
	/>

	{#if !results}
		{#if history.data?.length}
			<section class="stack">
				<div class="section-head">
					<h3>{t('search.history')}</h3>
					<Button size="sm" variant="ghost" onclick={clearHistory}>{t('search.clear')}</Button>
				</div>
				<div class="chips">
					{#each history.data as h (h.id)}<button
							type="button"
							class="chip"
							onclick={() => run(h.query, false)}
						>
							<History size={14} />
							{h.query}
						</button>{/each}
				</div>
			</section>
		{/if}
	{:else if empty}
		<EmptyState title={t('search.noResults')}>
			{#snippet icon()}<X size={40} />{/snippet}
		</EmptyState>
	{:else}
		{#if results.subjects.length}
			<section class="stack">
				<h3>{t('search.subjects')}</h3>
				<div class="chips">
					{#each results.subjects as s (s.id)}<a class="chip" href="/subjects/{s.id}">
							<SubjectIcon name={s.icon} size={16} />
							{s.name_ar}
						</a>{/each}
				</div>
			</section>
		{/if}
		{#if results.lessons.length}
			<section class="stack">
				<h3>{t('search.lessons')}</h3>
				<Card pad="none">
					{#each results.lessons as l (l.id)}
						<a class="hit" href="/lessons/{l.id}">
							<LessonIcon type={l.type} />
							<span class="spacer col">
								<strong>{l.title}</strong>
								<span class="footnote muted">{l.subject_name} · {l.teacher_name}</span>
								{#if l.snippet}<span class="footnote faint">
										{l.snippet.replace(/<\/?b>/g, '')}
									</span>{/if}
							</span>
						</a>
					{/each}
				</Card>
			</section>
		{/if}
		{#if results.bank.length}
			<section class="stack">
				<h3>{t('search.bank')}</h3>
				<Card pad="none">
					{#each results.bank as b (b.id)}
						<a class="hit" href="/bank/{b.id}">
							<Library size={20} /><span class="spacer">{b.title}</span><Badge>
								{b.exam_type}
								{b.year}
							</Badge>
						</a>
					{/each}
				</Card>
			</section>
		{/if}
	{/if}
</div>

<style>
	.page.student-search-page {
		max-inline-size: 920px;
	}
	.search {
		display: flex;
		align-items: center;
		gap: var(--s-3);
		padding-inline: var(--s-4);
		min-block-size: 52px;
		border: 1px solid color-mix(in srgb, var(--c-brand) 22%, var(--c-border));
		border-radius: var(--r-lg);
		background: color-mix(in srgb, var(--c-surface) 78%, var(--c-brand-soft));
		color: var(--c-text-3);
		box-shadow: var(--shadow-1);
		transition:
			border-color var(--d-fast),
			box-shadow var(--d-fast);
	}
	.search input {
		flex: 1;
		border: 0;
		background: transparent;
		color: var(--c-text);
		font: var(--t-body);
		outline: none;
	}
	/* the inner input has no outline: the whole field shows the focus ring */
	.search:has(input:focus-visible) {
		outline: 3px solid var(--c-focus);
		outline-offset: 2px;
		border-color: var(--c-brand);
		box-shadow: var(--shadow-2);
	}
	.sugg {
		display: block;
		inline-size: 100%;
		padding: var(--s-3) var(--s-4);
		border: 0;
		background: none;
		text-align: start;
		cursor: pointer;
		color: inherit;
	}
	.sugg:hover {
		background: var(--c-surface-2);
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: var(--s-2);
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: var(--s-2) var(--s-3);
		border: 1px solid var(--c-border);
		border-radius: var(--r-full);
		background: var(--c-surface);
		color: var(--c-text);
		cursor: pointer;
		font: var(--t-footnote);
	}
	.hit {
		display: flex;
		align-items: center;
		gap: var(--s-3);
		min-block-size: 68px;
		padding: var(--s-3) var(--s-4);
		color: inherit;
		border-block-end: 1px solid var(--c-border);
		transition: background var(--d-fast) var(--ease);
	}
	.hit:hover {
		background: color-mix(in srgb, var(--c-brand-soft) 56%, var(--c-surface));
	}
	.hit:last-child {
		border-block-end: 0;
	}
	.col {
		display: flex;
		flex-direction: column;
	}
</style>

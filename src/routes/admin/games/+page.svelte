<script lang="ts">
	import { Plus, Pencil } from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import IconButton from '#lib/components/ui/IconButton.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Sheet from '#lib/components/ui/Sheet.svelte';
	import Input from '#lib/components/ui/Input.svelte';
	import Textarea from '#lib/components/ui/Textarea.svelte';
	import Select from '#lib/components/ui/Select.svelte';
	import Toggle from '#lib/components/ui/Toggle.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import { t } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { query, action } from '#lib/stores/query.svelte.ts';

	const bank = query(() => api.gameBank());
	let open = $state(false);
	let id = $state<string | null>(null);
	let type = $state('culture');
	let prompt = $state('');
	let options = $state('');
	let answer = $state('');
	let explanation = $state('');
	let active = $state(true);

	function edit(row?: {
		id: string;
		game_type: string;
		prompt: string;
		options: string[];
		answer: string;
		explanation: string;
		is_active: boolean;
	}) {
		id = row?.id ?? null;
		type = row?.game_type ?? 'culture';
		prompt = row?.prompt ?? '';
		options = (row?.options ?? []).join('\n');
		answer = row?.answer ?? '';
		explanation = row?.explanation ?? '';
		active = row?.is_active ?? true;
		open = true;
	}

	const opts = $derived(
		options
			.split('\n')
			.map((x) => x.trim())
			.filter(Boolean)
	);
	const save = action(async () => {
		await api.gameBankUpsert({
			...(id ? { id } : {}),
			game_type: type,
			prompt: prompt.trim(),
			options: opts,
			answer: answer.trim(),
			explanation: explanation.trim(),
			is_active: active,
			difficulty: 1
		});
		open = false;
		await bank.reload();
	});
</script>

<div class="page narrow admin-game-bank-page">
	<PageHeader title={t('admin.games')} back="/admin">
		{#snippet actions()}<Button size="sm" onclick={() => edit()}>
				{#snippet icon()}<Plus size={16} />{/snippet}{t('common.add')}
			</Button>{/snippet}
	</PageHeader>
	{#if bank.loading && !bank.data}
		<Skeleton h={60} count={6} />
	{:else if bank.error && !bank.data}
		<ErrorState error={bank.error} onretry={bank.reload} />
	{:else if !bank.data?.length}
		<EmptyState title={t('common.empty')} />
	{:else}<Card pad="none" class="game-question-list">
			{#each bank.data ?? [] as q (q.id)}
				<div class="row line">
					<Badge>{t(`games.types.${q.game_type}`)}</Badge>
					<span class="spacer">{q.prompt}</span>
					{#if !q.is_active}<Badge tone="late">{t('common.hidden')}</Badge>{/if}
					<IconButton label={t('common.edit')} onclick={() => edit(q)}>
						<Pencil size={16} />
					</IconButton>
				</div>
			{/each}
		</Card>{/if}
</div>

<Sheet bind:open title={id ? t('common.edit') : t('common.add')}>
	<Select
		label={t('games.title')}
		bind:value={type}
		options={['culture', 'logic'].map((g) => ({ value: g, label: t(`games.types.${g}`) }))}
	/>
	<Textarea label={t('quiz.question')} bind:value={prompt} rows={2} />
	<Textarea label="{t('teacher.addOption')} (1 / line)" bind:value={options} rows={4} />
	<Select
		label={t('teacher.correctOption')}
		bind:value={answer}
		placeholder="—"
		options={opts.map((o) => ({ value: o, label: o }))}
	/>
	<Input label={t('teacher.explanation')} bind:value={explanation} />
	<Toggle label={t('common.visible')} bind:checked={active} />
	{#snippet footer()}<Button
			loading={save.busy}
			disabled={!prompt.trim() || opts.length < 2 || !opts.includes(answer)}
			onclick={() => save.run()}
		>
			{t('common.save')}
		</Button>{/snippet}
</Sheet>

<style>
	.page.admin-game-bank-page {
		max-inline-size: 920px;
	}
	:global(.game-question-list) {
		border-radius: var(--r-md);
		overflow: hidden;
	}
	.line {
		min-block-size: 64px;
		padding: var(--s-3) var(--s-4);
		border-block-end: 1px solid var(--c-border);
		flex-wrap: wrap;
	}
	@media (max-width: 560px) {
		.line {
			padding-inline: var(--s-3);
		}
		.line > .spacer {
			flex-basis: 100%;
		}
	}
</style>

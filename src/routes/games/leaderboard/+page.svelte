<script lang="ts">
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Segmented from '#lib/components/ui/Segmented.svelte';
	import Select from '#lib/components/ui/Select.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import { t, fmtNumber } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { query } from '#lib/stores/query.svelte.ts';
	import { AVATARS, GAME_TYPES } from '#lib/domain/games.ts';
	import type { GameType } from '#lib/services/types.ts';

	let scope = $state<'week' | 'all'>('week');
	let type = $state<string>('');
	const board = query(() => api.leaderboard((type || null) as GameType | null, scope));
	$effect(() => {
		void scope;
		void type;
		void board.reload();
	});
	const medal = (r: number) => (r === 1 ? '🥇' : r === 2 ? '🥈' : r === 3 ? '🥉' : String(r));
</script>

<div class="page narrow student-leaderboard-page">
	<PageHeader title={t('games.leaderboard')} back="/games" />
	<Segmented
		bind:value={scope}
		options={[
			{ value: 'week', label: t('games.weekly') },
			{ value: 'all', label: t('games.allTime') }
		]}
	/>
	{#if scope === 'week'}
		<Select
			bind:value={type}
			label={t('games.typeFilter')}
			hideLabel
			placeholder={t('common.all')}
			options={GAME_TYPES.map((g) => ({ value: g, label: t(`games.types.${g}`) }))}
		/>
	{/if}
	{#if board.loading && !board.data}
		<Skeleton h={56} count={8} />
	{:else if board.error && !board.data}
		<ErrorState error={board.error} onretry={board.reload} />
	{:else if !board.data?.rows.length}
		<EmptyState title={t('common.empty')} />
	{:else}
		<Card pad="none" class="leaderboard-list">
			{#each board.data.rows as r (r.nickname)}
				<div class="row line" class:me={r.is_me}>
					<span class="rank num">{medal(r.rank)}</span>
					<span class="av">{AVATARS[r.avatar_key] ?? '🦉'}</span>
					<span class="spacer">{r.nickname}</span>
					<span class="num footnote muted">{r.matches} {t('games.matches')}</span>
					<strong class="num">{fmtNumber(r.points)}</strong>
				</div>
			{/each}
		</Card>
	{/if}
</div>

<style>
	.page.student-leaderboard-page {
		max-inline-size: 820px;
	}
	:global(.leaderboard-list) {
		border-radius: var(--r-lg);
		overflow: hidden;
		box-shadow: var(--shadow-1);
	}
	.line {
		min-block-size: 68px;
		padding: var(--s-3) var(--s-4);
		border-block-end: 1px solid var(--c-border);
		transition: background var(--d-fast) var(--ease);
	}
	.line:hover {
		background: var(--c-surface-2);
	}
	.line:last-child {
		border-block-end: 0;
	}
	.me {
		background: var(--c-brand-soft);
	}
	.rank {
		inline-size: 32px;
		text-align: center;
		font-weight: 700;
	}
	.av {
		font-size: 1.5rem;
	}
	@media (max-width: 520px) {
		.line {
			flex-wrap: wrap;
			gap: var(--s-2);
			padding-inline: var(--s-3);
		}
		.line > .spacer {
			flex: 1 1 calc(100% - 88px);
		}
		.line > .num {
			font: var(--t-footnote);
		}
	}
</style>

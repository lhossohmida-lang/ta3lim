<script lang="ts">
	import { Trophy, Award } from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Input from '#lib/components/ui/Input.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import { t, fmtNumber, errorMessage } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { query } from '#lib/stores/query.svelte.ts';
	import { toasts } from '#lib/stores/toasts.svelte.ts';
	import { toApiError } from '#lib/services/driver/types.ts';
	import { AVATARS, GAME_EMOJI, GAME_TYPES, validNickname } from '#lib/domain/games.ts';

	const me = query(() => api.gameMe());
	let nickname = $state('');
	let avatar = $state('owl');
	let saving = $state(false);
	let editing = $state(false);

	async function save() {
		saving = true;
		try {
			await api.setGameProfile(nickname.trim(), avatar);
			editing = false;
			await me.reload();
		} catch (e) {
			toasts.show(errorMessage(toApiError(e).code), 'danger');
		} finally {
			saving = false;
		}
	}
</script>

<div class="page">
	<PageHeader title={t('games.title')} subtitle={t('games.subtitle')}>
		{#snippet actions()}<Button size="sm" variant="secondary" href="/games/leaderboard">
				{#snippet icon()}<Trophy size={16} />{/snippet}{t('games.leaderboard')}
			</Button>{/snippet}
	</PageHeader>

	{#if me.loading && !me.data}
		<Skeleton h={120} r="var(--r-md)" />
	{:else if me.error}
		<ErrorState error={me.error} onretry={me.reload} />
	{:else if me.data}
		{#if !me.data.profile || editing}
			<Card pad="lg">
				<div class="stack">
					<h3>{t('games.profile')}</h3>
					<Input
						label={t('games.nickname')}
						hint={t('games.nicknameHint')}
						bind:value={nickname}
						maxlength={20}
						error={nickname && !validNickname(nickname) ? t('errors.INVALID_NICKNAME') : null}
					/>
					<span class="footnote muted">{t('games.avatar')}</span>
					<div class="avatars">
						{#each Object.entries(AVATARS).filter(([k]) => k !== 'ghost') as [key, emoji] (key)}
							<button
								type="button"
								class:on={avatar === key}
								aria-pressed={avatar === key}
								onclick={() => (avatar = key)}
							>
								{emoji}
							</button>
						{/each}
					</div>
					<Button loading={saving} disabled={!validNickname(nickname)} onclick={save}>
						{t('common.save')}
					</Button>
				</div>
			</Card>
		{:else}
			{@const p = me.data.profile}
			<Card pad="lg">
				<div class="row">
					<span class="big-avatar">{AVATARS[p.avatar_key] ?? '🦉'}</span>
					<div class="spacer">
						<h3>{p.nickname}</h3>
						<p class="footnote muted num">
							{fmtNumber(p.total_points)}
							{t('games.points')} · {p.matches_played}
							{t('games.matches')} · 🏆 {p.matches_won}
						</p>
					</div>
					<Button
						size="sm"
						variant="ghost"
						onclick={() => {
							nickname = p.nickname;
							avatar = p.avatar_key;
							editing = true;
						}}
					>
						{t('common.edit')}
					</Button>
				</div>
				<div class="badges">
					{#each me.data.badges as b (b.key)}
						<span class="badge" class:earned={!!b.awarded_at} title={b.description_ar}>
							<Award size={16} />
							{b.name_ar}
						</span>
					{/each}
				</div>
			</Card>

			{#if me.data.active_match}
				<Button href="/games/play/resume?match={me.data.active_match}" size="lg">
					{t('games.play')} →
				</Button>
			{/if}

			<div class="grid" style:--min="160px">
				{#each GAME_TYPES as g (g)}
					<Card href="/games/play/{g}" pad="lg">
						<div class="game">
							<span class="emoji">{GAME_EMOJI[g]}</span>
							<strong>{t(`games.types.${g}`)}</strong>
							<span class="footnote brand">{t('games.play')}</span>
						</div>
					</Card>
				{/each}
			</div>
		{/if}
	{/if}
</div>

<style>
	.avatars {
		display: flex;
		flex-wrap: wrap;
		gap: var(--s-2);
	}
	.avatars button {
		inline-size: 52px;
		block-size: 52px;
		font-size: 1.7rem;
		border: 2px solid var(--c-border);
		border-radius: 50%;
		background: var(--c-surface);
		cursor: pointer;
	}
	.avatars button.on {
		border-color: var(--c-brand);
		background: var(--c-brand-soft);
	}
	.big-avatar {
		font-size: 2.6rem;
	}
	.badges {
		display: flex;
		flex-wrap: wrap;
		gap: var(--s-2);
		margin-block-start: var(--s-4);
	}
	.badge {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		padding: 4px 10px;
		border-radius: var(--r-full);
		background: var(--c-surface-2);
		color: var(--c-text-3);
		font: var(--t-caption);
	}
	.badge.earned {
		background: var(--c-accent-soft);
		color: var(--c-accent-text);
	}
	.game {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--s-2);
		text-align: center;
	}
	.emoji {
		font-size: 2.4rem;
	}
	.brand {
		color: var(--c-brand);
	}
</style>

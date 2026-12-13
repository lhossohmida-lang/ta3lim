<script lang="ts">
	/**
	 * Match screen. The server owns everything (questions, timing, scoring); this view polls
	 * game_state() and only ever sends the chosen option for the current round.
	 */
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { Ghost, Sparkles } from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Spinner from '#lib/components/ui/Spinner.svelte';
	import ProgressBar from '#lib/components/ui/ProgressBar.svelte';
	import { t, errorMessage } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { session } from '#lib/stores/session.svelte.ts';
	import { toasts } from '#lib/stores/toasts.svelte.ts';
	import { toApiError } from '#lib/services/driver/types.ts';
	import { AVATARS, GAME_EMOJI, outcome } from '#lib/domain/games.ts';
	import { serverNow, setServerOffset } from '#lib/domain/time.ts';
	import type { GameState, GameType } from '#lib/services/types.ts';

	const type = $derived((page.params.type ?? 'mental_math') as GameType | 'resume');
	let phase = $state<'queue' | 'match' | 'error'>('queue');
	let matchId = $state<string | null>(page.url.searchParams.get('match'));
	let gs = $state<GameState | null>(null);
	let feedback = $state<{ idx: number; correct: boolean; points: number; value: unknown } | null>(
		null
	);
	let waitedMs = $state(0);
	let now = $state(Date.now());
	let answering = $state(false);
	let alive = true;

	onMount(() => {
		const clock = setInterval(() => (now = serverNow()), 200);
		if (matchId) startPolling(matchId);
		else void queue();
		return () => {
			alive = false;
			clearInterval(clock);
			if (phase === 'queue') void api.queueLeave().catch(() => undefined);
		};
	});

	async function queue() {
		if (type === 'resume') return;
		const started = Date.now();
		while (alive && phase === 'queue') {
			try {
				const r = await api.queueJoin(type);
				if (r.status === 'matched' && r.match_id) return startPolling(r.match_id);
				waitedMs = Date.now() - started;
				if (waitedMs > 10_000) {
					const g = await api.startGhost(type);
					return startPolling(g.match_id);
				}
			} catch (e) {
				const code = toApiError(e).code;
				if (code === 'NEEDS_GAME_PROFILE') return goto('/games', { replace: true });
				toasts.show(errorMessage(code), 'danger');
				phase = 'error';
				return;
			}
			await new Promise((r) => setTimeout(r, 1500));
		}
	}

	function startPolling(id: string) {
		matchId = id;
		phase = 'match';
		const loop = async () => {
			while (alive) {
				try {
					const s = await api.gameState(id);
					setServerOffset(s.server_now);
					gs = s;
					if (s.match.status !== 'active') return;
				} catch (e) {
					toasts.error(e);
					return;
				}
				await new Promise((r) => setTimeout(r, 800));
			}
		};
		void loop();
	}

	async function answer(value: unknown) {
		if (!gs?.round || !matchId || answering || gs.round.my_answer) return;
		answering = true;
		const idx = gs.round.idx;
		try {
			const r = await api.gameAnswer(matchId, idx, value);
			feedback = { idx, correct: r.is_correct, points: r.points, value: r.correct_value };
			gs = {
				...gs,
				round: gs.round
					? {
							...gs.round,
							my_answer: { answer: value, is_correct: r.is_correct, points: r.points }
						}
					: null
			};
		} catch (e) {
			toasts.show(errorMessage(toApiError(e).code), 'danger');
		} finally {
			answering = false;
		}
	}

	const me = $derived(gs?.players.find((p) => p.is_me));
	const other = $derived(gs?.players.find((p) => !p.is_me));
	const round = $derived(gs?.round ?? null);
	const started = $derived(!!round && now >= new Date(round.starts_at).getTime());
	const remaining = $derived(round ? Math.max(0, new Date(round.ends_at).getTime() - now) : 0);
	const total = $derived(
		round ? new Date(round.ends_at).getTime() - new Date(round.starts_at).getTime() : 1
	);
	const memorizing = $derived(
		!!round?.payload?.sequence &&
			!!round.payload.reveal_ms &&
			started &&
			now - new Date(round.starts_at).getTime() < (round.payload.reveal_ms ?? 0)
	);
	const myFeedback = $derived(feedback && round && feedback.idx === round.idx ? feedback : null);
	const result = $derived(
		gs && gs.match.status !== 'active' && me && other ? outcome(me.score, other.score) : null
	);
</script>

<div class="page narrow game-match-page">
	<PageHeader
		title="{type !== 'resume' ? GAME_EMOJI[type] : '🎮'} {type !== 'resume'
			? t(`games.types.${type}`)
			: t('games.title')}"
		back="/games"
		large={false}
	/>

	{#if phase === 'queue'}
		<Card pad="lg">
			<div class="center">
				<Spinner size={32} />
				<p>{t('games.findingOpponent')}</p>
				<ProgressBar
					value={Math.min(100, (waitedMs / 10_000) * 100)}
					label={t('games.findingOpponent')}
				/>
				<p class="footnote muted">{t('games.vsGhost')}</p>
			</div>
		</Card>
	{:else if phase === 'match' && gs}
		<div class="scoreboard">
			{#each [me, other] as p, i (i)}
				{#if p}
					<div class="player" class:me={p.is_me}>
						<span class="av">{p.is_ghost ? '👻' : (AVATARS[p.avatar_key] ?? '🦉')}</span>
						<span class="nick">
							{p.nickname}{#if p.is_ghost}
								<Ghost size={12} />{/if}
						</span>
						<span class="pts num">{p.score}</span>
					</div>
				{/if}
			{/each}
		</div>

		{#if result}
			<Card pad="lg" tone={result === 'win' ? 'brand' : 'muted'}>
				<div class="center">
					<span class="emoji">{result === 'win' ? '🏆' : result === 'draw' ? '🤝' : '💪'}</span>
					<h2>{t(`games.${result}`)}</h2>
					<p class="num">{me?.score} — {other?.score}</p>
					<div class="row wrap">
						<Button href="/games">{t('games.playAgain')}</Button>
						<Button variant="secondary" href="/games/leaderboard">{t('games.leaderboard')}</Button>
					</div>
				</div>
			</Card>
			{#if !session.subscribed}
				<Card tone="brand">
					<div class="row">
						<Sparkles size={20} /><span class="spacer">{t('games.subscribeCta')}</span><Button
							size="sm"
							href="/subscription"
						>
							{t('common.subscribe')}
						</Button>
					</div>
				</Card>
			{/if}
		{:else if round}
			<p class="footnote muted center-text">
				{t('games.round')}
				{round.idx + 1} / {gs.match.rounds}
			</p>
			<ProgressBar
				value={(remaining / total) * 100}
				tone={remaining < 3000 ? 'danger' : 'brand'}
				label={t('games.timeLeft')}
			/>
			{#if !started}
				<Card pad="lg">
					<div class="center">
						<p>{t('games.getReady')}</p>
						<Spinner />
					</div>
				</Card>
			{:else if round.payload}
				{#if memorizing}
					<Card pad="lg">
						<div class="center">
							<p class="muted">{t('games.memorize')}</p>
							<div class="sequence">
								{#each round.payload.sequence ?? [] as s, i (i)}<span>{s}</span>{/each}
							</div>
						</div>
					</Card>
				{:else}
					<Card pad="lg">
						<div class="center">
							{#if round.payload.sequence && !round.payload.reveal_ms}
								<div class="sequence num">
									{#each round.payload.sequence as s, i (i)}<span>{s}</span>{/each}<span>?</span>
								</div>
							{/if}
							<h2 class="prompt">{round.payload.prompt}</h2>
						</div>
					</Card>
					<div class="options">
						{#each round.payload.options as o, i (i)}
							{@const mine =
								round.my_answer && JSON.stringify(round.my_answer.answer) === JSON.stringify(o)}
							{@const correct =
								myFeedback && JSON.stringify(myFeedback.value) === JSON.stringify(o)}
							<button
								type="button"
								class="opt num"
								class:mine
								class:correct
								class:wrong={mine && myFeedback && !myFeedback.correct}
								disabled={!!round.my_answer || answering || remaining <= 0}
								onclick={() => answer(o)}
							>
								{o}
							</button>
						{/each}
					</div>
					{#if myFeedback}
						<p class="center-text" class:good={myFeedback.correct}>
							{myFeedback.correct ? `+${myFeedback.points}` : t('quiz.wrong')}
						</p>
					{/if}
				{/if}
			{/if}
		{:else}
			<Card pad="lg">
				<div class="center">
					<p class="muted">{t('games.waitingRound')}</p>
					<Spinner />
				</div>
			</Card>
		{/if}
	{:else}
		<Button href="/games">{t('common.back')}</Button>
	{/if}
</div>

<style>
	.page.game-match-page {
		max-inline-size: 900px;
	}
	.game-match-page > :global(.ph) {
		margin-block-end: var(--s-1);
	}
	:global(.game-match-page .card) {
		border-radius: var(--r-lg);
	}
	.center {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--s-3);
		text-align: center;
	}
	.center-text {
		text-align: center;
	}
	.scoreboard {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: var(--s-3);
	}
	.player {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 2px;
		min-block-size: 124px;
		padding: var(--s-4);
		border-radius: var(--r-lg);
		background: linear-gradient(
			145deg,
			color-mix(in srgb, var(--c-brand-soft) 60%, var(--c-surface)),
			var(--c-surface)
		);
		border: 1px solid var(--c-border);
		box-shadow: var(--shadow-1);
	}
	.player.me {
		border-color: var(--c-brand);
		box-shadow:
			inset 0 0 0 1px var(--c-brand),
			var(--shadow-1);
	}
	.av {
		font-size: 2rem;
	}
	.nick {
		font: var(--t-footnote);
		display: inline-flex;
		align-items: center;
		gap: 4px;
	}
	.pts {
		font: var(--t-title-2);
		color: var(--c-brand);
	}
	.prompt {
		font: var(--t-title-1);
		direction: ltr;
	}
	.sequence {
		display: flex;
		gap: var(--s-3);
		font-size: 2rem;
		direction: ltr;
		flex-wrap: wrap;
		justify-content: center;
	}
	.options {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: var(--s-3);
	}
	.opt {
		min-block-size: 72px;
		border: 1px solid var(--c-border);
		border-radius: var(--r-md);
		background: var(--c-surface);
		color: var(--c-text);
		font: var(--t-title-3);
		cursor: pointer;
		transition:
			transform var(--d-fast) var(--ease),
			border-color var(--d-fast),
			box-shadow var(--d-fast),
			background var(--d-fast);
	}
	.opt:hover:not(:disabled) {
		transform: translateY(-2px);
		border-color: var(--c-brand);
		box-shadow: var(--shadow-1);
	}
	.opt:focus-visible {
		outline: 3px solid var(--c-focus);
		outline-offset: 2px;
	}
	.opt:active:not(:disabled) {
		transform: scale(0.97);
	}
	.opt.mine {
		border-color: var(--c-brand);
	}
	.opt.correct {
		background: var(--c-success-soft);
		border-color: var(--c-success);
		color: var(--c-success);
	}
	.opt.wrong {
		background: var(--c-danger-soft);
		border-color: var(--c-danger);
		color: var(--c-danger);
	}
	.emoji {
		font-size: 3rem;
	}
	.good {
		color: var(--c-success);
		font-weight: 700;
	}
	@media (max-width: 520px) {
		.scoreboard {
			gap: var(--s-2);
		}
		.player {
			min-block-size: 104px;
			padding: var(--s-3);
		}
		.options {
			gap: var(--s-2);
		}
		.opt {
			min-block-size: 64px;
		}
	}
</style>

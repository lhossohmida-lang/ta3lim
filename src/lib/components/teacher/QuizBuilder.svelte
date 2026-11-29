<script lang="ts">
	import { Plus, Trash2, ArrowUp, ArrowDown, Check } from '@lucide/svelte';
	import Card from '../ui/Card.svelte';
	import Button from '../ui/Button.svelte';
	import IconButton from '../ui/IconButton.svelte';
	import Textarea from '../ui/Textarea.svelte';
	import Input from '../ui/Input.svelte';
	import Toggle from '../ui/Toggle.svelte';
	import { t, errorMessage } from '../../i18n/index.svelte';
	import { api } from '../../services/api';
	import { toasts } from '../../stores/toasts.svelte';
	import { toApiError } from '../../services/driver/types';

	interface Opt {
		key: string;
		label: string;
		is_correct: boolean;
		image_path: string | null;
	}
	interface Q {
		key: string;
		id?: string;
		prompt: string;
		multi_correct: boolean;
		explanation: string;
		points: number;
		image_path: string | null;
		options: Opt[];
	}

	let { lessonId }: { lessonId: string } = $props();
	let questions = $state<Q[]>([]);
	let loaded = $state(false);
	let saving = $state(false);
	let locked = $state(false);

	$effect(() => {
		void api.quizEditorData(lessonId).then((rows) => {
			questions = rows.map((q) => ({
				key: q.id,
				id: q.id,
				prompt: q.prompt,
				multi_correct: q.multi_correct,
				explanation: q.explanation,
				points: Number(q.points),
				image_path: q.image_path,
				options: q.options.map((o) => ({
					key: o.id,
					label: o.label,
					is_correct: o.is_correct,
					image_path: o.image_path
				}))
			}));
			loaded = true;
		});
	});

	const blankOpt = (): Opt => ({
		key: crypto.randomUUID(),
		label: '',
		is_correct: false,
		image_path: null
	});
	function addQuestion() {
		questions = [
			...questions,
			{
				key: crypto.randomUUID(),
				prompt: '',
				multi_correct: false,
				explanation: '',
				points: 1,
				image_path: null,
				options: [blankOpt(), blankOpt(), blankOpt(), blankOpt()]
			}
		];
	}
	function move(i: number, d: number) {
		const j = i + d;
		if (j < 0 || j >= questions.length) return;
		const next = [...questions];
		[next[i], next[j]] = [next[j], next[i]];
		questions = next;
	}
	function toggleCorrect(q: Q, o: Opt) {
		if (!q.multi_correct) for (const x of q.options) x.is_correct = false;
		o.is_correct = !o.is_correct || !q.multi_correct;
	}

	async function save() {
		saving = true;
		try {
			const payload = questions.map((q) => ({
				id: q.id,
				prompt: q.prompt.trim(),
				multi_correct: q.multi_correct,
				explanation: q.explanation.trim(),
				points: q.points,
				image_path: q.image_path,
				options: q.options
					.filter((o) => o.label.trim() || o.image_path)
					.map((o) => ({
						label: o.label.trim(),
						is_correct: o.is_correct,
						image_path: o.image_path
					}))
			}));
			const r = await api.quizSave(lessonId, payload);
			locked = !!r.structure_locked;
			toasts.success(t('common.saved'));
		} catch (e) {
			toasts.show(errorMessage(toApiError(e).code), 'danger');
		} finally {
			saving = false;
		}
	}
</script>

<div class="stack">
	{#if locked}<p class="footnote muted">⚠︎ {t('quiz.attempts')}: structure locked</p>{/if}
	{#if loaded}
		{#each questions as q, i (q.key)}
			<Card pad="lg">
				<div class="stack">
					<div class="row">
						<strong class="spacer">{t('quiz.question')} {i + 1}</strong>
						<IconButton label="↑" onclick={() => move(i, -1)} disabled={i === 0}>
							<ArrowUp size={16} />
						</IconButton>
						<IconButton label="↓" onclick={() => move(i, 1)} disabled={i === questions.length - 1}>
							<ArrowDown size={16} />
						</IconButton>
						<IconButton
							label={t('common.delete')}
							tone="danger"
							onclick={() => (questions = questions.filter((x) => x !== q))}
						>
							<Trash2 size={16} />
						</IconButton>
					</div>
					<Textarea label={t('quiz.question')} bind:value={q.prompt} rows={2} />
					<div class="row wrap">
						<Toggle label={t('teacher.multi')} bind:checked={q.multi_correct} />
						<Input
							label={t('teacher.points')}
							type="number"
							min="0.25"
							step="0.25"
							bind:value={q.points}
							ltr
						/>
					</div>
					{#each q.options as o, k (o.key)}
						<div class="opt">
							<button
								type="button"
								class="mark"
								class:on={o.is_correct}
								aria-pressed={o.is_correct}
								aria-label={t('teacher.correctOption')}
								onclick={() => toggleCorrect(q, o)}
							>
								<Check size={16} />
							</button>
							<input
								class="label"
								bind:value={o.label}
								placeholder="{t('teacher.addOption')} {k + 1}"
								aria-label="{t('teacher.addOption')} {k + 1}"
							/>
							<IconButton
								label={t('common.delete')}
								onclick={() => (q.options = q.options.filter((x) => x !== o))}
							>
								<Trash2 size={14} />
							</IconButton>
						</div>
					{/each}
					<Button
						size="sm"
						variant="ghost"
						onclick={() => (q.options = [...q.options, blankOpt()])}
					>
						{#snippet icon()}<Plus size={14} />{/snippet}{t('teacher.addOption')}
					</Button>
					<Textarea label={t('teacher.explanation')} bind:value={q.explanation} rows={2} />
				</div>
			</Card>
		{/each}
		<div class="row wrap">
			<Button variant="secondary" onclick={addQuestion}>
				{#snippet icon()}<Plus size={16} />{/snippet}{t('teacher.addQuestion')}
			</Button>
			<span class="spacer"></span>
			<Button loading={saving} disabled={!questions.length} onclick={save}>
				{t('common.save')}
			</Button>
		</div>
	{/if}
</div>

<style>
	.opt {
		display: flex;
		align-items: center;
		gap: var(--s-2);
	}
	.mark {
		display: grid;
		place-items: center;
		flex: none;
		inline-size: 36px;
		block-size: 36px;
		border: 2px solid var(--c-border);
		border-radius: 50%;
		background: var(--c-surface);
		color: transparent;
		cursor: pointer;
	}
	.mark.on {
		border-color: var(--c-success);
		background: var(--c-success);
		color: #fff;
	}
	.label {
		flex: 1;
		min-block-size: 44px;
		padding-inline: var(--s-3);
		border: 1px solid var(--c-border);
		border-radius: var(--r-md);
		background: var(--c-surface);
		color: var(--c-text);
	}
</style>

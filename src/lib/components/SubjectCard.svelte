<script lang="ts">
	import { ChevronLeft, ChevronRight, CircleAlert, Clock } from '@lucide/svelte';
	import Card from './ui/Card.svelte';
	import SubjectIcon from './ui/SubjectIcon.svelte';
	import { t, i18n } from '../i18n/index.svelte';
	import type { HomeSubject } from '../services/types';

	let { subject }: { subject: HomeSubject } = $props();
	const name = $derived(
		i18n.locale === 'fr' && subject.name_fr ? subject.name_fr : subject.name_ar
	);
	// design.md §3.8.7: maths and the sciences carry the reference tints; other subjects stay on the
	// plain card surface.
	const family = $derived(
		['sigma', 'calculator'].includes(subject.icon)
			? 'math'
			: ['atom', 'flask', 'leaf', 'brain'].includes(subject.icon)
				? 'science'
				: 'other'
	);
	const style = $derived(
		subject.overdue
			? undefined
			: family === 'math'
				? '--card-bg: var(--c-tile-math); --glyph: var(--c-glyph-math)'
				: family === 'science'
					? '--card-bg: var(--c-tile-physics); --glyph: var(--c-glyph-physics)'
					: undefined
	);
</script>

<Card href="/subjects/{subject.id}" tone={subject.overdue ? 'danger' : 'default'} pad="sm" {style}>
	<div class="sc">
		<div class="text">
			<span class="glyph" class:danger={subject.overdue} aria-hidden="true">
				<SubjectIcon name={subject.icon} size={32} />
			</span>
			<h3>{name}</h3>
			<p class="meta num">
				{subject.completed} / {subject.lessons}
				{t('home.lessonsCount')}
			</p>
			{#if subject.overdue}
				<p class="flag danger"><CircleAlert size={14} /> {t('home.overdue')}</p>
			{:else if subject.due_soon}
				<p class="flag soon"><Clock size={14} /> {t('home.dueSoon')}</p>
			{/if}
		</div>
		<span class="chev" aria-hidden="true">
			{#if i18n.dir === 'rtl'}<ChevronLeft size={16} />{:else}<ChevronRight size={16} />{/if}
		</span>
	</div>
</Card>

<style>
	.sc {
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: var(--s-2);
		min-block-size: 71px;
	}
	.text {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		min-inline-size: 0;
	}
	.glyph {
		display: inline-grid;
		margin-block-end: var(--s-2);
		color: var(--glyph, var(--c-brand));
	}
	.glyph.danger {
		color: var(--c-danger);
	}
	h3 {
		font: var(--t-card-title);
		color: var(--c-ink);
	}
	.meta {
		margin-block-start: 2px;
		font: var(--t-meta);
		color: var(--c-text-3);
	}
	.flag {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		margin-block-start: 2px;
		font: var(--t-meta);
		font-weight: 700;
	}
	.flag.danger {
		color: var(--c-danger);
	}
	.flag.soon {
		color: var(--c-warning);
	}
	.chev {
		display: grid;
		place-items: center;
		flex: none;
		inline-size: 30px;
		block-size: 30px;
		border-radius: 50%;
		background: var(--c-chevron-bg);
		color: var(--c-brand-strong);
	}
</style>

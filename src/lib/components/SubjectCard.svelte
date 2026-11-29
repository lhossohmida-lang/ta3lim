<script lang="ts">
	import { CircleAlert, Clock } from '@lucide/svelte';
	import Card from './ui/Card.svelte';
	import ProgressBar from './ui/ProgressBar.svelte';
	import SubjectIcon from './ui/SubjectIcon.svelte';
	import { t, i18n } from '../i18n/index.svelte';
	import type { HomeSubject } from '../services/types';

	let { subject }: { subject: HomeSubject } = $props();
	const pct = $derived(subject.lessons ? (subject.completed / subject.lessons) * 100 : 0);
	const name = $derived(
		i18n.locale === 'fr' && subject.name_fr ? subject.name_fr : subject.name_ar
	);
</script>

<Card href="/subjects/{subject.id}" tone={subject.overdue ? 'danger' : 'default'} label={name}>
	<div class="sc">
		<div class="top">
			<span class="icon" class:danger={subject.overdue}>
				<SubjectIcon name={subject.icon} size={22} />
			</span>
			{#if subject.overdue}
				<span class="flag danger"><CircleAlert size={16} /> {t('home.overdue')}</span>
			{:else if subject.due_soon}
				<span class="flag soon"><Clock size={16} /> {t('home.dueSoon')}</span>
			{/if}
		</div>
		<h3>{name}</h3>
		<p class="footnote muted num">
			{subject.completed} / {subject.lessons}
			{t('home.lessonsCount')}
		</p>
		<ProgressBar value={pct} tone={subject.overdue ? 'danger' : 'brand'} label={name} />
	</div>
</Card>

<style>
	.sc {
		display: flex;
		flex-direction: column;
		gap: var(--s-2);
	}
	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--s-2);
		margin-block-end: var(--s-2);
	}
	.icon {
		display: grid;
		place-items: center;
		inline-size: 44px;
		block-size: 44px;
		border-radius: 14px;
		background: var(--c-brand-soft);
		color: var(--c-brand);
	}
	.icon.danger {
		background: var(--c-surface);
		color: var(--c-danger);
	}
	.flag {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		font: var(--t-caption);
	}
	.flag.danger {
		color: var(--c-danger);
	}
	.flag.soon {
		color: var(--c-warning);
	}
</style>

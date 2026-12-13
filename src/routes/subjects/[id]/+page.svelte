<script lang="ts">
	import { page } from '$app/state';
	import { Radio, CircleAlert } from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Avatar from '#lib/components/ui/Avatar.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import { t, i18n } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { query } from '#lib/stores/query.svelte.ts';
	import { cached } from '#lib/offline/cache.ts';

	const id = $derived(page.params.id ?? '');
	const data = query(() => cached(`subject:${id}`, () => api.subjectPage(id)));
	const name = $derived(
		data.data
			? i18n.locale === 'fr' && data.data.subject.name_fr
				? data.data.subject.name_fr
				: data.data.subject.name_ar
			: ''
	);
</script>

<div class="page subject-page">
	<PageHeader title={name || t('nav.subjects')} back="/home" />
	{#if data.loading && !data.data}
		<Skeleton h={120} count={3} r="var(--r-md)" />
	{:else if data.error && !data.data}
		<ErrorState error={data.error} onretry={data.reload} />
	{:else if data.data}
		{#if data.data.spaces.length === 0}
			<EmptyState title={t('common.empty')} />
		{/if}
		<div class="space-grid">
			{#each data.data.spaces as s, i (s.id)}
				<Card
					href="/spaces/{s.id}"
					tone={s.overdue ? 'danger' : 'default'}
					pad="lg"
					class="space-card tone-{i % 4}"
				>
					<div class="teacher">
						<Avatar name={s.teacher_name} path={s.teacher_photo} size={64} live={s.live_now} />
						<div class="stack info">
							<h3>{s.teacher_name}</h3>
							<p class="muted footnote clamp">{s.teacher_bio}</p>
							<div class="row wrap">
								<Badge>{s.lessons} {t('home.lessonsCount')}</Badge>
								{#if s.live_now}<Badge tone="live" pulse>
										<Radio size={12} />
										{t('live.now')}
									</Badge>{/if}
								{#if s.overdue}<Badge tone="late">
										<CircleAlert size={12} />
										{t('deadline.late')}
									</Badge>{/if}
								{#if s.is_hidden}<Badge>{t('common.hidden')}</Badge>{/if}
							</div>
						</div>
					</div>
					{#if s.title}<p class="space-title">{s.title}</p>{/if}
				</Card>
			{/each}
		</div>
	{/if}
</div>

<style>
	.subject-page {
		gap: var(--s-8);
	}
	.space-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: var(--s-4);
	}
	:global(.space-card) {
		position: relative;
		min-block-size: 180px;
		overflow: hidden;
		border-radius: var(--r-lg);
		transition:
			transform var(--d-base) var(--ease),
			box-shadow var(--d-base) var(--ease);
	}
	:global(.space-card:hover) {
		transform: translateY(-2px);
	}
	:global(.space-card::after) {
		content: '';
		position: absolute;
		inset-block-start: -34px;
		inset-inline-end: -28px;
		inline-size: 112px;
		block-size: 112px;
		border-radius: 50%;
		background: color-mix(in srgb, var(--c-brand) 8%, transparent);
		pointer-events: none;
	}
	:global(.space-card.tone-1::after) {
		background: color-mix(in srgb, #8b71e8 13%, transparent);
	}
	:global(.space-card.tone-2::after) {
		background: color-mix(in srgb, #2bada0 12%, transparent);
	}
	:global(.space-card.tone-3::after) {
		background: color-mix(in srgb, #e2a735 13%, transparent);
	}
	.teacher {
		display: flex;
		gap: var(--s-4);
		align-items: flex-start;
	}
	.info {
		gap: var(--s-2);
		min-inline-size: 0;
	}
	.clamp {
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.space-title {
		margin-block-start: var(--s-4);
		padding-block-start: var(--s-3);
		border-block-start: 1px solid var(--c-border);
		font: var(--t-callout);
		font-weight: 600;
	}
	@media (max-width: 720px) {
		.space-grid {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>

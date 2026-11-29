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

<div class="page">
	<PageHeader title={name || t('nav.subjects')} back="/home" />
	{#if data.loading && !data.data}
		<Skeleton h={120} count={3} r="var(--r-md)" />
	{:else if data.error && !data.data}
		<ErrorState error={data.error} onretry={data.reload} />
	{:else if data.data}
		{#if data.data.spaces.length === 0}
			<EmptyState title={t('common.empty')} />
		{/if}
		<div class="grid" style:--min="280px">
			{#each data.data.spaces as s (s.id)}
				<Card href="/spaces/{s.id}" tone={s.overdue ? 'danger' : 'default'} pad="lg">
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
	}
</style>

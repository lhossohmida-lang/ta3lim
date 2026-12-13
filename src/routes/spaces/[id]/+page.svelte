<script lang="ts">
	import { page } from '$app/state';
	import { Radio, MessageCircle, Settings2 } from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Avatar from '#lib/components/ui/Avatar.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import LessonRow from '#lib/components/LessonRow.svelte';
	import { t, i18n, fmtDateTime } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { query } from '#lib/stores/query.svelte.ts';
	import { session } from '#lib/stores/session.svelte.ts';
	import { cached } from '#lib/offline/cache.ts';

	const id = $derived(page.params.id ?? '');
	const data = query(() => cached(`space:${id}`, () => api.spacePage(id)), {
		watch: [{ table: 'lessons' }]
	});
	const subjectName = $derived(
		data.data
			? i18n.locale === 'fr' && data.data.subject.name_fr
				? data.data.subject.name_fr
				: data.data.subject.name_ar
			: ''
	);
	const locked = $derived(!!data.data && !data.data.subscribed && !data.data.can_manage);
	const editorBase = $derived(session.role === 'admin' ? '/admin' : '/teacher');
	const backPath = $derived(
		session.role === 'student' ? `/subjects/${data.data?.subject.id ?? ''}` : editorBase
	);
</script>

<div class="page space-detail-page">
	{#if data.loading && !data.data}
		<Skeleton h={160} r="var(--r-lg)" />
		<Skeleton h={64} count={5} />
	{:else if data.error && !data.data}
		<ErrorState error={data.error} onretry={data.reload} />
	{:else if data.data}
		{@const d = data.data}
		<PageHeader
			title={d.space.title || d.teacher.display_name}
			subtitle={subjectName}
			back={backPath}
		>
			{#snippet actions()}
				{#if d.can_manage}<Button
						size="sm"
						variant="secondary"
						href="{editorBase}/spaces/{d.space.id}"
					>
						{#snippet icon()}<Settings2 size={16} />{/snippet}{t('common.edit')}
					</Button>{/if}
			{/snippet}
		</PageHeader>

		<Card pad="lg" class="teacher-profile-card">
			<div class="teacher">
				<Avatar
					name={d.teacher.display_name}
					path={d.teacher.photo_path}
					size={72}
					live={d.lives.some((l) => l.status === 'live')}
				/>
				<div class="stack">
					<p>{d.teacher.bio}</p>
					{#if session.me?.role === 'student' && d.subscribed}
						<div class="row wrap">
							<Button
								size="sm"
								variant="tinted"
								href="/chat?teacher={d.teacher.user_id}&subject={d.subject.id}"
							>
								{#snippet icon()}<MessageCircle size={16} />{/snippet}{t('chat.request')}
							</Button>
						</div>
					{/if}
				</div>
			</div>
		</Card>

		{#if d.lives.length}
			<Card tone="muted" class="space-live-list">
				{#each d.lives as l (l.id)}
					<a class="live-row" href="/live/{l.id}">
						<Radio size={18} />
						<span class="spacer">{l.title}</span>
						{#if l.status === 'live'}<Badge tone="live" pulse>{t('live.now')}</Badge>{:else}<span
								class="footnote muted"
							>
								{fmtDateTime(l.scheduled_at)}
							</span>{/if}
					</a>
				{/each}
			</Card>
		{/if}

		{#if locked}
			<Card tone="brand">
				<div class="row">
					<span class="spacer">{t('common.subscribeToUnlock')}</span>
					<Button size="sm" href="/subscription">{t('common.subscribe')}</Button>
				</div>
			</Card>
		{/if}

		{#if d.chapters.length === 0}
			<EmptyState title={t('common.empty')} />
		{/if}
		{#each d.chapters as c (c.id)}
			<section class="stack space-chapter">
				<h2 class="chapter">
					{c.title}
					<span class="chapter-count footnote muted">
						{c.lessons.length}
						{t('home.lessonsCount')}
					</span>
					{#if !c.is_published}<Badge>{t('teacher.draft')}</Badge>{/if}
				</h2>
				<Card pad="none" class="lesson-list">
					{#each c.lessons as l (l.id)}
						<LessonRow lesson={l} {locked} />
					{:else}
						<p class="muted footnote empty">{t('common.empty')}</p>
					{/each}
				</Card>
			</section>
		{/each}
	{/if}
</div>

<style>
	.page.space-detail-page {
		max-inline-size: 1080px;
	}
	:global(.teacher-profile-card) {
		border-radius: var(--r-lg);
		background: linear-gradient(
			118deg,
			color-mix(in srgb, var(--c-brand-soft) 68%, var(--c-surface)),
			var(--c-surface)
		);
	}
	.teacher {
		display: flex;
		gap: var(--s-4);
		align-items: flex-start;
	}
	.teacher .stack {
		min-inline-size: 0;
	}
	:global(.space-live-list) {
		border-radius: var(--r-lg);
	}
	.live-row {
		display: flex;
		align-items: center;
		gap: var(--s-3);
		min-block-size: 56px;
		padding: var(--s-2) var(--s-3);
		color: inherit;
		border-block-end: 1px solid var(--c-border);
	}
	.live-row:last-child {
		border-block-end: 0;
	}
	.live-row:hover {
		background: color-mix(in srgb, var(--c-brand-soft) 48%, transparent);
	}
	.space-chapter {
		gap: var(--s-3);
	}
	.chapter {
		font: var(--t-title-3);
		display: flex;
		align-items: center;
		gap: var(--s-2);
		flex-wrap: wrap;
		padding-inline: var(--s-1);
	}
	.chapter-count {
		margin-inline-start: auto;
		font-weight: 400;
	}
	:global(.lesson-list) {
		border-radius: var(--r-lg);
		overflow: hidden;
	}
	.empty {
		padding: var(--s-4);
	}
	@media (max-width: 560px) {
		.teacher {
			align-items: center;
		}
		.chapter-count {
			margin-inline-start: 0;
		}
	}
</style>

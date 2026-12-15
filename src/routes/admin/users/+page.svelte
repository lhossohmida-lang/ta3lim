<script lang="ts">
	import { Search } from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Select from '#lib/components/ui/Select.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import { t, fmtDate } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { query } from '#lib/stores/query.svelte.ts';

	let q = $state('');
	let role = $state('');
	const list = query(() => api.adminUsers(q.trim() || null, role || null));
	let timer: ReturnType<typeof setTimeout>;
	const roleLabel = (value: string) =>
		value === 'teacher'
			? t('admin.roleTeacher')
			: value === 'admin'
				? t('admin.roleAdmin')
				: t('admin.roleStudent');
	$effect(() => {
		void role;
		void q;
		clearTimeout(timer);
		timer = setTimeout(() => void list.reload(), 300);
	});
</script>

<div class="page admin-users-page">
	<PageHeader title={t('admin.users')} back="/admin" />
	<div class="filters">
		<label class="search">
			<Search size={18} /><input
				bind:value={q}
				placeholder={t('common.search')}
				aria-label={t('common.search')}
			/>
		</label>
		<Select
			bind:value={role}
			label={t('admin.roleFilter')}
			hideLabel
			placeholder={t('common.all')}
			options={[
				{ value: 'student', label: t('admin.roleStudent') },
				{ value: 'teacher', label: t('admin.roleTeacher') },
				{ value: 'admin', label: t('admin.roleAdmin') }
			]}
		/>
	</div>
	{#if list.loading && !list.data}
		<Skeleton h={56} count={8} />
	{:else if list.error && !list.data}
		<ErrorState error={list.error} onretry={list.reload} />
	{:else if !list.data?.length}
		<EmptyState title={t('common.empty')} />
	{:else}
		<Card pad="none" class="admin-users-list">
			{#each list.data as u (u.id)}
				<a class="row line user-row" href="/admin/users/{u.id}">
					<span class="spacer col">
						<strong>{u.full_name || u.email}</strong><span class="footnote muted ltr">
							{[u.email, u.phone].filter(Boolean).join(' · ')}
						</span>
					</span>
					<Badge tone={u.role === 'admin' ? 'accent' : u.role === 'teacher' ? 'brand' : 'neutral'}>
						{roleLabel(u.role)}
					</Badge>
					{#if u.subscribed}<Badge tone="done">{t('sub.active')}</Badge>{/if}
					{#if u.is_banned}<Badge tone="late">{t('admin.ban')}</Badge>{/if}
					{#if u.deletion_requested_at}<Badge tone="late">{t('settings.deleteAccount')}</Badge>{/if}
					<span class="footnote faint">{fmtDate(u.created_at)}</span>
				</a>
			{/each}
		</Card>
	{/if}
</div>

<style>
	.page.admin-users-page {
		max-inline-size: 1280px;
	}
	:global(.admin-users-list) {
		border-radius: var(--r-md);
		overflow: hidden;
	}
	.filters {
		display: grid;
		grid-template-columns: 1fr minmax(140px, 200px);
		gap: var(--s-3);
		align-items: end;
	}
	.search {
		display: flex;
		align-items: center;
		gap: var(--s-2);
		min-block-size: 48px;
		padding-inline: var(--s-3);
		border: 1px solid var(--c-border);
		border-radius: var(--r-md);
		background: var(--c-surface);
	}
	.search input {
		flex: 1;
		border: 0;
		background: none;
		color: var(--c-text);
		outline: none;
	}
	/* the inner input has no outline: the whole field shows the focus ring */
	.search:has(input:focus-visible) {
		outline: 3px solid var(--c-focus);
		outline-offset: 2px;
	}
	.line {
		min-block-size: 76px;
		padding: var(--s-3) var(--s-4);
		border-block-end: 1px solid var(--c-border);
		color: inherit;
		transition: background var(--d-fast) var(--ease);
	}
	.user-row:hover {
		background: var(--c-surface-2);
	}
	@media (max-width: 680px) {
		.filters {
			grid-template-columns: minmax(0, 1fr);
		}
		.line {
			flex-wrap: wrap;
			row-gap: var(--s-2);
		}
		.line > .spacer {
			flex-basis: 100%;
		}
		.user-row {
			align-items: flex-start;
		}
	}
	.line:last-child {
		border-block-end: 0;
	}
	.col {
		display: flex;
		flex-direction: column;
		min-inline-size: 0;
	}
</style>

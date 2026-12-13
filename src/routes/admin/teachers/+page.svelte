<script lang="ts">
	import { Plus, ChartColumn, Eye, EyeOff, Settings2 } from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import IconButton from '#lib/components/ui/IconButton.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Avatar from '#lib/components/ui/Avatar.svelte';
	import Sheet from '#lib/components/ui/Sheet.svelte';
	import Select from '#lib/components/ui/Select.svelte';
	import Input from '#lib/components/ui/Input.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import { t } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { query, action } from '#lib/stores/query.svelte.ts';
	import { toasts } from '#lib/stores/toasts.svelte.ts';

	const teachers = query(() => api.teachers());
	const subjects = query(() => api.subjects());
	const spaces = query(() => api.allSpaces());
	async function reloadLists() {
		await Promise.all([teachers.reload(), subjects.reload(), spaces.reload()]);
	}
	let open = $state(false);
	let teacher = $state('');
	let subject = $state('');
	let title = $state('');

	const assign = action(async () => {
		await api.assignTeacher(subject, teacher, title.trim());
		open = false;
		title = '';
		await spaces.reload();
	});

	async function toggleHidden(id: string, hidden: boolean) {
		await api.updateSpace(id, { is_hidden: !hidden }).catch((e) => toasts.error(e));
		await spaces.reload();
	}
	const subjectName = (id: string) => subjects.data?.find((s) => s.id === id)?.name_ar ?? '';
</script>

<div class="page admin-teachers-page">
	<PageHeader title={t('admin.teachers')} back="/admin">
		{#snippet actions()}<Button size="sm" onclick={() => (open = true)}>
				{#snippet icon()}<Plus size={16} />{/snippet}{t('admin.assignTeacher')}
			</Button>{/snippet}
	</PageHeader>
	<p class="footnote muted">{t('admin.promoteTeacher')}: {t('admin.users')} ⇐ …</p>
	{#if (teachers.loading && !teachers.data) || (subjects.loading && !subjects.data) || (spaces.loading && !spaces.data)}
		<Skeleton h={180} count={4} r="var(--r-md)" />
	{:else if (teachers.error && !teachers.data) || (subjects.error && !subjects.data) || (spaces.error && !spaces.data)}
		<ErrorState error={teachers.error ?? subjects.error ?? spaces.error} onretry={reloadLists} />
	{:else if !teachers.data?.length}
		<EmptyState title={t('common.empty')} />
	{:else}
		<div class="teacher-grid">
			{#each teachers.data ?? [] as tp (tp.user_id)}
				<Card pad="lg" class="teacher-card">
					<div class="stack">
						<div class="row">
							<Avatar name={tp.display_name} path={tp.photo_path} size={48} />
							<strong class="spacer">{tp.display_name}</strong>
							<IconButton
								label={t('teacher.stats')}
								href="/admin/teachers/stats?teacher={tp.user_id}"
							>
								<ChartColumn size={18} />
							</IconButton>
						</div>
						{#each (spaces.data ?? []).filter((s) => s.teacher_id === tp.user_id) as s (s.id)}
							<div class="row footnote teacher-space-row">
								<span class="spacer">{subjectName(s.subject_id)} — {s.title}</span>
								{#if s.is_hidden}<Badge>{t('common.hidden')}</Badge>{/if}
								<IconButton
									label={s.is_hidden ? t('common.show') : t('common.hide')}
									onclick={() => toggleHidden(s.id, s.is_hidden)}
								>
									{#if s.is_hidden}<Eye size={16} />{:else}<EyeOff size={16} />{/if}
								</IconButton>
								<IconButton label={t('common.edit')} href="/admin/spaces/{s.id}">
									<Settings2 size={16} />
								</IconButton>
							</div>
						{/each}
					</div>
				</Card>
			{/each}
		</div>
	{/if}
</div>

<Sheet bind:open title={t('admin.assignTeacher')}>
	<Select
		label={t('admin.teachers')}
		bind:value={teacher}
		placeholder="—"
		options={(teachers.data ?? []).map((x) => ({ value: x.user_id, label: x.display_name }))}
	/>
	<Select
		label={t('admin.subjects')}
		bind:value={subject}
		placeholder="—"
		options={(subjects.data ?? []).map((x) => ({ value: x.id, label: x.name_ar }))}
	/>
	<Input label={t('common.title')} bind:value={title} maxlength={120} />
	{#snippet footer()}<Button
			loading={assign.busy}
			disabled={!teacher || !subject}
			onclick={() => assign.run()}
		>
			{t('common.save')}
		</Button>{/snippet}
</Sheet>

<style>
	.page.admin-teachers-page {
		max-inline-size: 1240px;
	}
	.teacher-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 360px), 1fr));
		align-items: start;
		gap: var(--s-4);
	}
	:global(.teacher-card) {
		border-radius: var(--r-md);
		box-shadow: var(--shadow-1);
	}
	.teacher-space-row {
		min-block-size: 48px;
		padding: var(--s-2);
		border-block-start: 1px solid var(--c-border);
		flex-wrap: wrap;
	}
	.teacher-space-row > .spacer {
		min-inline-size: 150px;
	}
	@media (max-width: 520px) {
		.teacher-space-row {
			align-items: flex-start;
		}
	}
</style>

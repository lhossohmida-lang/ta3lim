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
	import { t } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { query, action } from '#lib/stores/query.svelte.ts';
	import { toasts } from '#lib/stores/toasts.svelte.ts';

	const teachers = query(() => api.teachers());
	const subjects = query(() => api.subjects());
	const spaces = query(() => api.allSpaces());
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

<div class="page narrow">
	<PageHeader title={t('admin.teachers')} back="/admin">
		{#snippet actions()}<Button size="sm" onclick={() => (open = true)}>
				{#snippet icon()}<Plus size={16} />{/snippet}{t('admin.assignTeacher')}
			</Button>{/snippet}
	</PageHeader>
	<p class="footnote muted">{t('admin.promoteTeacher')}: {t('admin.users')} ⇐ …</p>
	{#each teachers.data ?? [] as tp (tp.user_id)}
		<Card pad="lg">
			<div class="stack">
				<div class="row">
					<Avatar name={tp.display_name} path={tp.photo_path} size={48} />
					<strong class="spacer">{tp.display_name}</strong>
					<IconButton label={t('teacher.stats')} href="/teacher/stats?teacher={tp.user_id}">
						<ChartColumn size={18} />
					</IconButton>
				</div>
				{#each (spaces.data ?? []).filter((s) => s.teacher_id === tp.user_id) as s (s.id)}
					<div class="row footnote">
						<span class="spacer">{subjectName(s.subject_id)} — {s.title}</span>
						{#if s.is_hidden}<Badge>{t('common.hidden')}</Badge>{/if}
						<IconButton
							label={s.is_hidden ? t('common.show') : t('common.hide')}
							onclick={() => toggleHidden(s.id, s.is_hidden)}
						>
							{#if s.is_hidden}<Eye size={16} />{:else}<EyeOff size={16} />{/if}
						</IconButton>
						<IconButton label={t('common.edit')} href="/teacher/spaces/{s.id}">
							<Settings2 size={16} />
						</IconButton>
					</div>
				{/each}
			</div>
		</Card>
	{/each}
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

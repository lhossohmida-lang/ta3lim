<script lang="ts">
	import { Plus, Pencil, Eye, EyeOff } from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import IconButton from '#lib/components/ui/IconButton.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Sheet from '#lib/components/ui/Sheet.svelte';
	import Input from '#lib/components/ui/Input.svelte';
	import Select from '#lib/components/ui/Select.svelte';
	import Toggle from '#lib/components/ui/Toggle.svelte';
	import SubjectIcon from '#lib/components/ui/SubjectIcon.svelte';
	import { t } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { query, action } from '#lib/stores/query.svelte.ts';
	import { ar } from '#lib/i18n/ar.ts';
	import type { Subject } from '#lib/services/types.ts';

	const subjects = query(() => api.subjects());
	let open = $state(false);
	let form = $state<Partial<Subject> & { levelsText?: string }>({});
	const icons = [
		'sigma',
		'atom',
		'leaf',
		'book-open',
		'languages',
		'globe',
		'brain',
		'map',
		'calculator',
		'flask',
		'landmark',
		'music',
		'palette',
		'code',
		'sport',
		'book'
	];

	function edit(s?: Subject) {
		form = s
			? { ...s, levelsText: s.levels.join(',') }
			: {
					name_ar: '',
					name_fr: '',
					slug: '',
					icon: 'book-open',
					is_published: false,
					order_index: (subjects.data?.length ?? 0) + 1,
					levelsText: ''
				};
		open = true;
	}

	const save = action(async () => {
		const row: Record<string, unknown> = {
			name_ar: form.name_ar?.trim(),
			name_fr: form.name_fr?.trim() ?? '',
			slug: form.slug?.trim().toLowerCase(),
			icon: form.icon,
			is_published: !!form.is_published,
			order_index: Number(form.order_index) || 0,
			levels: (form.levelsText ?? '')
				.split(',')
				.map((x) => x.trim())
				.filter(Boolean)
		};
		if (form.id) row.id = form.id;
		await api.upsertSubject(row);
		open = false;
		await subjects.reload();
	});

	async function togglePublish(s: Subject) {
		await api.upsertSubject({ id: s.id, is_published: !s.is_published });
		await subjects.reload();
	}
</script>

<div class="page narrow admin-subjects-page">
	<PageHeader title={t('admin.subjects')} back="/admin">
		{#snippet actions()}<Button size="sm" onclick={() => edit()}>
				{#snippet icon()}<Plus size={16} />{/snippet}{t('common.add')}
			</Button>{/snippet}
	</PageHeader>
	<Card pad="none">
		{#each subjects.data ?? [] as s (s.id)}
			<div class="row line">
				<span class="ic"><SubjectIcon name={s.icon} /></span>
				<span class="spacer col">
					<strong>{s.name_ar}</strong><span class="footnote muted">
						{s.name_fr} · {s.slug} · {s.levels.join(', ')}
					</span>
				</span>
				{#if s.is_published}<Badge tone="done">{t('teacher.published')}</Badge>{:else}<Badge>
						{t('teacher.draft')}
					</Badge>{/if}
				<IconButton
					label={s.is_published ? t('teacher.unpublish') : t('teacher.publish')}
					onclick={() => togglePublish(s)}
				>
					{#if s.is_published}<EyeOff size={16} />{:else}<Eye size={16} />{/if}
				</IconButton>
				<IconButton label={t('common.edit')} onclick={() => edit(s)}>
					<Pencil size={16} />
				</IconButton>
			</div>
		{/each}
	</Card>
</div>

<Sheet bind:open title={form.id ? t('common.edit') : t('common.add')}>
	<Input label={t('admin.nameAr')} bind:value={form.name_ar} maxlength={80} />
	<Input label={t('admin.nameFr')} bind:value={form.name_fr} maxlength={80} ltr />
	<Input label="slug" bind:value={form.slug} hint="a-z, 0-9, -" ltr />
	<Select
		label={t('admin.icon')}
		bind:value={form.icon}
		options={icons.map((i) => ({ value: i, label: i }))}
	/>
	<Input
		label={t('onboarding.level')}
		bind:value={form.levelsText}
		hint={Object.keys(ar.levels).join(', ')}
		ltr
	/>
	<Input label={t('admin.order')} type="number" bind:value={form.order_index} ltr />
	<Toggle label={t('teacher.publish')} bind:checked={form.is_published} />
	{#snippet footer()}<Button
			loading={save.busy}
			disabled={!form.name_ar?.trim() || !/^[a-z0-9-]{2,60}$/.test(form.slug ?? '')}
			onclick={() => save.run()}
		>
			{t('common.save')}
		</Button>{/snippet}
</Sheet>

<style>
	.line {
		min-block-size: 72px;
		padding: var(--s-3) var(--s-4);
		border-block-end: 1px solid var(--c-border);
		transition: background var(--d-fast) var(--ease);
	}
	.line:hover {
		background: var(--c-surface-2);
	}
	.line:last-child {
		border-block-end: 0;
	}
	.col {
		display: flex;
		flex-direction: column;
	}
	.ic {
		display: grid;
		place-items: center;
		inline-size: 40px;
		block-size: 40px;
		border-radius: 12px;
		background: var(--c-brand-soft);
		color: var(--c-brand);
	}
	.page.admin-subjects-page {
		max-inline-size: 920px;
	}
	@media (max-width: 600px) {
		.line {
			flex-wrap: wrap;
		}
		.line > .spacer {
			flex: 1 1 calc(100% - 52px);
		}
	}
</style>

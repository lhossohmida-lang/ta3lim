<script lang="ts">
	import { Plus, Pencil, Trash2, Upload } from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import IconButton from '#lib/components/ui/IconButton.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Sheet from '#lib/components/ui/Sheet.svelte';
	import Input from '#lib/components/ui/Input.svelte';
	import Select from '#lib/components/ui/Select.svelte';
	import Toggle from '#lib/components/ui/Toggle.svelte';
	import ProgressBar from '#lib/components/ui/ProgressBar.svelte';
	import { t } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { backend } from '#lib/services/backend.ts';
	import { query, action } from '#lib/stores/query.svelte.ts';
	import { toasts } from '#lib/stores/toasts.svelte.ts';

	const list = query(() => api.bank({}));
	const subjects = query(() => api.subjects());
	let open = $state(false);
	let form = $state<Record<string, unknown>>({});
	let progress = $state(0);
	type Slot = 'statement_path' | 'solution_path' | 'solution_video_path';

	async function edit(id?: string) {
		form = id
			? ((await api.bankItem(id)) ?? {})
			: {
					exam_type: 'BAC',
					year: new Date().getFullYear() - 1,
					session: 'normal',
					stream: '',
					title: '',
					downloadable: true,
					tags: []
				};
		open = true;
	}

	async function upload(slot: Slot, files: FileList | null) {
		const f = files?.[0];
		if (!f) return;
		try {
			if (!form.id) {
				const saved = (await api.bankUpsert(cleanRow())) as { id: string }[];
				form.id = saved[0].id;
			}
			const path = `${form.id}/${slot}-${Date.now()}.${f.name.split('.').pop()?.toLowerCase() ?? 'pdf'}`;
			const b = await backend();
			await b.files.upload('exam-bank', path, f, {
				contentType: f.type,
				onProgress: (s, tot) => (progress = (s / tot) * 100)
			});
			form[slot] = path;
			await api.bankUpsert(cleanRow());
			progress = 0;
			await list.reload();
		} catch (e) {
			toasts.error(e);
		}
	}

	function cleanRow(): Record<string, unknown> {
		const keys = [
			'id',
			'exam_type',
			'year',
			'session',
			'subject_id',
			'stream',
			'title',
			'statement_path',
			'solution_path',
			'solution_video_path',
			'downloadable',
			'tags'
		];
		const row = Object.fromEntries(
			keys.filter((k) => form[k] !== undefined).map((k) => [k, form[k]])
		);
		row.year = Number(row.year);
		return row;
	}

	const save = action(async () => {
		await api.bankUpsert(cleanRow());
		open = false;
		await list.reload();
	});

	async function del(id: string) {
		if (!confirm(t('common.delete') + '?')) return;
		await api.bankDelete(id).catch((e) => toasts.error(e));
		await list.reload();
	}
</script>

<div class="page narrow">
	<PageHeader title={t('admin.bank')} back="/admin">
		{#snippet actions()}<Button size="sm" onclick={() => edit()}>
				{#snippet icon()}<Plus size={16} />{/snippet}{t('common.add')}
			</Button>{/snippet}
	</PageHeader>
	<Card pad="none">
		{#each list.data?.items ?? [] as e (e.id)}
			<div class="row line">
				<Badge tone="brand">{e.exam_type} {e.year}</Badge>
				<span class="spacer">{e.title}</span>
				<IconButton label={t('common.edit')} onclick={() => edit(e.id)}>
					<Pencil size={16} />
				</IconButton>
				<IconButton label={t('common.delete')} tone="danger" onclick={() => del(e.id)}>
					<Trash2 size={16} />
				</IconButton>
			</div>
		{/each}
	</Card>
</div>

<Sheet bind:open title={form.id ? t('common.edit') : t('common.add')}>
	<Select
		label={t('bank.examType')}
		bind:value={form.exam_type as string}
		options={[
			{ value: 'BAC', label: 'BAC' },
			{ value: 'BEM', label: 'BEM' }
		]}
	/>
	<Input label={t('bank.year')} type="number" bind:value={form.year as number} ltr />
	<Select
		label={t('bank.subject')}
		bind:value={form.subject_id as string}
		placeholder="—"
		options={(subjects.data ?? []).map((s) => ({ value: s.id, label: s.name_ar }))}
	/>
	<Select
		label={t('bank.session')}
		bind:value={form.session as string}
		options={['normal', 'rattrapage', 'blanc'].map((s) => ({
			value: s,
			label: t(`bank.sessions.${s}`)
		}))}
	/>
	<Input label={t('bank.stream')} bind:value={form.stream as string} />
	<Input label={t('common.title')} bind:value={form.title as string} />
	<Toggle label={t('teacher.downloadable')} bind:checked={form.downloadable as boolean} />
	{#each [['statement_path', t('bank.statement'), 'application/pdf'], ['solution_path', t('bank.solution'), 'application/pdf'], ['solution_video_path', t('bank.video'), 'video/mp4']] as const as [slot, label, accept] (slot)}
		<label class="up">
			<Upload size={16} />
			{label}
			{#if form[slot]}<Badge tone="done">✓</Badge>{/if}
			<input
				class="visually-hidden"
				type="file"
				{accept}
				onchange={(e) => upload(slot, e.currentTarget.files)}
				disabled={!form.subject_id || !String(form.title ?? '').trim()}
			/>
		</label>
	{/each}
	{#if progress}<ProgressBar value={progress} label={t('teacher.uploading')} />{/if}
	{#snippet footer()}<Button
			loading={save.busy}
			disabled={!form.subject_id || !String(form.title ?? '').trim()}
			onclick={() => save.run()}
		>
			{t('common.save')}
		</Button>{/snippet}
</Sheet>

<style>
	.line {
		padding: var(--s-3) var(--s-4);
		border-block-end: 1px solid var(--c-border);
	}
	.up {
		display: flex;
		align-items: center;
		gap: var(--s-2);
		padding: var(--s-3);
		border: 1px dashed var(--c-border);
		border-radius: var(--r-md);
		cursor: pointer;
	}
</style>

<script lang="ts">
	import { Megaphone } from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Input from '#lib/components/ui/Input.svelte';
	import Textarea from '#lib/components/ui/Textarea.svelte';
	import Select from '#lib/components/ui/Select.svelte';
	import { t } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { query, action } from '#lib/stores/query.svelte.ts';
	import { toasts } from '#lib/stores/toasts.svelte.ts';

	const subjects = query(() => api.subjects());
	let audience = $state('all');
	let subject = $state('');
	let title = $state('');
	let body = $state('');
	const audiences = ['all', 'students', 'subscribers', 'free', 'teachers', 'subject'];

	const send = action(async () => {
		if (!confirm(`${t('common.send')}?`)) return;
		const r = await api.broadcast(
			audience,
			audience === 'subject' ? subject : null,
			title.trim(),
			body.trim()
		);
		toasts.success(`${t('admin.sent')} ${r.recipients}`);
		title = '';
		body = '';
	});
</script>

<div class="page narrow admin-broadcast-page">
	<PageHeader title={t('admin.broadcast')} back="/admin" />
	<Card pad="lg" class="broadcast-form-card">
		<div class="stack">
			<Select
				label={t('admin.audience')}
				bind:value={audience}
				options={audiences.map((a) => ({ value: a, label: t(`admin.audiences.${a}`) }))}
			/>
			{#if audience === 'subject'}<Select
					label={t('admin.subjects')}
					bind:value={subject}
					placeholder="—"
					options={(subjects.data ?? []).map((s) => ({ value: s.id, label: s.name_ar }))}
				/>{/if}
			<Input label={t('common.title')} bind:value={title} maxlength={140} />
			<Textarea label={t('common.description')} bind:value={body} rows={4} maxlength={1000} />
			<Button
				size="lg"
				loading={send.busy}
				disabled={!title.trim() || (audience === 'subject' && !subject)}
				onclick={() => send.run()}
			>
				{#snippet icon()}<Megaphone size={18} />{/snippet}{t('common.send')}
			</Button>
		</div>
	</Card>
</div>

<style>
	.page.admin-broadcast-page {
		max-inline-size: 760px;
	}
	:global(.broadcast-form-card) {
		border-radius: var(--r-lg);
		background:
			linear-gradient(
				145deg,
				color-mix(in srgb, var(--c-brand-soft) 45%, transparent),
				transparent 42%
			),
			var(--c-surface);
	}
	@media (max-width: 560px) {
		:global(.broadcast-form-card) {
			padding: var(--s-4);
		}
	}
</style>

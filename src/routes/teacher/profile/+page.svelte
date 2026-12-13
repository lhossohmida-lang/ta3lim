<script lang="ts">
	import { Camera } from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Input from '#lib/components/ui/Input.svelte';
	import Textarea from '#lib/components/ui/Textarea.svelte';
	import Avatar from '#lib/components/ui/Avatar.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import { t } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { backend } from '#lib/services/backend.ts';
	import { query, action } from '#lib/stores/query.svelte.ts';
	import { session } from '#lib/stores/session.svelte.ts';
	import { toasts } from '#lib/stores/toasts.svelte.ts';
	import { compressImage } from '#lib/domain/image.ts';

	const dash = query(() => api.teacherDashboard());
	let name = $state('');
	let bio = $state('');
	let photo = $state<string | null>(null);
	let fileInput: HTMLInputElement | undefined = $state();

	$effect(() => {
		const p = dash.data?.profile;
		if (p) {
			name = p.display_name;
			bio = p.bio;
			photo = p.photo_path;
		}
	});

	const save = action(async () => {
		if (!session.me) return;
		await api.updateTeacherProfile(session.me.id, {
			display_name: name.trim(),
			bio: bio.trim(),
			photo_path: photo
		});
		toasts.success(t('common.saved'));
	});

	async function upload(files: FileList | null) {
		const f = files?.[0];
		if (!f || !session.me) return;
		try {
			const c = await compressImage(f, 800, 0.85);
			const path = `${session.me.id}/photo-${Date.now()}.jpg`;
			const b = await backend();
			await b.files.upload('teacher-media', path, c.blob, {
				contentType: 'image/jpeg',
				upsert: true
			});
			photo = path;
			await save.run();
		} catch (e) {
			toasts.error(e);
		}
	}
</script>

<div class="page narrow teacher-profile-page">
	<PageHeader title={t('teacher.editProfile')} back="/teacher" />
	{#if dash.loading && !dash.data}
		<Skeleton h={280} r="var(--r-lg)" />
	{:else if dash.error && !dash.data}
		<ErrorState error={dash.error} onretry={dash.reload} />
	{:else if dash.data}
		<Card pad="lg" class="teacher-profile-form">
			<div class="stack">
				<div class="row">
					<Avatar {name} path={photo} size={80} />
					<input
						bind:this={fileInput}
						class="visually-hidden"
						tabindex="-1"
						aria-hidden="true"
						type="file"
						accept="image/*"
						onchange={(e) => upload(e.currentTarget.files)}
					/>
					<Button variant="secondary" onclick={() => fileInput?.click()}>
						{#snippet icon()}<Camera size={16} />{/snippet}{t('common.edit')}
					</Button>
				</div>
				<Input label={t('common.name')} bind:value={name} maxlength={80} />
				<Textarea label={t('common.description')} bind:value={bio} rows={5} maxlength={1000} />
				<Button loading={save.busy} disabled={!name.trim()} onclick={() => save.run()}>
					{t('common.save')}
				</Button>
			</div>
		</Card>
	{/if}
</div>

<style>
	.page.teacher-profile-page {
		max-inline-size: 840px;
	}
	:global(.teacher-profile-form) {
		border-radius: var(--r-lg);
		background: linear-gradient(
			120deg,
			color-mix(in srgb, var(--c-brand-soft) 30%, var(--c-surface)),
			var(--c-surface)
		);
	}
	:global(.teacher-profile-form .row) {
		flex-wrap: wrap;
	}
	@media (max-width: 520px) {
		:global(.teacher-profile-form .row) {
			align-items: flex-start;
		}
	}
</style>

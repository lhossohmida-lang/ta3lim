<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { Camera, ImagePlus, Trash2, ArrowUp, ArrowDown, WifiOff } from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import IconButton from '#lib/components/ui/IconButton.svelte';
	import ProgressBar from '#lib/components/ui/ProgressBar.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import { t } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { backend } from '#lib/services/backend.ts';
	import { session } from '#lib/stores/session.svelte.ts';
	import { toasts } from '#lib/stores/toasts.svelte.ts';
	import { connectivity } from '#lib/stores/connectivity.svelte.ts';
	import { enqueue } from '#lib/offline/outbox.ts';
	import { compressImage } from '#lib/domain/image.ts';
	import { toApiError } from '#lib/services/driver/types.ts';

	const id = $derived(page.params.id ?? '');
	interface Shot {
		key: string;
		blob: Blob;
		url: string;
		width: number;
		height: number;
	}
	let shots = $state<Shot[]>([]);
	let busy = $state(false);
	let progress = $state(0);
	let cameraInput: HTMLInputElement | undefined = $state();
	let galleryInput: HTMLInputElement | undefined = $state();

	async function add(files: FileList | null) {
		if (!files) return;
		for (const f of Array.from(files).slice(0, 30 - shots.length)) {
			const c = await compressImage(f);
			shots = [
				...shots,
				{
					key: crypto.randomUUID(),
					blob: c.blob,
					url: URL.createObjectURL(c.blob),
					width: c.width,
					height: c.height
				}
			];
		}
	}

	function move(i: number, d: number) {
		const j = i + d;
		if (j < 0 || j >= shots.length) return;
		const next = [...shots];
		[next[i], next[j]] = [next[j], next[i]];
		shots = next;
	}

	function remove(i: number) {
		URL.revokeObjectURL(shots[i].url);
		shots = shots.filter((_, k) => k !== i);
	}

	async function submit() {
		const uid = session.me?.id;
		if (!uid || !shots.length) return;
		busy = true;
		const clientId = crypto.randomUUID();
		const pages = shots.map((s, i) => ({
			blob: s.blob,
			width: s.width,
			height: s.height,
			path: `${uid}/${clientId}/${i + 1}.jpg`
		}));
		try {
			if (!connectivity.online) throw Object.assign(new Error('offline'), { code: 'NETWORK' });
			const b = await backend();
			for (let i = 0; i < pages.length; i++) {
				await b.files.upload('submissions', pages[i].path, pages[i].blob, {
					contentType: 'image/jpeg',
					upsert: true,
					onProgress: (sent, total) => (progress = ((i + sent / total) / pages.length) * 100)
				});
			}
			await api.examSubmit(
				id,
				pages.map(({ path, width, height }) => ({ path, width, height })),
				clientId
			);
			toasts.success(t('exam.submitted'));
			await goto(`/lessons/${id}`, { replace: true });
		} catch (e) {
			if (toApiError(e).code === 'NETWORK') {
				await enqueue('exam_submit', `exam:${clientId}`, { lessonId: id, clientId, pages });
				toasts.show(t('exam.queuedOffline'));
				await goto(`/lessons/${id}`, { replace: true });
			} else toasts.error(e);
		} finally {
			busy = false;
		}
	}
</script>

<div class="page narrow student-exam-submit-page">
	<PageHeader
		title={t('exam.submit')}
		subtitle={t('exam.maxPages')}
		back="/lessons/{id}"
		large={false}
	/>

	<input
		bind:this={cameraInput}
		class="visually-hidden"
		tabindex="-1"
		aria-hidden="true"
		type="file"
		accept="image/*"
		capture="environment"
		onchange={(e) => add(e.currentTarget.files)}
	/>
	<input
		bind:this={galleryInput}
		class="visually-hidden"
		tabindex="-1"
		aria-hidden="true"
		type="file"
		accept="image/*"
		multiple
		onchange={(e) => add(e.currentTarget.files)}
	/>

	<div class="row wrap">
		<Button size="lg" onclick={() => cameraInput?.click()}>
			{#snippet icon()}<Camera size={20} />{/snippet}{t('exam.takePhoto')}
		</Button>
		<Button size="lg" variant="secondary" onclick={() => galleryInput?.click()}>
			{#snippet icon()}<ImagePlus size={20} />{/snippet}{t('exam.addPhoto')}
		</Button>
	</div>

	{#if !connectivity.online}
		<Card tone="muted">
			<div class="row"><WifiOff size={18} /><span>{t('exam.queuedOffline')}</span></div>
		</Card>
	{/if}

	{#if shots.length === 0}
		<EmptyState title={t('exam.pages')} body={t('exam.maxPages')}>
			{#snippet icon()}<Camera size={40} />{/snippet}
		</EmptyState>
	{:else}
		<div class="pages">
			{#each shots as s, i (s.key)}
				<Card pad="sm">
					<div class="shot">
						<img src={s.url} alt="{t('exam.pages')} {i + 1}" />
						<div class="tools">
							<span class="num footnote">{i + 1}</span>
							<IconButton label="↑" onclick={() => move(i, -1)} disabled={i === 0}>
								<ArrowUp size={18} />
							</IconButton>
							<IconButton label="↓" onclick={() => move(i, 1)} disabled={i === shots.length - 1}>
								<ArrowDown size={18} />
							</IconButton>
							<IconButton label={t('common.delete')} tone="danger" onclick={() => remove(i)}>
								<Trash2 size={18} />
							</IconButton>
						</div>
					</div>
				</Card>
			{/each}
		</div>
		{#if busy && progress > 0}<ProgressBar value={progress} label={t('teacher.uploading')} />{/if}
		<Button size="lg" block loading={busy} onclick={submit}>
			{t('exam.submit')} ({shots.length})
		</Button>
	{/if}
</div>

<style>
	.page.student-exam-submit-page {
		max-inline-size: 960px;
	}
	.pages {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
		gap: var(--s-3);
	}
	.shot {
		display: flex;
		flex-direction: column;
		gap: var(--s-2);
	}
	.shot img {
		aspect-ratio: 3 / 4;
		object-fit: cover;
		border-radius: var(--r-sm);
		inline-size: 100%;
		background: var(--c-surface-2);
	}
	.tools {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	@media (max-width: 520px) {
		.pages {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: var(--s-2);
		}
		.tools {
			gap: 2px;
		}
	}
</style>

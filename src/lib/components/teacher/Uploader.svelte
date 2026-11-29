<script lang="ts">
	/**
	 * Lesson file upload (LES-02/03): progress bar, resumable (TUS on Supabase — a dropped connection
	 * resumes from the last chunk, even after reopening the app), SHA-256 + video duration captured.
	 */
	import { Upload, X, RotateCcw } from '@lucide/svelte';
	import Button from '../ui/Button.svelte';
	import IconButton from '../ui/IconButton.svelte';
	import ProgressBar from '../ui/ProgressBar.svelte';
	import { t, fmtBytes, errorMessage } from '../../i18n/index.svelte';
	import { backend } from '../../services/backend';
	import { api } from '../../services/api';
	import { toApiError } from '../../services/driver/types';
	import { sha256Hex } from '../../offline/crypto';

	let {
		lessonId,
		accept = '*/*',
		onuploaded
	}: { lessonId: string; accept?: string; onuploaded?: () => void } = $props();

	interface Job {
		id: string;
		file: File;
		progress: number;
		status: 'queued' | 'uploading' | 'done' | 'error';
		error?: string;
		ctrl?: AbortController;
	}
	let jobs = $state<Job[]>([]);
	let input: HTMLInputElement | undefined = $state();

	function kindOf(f: File): 'video' | 'pdf' | 'image' | 'audio' | 'file' {
		if (f.type.startsWith('video/')) return 'video';
		if (f.type === 'application/pdf') return 'pdf';
		if (f.type.startsWith('image/')) return 'image';
		if (f.type.startsWith('audio/')) return 'audio';
		return 'file';
	}

	function videoDuration(f: File): Promise<number> {
		return new Promise((resolve) => {
			const v = document.createElement('video');
			v.preload = 'metadata';
			v.onloadedmetadata = () => {
				resolve(Math.round(v.duration || 0));
				URL.revokeObjectURL(v.src);
			};
			v.onerror = () => resolve(0);
			v.src = URL.createObjectURL(f);
		});
	}

	function safeName(name: string): string {
		const ext = name.includes('.')
			? name
					.split('.')
					.pop()!
					.toLowerCase()
					.replace(/[^a-z0-9]/g, '')
			: 'bin';
		return `${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
	}

	async function run(job: Job) {
		job.status = 'uploading';
		job.error = undefined;
		job.ctrl = new AbortController();
		jobs = [...jobs];
		try {
			const b = await backend();
			const path = `${lessonId}/${safeName(job.file.name)}`;
			const [hash, duration] = await Promise.all([
				job.file.size < 512 * 1024 * 1024 ? sha256Hex(job.file) : Promise.resolve(null),
				kindOf(job.file) === 'video' ? videoDuration(job.file) : Promise.resolve(0)
			]);
			await b.files.upload('lesson-content', path, job.file, {
				contentType: job.file.type || 'application/octet-stream',
				signal: job.ctrl.signal,
				onProgress: (sent, total) => {
					job.progress = (sent / total) * 100;
					jobs = [...jobs];
				}
			});
			const existing = await api.lessonAssets(lessonId);
			await api.addAsset({
				lesson_id: lessonId,
				kind: kindOf(job.file),
				path,
				file_name: job.file.name.slice(0, 200),
				mime: job.file.type || 'application/octet-stream',
				size_bytes: job.file.size,
				sha256: hash,
				duration_seconds: duration,
				order_index: existing.length
			});
			if (duration) {
				const total = existing.reduce((s, a) => s + (a.duration_seconds || 0), 0) + duration;
				await api.updateLesson(lessonId, { duration_seconds: total });
			}
			job.status = 'done';
			job.progress = 100;
			onuploaded?.();
		} catch (e) {
			job.status = 'error';
			job.error = errorMessage(toApiError(e).code);
		}
		jobs = [...jobs];
	}

	async function add(files: FileList | null) {
		if (!files) return;
		const fresh = Array.from(files).map((file) => ({
			id: crypto.randomUUID(),
			file,
			progress: 0,
			status: 'queued' as const
		}));
		jobs = [...jobs, ...fresh];
		for (const j of fresh) await run(jobs.find((x) => x.id === j.id)!);
	}
</script>

<div class="uploader">
	<input
		bind:this={input}
		class="visually-hidden"
		tabindex="-1"
		aria-hidden="true"
		type="file"
		multiple
		{accept}
		onchange={(e) => add(e.currentTarget.files)}
	/>
	<button
		type="button"
		class="drop"
		onclick={() => input?.click()}
		ondragover={(e) => e.preventDefault()}
		ondrop={(e) => {
			e.preventDefault();
			void add(e.dataTransfer?.files ?? null);
		}}
	>
		<Upload size={24} />
		<span>{t('teacher.uploadFiles')}</span>
	</button>
	{#each jobs as j (j.id)}
		<div class="job">
			<div class="row">
				<span class="spacer name">{j.file.name}</span>
				<span class="footnote muted num">{fmtBytes(j.file.size)}</span>
				{#if j.status === 'uploading'}
					<span class="footnote num">{Math.round(j.progress)}%</span>
					<IconButton label={t('common.cancel')} onclick={() => j.ctrl?.abort()}>
						<X size={16} />
					</IconButton>
				{:else if j.status === 'error'}
					<Button size="sm" variant="secondary" onclick={() => run(j)}>
						{#snippet icon()}<RotateCcw size={14} />{/snippet}{t('teacher.resumeUpload')}
					</Button>
				{:else if j.status === 'done'}
					<span class="footnote ok">✓ {t('teacher.uploadDone')}</span>
				{/if}
			</div>
			<ProgressBar
				value={j.progress}
				label={t('teacher.uploading')}
				tone={j.status === 'error' ? 'danger' : j.status === 'done' ? 'success' : 'brand'}
			/>
			{#if j.error}<p class="footnote err">{j.error}</p>{/if}
		</div>
	{/each}
</div>

<style>
	.uploader {
		display: flex;
		flex-direction: column;
		gap: var(--s-3);
	}
	.drop {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--s-2);
		padding: var(--s-6);
		border: 2px dashed var(--c-border);
		border-radius: var(--r-md);
		background: var(--c-surface-2);
		color: var(--c-text-2);
		cursor: pointer;
		font: var(--t-callout);
	}
	.drop:hover {
		border-color: var(--c-brand);
		color: var(--c-brand);
	}
	.job {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	.name {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.ok {
		color: var(--c-success);
	}
	.err {
		color: var(--c-danger);
	}
</style>

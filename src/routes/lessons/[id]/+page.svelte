<script lang="ts">
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import {
		Download,
		CircleCheck,
		Lock,
		ListChecks,
		PencilLine,
		FileDown,
		Trash2,
		Settings2,
		ShieldCheck
	} from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import ProgressBar from '#lib/components/ui/ProgressBar.svelte';
	import ListRow from '#lib/components/ui/ListRow.svelte';
	import DeadlineBadge from '#lib/components/DeadlineBadge.svelte';
	import LessonIcon from '#lib/components/LessonIcon.svelte';
	import VideoPlayer from '#lib/components/lesson/VideoPlayer.svelte';
	import PdfViewer from '#lib/components/lesson/PdfViewer.svelte';
	import ImageGallery from '#lib/components/lesson/ImageGallery.svelte';
	import { t, errorMessage, fmtDateTime, fmtBytes, i18n } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { backend } from '#lib/services/backend.ts';
	import { query } from '#lib/stores/query.svelte.ts';
	import { toasts } from '#lib/stores/toasts.svelte.ts';
	import { connectivity } from '#lib/stores/connectivity.svelte.ts';
	import { cached } from '#lib/offline/cache.ts';
	import { enqueue } from '#lib/offline/outbox.ts';
	import {
		downloadLesson,
		getDownload,
		openAsset,
		removeDownload,
		isDownloadable,
		rememberServerNow
	} from '#lib/offline/downloads.ts';
	import { setSecureScreen } from '#lib/platform/services.ts';
	import { can } from '#lib/platform/index.ts';
	import type { Asset, LessonPage } from '#lib/services/types.ts';
	import type { DownloadRecord } from '#lib/offline/db.ts';

	const id = $derived(page.params.id ?? '');
	const data = query(() => cached(`lesson:${id}`, () => api.lessonPage(id)));

	let urls = $state<Record<string, string>>({});
	let urlError = $state<string | null>(null);
	let offline = $state<DownloadRecord | null>(null);
	let dlProgress = $state<number | null>(null);
	let completing = $state(false);
	let secure = $state(false);

	onMount(() => {
		void setSecureScreen(true).then((ok) => (secure = ok));
		return () => void setSecureScreen(false);
	});

	// resolve playable URLs: prefer the encrypted offline copy, otherwise short-lived signed URLs
	$effect(() => {
		const d = data.data;
		if (!d) return;
		let alive = true;
		const created: string[] = [];
		(async () => {
			urlError = null;
			offline = (await getDownload(d.lesson.id)) ?? null;
			const next: Record<string, string> = {};
			if (d.server_now) void rememberServerNow(d.server_now);
			for (const a of d.assets.length ? d.assets : offlineAssets(offline)) {
				try {
					if (offline?.assets.some((x) => x.id === a.id)) {
						try {
							next[a.id] = await openAsset(d.lesson.id, a.id);
							created.push(next[a.id]);
							continue;
						} catch (e) {
							// an expired copy still streams while online with access; offline it stays locked
							if (!(d.access && navigator.onLine)) throw e;
						}
					}
					if (d.access && /^https:\/\//.test(a.path)) {
						next[a.id] = a.path; // provider-hosted media (e.g. live replay HLS)
					} else if (d.access) {
						const b = await backend();
						next[a.id] = await b.files.signedUrl('lesson-content', a.path, 3600);
					}
				} catch (e) {
					urlError = (e as { code?: string }).code ?? 'UNKNOWN';
				}
			}
			if (alive) urls = next;
		})();
		return () => {
			alive = false;
			for (const u of created) if (u.startsWith('blob:')) URL.revokeObjectURL(u);
		};
	});

	function offlineAssets(rec: DownloadRecord | null): Asset[] {
		return (rec?.assets ?? []).map((a, i) => ({
			id: a.id,
			lesson_id: rec!.lessonId,
			kind: a.kind as Asset['kind'],
			path: '',
			file_name: a.name,
			mime: a.mime,
			size_bytes: a.size,
			duration_seconds: 0,
			order_index: i
		}));
	}

	const assets = $derived.by(() => {
		const d = data.data;
		if (!d) return [] as Asset[];
		return d.assets.length ? d.assets : offlineAssets(offline);
	});
	const videos = $derived(assets.filter((a) => a.kind === 'video'));
	const pdfs = $derived(assets.filter((a) => a.kind === 'pdf' || a.mime === 'application/pdf'));
	const images = $derived(
		assets
			.filter((a) => a.kind === 'image')
			.map((a) => ({ url: urls[a.id], name: a.file_name }))
			.filter((x) => x.url)
	);
	const files = $derived(assets.filter((a) => a.kind === 'file'));
	const canView = $derived(!!data.data && (data.data.access || !!offline));

	async function saveProgress(
		position: number,
		percent: number,
		watched: number,
		complete = false
	) {
		const d = data.data;
		if (!d || d.can_manage) return;
		const payload = { lessonId: d.lesson.id, position, percent, watched, complete };
		if (!connectivity.online) return enqueue('progress', `progress:${d.lesson.id}`, payload);
		try {
			await api.saveProgress(d.lesson.id, position, percent, watched, complete);
		} catch (e) {
			if ((e as { code?: string }).code === 'NETWORK')
				await enqueue('progress', `progress:${d.lesson.id}`, payload);
		}
	}

	async function markComplete() {
		completing = true;
		await saveProgress(data.data?.progress?.position_seconds ?? 0, 100, 0, true);
		await data.reload();
		completing = false;
		toasts.success(t('lesson.completed'));
	}

	let lastPdfSave = 0;
	function onPdfPage(p: number, total: number) {
		if (Date.now() - lastPdfSave < 5000 && p !== total) return;
		lastPdfSave = Date.now();
		void saveProgress(p, (p / total) * 100, 30);
	}

	async function download(d: LessonPage) {
		dlProgress = 0;
		try {
			offline = await downloadLesson(d, (p) => (dlProgress = p));
			toasts.success(t('lesson.downloaded'));
		} catch (e) {
			toasts.error(e);
		} finally {
			dlProgress = null;
		}
	}

	async function openFile(a: Asset) {
		const url = urls[a.id];
		if (url) window.open(url, '_blank', 'noopener');
	}
</script>

<div class="page lesson-page">
	{#if data.loading && !data.data}
		<Skeleton h={48} w="60%" />
		<Skeleton h={320} r="var(--r-md)" />
	{:else if data.error && !data.data}
		<ErrorState error={data.error} onretry={data.reload} />
	{:else if data.data}
		{@const d = data.data}
		<PageHeader
			title={d.lesson.title}
			subtitle="{i18n.locale === 'fr' && d.subject.name_fr
				? d.subject.name_fr
				: d.subject.name_ar} · {d.space.teacher_name}"
			back="/spaces/{d.space.id}"
			large={false}
		>
			{#snippet actions()}
				{#if d.can_manage}<Button
						size="sm"
						variant="secondary"
						href="/teacher/lessons/{d.lesson.id}"
					>
						{#snippet icon()}<Settings2 size={16} />{/snippet}{t('common.edit')}
					</Button>{/if}
			{/snippet}
		</PageHeader>

		<div class="row wrap lesson-meta">
			<Badge>{t(`lessonType.${d.lesson.type}`)}</Badge>
			<DeadlineBadge state={d.state} />
			{#if d.lesson.due_at}<span class="footnote muted">
					{t('deadline.dueAt')}: {fmtDateTime(d.lesson.due_at)}
				</span>{/if}
			{#if d.progress?.completed_at}<Badge tone="done">
					<CircleCheck size={12} />
					{t('lesson.completed')}
				</Badge>{/if}
			{#if offline}<Badge tone="brand"><Download size={12} /> {t('lesson.downloaded')}</Badge>{/if}
			{#if secure}<Badge><ShieldCheck size={12} /> {t('lesson.watermark')}</Badge>{/if}
		</div>

		{#if !canView}
			<Card tone="brand" pad="lg">
				<div class="locked">
					<Lock size={32} />
					<h3>
						{d.device_ok || !d.subscribed
							? t('common.subscribeToUnlock')
							: t('lesson.deviceInvalid')}
					</h3>
					{#if d.lesson.description}<p class="muted">{d.lesson.description}</p>{/if}
					<Button href="/subscription">{t('common.subscribe')}</Button>
				</div>
			</Card>
		{:else}
			{#if d.lesson.type === 'video'}
				{#each videos as v (v.id)}
					{#if urls[v.id]}
						<VideoPlayer
							src={urls[v.id]}
							startAt={d.progress?.position_seconds ?? 0}
							onprogress={(pos, pct, w) => void saveProgress(pos, pct, w)}
						/>
					{:else}
						<Skeleton h={320} r="var(--r-md)" />
					{/if}
				{:else}
					<Card tone="muted"><p class="muted">{t('lesson.noAssets')}</p></Card>
				{/each}
			{:else if d.lesson.type === 'pdf' || (d.lesson.type === 'paper_exam' && pdfs.length)}
				{#if d.lesson.type === 'paper_exam'}<h3>{t('exam.statement')}</h3>{/if}
				{#each pdfs as p (p.id)}
					{#if urls[p.id]}<PdfViewer
							src={urls[p.id]}
							onpage={d.lesson.type === 'pdf' ? onPdfPage : undefined}
						/>{:else}<Skeleton h={360} r="var(--r-md)" />{/if}
				{:else}
					<Card tone="muted"><p class="muted">{t('lesson.noAssets')}</p></Card>
				{/each}
			{:else if d.lesson.type === 'images'}
				{#if images.length}<ImageGallery {images} />{:else}<Skeleton h={300} r="var(--r-md)" />{/if}
			{/if}

			{#if d.lesson.type === 'files' || files.length}
				<Card pad="none">
					{#each files.concat(d.lesson.type === 'files' ? pdfs : []) as f (f.id)}
						<ListRow
							title={f.file_name || f.path.split('/').pop() || ''}
							subtitle={fmtBytes(f.size_bytes)}
							onclick={() => openFile(f)}
							chevron
						>
							{#snippet leading()}<FileDown size={20} />{/snippet}
						</ListRow>
					{/each}
				</Card>
			{/if}

			{#if d.lesson.type === 'qcm'}
				<Card pad="lg">
					<div class="stack">
						<div class="row">
							<LessonIcon type="qcm" />
							<h3>{d.quiz?.questions ?? 0} {t('quiz.question')}</h3>
						</div>
						{#if d.lesson.description}<p class="muted">{d.lesson.description}</p>{/if}
						{#if d.quiz?.attempts.length}
							<h4 class="footnote muted">{t('quiz.attempts')}</h4>
							{#each d.quiz.attempts as a (a.id)}
								<div class="row footnote">
									<span class="num">{a.score} / {a.max_score}</span>
									{#if a.is_practice}<Badge>{t('quiz.practice')}</Badge>{/if}
									{#if a.is_late}<Badge tone="late">{t('quiz.late')}</Badge>{/if}
									<span class="spacer"></span><span class="muted">
										{fmtDateTime(a.submitted_at)}
									</span>
								</div>
							{/each}
						{/if}
						<Button
							size="lg"
							href="/lessons/{d.lesson.id}/quiz"
							disabled={d.lesson.is_closed && !d.quiz?.attempts.length}
						>
							{#snippet icon()}<ListChecks size={18} />{/snippet}
							{d.quiz?.attempts.length ? t('quiz.retry') : t('quiz.start')}
						</Button>
						{#if d.lesson.is_closed}<p class="footnote muted">{t('quiz.closed')}</p>{/if}
					</div>
				</Card>
			{/if}

			{#if d.lesson.type === 'paper_exam'}
				<Card pad="lg">
					<div class="stack">
						<h3>{t('exam.instructions')}</h3>
						<p>{d.lesson.description}</p>
						{#if d.submission}
							<div class="row wrap">
								<Badge
									tone={d.submission.status === 'graded'
										? 'done'
										: d.submission.status === 'returned'
											? 'late'
											: 'brand'}
								>
									{t(`exam.${d.submission.status}`)}
								</Badge>
								{#if d.submission.score !== null}<strong class="num">
										{t('exam.yourScore')}: {d.submission.score} / {d.lesson.max_score}
									</strong>{/if}
							</div>
							<Button
								variant="secondary"
								href="/lessons/{d.lesson.id}/submission?s={d.submission.id}"
							>
								{t('common.open')}
							</Button>
						{/if}
						{#if !d.submission || d.submission.status === 'returned'}
							{#if can.camera}
								<Button
									size="lg"
									href="/lessons/{d.lesson.id}/submit"
									disabled={d.lesson.is_closed}
								>
									{#snippet icon()}<PencilLine size={18} />{/snippet}
									{d.submission ? t('exam.resubmit') : t('exam.submit')}
								</Button>
							{:else}
								<p class="muted">{t('exam.noTv')}</p>
							{/if}
						{/if}
					</div>
				</Card>
			{/if}
		{/if}

		{#if d.lesson.description && d.lesson.type !== 'qcm' && d.lesson.type !== 'paper_exam'}
			<p class="desc">{d.lesson.description}</p>
		{/if}
		{#if d.lesson.body_text}<Card tone="muted">
				<p class="body-text">{d.lesson.body_text}</p>
			</Card>{/if}

		{#if canView && d.lesson.type !== 'qcm' && d.lesson.type !== 'paper_exam'}
			<div class="row wrap actions">
				{#if !d.progress?.completed_at && !d.can_manage}
					<Button variant="tinted" loading={completing} onclick={markComplete}>
						{#snippet icon()}<CircleCheck size={18} />{/snippet}{t('lesson.complete')}
					</Button>
				{/if}
				{#if offline}
					<Button
						variant="ghost"
						onclick={async () => {
							await removeDownload(d.lesson.id);
							offline = null;
						}}
					>
						{#snippet icon()}<Trash2 size={18} />{/snippet}{t('downloads.remove')}
					</Button>
				{:else if isDownloadable(d)}
					<Button variant="secondary" loading={dlProgress !== null} onclick={() => download(d)}>
						{#snippet icon()}<Download size={18} />{/snippet}{t('lesson.download')}
					</Button>
				{/if}
			</div>
			{#if dlProgress !== null}<ProgressBar
					value={dlProgress}
					label={t('lesson.downloading')}
				/>{/if}
		{/if}

		{#if urlError}<p class="footnote muted" role="alert">⚠︎ {errorMessage(urlError)}</p>{/if}

		{#if d.siblings.length > 1}
			<section class="stack">
				<h3>{d.chapter.title}</h3>
				<Card pad="none">
					{#each d.siblings as s (s.id)}
						<a class="sib" class:current={s.id === d.lesson.id} href="/lessons/{s.id}">
							<LessonIcon type={s.type} /><span>{s.title}</span>
						</a>
					{/each}
				</Card>
			</section>
		{/if}
	{/if}
</div>

<style>
	.locked {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--s-3);
		text-align: center;
		color: var(--c-brand);
	}
	.locked p {
		color: var(--c-text-2);
	}
	.desc {
		padding: var(--s-4) var(--s-5);
		border: 1px solid var(--c-border);
		border-radius: var(--r-md);
		background: color-mix(in srgb, var(--c-surface) 88%, transparent);
		color: var(--c-text-2);
	}
	:global(.lesson-page .player) {
		border-radius: var(--r-lg);
		box-shadow: 0 16px 40px rgb(16 24 45 / 0.18);
	}
	.lesson-meta {
		padding: var(--s-2) 0;
	}
	.body-text {
		white-space: pre-wrap;
	}
	.sib {
		display: flex;
		align-items: center;
		gap: var(--s-3);
		padding: var(--s-2) var(--s-4);
		color: inherit;
		border-block-end: 1px solid var(--c-border);
	}
	.sib:last-child {
		border-block-end: 0;
	}
	.sib.current {
		background: var(--c-brand-soft);
		font-weight: 600;
	}
	.actions {
		gap: var(--s-2);
	}
	@media (max-width: 600px) {
		.lesson-meta {
			align-items: flex-start;
		}
		.desc {
			padding: var(--s-3);
		}
	}
</style>

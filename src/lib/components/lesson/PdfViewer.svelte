<script lang="ts">
	/** In-app PDF reader (pdf.js): pages rendered to canvas, no download link, watermark overlay. */
	import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from '@lucide/svelte';
	import Watermark from '../Watermark.svelte';
	import Spinner from '../ui/Spinner.svelte';
	import IconButton from '../ui/IconButton.svelte';
	import { t, i18n } from '../../i18n/index.svelte';

	let { src, onpage }: { src: string; onpage?: (page: number, total: number) => void } = $props();

	let canvas: HTMLCanvasElement | undefined = $state();
	let host: HTMLDivElement | undefined = $state();
	let total = $state(0);
	let pageNo = $state(1);
	let zoom = $state(1);
	let loading = $state(true);
	let failed = $state(false);
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	let doc: any = null;
	let renderTask: { cancel(): void; promise: Promise<void> } | null = null;

	$effect(() => {
		const url = src;
		let cancelled = false;
		loading = true;
		failed = false;
		(async () => {
			try {
				const pdfjs = await import('pdfjs-dist');
				pdfjs.GlobalWorkerOptions.workerSrc = new URL(
					'pdfjs-dist/build/pdf.worker.min.mjs',
					import.meta.url
				).toString();
				const d = await pdfjs.getDocument({ url }).promise;
				if (cancelled) return;
				doc = d;
				total = d.numPages;
				pageNo = 1;
				await render();
			} catch (e) {
				console.warn(e);
				failed = true;
			} finally {
				loading = false;
			}
		})();
		return () => {
			cancelled = true;
			renderTask?.cancel();
			doc?.destroy?.();
		};
	});

	async function render() {
		if (!doc || !canvas || !host) return;
		renderTask?.cancel();
		const page = await doc.getPage(pageNo);
		const base = page.getViewport({ scale: 1 });
		const scale = (host.clientWidth / base.width) * zoom;
		const ratio = window.devicePixelRatio || 1;
		const vp = page.getViewport({ scale: scale * ratio });
		canvas.width = vp.width;
		canvas.height = vp.height;
		canvas.style.inlineSize = `${vp.width / ratio}px`;
		renderTask = page.render({ canvasContext: canvas.getContext('2d')!, viewport: vp, canvas });
		await renderTask!.promise.catch(() => undefined);
		onpage?.(pageNo, total);
	}

	function go(delta: number) {
		const next = Math.min(total, Math.max(1, pageNo + delta));
		if (next !== pageNo) {
			pageNo = next;
			void render();
		}
	}
	function setZoom(z: number) {
		zoom = Math.min(3, Math.max(0.6, z));
		void render();
	}
</script>

<div class="pdf">
	<div class="toolbar">
		<IconButton label={t('common.previous')} disabled={pageNo <= 1} onclick={() => go(-1)}>
			{#if i18n.dir === 'rtl'}<ChevronRight size={20} />{:else}<ChevronLeft size={20} />{/if}
		</IconButton>
		<span class="num footnote">{t('lesson.page')} {pageNo} / {total || '…'}</span>
		<IconButton label={t('common.next')} disabled={pageNo >= total} onclick={() => go(1)}>
			{#if i18n.dir === 'rtl'}<ChevronLeft size={20} />{:else}<ChevronRight size={20} />{/if}
		</IconButton>
		<span class="spacer"></span>
		<IconButton label="-" onclick={() => setZoom(zoom - 0.2)}><ZoomOut size={20} /></IconButton>
		<IconButton label="+" onclick={() => setZoom(zoom + 0.2)}><ZoomIn size={20} /></IconButton>
	</div>
	<div
		class="canvas-host"
		bind:this={host}
		oncontextmenu={(e) => e.preventDefault()}
		role="presentation"
	>
		<canvas bind:this={canvas}></canvas>
		<Watermark />
		{#if loading}<div class="center"><Spinner /></div>{/if}
		{#if failed}<div class="center">⚠︎</div>{/if}
	</div>
</div>

<style>
	.pdf {
		display: flex;
		flex-direction: column;
		border: 1px solid var(--c-border);
		border-radius: var(--r-md);
		overflow: hidden;
		background: var(--c-surface-2);
	}
	.toolbar {
		display: flex;
		align-items: center;
		gap: var(--s-2);
		padding: var(--s-1) var(--s-2);
		background: var(--c-surface);
		border-block-end: 1px solid var(--c-border);
	}
	.canvas-host {
		position: relative;
		overflow: auto;
		min-block-size: 360px;
		max-block-size: 80dvh;
		display: flex;
		justify-content: center;
	}
	canvas {
		display: block;
		background: #fff;
		max-inline-size: none;
	}
	.center {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
	}
</style>

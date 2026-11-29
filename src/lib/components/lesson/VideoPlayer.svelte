<script lang="ts">
	/**
	 * Video player: native <video> for MP4/blob URLs, hls.js for .m3u8 where needed.
	 * Reports progress every 10s (LES-05) and watched seconds for statistics (LES-07).
	 */
	import { onDestroy } from 'svelte';
	import Watermark from '../Watermark.svelte';
	import Spinner from '../ui/Spinner.svelte';

	interface Props {
		src: string;
		startAt?: number;
		live?: boolean;
		onprogress?: (position: number, percent: number, watchedDelta: number, duration: number) => void;
		onended?: () => void;
	}
	let { src, startAt = 0, live = false, onprogress, onended }: Props = $props();

	let video: HTMLVideoElement | undefined = $state();
	let loading = $state(true);
	let failed = $state(false);
	let hls: { destroy(): void } | null = null;
	let lastReport = 0;
	let watched = 0;
	let lastTime = 0;

	$effect(() => {
		const el = video;
		const url = src;
		if (!el || !url) return;
		loading = true;
		failed = false;
		let cancelled = false;
		(async () => {
			if (/\.m3u8(\?|$)/i.test(url) && !el.canPlayType('application/vnd.apple.mpegurl')) {
				const Hls = (await import('hls.js')).default;
				if (cancelled) return;
				if (Hls.isSupported()) {
					const h = new Hls({ lowLatencyMode: live, backBufferLength: live ? 30 : 90 });
					h.loadSource(url);
					h.attachMedia(el);
					h.on(Hls.Events.ERROR, (_e, data) => {
						if (data.fatal) failed = true;
					});
					hls = h;
				} else failed = true;
			} else {
				el.src = url;
			}
		})();
		return () => {
			cancelled = true;
			hls?.destroy();
			hls = null;
		};
	});

	function loaded() {
		loading = false;
		if (video && startAt > 5 && !live && startAt < (video.duration || Infinity) - 5) video.currentTime = startAt;
	}

	function tick() {
		if (!video || live) return;
		const t = video.currentTime;
		const delta = t - lastTime;
		if (delta > 0 && delta < 3 && !video.paused) watched += delta;
		lastTime = t;
		const now = Date.now();
		if (now - lastReport > 10_000) flush();
	}

	function flush() {
		if (!video || live || !onprogress) return;
		lastReport = Date.now();
		const d = video.duration || 0;
		const pct = d ? Math.min(100, (video.currentTime / d) * 100) : 0;
		onprogress(video.currentTime, pct, Math.round(watched), d);
		watched = 0;
	}

	onDestroy(flush);
</script>

<div class="player" oncontextmenu={(e) => e.preventDefault()} role="presentation">
	<!-- svelte-ignore a11y_media_has_caption -->
	<video
		bind:this={video}
		controls
		playsinline
		preload="metadata"
		controlslist="nodownload noremoteplayback"
		disablepictureinpicture
		onloadedmetadata={loaded}
		oncanplay={() => (loading = false)}
		ontimeupdate={tick}
		onpause={flush}
		onended={() => {
			flush();
			onended?.();
		}}
		onerror={() => (failed = true)}
		autoplay={live}
	></video>
	<Watermark />
	{#if loading && !failed}<div class="overlay"><Spinner size={32} /></div>{/if}
	{#if failed}<div class="overlay err">⚠︎</div>{/if}
</div>

<style>
	.player {
		position: relative;
		inline-size: 100%;
		aspect-ratio: 16 / 9;
		background: #000;
		border-radius: var(--r-md);
		overflow: hidden;
	}
	video {
		inline-size: 100%;
		block-size: 100%;
		object-fit: contain;
		background: #000;
	}
	.overlay {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		color: #fff;
		pointer-events: none;
	}
	.err {
		font-size: 2rem;
	}
</style>

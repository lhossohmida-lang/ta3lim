<script lang="ts">
	import { Mic, Square, Trash2 } from '@lucide/svelte';
	import Button from '../ui/Button.svelte';
	import IconButton from '../ui/IconButton.svelte';
	import { t, fmtDuration } from '../../i18n/index.svelte';
	import { toasts } from '../../stores/toasts.svelte';

	let {
		blob = $bindable<Blob | null>(null),
		existingUrl = null
	}: { blob?: Blob | null; existingUrl?: string | null } = $props();
	let recorder: MediaRecorder | null = null;
	let recording = $state(false);
	let seconds = $state(0);
	let url = $state<string | null>(null);
	let timer: ReturnType<typeof setInterval> | undefined;

	async function start() {
		try {
			const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
			const type =
				['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg'].find((m) =>
					MediaRecorder.isTypeSupported(m)
				) ?? '';
			recorder = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
			const chunks: Blob[] = [];
			recorder.ondataavailable = (e) => chunks.push(e.data);
			recorder.onstop = () => {
				stream.getTracks().forEach((tr) => tr.stop());
				blob = new Blob(chunks, { type: recorder?.mimeType || 'audio/webm' });
				if (url) URL.revokeObjectURL(url);
				url = URL.createObjectURL(blob);
			};
			recorder.start();
			recording = true;
			seconds = 0;
			timer = setInterval(() => {
				seconds++;
				if (seconds >= 300) stop();
			}, 1000);
		} catch (e) {
			toasts.error(e);
		}
	}

	function stop() {
		clearInterval(timer);
		recorder?.stop();
		recording = false;
	}
</script>

<div class="voice">
	{#if recording}
		<Button variant="danger" onclick={stop}>
			{#snippet icon()}<Square size={16} />{/snippet}{t('teacher.stopRecording')} ·
			<span class="num">{fmtDuration(seconds)}</span>
		</Button>
	{:else}
		<Button variant="secondary" onclick={start}>
			{#snippet icon()}<Mic size={16} />{/snippet}{t('teacher.recordVoice')}
		</Button>
	{/if}
	{#if url || existingUrl}
		<audio controls src={url ?? existingUrl}></audio>
		{#if url}<IconButton
				label={t('common.delete')}
				tone="danger"
				onclick={() => {
					blob = null;
					url = null;
				}}
			>
				<Trash2 size={16} />
			</IconButton>{/if}
	{/if}
</div>

<style>
	.voice {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--s-2);
	}
	audio {
		max-inline-size: 100%;
	}
</style>

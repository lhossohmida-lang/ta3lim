<script lang="ts">
	import { PlayCircle, FileText, Images, Paperclip, ListChecks, PencilLine } from '@lucide/svelte';
	import type { LessonType } from '../services/types';
	let { type, size = 20 }: { type: LessonType | string; size?: number } = $props();
	const map = {
		video: PlayCircle,
		pdf: FileText,
		images: Images,
		files: Paperclip,
		qcm: ListChecks,
		paper_exam: PencilLine
	} as const;
	const Icon = $derived(map[type as LessonType] ?? FileText);
</script>

<span class="li {type}"><Icon {size} /></span>

<style>
	.li {
		display: grid;
		place-items: center;
		inline-size: 40px;
		block-size: 40px;
		flex: none;
		border-radius: 12px;
		background: var(--c-surface-2);
		color: var(--c-text-2);
	}
	.video {
		background: var(--c-brand-soft);
		color: var(--c-brand);
	}
	.qcm,
	.paper_exam {
		background: var(--c-accent-soft);
		color: var(--c-accent-text);
	}
</style>

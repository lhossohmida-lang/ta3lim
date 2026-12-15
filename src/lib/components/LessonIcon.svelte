<script lang="ts">
	import { PlayCircle, FileText, Images, Paperclip, ListChecks, PencilLine } from '@lucide/svelte';
	import type { LessonType } from '../services/types';
	let {
		type,
		size = 20,
		box = 40
	}: { type: LessonType | string; size?: number; box?: number } = $props();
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

<span class="li {type}" class:compact={box <= 32} style:--box="{box}px"><Icon {size} /></span>

<style>
	.li {
		display: grid;
		place-items: center;
		inline-size: var(--box);
		block-size: var(--box);
		flex: none;
		border-radius: 12px;
		background: var(--c-surface-3);
		color: var(--c-text-2);
	}
	.compact {
		border-radius: var(--r-sm);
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

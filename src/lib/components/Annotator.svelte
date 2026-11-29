<script lang="ts">
	/**
	 * Correction layer over an answer photo (EXM-03). Strokes are stored as vectors in normalised
	 * 0..1 coordinates so they render identically on every screen size; the photo itself is never modified.
	 */
	import { Pen, Highlighter, Type, Eraser, Undo2, Check, X } from '@lucide/svelte';
	import { t } from '../i18n/index.svelte';
	import type { Annotation } from '../services/types';

	interface Props {
		src: string;
		annotations: Annotation[];
		editable?: boolean;
		onchange?: (a: Annotation[]) => void;
	}
	let { src, annotations = $bindable([]), editable = false, onchange }: Props = $props();

	type Tool = 'pen' | 'highlight' | 'text' | 'check' | 'cross' | 'erase';
	let tool = $state<Tool>('pen');
	let svg: SVGSVGElement | undefined = $state();
	let drawing: Annotation | null = $state(null);
	let ratio = $state(1.4);

	const RED = '#d2352b';
	const YELLOW = 'rgba(255, 214, 0, 0.45)';

	function point(e: PointerEvent): [number, number] {
		const r = svg!.getBoundingClientRect();
		return [
			Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)),
			Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))
		];
	}

	function commit(next: Annotation[]) {
		annotations = next;
		onchange?.(next);
	}

	function down(e: PointerEvent) {
		if (!editable || !svg) return;
		const [x, y] = point(e);
		if (tool === 'text') {
			const text = prompt(t('teacher.tools.text'));
			if (text) commit([...annotations, { t: 'text', x, y, text, color: RED }]);
			return;
		}
		if (tool === 'check' || tool === 'cross') {
			commit([...annotations, { t: tool, x, y, color: tool === 'check' ? '#1e8a4c' : RED }]);
			return;
		}
		if (tool === 'erase') {
			const hit = nearest(x, y);
			if (hit >= 0) commit(annotations.filter((_, i) => i !== hit));
			return;
		}
		svg.setPointerCapture(e.pointerId);
		drawing = {
			t: tool,
			pts: [x, y],
			color: tool === 'highlight' ? YELLOW : RED,
			w: tool === 'highlight' ? 0.025 : 0.004
		};
	}

	function move(e: PointerEvent) {
		if (!drawing) return;
		const [x, y] = point(e);
		drawing = { ...drawing, pts: [...(drawing.pts ?? []), x, y] };
	}

	function up() {
		if (drawing && (drawing.pts?.length ?? 0) >= 4) commit([...annotations, drawing]);
		drawing = null;
	}

	function nearest(x: number, y: number): number {
		let best = -1;
		let bestD = 0.03;
		annotations.forEach((a, i) => {
			const pts = a.pts ?? [a.x ?? 0, a.y ?? 0];
			for (let k = 0; k < pts.length; k += 2) {
				const d = Math.hypot(pts[k] - x, pts[k + 1] - y);
				if (d < bestD) {
					bestD = d;
					best = i;
				}
			}
		});
		return best;
	}

	const path = (pts: number[] = []) =>
		pts.reduce(
			(s, v, i) =>
				s + (i % 2 === 0 ? `${i === 0 ? 'M' : ' L'}${v * 1000}` : `,${v * 1000 * ratio}`),
			''
		);
</script>

<div class="annotator">
	{#if editable}
		<div class="toolbar" role="toolbar">
			{#each [['pen', Pen], ['highlight', Highlighter], ['text', Type], ['check', Check], ['cross', X], ['erase', Eraser]] as const as [key, Icon] (key)}
				<button
					type="button"
					class:active={tool === key}
					aria-pressed={tool === key}
					title={t(`teacher.tools.${key === 'erase' ? 'erase' : key}`)}
					onclick={() => (tool = key)}
				>
					<Icon size={18} />
				</button>
			{/each}
			<button
				type="button"
				title={t('teacher.tools.undo')}
				onclick={() => commit(annotations.slice(0, -1))}
				disabled={!annotations.length}
			>
				<Undo2 size={18} />
			</button>
		</div>
	{/if}
	<div class="sheet">
		<img
			{src}
			alt=""
			draggable="false"
			onload={(e) => {
				const img = e.currentTarget as HTMLImageElement;
				ratio = img.naturalHeight / img.naturalWidth || 1.4;
			}}
		/>
		<svg
			bind:this={svg}
			viewBox="0 0 1000 {1000 * ratio}"
			preserveAspectRatio="none"
			class:editable
			onpointerdown={down}
			onpointermove={move}
			onpointerup={up}
			onpointercancel={up}
			role="img"
			aria-label="annotations"
		>
			{#each drawing ? [...annotations, drawing] : annotations as a, i (i)}
				{#if a.t === 'pen' || a.t === 'highlight'}
					<path
						d={path(a.pts)}
						fill="none"
						stroke={a.color}
						stroke-width={(a.w ?? 0.004) * 1000}
						stroke-linecap="round"
						stroke-linejoin="round"
					/>
				{:else if a.t === 'text'}
					<text
						x={(a.x ?? 0) * 1000}
						y={(a.y ?? 0) * 1000 * ratio}
						fill={a.color ?? RED}
						font-size="34"
						font-weight="700"
					>
						{a.text}
					</text>
				{:else if a.t === 'check'}
					<path
						d="M{(a.x ?? 0) * 1000 - 22},{(a.y ?? 0) * 1000 * ratio} l18,20 l34,-42"
						fill="none"
						stroke="#1e8a4c"
						stroke-width="8"
						stroke-linecap="round"
					/>
				{:else if a.t === 'cross'}
					<path
						d="M{(a.x ?? 0) * 1000 - 20},{(a.y ?? 0) * 1000 * ratio - 20} l40,40 m0,-40 l-40,40"
						fill="none"
						stroke={RED}
						stroke-width="8"
						stroke-linecap="round"
					/>
				{/if}
			{/each}
		</svg>
	</div>
</div>

<style>
	.annotator {
		display: flex;
		flex-direction: column;
		gap: var(--s-2);
	}
	.toolbar {
		position: sticky;
		inset-block-start: 64px;
		z-index: 2;
		display: flex;
		gap: 4px;
		padding: 4px;
		border-radius: var(--r-md);
		background: var(--c-surface);
		border: 1px solid var(--c-border);
		inline-size: fit-content;
	}
	.toolbar button {
		display: grid;
		place-items: center;
		inline-size: 40px;
		block-size: 40px;
		border: 0;
		border-radius: var(--r-sm);
		background: transparent;
		color: var(--c-text-2);
		cursor: pointer;
	}
	.toolbar button.active {
		background: var(--c-brand);
		color: var(--c-on-brand);
	}
	.sheet {
		position: relative;
		border-radius: var(--r-sm);
		overflow: hidden;
		background: #fff;
	}
	.sheet img {
		inline-size: 100%;
		user-select: none;
	}
	svg {
		position: absolute;
		inset: 0;
		inline-size: 100%;
		block-size: 100%;
		touch-action: auto;
	}
	svg.editable {
		touch-action: none;
		cursor: crosshair;
	}
</style>

<script lang="ts">
	/**
	 * Moving watermark (PROT-01): short user id + phone tail + time, repositioned every 7s.
	 * Deterrence and leak tracing — not a technical barrier (see docs/project/SECURITY.md §5).
	 */
	import { session } from '../stores/session.svelte';

	let pos = $state({ x: 12, y: 18 });
	let now = $state(new Date());
	const label = $derived.by(() => {
		const me = session.me;
		if (!me) return '';
		const id = me.id.slice(0, 8).toUpperCase();
		const phone = me.phone ? ` · ${me.phone.slice(-4)}` : '';
		return `${id}${phone} · ${now.toISOString().slice(0, 16).replace('T', ' ')}`;
	});

	$effect(() => {
		const timer = setInterval(() => {
			pos = { x: 6 + Math.random() * 64, y: 8 + Math.random() * 74 };
			now = new Date();
		}, 7000);
		return () => clearInterval(timer);
	});
</script>

{#if label}
	<div
		class="wm"
		aria-hidden="true"
		style:inset-inline-start="{pos.x}%"
		style:inset-block-start="{pos.y}%"
	>
		{label}
	</div>
{/if}

<style>
	.wm {
		position: absolute;
		z-index: 5;
		pointer-events: none;
		user-select: none;
		direction: ltr;
		padding: 2px 6px;
		border-radius: 4px;
		color: rgb(255 255 255 / 0.55);
		text-shadow: 0 0 2px rgb(0 0 0 / 0.7);
		font:
			600 0.75rem/1.2 ui-monospace,
			monospace;
		letter-spacing: 0.04em;
		white-space: nowrap;
		transition:
			inset-inline-start 1.2s var(--ease),
			inset-block-start 1.2s var(--ease);
	}
	:global(:root[data-theme='dark']) .wm {
		color: rgb(255 255 255 / 0.4);
	}
</style>

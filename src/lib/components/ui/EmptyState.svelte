<script lang="ts">
	import type { Snippet } from 'svelte';
	let {
		title,
		body,
		icon,
		action
	}: { title: string; body?: string; icon?: Snippet; action?: Snippet } = $props();
</script>

<div class="empty">
	{#if icon}<div class="icon">{@render icon()}</div>{/if}
	<h3>{title}</h3>
	{#if body}<p class="muted">{body}</p>{/if}
	{#if action}<div class="action">{@render action()}</div>{/if}
</div>

<style>
	.empty {
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
		gap: var(--s-2);
		padding: var(--s-10) var(--s-4);
	}
	.icon {
		color: var(--c-text-3);
		margin-block-end: var(--s-2);
	}
	p {
		max-inline-size: 40ch;
	}
	.action {
		margin-block-start: var(--s-3);
	}
</style>

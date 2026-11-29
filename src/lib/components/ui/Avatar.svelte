<script lang="ts">
	import MediaImage from './MediaImage.svelte';
	interface Props {
		name: string;
		path?: string | null;
		bucket?: string;
		size?: number;
		live?: boolean;
		emoji?: string;
	}
	let { name, path, bucket = 'teacher-media', size = 44, live = false, emoji }: Props = $props();
	const initial = $derived(
		(name || '؟')
			.replace(/^(أ\.|د\.)\s*/, '')
			.trim()
			.charAt(0)
	);
</script>

<span
	class="avatar"
	class:live
	style:inline-size="{size}px"
	style:block-size="{size}px"
	style:font-size="{size * 0.42}px"
	aria-hidden="true"
>
	{#if emoji}
		<span>{emoji}</span>
	{:else}
		<MediaImage {bucket} {path} alt="" class="img">
			{#snippet fallback()}<span>{initial}</span>{/snippet}
		</MediaImage>
	{/if}
</span>

<style>
	.avatar {
		position: relative;
		flex: none;
		display: inline-grid;
		place-items: center;
		border-radius: 50%;
		background: var(--c-brand-soft);
		color: var(--c-brand);
		font-weight: 600;
		overflow: hidden;
	}
	.avatar :global(.img) {
		inline-size: 100%;
		block-size: 100%;
		object-fit: cover;
	}
	.live {
		box-shadow:
			0 0 0 2px var(--c-bg),
			0 0 0 4px var(--c-live);
		overflow: visible;
	}
	.live :global(.img),
	.live > span {
		border-radius: 50%;
		overflow: hidden;
	}
</style>

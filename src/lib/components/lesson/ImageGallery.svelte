<script lang="ts">
	import Watermark from '../Watermark.svelte';
	let { images }: { images: { url: string; name: string }[] } = $props();
	let current = $state(0);
</script>

<div class="gallery">
	<div class="main" oncontextmenu={(e) => e.preventDefault()} role="presentation">
		{#if images[current]}<img
				src={images[current].url}
				alt={images[current].name}
				draggable="false"
			/>{/if}
		<Watermark />
	</div>
	{#if images.length > 1}
		<div class="thumbs">
			{#each images as img, i (img.url)}
				<button
					type="button"
					class:active={i === current}
					onclick={() => (current = i)}
					aria-label={img.name}
				>
					<img src={img.url} alt="" draggable="false" />
				</button>
			{/each}
		</div>
	{/if}
</div>

<style>
	.gallery {
		display: flex;
		flex-direction: column;
		gap: var(--s-3);
	}
	.main {
		position: relative;
		display: grid;
		place-items: center;
		min-block-size: 280px;
		border-radius: var(--r-md);
		background: var(--c-surface-2);
		overflow: hidden;
	}
	.main img {
		max-block-size: 75dvh;
		object-fit: contain;
		user-select: none;
	}
	.thumbs {
		display: flex;
		gap: var(--s-2);
		overflow-x: auto;
	}
	.thumbs button {
		flex: none;
		inline-size: 72px;
		block-size: 72px;
		padding: 0;
		border: 2px solid transparent;
		border-radius: var(--r-sm);
		overflow: hidden;
		background: var(--c-surface-2);
		cursor: pointer;
	}
	.thumbs button.active {
		border-color: var(--c-brand);
	}
	.thumbs img {
		inline-size: 100%;
		block-size: 100%;
		object-fit: cover;
	}
</style>

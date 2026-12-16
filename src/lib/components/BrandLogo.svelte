<script lang="ts">
	import { LOGO_HEIGHTS, LOGO_SRCSET, logoSrc, logoWidth } from '#lib/design/brand.ts';

	/**
	 * The brand artwork (cap, book and «تعلم»), `height` CSS pixels tall. `lazy` for artwork that a
	 * layout may hide: a hidden lazy image is never downloaded.
	 */
	let {
		height,
		alt = '',
		lazy = false
	}: { height: number; alt?: string; lazy?: boolean } = $props();
	const width = $derived(logoWidth(height));
</script>

<img
	src={logoSrc(LOGO_HEIGHTS[0])}
	srcset={LOGO_SRCSET}
	sizes="{width}px"
	{width}
	{height}
	{alt}
	loading={lazy ? 'lazy' : 'eager'}
	decoding="async"
/>

<style>
	img {
		/* a narrow container shrinks the width (max-inline-size in app.css): keep the proportions */
		block-size: auto;
	}
</style>

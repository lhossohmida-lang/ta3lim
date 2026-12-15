<script lang="ts">
	import { ChevronLeft, ChevronRight } from '@lucide/svelte';
	import { i18n } from '../../i18n/index.svelte';

	interface Props {
		title: string;
		/** Lucide icon drawn before the title (design.md §3.8.6). */
		icon?: typeof ChevronLeft;
		/** Optional «عرض الكل» link at inline-end. */
		href?: string;
		linkLabel?: string;
		/** Icon colour: the role brand, or the warm accent (admin pending payments). */
		tone?: 'brand' | 'accent';
		/** Heading id, for a `<section aria-labelledby>`; generated when omitted. */
		id?: string;
	}
	let { title, icon: Icon, href, linkLabel, tone = 'brand', id: headingId }: Props = $props();
	const uid = $props.id();
	const id = $derived(headingId ?? `sh-${uid}`);
</script>

<div class="section-header">
	<h2 {id}>
		{#if Icon}<span class="ic {tone}" aria-hidden="true"><Icon size={20} /></span>{/if}
		<span>{title}</span>
	</h2>
	{#if href && linkLabel}
		<!-- the heading gives the repeated "see all" link its purpose (WCAG 2.4.4) -->
		<a class="link touch" {href} aria-describedby={id}>
			<span>{linkLabel}</span>
			<span class="chev" aria-hidden="true">
				{#if i18n.dir === 'rtl'}<ChevronLeft size={14} />{:else}<ChevronRight size={14} />{/if}
			</span>
		</a>
	{/if}
</div>

<style>
	.section-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--s-3);
		min-block-size: 28px;
	}
	h2 {
		display: flex;
		align-items: center;
		gap: var(--s-2);
		min-inline-size: 0;
		font: var(--t-section);
		color: var(--c-ink);
	}
	.ic {
		display: inline-grid;
		flex: none;
		color: var(--c-brand);
	}
	.ic.accent {
		color: var(--c-accent-text);
	}
	.link {
		position: relative;
		display: inline-flex;
		flex: none;
		align-items: center;
		gap: 2px;
		font: var(--t-label);
		font-weight: 600;
		color: var(--c-link);
	}
	.chev {
		display: inline-grid;
		color: var(--c-link-chevron);
	}
</style>

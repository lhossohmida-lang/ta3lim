<script lang="ts">
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import AiChat from '#lib/components/AiChat.svelte';
	import { t } from '#lib/i18n/index.svelte.ts';
</script>

<div class="page narrow teacher-ai-page">
	<PageHeader title={t('ai.title')} back="/teacher" />
	<AiChat />
</div>

<style>
	.page.teacher-ai-page {
		max-inline-size: 1000px;
	}
	.page.teacher-ai-page :global(.ai-chat .thread) {
		border-inline-start: 3px solid var(--c-brand-soft);
	}
</style>

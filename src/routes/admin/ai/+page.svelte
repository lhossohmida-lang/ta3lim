<script lang="ts">
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import AiChat from '#lib/components/AiChat.svelte';
	import { t } from '#lib/i18n/index.svelte.ts';
</script>

<div class="page narrow admin-ai-page">
	<PageHeader title={t('ai.title')} back="/admin" />
	<AiChat />
</div>

<style>
	.page.admin-ai-page {
		max-inline-size: 1000px;
	}
</style>

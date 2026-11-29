<script lang="ts">
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import LateList from '#lib/components/LateList.svelte';
	import { t } from '#lib/i18n/index.svelte.ts';
</script>

<div class="page narrow">
	<PageHeader title={t('teacher.late')} back="/teacher" />
	<LateList />
</div>

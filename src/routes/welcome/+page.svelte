<script lang="ts">
	import { t } from '#lib/i18n/index.svelte.ts';
	import PublicLanding from '#lib/components/PublicLanding.svelte';
</script>

<svelte:head><title>{t('app.name')} — {t('app.tagline')}</title></svelte:head>
<PublicLanding />

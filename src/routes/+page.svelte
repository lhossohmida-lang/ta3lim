<script lang="ts">
	import { onMount } from 'svelte';
	import { t } from '#lib/i18n/index.svelte.ts';
	import PublicLanding from '#lib/components/PublicLanding.svelte';

	onMount(() => document.getElementById('root-first-paint')?.remove());
</script>

<svelte:head><title>{t('app.name')} — {t('app.tagline')}</title></svelte:head>
<PublicLanding />

<script lang="ts">
	import { page } from '$app/state';
	import TeacherStats from '#lib/components/TeacherStats.svelte';

	const teacher = $derived(page.url.searchParams.get('teacher') ?? undefined);
</script>

<TeacherStats {teacher} adminView />

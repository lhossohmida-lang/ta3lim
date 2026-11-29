<script lang="ts">
	import { backend } from '../../services/backend';

	interface Props {
		bucket: string;
		path: string | null | undefined;
		alt?: string;
		class?: string;
		fallback?: import('svelte').Snippet;
		onload?: (e: Event) => void;
	}
	let { bucket, path, alt = '', class: cls = '', fallback, onload }: Props = $props();
	let src = $state<string | null>(null);
	let failed = $state(false);

	$effect(() => {
		const p = path;
		src = null;
		failed = false;
		if (!p) return;
		let alive = true;
		backend()
			.then((b) => b.files.signedUrl(bucket, p, 3600))
			.then((u) => alive && (src = u))
			.catch(() => alive && (failed = true));
		return () => {
			alive = false;
		};
	});
</script>

{#if src && !failed}
	<img
		{src}
		{alt}
		class={cls}
		loading="lazy"
		draggable="false"
		onerror={() => (failed = true)}
		{onload}
	/>
{:else if fallback}
	{@render fallback()}
{/if}

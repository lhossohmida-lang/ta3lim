<script lang="ts">
	import { Rocket } from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Toggle from '#lib/components/ui/Toggle.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import { t, fmtDateTime, fmtBytes } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { query } from '#lib/stores/query.svelte.ts';
	import { toasts } from '#lib/stores/toasts.svelte.ts';

	const list = query(() => api.allReleases());
	async function toggle(id: string, active: boolean) {
		await api.setReleaseActive(id, active).catch((e) => toasts.error(e));
		await list.reload();
	}
</script>

<div class="page narrow">
	<PageHeader title={t('admin.releases')} back="/admin" />
	<Card tone="muted">
		<p class="footnote">
			pnpm release -- --version X.Y.Z --platforms web,android,windows · pnpm rollback -- --platform
			android --to X.Y.Z (docs/project/AUTO_UPDATES.md)
		</p>
	</Card>
	{#if !list.data?.length}
		<EmptyState title={t('common.empty')}>
			{#snippet icon()}<Rocket size={40} />{/snippet}
		</EmptyState>
	{:else}
		<Card pad="none">
			{#each list.data as r (r.id)}
				<div class="row line">
					<Badge tone="brand">{r.platform}</Badge>
					<Badge>{r.channel}</Badge>
					<span class="spacer col">
						<strong class="num">{r.version}</strong><span class="footnote muted">
							{fmtDateTime(r.published_at)} · {fmtBytes(r.size_bytes)}
						</span>
					</span>
					<Toggle
						label="{r.version} · {r.platform} · {r.channel}"
						checked={r.is_active}
						onchange={(v) => toggle(r.id, v)}
					/>
				</div>
			{/each}
		</Card>
	{/if}
</div>

<style>
	.line {
		padding: var(--s-2) var(--s-4);
		border-block-end: 1px solid var(--c-border);
	}
	.col {
		display: flex;
		flex-direction: column;
	}
</style>

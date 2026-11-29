<script lang="ts">
	import Avatar from './ui/Avatar.svelte';
	import { t, fmtTime } from '../i18n/index.svelte';
	import type { LiveCircle } from '../services/types';
	let { lives }: { lives: LiveCircle[] } = $props();
</script>

{#if lives.length}
	<ul class="circles" aria-label={t('live.title')}>
		{#each lives as l (l.id)}
			<li>
				<a class="circle" href="/live/{l.id}" title={l.title}>
					<Avatar
						name={l.teacher_name}
						path={l.teacher_photo}
						size={64}
						live={l.status === 'live'}
					/>
					<span class="name">{l.teacher_name.replace(/^أ\.\s*/, '')}</span>
					{#if l.status === 'live'}
						<span class="tag live">{t('live.now')}</span>
					{:else}
						<span class="tag">{fmtTime(l.scheduled_at)}</span>
					{/if}
				</a>
			</li>
		{/each}
	</ul>
{/if}

<style>
	.circles {
		list-style: none;
		margin: 0;
		display: flex;
		gap: var(--s-4);
		overflow-x: auto;
		padding: var(--s-2) 2px var(--s-3);
		scrollbar-width: none;
		scroll-snap-type: x mandatory;
	}
	.circles::-webkit-scrollbar {
		display: none;
	}
	.circle {
		flex: none;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 6px;
		inline-size: 76px;
		color: var(--c-text);
		scroll-snap-align: start;
	}
	.name {
		max-inline-size: 76px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font: var(--t-caption);
	}
	.tag {
		margin-block-start: -2px;
		padding: 0 6px;
		border-radius: var(--r-full);
		background: var(--c-surface-2);
		color: var(--c-text-2);
		font: var(--t-caption);
		font-size: 0.6875rem;
	}
	.tag.live {
		background: var(--c-live);
		color: #fff;
		animation: pulse 1.6s ease-in-out infinite;
	}
</style>

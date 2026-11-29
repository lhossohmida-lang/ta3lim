<script lang="ts">
	/**
	 * Local demo backend only (PUBLIC_BACKEND=local): one-tap fill of the accounts seeded by
	 * supabase/seed/dev_seed.sql. Production builds resolve every `src/lib/dev/*` import to an empty
	 * module (vite.config.ts, DECISIONS D-034), so these credentials never ship;
	 * `pnpm check:bundle --production` fails if they do.
	 */
	import Button from '#lib/components/ui/Button.svelte';
	import { t } from '#lib/i18n/index.svelte.ts';

	let { onpick }: { onpick: (email: string, password: string) => void } = $props();

	const users = ['student', 'free', 'teacher', 'admin'] as const;
</script>

<div class="demo">
	<p class="footnote muted">{t('auth.demoHint')}</p>
	<div class="row wrap">
		{#each users as user (user)}
			<Button
				size="sm"
				variant="secondary"
				onclick={() => onpick(`${user}@demo.local`, 'demo12345')}
			>
				{user}
			</Button>
		{/each}
	</div>
</div>

<style>
	.demo {
		display: flex;
		flex-direction: column;
		gap: var(--s-3);
		padding: var(--s-4);
		border-radius: var(--r-md);
		background: var(--c-surface-2);
	}
</style>

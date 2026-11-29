<script lang="ts">
	import AuthLayout from '#lib/components/AuthLayout.svelte';
	import Input from '#lib/components/ui/Input.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import { t } from '#lib/i18n/index.svelte.ts';
	import { backend } from '#lib/services/backend.ts';
	import { PUBLIC_APP_URL } from '$app/env/public';

	let email = $state('');
	let sent = $state(false);
	let busy = $state(false);

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		busy = true;
		try {
			const b = await backend();
			await b.auth.resetPassword(
				email.trim(),
				`${PUBLIC_APP_URL || location.origin}/reset-password`
			);
		} catch {
			/* never reveal whether the e-mail exists */
		} finally {
			sent = true;
			busy = false;
		}
	}
</script>

<AuthLayout title={t('auth.forgot')}>
	{#if sent}
		<p class="info">{t('auth.resetSent')}</p>
		<Button href="/login" variant="secondary" size="lg" block>{t('auth.login')}</Button>
	{:else}
		<form class="stack" onsubmit={submit}>
			<Input
				label={t('auth.email')}
				type="email"
				inputmode="email"
				autocomplete="email"
				ltr
				bind:value={email}
				required
			/>
			<Button type="submit" size="lg" block loading={busy} disabled={!email}>
				{t('auth.sendReset')}
			</Button>
		</form>
	{/if}
	{#snippet footer()}<a href="/login">{t('common.back')}</a>{/snippet}
</AuthLayout>

<style>
	.info {
		padding: var(--s-4);
		border-radius: var(--r-md);
		background: var(--c-brand-soft);
		color: var(--c-brand);
	}
</style>

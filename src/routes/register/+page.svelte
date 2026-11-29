<script lang="ts">
	import AuthLayout from '#lib/components/AuthLayout.svelte';
	import GoogleButton from '#lib/components/GoogleButton.svelte';
	import Input from '#lib/components/ui/Input.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import { t, errorMessage, i18n } from '#lib/i18n/index.svelte.ts';
	import { backend, isLocalBackend } from '#lib/services/backend.ts';
	import { session } from '#lib/stores/session.svelte.ts';
	import { toApiError } from '#lib/services/driver/types.ts';

	let name = $state('');
	let email = $state('');
	let password = $state('');
	let error = $state<string | null>(null);
	let info = $state<string | null>(null);
	let busy = $state(false);

	const valid = $derived(
		name.trim().length >= 2 && /\S+@\S+\.\S+/.test(email) && password.length >= 8
	);

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		error = null;
		busy = true;
		try {
			const b = await backend();
			const r = await b.auth.signUp(email.trim(), password, {
				full_name: name.trim(),
				locale: i18n.locale
			});
			if (r.needsConfirmation) info = t('auth.checkEmail');
			else await session.refresh();
		} catch (err) {
			error = errorMessage(toApiError(err).code);
		} finally {
			busy = false;
		}
	}
</script>

<AuthLayout title={t('auth.register')} subtitle={t('app.tagline')}>
	{#if info}
		<p class="info">{info}</p>
		<Button href="/login" size="lg" block>{t('auth.login')}</Button>
	{:else}
		<form class="stack" onsubmit={submit} novalidate>
			<Input label={t('auth.fullName')} autocomplete="name" bind:value={name} required />
			<Input
				label={t('auth.email')}
				type="email"
				autocomplete="email"
				inputmode="email"
				ltr
				bind:value={email}
				required
			/>
			<Input
				label={t('auth.password')}
				type="password"
				autocomplete="new-password"
				hint={t('auth.passwordHint')}
				ltr
				bind:value={password}
				required
				minlength={8}
			/>
			{#if error}<p class="error" role="alert">{error}</p>{/if}
			<Button type="submit" size="lg" block loading={busy} disabled={!valid}>
				{t('auth.register')}
			</Button>
			<p class="footnote faint">{t('auth.terms')}</p>
		</form>
		{#if !isLocalBackend}<GoogleButton />{/if}
	{/if}
	{#snippet footer()}
		{t('auth.haveAccount')} <a href="/login">{t('auth.login')}</a>
	{/snippet}
</AuthLayout>

<style>
	.error {
		color: var(--c-danger);
		font: var(--t-footnote);
	}
	.info {
		padding: var(--s-4);
		border-radius: var(--r-md);
		background: var(--c-brand-soft);
		color: var(--c-brand);
	}
</style>

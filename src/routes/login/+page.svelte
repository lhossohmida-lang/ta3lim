<script lang="ts">
	import AuthLayout from '#lib/components/AuthLayout.svelte';
	import GoogleButton from '#lib/components/GoogleButton.svelte';
	import DemoAccounts from '#lib/dev/DemoAccounts.svelte';
	import Input from '#lib/components/ui/Input.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import { t, errorMessage } from '#lib/i18n/index.svelte.ts';
	import { backend, isLocalBackend } from '#lib/services/backend.ts';
	import { session } from '#lib/stores/session.svelte.ts';
	import { toApiError } from '#lib/services/driver/types.ts';

	let email = $state('');
	let password = $state('');
	let error = $state<string | null>(null);
	let busy = $state(false);

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		error = null;
		busy = true;
		try {
			const b = await backend();
			await b.auth.signIn(email, password);
			await session.refresh();
		} catch (err) {
			error = errorMessage(toApiError(err).code);
		} finally {
			busy = false;
		}
	}
</script>

<AuthLayout title={t('auth.login')}>
	<form class="stack" onsubmit={submit} novalidate>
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
			autocomplete="current-password"
			ltr
			bind:value={password}
			required
		/>
		{#if error}<p class="error" role="alert">{error}</p>{/if}
		<Button type="submit" size="lg" block loading={busy} disabled={!email || !password}>
			{t('auth.login')}
		</Button>
		<a class="forgot footnote touch" href="/recover">{t('auth.forgot')}</a>
	</form>

	{#if !isLocalBackend}
		<div class="or"><span>{t('auth.or')}</span></div>
		<GoogleButton />
	{:else}
		<DemoAccounts
			onpick={(demoEmail, demoPassword) => {
				email = demoEmail;
				password = demoPassword;
			}}
		/>
	{/if}

	{#snippet footer()}
		{t('auth.noAccount')} <a href="/register">{t('auth.register')}</a>
	{/snippet}
</AuthLayout>

<style>
	.error {
		color: var(--c-danger);
		font: var(--t-footnote);
	}
	.forgot {
		align-self: center;
	}
	.or {
		display: flex;
		align-items: center;
		gap: var(--s-3);
		color: var(--c-text-3);
		font: var(--t-footnote);
	}
	.or::before,
	.or::after {
		content: '';
		flex: 1;
		border-block-start: 1px solid var(--c-border);
	}
</style>

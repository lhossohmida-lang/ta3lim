<script lang="ts">
	import AuthLayout from '#lib/components/AuthLayout.svelte';
	import GoogleButton from '#lib/components/GoogleButton.svelte';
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

	function demo(user: string) {
		email = `${user}@demo.local`;
		password = 'demo12345';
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
		<a class="forgot footnote" href="/recover">{t('auth.forgot')}</a>
	</form>

	{#if !isLocalBackend}
		<div class="or"><span>{t('auth.or')}</span></div>
		<GoogleButton />
	{:else}
		<div class="demo">
			<p class="footnote muted">{t('auth.demoHint')}</p>
			<div class="row wrap">
				<Button size="sm" variant="secondary" onclick={() => demo('student')}>student</Button>
				<Button size="sm" variant="secondary" onclick={() => demo('free')}>free</Button>
				<Button size="sm" variant="secondary" onclick={() => demo('teacher')}>teacher</Button>
				<Button size="sm" variant="secondary" onclick={() => demo('admin')}>admin</Button>
			</div>
		</div>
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
	.demo {
		display: flex;
		flex-direction: column;
		gap: var(--s-3);
		padding: var(--s-4);
		border-radius: var(--r-md);
		background: var(--c-surface-2);
	}
</style>

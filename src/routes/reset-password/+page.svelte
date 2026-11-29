<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import AuthLayout from '#lib/components/AuthLayout.svelte';
	import Input from '#lib/components/ui/Input.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import { t, errorMessage } from '#lib/i18n/index.svelte.ts';
	import { backend } from '#lib/services/backend.ts';
	import { session } from '#lib/stores/session.svelte.ts';
	import { toasts } from '#lib/stores/toasts.svelte.ts';
	import { toApiError } from '#lib/services/driver/types.ts';

	let password = $state('');
	let error = $state<string | null>(null);
	let busy = $state(false);

	onMount(async () => {
		// recovery links carry a PKCE code (or tokens in the hash) that opens a session
		const b = await backend();
		await b.auth.handleRedirect(location.href).catch(() => false);
	});

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		busy = true;
		error = null;
		try {
			const b = await backend();
			await b.auth.updatePassword(password);
			toasts.success(t('common.saved'));
			await session.refresh();
			await goto('/', { replace: true });
		} catch (err) {
			error = errorMessage(toApiError(err).code);
		} finally {
			busy = false;
		}
	}
</script>

<AuthLayout title={t('auth.setPassword')}>
	<form class="stack" onsubmit={submit}>
		<Input
			label={t('auth.newPassword')}
			type="password"
			autocomplete="new-password"
			hint={t('auth.passwordHint')}
			ltr
			bind:value={password}
			minlength={8}
			required
		/>
		{#if error}<p class="error">{error}</p>{/if}
		<Button type="submit" size="lg" block loading={busy} disabled={password.length < 8}>
			{t('common.save')}
		</Button>
	</form>
</AuthLayout>

<style>
	.error {
		color: var(--c-danger);
		font: var(--t-footnote);
	}
</style>

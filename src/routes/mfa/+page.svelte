<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { ShieldCheck } from '@lucide/svelte';
	import AuthLayout from '#lib/components/AuthLayout.svelte';
	import Input from '#lib/components/ui/Input.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Spinner from '#lib/components/ui/Spinner.svelte';
	import { t, errorMessage } from '#lib/i18n/index.svelte.ts';
	import { backend, isLocalBackend } from '#lib/services/backend.ts';
	import { session } from '#lib/stores/session.svelte.ts';
	import { toApiError, type MfaEnrollment } from '#lib/services/driver/types.ts';

	let loading = $state(true);
	let enrolled = $state(false);
	let factorId = $state<string | null>(null);
	let enrollment = $state<MfaEnrollment | null>(null);
	let code = $state('');
	let error = $state<string | null>(null);
	let busy = $state(false);

	onMount(async () => {
		const b = await backend();
		const st = await b.auth.mfaStatus();
		enrolled = st.enrolled;
		factorId = st.factorId;
		if (st.currentLevel === 'aal2' && st.enrolled) await done();
		loading = false;
	});

	async function startEnroll() {
		const b = await backend();
		enrollment = await b.auth.mfaEnroll();
		factorId = enrollment.factorId;
	}

	async function verify(e: SubmitEvent) {
		e.preventDefault();
		if (!factorId) return;
		busy = true;
		error = null;
		try {
			const b = await backend();
			await b.auth.mfaVerify(factorId, code.trim());
			await done();
		} catch (err) {
			error = errorMessage(toApiError(err).code);
		} finally {
			busy = false;
		}
	}

	async function done() {
		await session.refresh();
		await goto('/admin', { replace: true });
	}
</script>

<AuthLayout title={t('auth.mfaTitle')} subtitle={t('auth.mfaBody')}>
	{#if loading}
		<Spinner />
	{:else}
		<div class="shield"><ShieldCheck size={44} /></div>
		{#if !enrolled && !enrollment}
			<Button size="lg" block onclick={startEnroll}>{t('auth.mfaEnroll')}</Button>
		{:else}
			{#if enrollment}
				<p class="muted">{t('auth.mfaScan')}</p>
				{#if enrollment.qrSvg}
					<img class="qr" src={enrollment.qrSvg} alt="QR" />
				{/if}
				<code class="ltr secret">{enrollment.secret}</code>
			{/if}
			<form class="stack" onsubmit={verify}>
				<Input
					label={t('auth.mfaCode')}
					inputmode="numeric"
					autocomplete="one-time-code"
					maxlength={6}
					ltr
					bind:value={code}
				/>
				{#if isLocalBackend}<p class="footnote faint">{t('auth.mfaLocalHint')}</p>{/if}
				{#if error}<p class="error">{error}</p>{/if}
				<Button type="submit" size="lg" block loading={busy} disabled={code.trim().length !== 6}>
					{t('auth.verify')}
				</Button>
			</form>
		{/if}
		<Button variant="ghost" onclick={() => session.signOut()}>{t('auth.logout')}</Button>
	{/if}
</AuthLayout>

<style>
	.shield {
		color: var(--c-brand);
		display: grid;
		place-items: center;
	}
	.qr {
		inline-size: 200px;
		block-size: 200px;
		margin-inline: auto;
		background: #fff;
		border-radius: var(--r-md);
		padding: var(--s-2);
	}
	.secret {
		display: block;
		padding: var(--s-3);
		border-radius: var(--r-sm);
		background: var(--c-surface-2);
		text-align: center;
		word-break: break-all;
	}
	.error {
		color: var(--c-danger);
		font: var(--t-footnote);
	}
</style>

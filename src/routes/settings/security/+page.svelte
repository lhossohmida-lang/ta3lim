<script lang="ts">
	import { KeyRound, Phone, ShieldCheck, UserX } from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Input from '#lib/components/ui/Input.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import { t, errorMessage } from '#lib/i18n/index.svelte.ts';
	import { backend, isLocalBackend } from '#lib/services/backend.ts';
	import { api } from '#lib/services/api.ts';
	import { session } from '#lib/stores/session.svelte.ts';
	import { toasts } from '#lib/stores/toasts.svelte.ts';
	import { toApiError } from '#lib/services/driver/types.ts';

	let password = $state('');
	let phone = $state('');
	let code = $state('');
	let otpSent = $state(false);
	let busy = $state<string | null>(null);

	function normalisePhone(p: string): string {
		const d = p.replace(/[\s.-]/g, '');
		if (/^0[5-7]\d{8}$/.test(d)) return `+213${d.slice(1)}`;
		return d.startsWith('+') ? d : `+${d}`;
	}

	async function run(key: string, fn: () => Promise<void>) {
		busy = key;
		try {
			await fn();
		} catch (e) {
			toasts.show(errorMessage(toApiError(e).code), 'danger');
		} finally {
			busy = null;
		}
	}

	const changePassword = () =>
		run('pw', async () => {
			const b = await backend();
			await b.auth.updatePassword(password);
			password = '';
			toasts.success(t('common.saved'));
		});

	const sendOtp = () =>
		run('otp', async () => {
			const b = await backend();
			await b.auth.sendPhoneOtp(normalisePhone(phone));
			otpSent = true;
			toasts.success(t('auth.otpSent'));
		});

	const verifyOtp = () =>
		run('verify', async () => {
			const b = await backend();
			await b.auth.verifyPhoneOtp(normalisePhone(phone), code.trim());
			await session.reloadMe();
			otpSent = false;
			toasts.success(t('auth.phoneVerified'));
		});

	const requestDeletion = () =>
		run('del', async () => {
			if (!confirm(t('settings.deleteConfirm'))) return;
			await api.requestDeletion();
			toasts.success(t('settings.deleteRequested'));
		});
</script>

<div class="page narrow settings-security-page">
	<PageHeader title={t('settings.security')} back="/settings" />

	<Card pad="lg">
		<div class="stack">
			<div class="row">
				<KeyRound size={20} />
				<h3>{t('settings.changePassword')}</h3>
			</div>
			<Input
				type="password"
				label={t('auth.newPassword')}
				hint={t('auth.passwordHint')}
				autocomplete="new-password"
				ltr
				bind:value={password}
			/>
			<Button
				size="sm"
				loading={busy === 'pw'}
				disabled={password.length < 8}
				onclick={changePassword}
			>
				{t('common.save')}
			</Button>
		</div>
	</Card>

	<Card pad="lg">
		<div class="stack">
			<div class="row">
				<Phone size={20} />
				<h3 class="spacer">{t('auth.phone')}</h3>
				{#if session.me?.phone_verified}<Badge tone="done">{session.me.phone}</Badge>{/if}
			</div>
			<Input
				type="tel"
				label={t('auth.phone')}
				hint={t('auth.phoneHint')}
				inputmode="tel"
				ltr
				bind:value={phone}
			/>
			{#if !otpSent}
				<Button
					size="sm"
					loading={busy === 'otp'}
					disabled={phone.replace(/\D/g, '').length < 9}
					onclick={sendOtp}
				>
					{t('auth.sendOtp')}
				</Button>
			{:else}
				<Input
					label={t('auth.otpCode')}
					inputmode="numeric"
					autocomplete="one-time-code"
					maxlength={6}
					ltr
					bind:value={code}
					hint={isLocalBackend ? '123456' : undefined}
				/>
				<Button
					size="sm"
					loading={busy === 'verify'}
					disabled={code.trim().length < 6}
					onclick={verifyOtp}
				>
					{t('auth.verify')}
				</Button>
			{/if}
		</div>
	</Card>

	{#if session.me?.role === 'admin'}
		<Card pad="lg">
			<div class="row">
				<ShieldCheck size={20} /><span class="spacer">{t('auth.mfaTitle')}</span><Button
					size="sm"
					variant="secondary"
					href="/mfa"
				>
					{t('common.open')}
				</Button>
			</div>
		</Card>
	{/if}

	<Card tone="danger" pad="lg">
		<div class="row">
			<UserX size={20} /><span class="spacer">{t('settings.deleteAccount')}</span><Button
				size="sm"
				variant="danger"
				loading={busy === 'del'}
				onclick={requestDeletion}
			>
				{t('common.confirm')}
			</Button>
		</div>
	</Card>
</div>

<style>
	.page.settings-security-page {
		max-inline-size: 760px;
	}
	.page.settings-security-page :global(.card) {
		border-radius: var(--r-lg);
	}
	@media (max-width: 520px) {
		.page.settings-security-page :global(.card) {
			padding: var(--s-4);
		}
		.page.settings-security-page .row {
			flex-wrap: wrap;
		}
	}
</style>

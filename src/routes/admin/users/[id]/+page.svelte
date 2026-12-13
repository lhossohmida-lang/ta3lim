<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Input from '#lib/components/ui/Input.svelte';
	import Select from '#lib/components/ui/Select.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import { t, fmtDate, fmtDateTime, fmtMoney, fmtRelative } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { backend } from '#lib/services/backend.ts';
	import { query, action } from '#lib/stores/query.svelte.ts';
	import { toasts } from '#lib/stores/toasts.svelte.ts';

	const id = $derived(page.params.id ?? '');
	const u = query(() => api.adminUser(id));
	let days = $state<number | string>(365);
	let source = $state<'manual' | 'gift'>('gift');
	const roleLabel = (value: string) =>
		value === 'teacher'
			? t('admin.roleTeacher')
			: value === 'admin'
				? t('admin.roleAdmin')
				: t('admin.roleStudent');
	const subscriptionSourceLabel = (value: string) =>
		value === 'gift' ? t('admin.grantGift') : value === 'manual' ? t('admin.grantManual') : value;

	const run = action(async (fn: () => Promise<unknown>) => {
		await fn();
		toasts.success(t('common.saved'));
		await u.reload();
	});

	async function deleteData() {
		if (!confirm(t('admin.deleteDataConfirm'))) return;
		try {
			const r = await api.deleteUserData(id);
			const b = await backend();
			for (const p of r.paths)
				await b.files
					.remove('submissions', [p.replace(/^submissions\//, '')])
					.catch(() => undefined);
			await goto('/admin/users');
		} catch (e) {
			toasts.error(e);
		}
	}
</script>

<div class="page narrow admin-user-detail-page">
	{#if u.loading && !u.data}
		<Skeleton h={200} r="var(--r-md)" />
	{:else if u.error}
		<ErrorState error={u.error} onretry={u.reload} />
	{:else if u.data}
		{@const p = u.data.profile}
		<PageHeader
			title={p.full_name || p.email}
			subtitle={p.email}
			back="/admin/users"
			large={false}
		/>
		<Card pad="lg" class="user-summary-card">
			<div class="stack">
				<div class="row wrap">
					<Badge tone="brand">{roleLabel(p.role)}</Badge>
					{#if u.data.subscribed}<Badge tone="done">{t('sub.active')}</Badge>{/if}
					{#if p.is_banned}<Badge tone="late">{t('admin.ban')}</Badge>{/if}
					{#if p.phone}<span class="ltr footnote">
							{p.phone}
							{p.phone_verified_at ? '✓' : ''}
						</span>{/if}
				</div>
				<p class="footnote muted">
					{p.level ?? ''}
					{p.stream ?? ''}
					{p.wilaya ?? ''} · {fmtDate(p.created_at)}
				</p>
				<div class="row wrap">
					{#if p.role === 'student'}<Button
							size="sm"
							onclick={() => run.run(() => api.setRole(id, 'teacher', p.full_name))}
						>
							{t('admin.promoteTeacher')}
						</Button>{/if}
					{#if p.role === 'teacher'}<Button
							size="sm"
							variant="secondary"
							onclick={() => run.run(() => api.setRole(id, 'student'))}
						>
							{t('admin.demote')}
						</Button>{/if}
					<Button
						size="sm"
						variant={p.is_banned ? 'secondary' : 'danger'}
						onclick={() => run.run(() => api.banUser(id, !p.is_banned))}
					>
						{p.is_banned ? t('admin.unban') : t('admin.ban')}
					</Button>
				</div>
			</div>
		</Card>

		<Card pad="lg" class="user-subscription-card">
			<div class="stack">
				<h3>{t('admin.grant')}</h3>
				<div class="row wrap">
					<Input label={t('admin.days')} type="number" min="1" max="1000" bind:value={days} ltr />
					<Select
						label={t('common.status')}
						bind:value={source}
						options={[
							{ value: 'gift', label: t('admin.grantGift') },
							{ value: 'manual', label: t('admin.grantManual') }
						]}
					/>
				</div>
				<Button onclick={() => run.run(() => api.grantSubscription(id, Number(days), source, ''))}>
					{t('admin.grant')}
				</Button>
				{#each u.data.subscriptions as s (s.id)}
					<div class="row footnote">
						<span class="spacer">{fmtDate(s.starts_at)} → {fmtDate(s.ends_at)}</span><Badge>
							{subscriptionSourceLabel(s.source)}
						</Badge>{#if s.cancelled_at}<Badge tone="late">{t('common.cancel')}</Badge>{/if}
					</div>
				{/each}
			</div>
		</Card>

		<Card pad="lg">
			<div class="stack">
				<h3>{t('devices.title')}</h3>
				{#each u.data.devices as d (d.id)}
					<div class="row footnote">
						<span class="spacer">
							{d.name} · {t(`devices.platforms.${d.platform}`)} · {fmtRelative(d.last_seen_at)}
						</span>
						{#if d.revoked_at}<Badge>{t('devices.revoked')}</Badge>{:else}<Button
								size="sm"
								variant="ghost"
								onclick={() => run.run(() => api.revokeDevice(d.id))}
							>
								{t('devices.signOutDevice')}
							</Button>{/if}
					</div>
				{/each}
			</div>
		</Card>

		{#if u.data.payments.length}
			<Card pad="lg">
				<div class="stack">
					<h3>{t('sub.history')}</h3>
					{#each u.data.payments as pm (pm.id)}
						<div class="row footnote">
							<span class="spacer num">
								{fmtMoney(pm.amount_dzd)} · {fmtDateTime(pm.created_at)}
							</span><Badge
								tone={pm.status === 'approved'
									? 'done'
									: pm.status === 'rejected'
										? 'late'
										: 'soon'}
							>
								{t(`sub.${pm.status}`)}
							</Badge>
						</div>
					{/each}
				</div>
			</Card>
		{/if}

		<Card tone="danger" pad="lg">
			<div class="row">
				<span class="spacer">{t('admin.deleteData')}</span><Button
					size="sm"
					variant="danger"
					onclick={deleteData}
				>
					{t('common.delete')}
				</Button>
			</div>
		</Card>
	{/if}
</div>

<style>
	.admin-user-detail-page {
		max-inline-size: 920px;
	}
	:global(.admin-user-detail-page .user-summary-card) {
		border-inline-start: 4px solid var(--c-brand);
		background: linear-gradient(
			108deg,
			color-mix(in srgb, var(--c-brand-soft) 44%, var(--c-surface)),
			var(--c-surface) 62%
		);
	}
	:global(.admin-user-detail-page .user-subscription-card) {
		border-color: color-mix(in srgb, var(--c-accent) 36%, var(--c-border));
	}
</style>

<script lang="ts">
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Input from '#lib/components/ui/Input.svelte';
	import Textarea from '#lib/components/ui/Textarea.svelte';
	import Toggle from '#lib/components/ui/Toggle.svelte';
	import { t } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { query, action } from '#lib/stores/query.svelte.ts';
	import { toasts } from '#lib/stores/toasts.svelte.ts';

	const settings = query(() => api.settings());
	let price = $state<number | string>('');
	let rip = $state('');
	let holder = $state('');
	let bank = $state('');
	let instructions = $state('');
	let maxDevices = $state<number | string>(3);
	let licenseDays = $state<number | string>(14);
	let blockLinks = $state(true);
	let blockPhones = $state(true);
	let requirePhone = $state(false);
	let mfa = $state(true);
	let bac = $state('');
	let bem = $state('');
	let support = $state('');

	$effect(() => {
		const rows = settings.data;
		if (!rows) return;
		const get = (k: string) => rows.find((r) => r.key === k)?.value;
		price = (get('subscription_price_dzd') as number | null) ?? '';
		const pi = (get('payment_info') ?? {}) as Record<string, string>;
		rip = pi.rip ?? '';
		holder = pi.holder ?? '';
		bank = pi.bank ?? '';
		instructions = pi.instructions ?? '';
		maxDevices = (get('max_devices') as number) ?? 3;
		licenseDays = (get('offline_license_days') as number) ?? 14;
		const cf = (get('chat_filter') ?? {}) as Record<string, boolean>;
		blockLinks = cf.block_links ?? true;
		blockPhones = cf.block_phones ?? true;
		requirePhone = !!get('require_phone_for_payment');
		mfa = get('admin_mfa_required') !== false;
		const ed = (get('exam_dates') ?? {}) as Record<string, string | null>;
		bac = ed.BAC ? ed.BAC.slice(0, 10) : '';
		bem = ed.BEM ? ed.BEM.slice(0, 10) : '';
		support = (get('support_contact') as string) ?? '';
	});

	const save = action(async () => {
		const updates: [string, unknown][] = [
			['subscription_price_dzd', price === '' ? null : Number(price)],
			[
				'payment_info',
				{
					rip: rip.trim(),
					holder: holder.trim(),
					bank: bank.trim(),
					instructions: instructions.trim()
				}
			],
			['max_devices', Number(maxDevices) || 3],
			['offline_license_days', Number(licenseDays) || 14],
			['chat_filter', { block_links: blockLinks, block_phones: blockPhones }],
			['require_phone_for_payment', requirePhone],
			['admin_mfa_required', mfa],
			[
				'exam_dates',
				{ BAC: bac ? `${bac}T08:00:00+01:00` : null, BEM: bem ? `${bem}T08:00:00+01:00` : null }
			],
			['support_contact', support.trim()]
		];
		for (const [k, v] of updates) await api.updateSetting(k, v);
		toasts.success(t('common.saved'));
		await settings.reload();
	});
</script>

<div class="page narrow">
	<PageHeader title={t('admin.settings')} back="/admin" />
	<Card pad="lg">
		<div class="stack">
			<h3>{t('admin.paymentInfo')}</h3>
			<Input label={t('admin.price')} type="number" min="0" bind:value={price} ltr />
			<Input label={t('sub.rip')} bind:value={rip} ltr />
			<Input label={t('sub.holder')} bind:value={holder} />
			<Input label={t('sub.bank')} bind:value={bank} />
			<Textarea label={t('exam.instructions')} bind:value={instructions} rows={2} />
			<Toggle label={t('admin.requirePhone')} bind:checked={requirePhone} />
		</div>
	</Card>
	<Card pad="lg">
		<div class="stack">
			<Input
				label={t('admin.maxDevices')}
				type="number"
				min="1"
				max="10"
				bind:value={maxDevices}
				ltr
			/>
			<Input
				label={t('admin.licenseDays')}
				type="number"
				min="1"
				max="60"
				bind:value={licenseDays}
				ltr
			/>
			<Toggle label="{t('admin.chatFilter')} — links" bind:checked={blockLinks} />
			<Toggle label="{t('admin.chatFilter')} — phones" bind:checked={blockPhones} />
			<Toggle label={t('admin.mfaRequired')} bind:checked={mfa} />
		</div>
	</Card>
	<Card pad="lg">
		<div class="stack">
			<h3>{t('admin.examDates')}</h3>
			<Input label="BAC" type="date" bind:value={bac} ltr />
			<Input label="BEM" type="date" bind:value={bem} ltr />
			<Input label="Support" bind:value={support} />
		</div>
	</Card>
	<Button size="lg" loading={save.busy} onclick={() => save.run()}>{t('common.save')}</Button>
</div>

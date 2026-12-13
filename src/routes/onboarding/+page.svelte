<script lang="ts">
	import { goto } from '$app/navigation';
	import AuthLayout from '#lib/components/AuthLayout.svelte';
	import Select from '#lib/components/ui/Select.svelte';
	import Input from '#lib/components/ui/Input.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import SubjectIcon from '#lib/components/ui/SubjectIcon.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import { t, i18n } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { session } from '#lib/stores/session.svelte.ts';
	import { toasts } from '#lib/stores/toasts.svelte.ts';
	import { query } from '#lib/stores/query.svelte.ts';
	import { ar } from '#lib/i18n/ar.ts';
	import { WILAYAS, WILAYAS_FR } from '#lib/domain/wilayas.ts';

	const subjects = query(() => api.subjects());
	let level = $state(session.me?.level ?? '3AS');
	let stream = $state(session.me?.stream ?? '');
	let wilaya = $state(session.me?.wilaya ?? '');
	let name = $state(session.me?.full_name ?? '');
	let chosen = $state<string[]>([]);
	let busy = $state(false);

	const levelOptions = Object.keys(ar.levels).map((k) => ({ value: k, label: t(`levels.${k}`) }));
	const streamOptions = Object.keys(ar.streams).map((k) => ({
		value: k,
		label: t(`streams.${k}`)
	}));
	const visibleSubjects = $derived(
		(subjects.data ?? []).filter(
			(s) => s.is_published && (!s.levels.length || s.levels.includes(level))
		)
	);

	function toggle(id: string) {
		chosen = chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id];
	}

	async function save() {
		busy = true;
		try {
			await api.updateProfile({
				full_name: name,
				locale: i18n.locale,
				level,
				stream: level.endsWith('AS') ? stream || null : null,
				wilaya: wilaya || null
			});
			await api.followSubjects(chosen.length ? chosen : visibleSubjects.map((s) => s.id));
			await session.reloadMe();
			await goto('/home', { replace: true });
		} catch (e) {
			toasts.error(e);
		} finally {
			busy = false;
		}
	}
</script>

<AuthLayout title={t('onboarding.title')} subtitle={t('onboarding.body')}>
	<div class="stack">
		<Input label={t('auth.fullName')} bind:value={name} />
		<Select label={t('onboarding.level')} bind:value={level} options={levelOptions} />
		{#if level.endsWith('AS') && level !== '1AS'}
			<Select
				label={t('onboarding.stream')}
				bind:value={stream}
				options={streamOptions}
				placeholder="—"
			/>
		{/if}
		<Select
			label={t('onboarding.wilaya')}
			bind:value={wilaya}
			options={WILAYAS.map((w, i) => ({
				value: w,
				label: i18n.locale === 'fr' ? WILAYAS_FR[i] : w
			}))}
			placeholder="—"
		/>
	</div>

	<div class="stack">
		<h3>{t('onboarding.subjects')}</h3>
		{#if subjects.loading && !subjects.data}
			<Skeleton h={48} count={4} r="var(--r-full)" />
		{:else if subjects.error && !subjects.data}
			<ErrorState error={subjects.error} onretry={subjects.reload} />
		{:else if !visibleSubjects.length}
			<EmptyState title={t('common.empty')} />
		{:else}
			<div class="chips">
				{#each visibleSubjects as s (s.id)}
					<button
						type="button"
						class="chip"
						class:on={chosen.includes(s.id)}
						aria-pressed={chosen.includes(s.id)}
						onclick={() => toggle(s.id)}
					>
						<SubjectIcon name={s.icon} size={18} />
						{i18n.locale === 'fr' && s.name_fr ? s.name_fr : s.name_ar}
					</button>
				{/each}
			</div>
		{/if}
	</div>

	<Button
		size="lg"
		block
		loading={busy}
		onclick={save}
		disabled={name.trim().length < 2 ||
			subjects.loading ||
			!!subjects.error ||
			!visibleSubjects.length}
	>
		{t('onboarding.start')}
	</Button>
</AuthLayout>

<style>
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: var(--s-2);
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: var(--s-2);
		min-block-size: 44px;
		padding-inline: var(--s-4);
		border: 1px solid var(--c-border);
		border-radius: var(--r-full);
		background: var(--c-surface);
		color: var(--c-text);
		font: var(--t-callout);
		cursor: pointer;
	}
	.chip.on {
		background: var(--c-brand);
		border-color: var(--c-brand);
		color: var(--c-on-brand);
	}
</style>

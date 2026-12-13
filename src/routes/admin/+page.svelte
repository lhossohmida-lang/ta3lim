<script lang="ts">
	import {
		CreditCard,
		Users,
		BookOpen,
		GraduationCap,
		MessageCircle,
		CircleAlert,
		Megaphone,
		Library,
		Settings,
		Rocket,
		Bot,
		ScrollText,
		Gamepad2,
		BadgeCheck
	} from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import StatTile from '#lib/components/ui/StatTile.svelte';
	import ListRow from '#lib/components/ui/ListRow.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import LessonIcon from '#lib/components/LessonIcon.svelte';
	import { t, fmtMoney, fmtNumber, fmtRelative } from '#lib/i18n/index.svelte.ts';
	import { api } from '#lib/services/api.ts';
	import { query } from '#lib/stores/query.svelte.ts';

	const dash = query(() => api.adminDashboard(), { watch: [{ table: 'payments' }], poll: 120_000 });
	const hours = (s: number) => fmtNumber(Math.round((Number(s) / 3600) * 10) / 10);
	const maxMonth = $derived(
		Math.max(
			1,
			...((dash.data?.revenue?.by_month ?? []) as { amount: number }[]).map((m) => Number(m.amount))
		)
	);
</script>

<div class="page admin-dashboard">
	<PageHeader title={t('admin.dashboard')} />
	{#if dash.loading && !dash.data}
		<div class="grid" style:--min="170px"><Skeleton h={100} count={8} r="var(--r-md)" /></div>
	{:else if dash.error}
		<ErrorState error={dash.error} onretry={dash.reload} />
	{:else if dash.data}
		{@const d = dash.data}
		<div class="grid admin-kpis" style:--min="170px">
			<StatTile
				label={t('admin.pendingPayments')}
				value={d.payments.pending}
				tone={d.payments.pending ? 'warning' : 'default'}
				href="/admin/payments"
				hint={d.payments.oldest_pending_at ? fmtRelative(d.payments.oldest_pending_at) : undefined}
			/>
			<StatTile
				label={t('admin.activeSubs')}
				value={fmtNumber(d.subscriptions.active)}
				tone="brand"
				href="/admin/subscriptions"
			/>
			<StatTile
				label={t('admin.expiringSoon')}
				value={fmtNumber(d.subscriptions.expiring_30d)}
				tone={d.subscriptions.expiring_30d ? 'warning' : 'default'}
				href="/admin/subscriptions?f=expiring"
			/>
			<StatTile
				label={t('admin.revenueMonth')}
				value={fmtMoney(d.revenue.month)}
				hint="{t('admin.revenueYear')}: {fmtMoney(d.revenue.year)} · {t(
					'admin.previousMonthRevenue'
				)}: {fmtMoney(d.revenue.previous_month)} · {t('admin.monthlyGrowth')}: {d.revenue
					.growth_percent === null
					? '—'
					: `${d.revenue.growth_percent > 0 ? '+' : ''}${d.revenue.growth_percent}%`}"
			/>
			<StatTile
				label={t('admin.lateStudents')}
				value={fmtNumber(d.late_students)}
				tone={d.late_students ? 'danger' : 'default'}
				href="/admin/late"
			/>
			<StatTile
				label={t('admin.videos')}
				value={fmtNumber(d.content.videos)}
				hint="{hours(d.content.video_seconds)} {t('common.hours')}"
			/>
			<StatTile label={t('admin.completionRate')} value="{d.content.completion_rate ?? 0}%" />
			<StatTile
				label={t('admin.users')}
				value={fmtNumber(d.users.students)}
				hint="{d.users.teachers} {t('admin.teachers')}"
				href="/admin/users"
			/>
			<StatTile
				label={t('admin.openReports')}
				value={d.open_reports}
				tone={d.open_reports ? 'danger' : 'default'}
				href="/admin/chats"
			/>
			<StatTile
				label={t('admin.chatRequests')}
				value={d.pending_chat_requests}
				tone={d.pending_chat_requests ? 'warning' : 'default'}
				href="/admin/chats"
			/>
		</div>

		<div class="cols admin-lists">
			<Card pad="none">
				<div class="panel-heading row">
					<h2 class="spacer">{t('admin.recentUsers')}</h2>
					<a href="/admin/users" class="footnote">{t('common.seeAll')}</a>
				</div>
				{#each d.recent_users as user (user.id)}
					<ListRow
						href="/admin/users/{user.id}"
						title={user.full_name}
						subtitle="{user.role === 'teacher'
							? t('admin.roleTeacher')
							: user.role === 'admin'
								? t('admin.roleAdmin')
								: t('admin.roleStudent')} · {fmtRelative(user.created_at)}"
					>
						{#snippet leading()}<Users size={18} />{/snippet}
					</ListRow>
				{:else}
					<p class="muted footnote panel-empty">{t('common.empty')}</p>
				{/each}
			</Card>
			<Card pad="none">
				<div class="panel-heading row">
					<h2 class="spacer">{t('admin.pendingPayments')}</h2>
					<a href="/admin/payments" class="footnote">{t('common.seeAll')}</a>
				</div>
				{#each d.pending_payments as payment (payment.id)}
					<ListRow
						href="/admin/payments"
						title={payment.full_name ?? t('admin.roleStudent')}
						subtitle="{fmtMoney(payment.amount_dzd)} · {fmtRelative(payment.created_at)}"
					>
						{#snippet leading()}<CreditCard size={18} />{/snippet}
					</ListRow>
				{:else}
					<p class="muted footnote panel-empty">{t('common.empty')}</p>
				{/each}
			</Card>
		</div>

		<div class="cols admin-charts">
			<Card pad="lg">
				<h3>{t('admin.incomeByMonth')}</h3>
				<div class="bars" role="img" aria-label={t('admin.incomeByMonth')}>
					{#each d.revenue.by_month as m (m.month)}
						<div class="bar-col" title="{m.month}: {fmtMoney(m.amount)}">
							<span class="bar" style:block-size="{(Number(m.amount) / maxMonth) * 100}%"></span>
							<span class="caption num">{m.month.slice(5)}</span>
						</div>
					{:else}
						<p class="muted footnote">{t('common.empty')}</p>
					{/each}
				</div>
			</Card>
			<Card pad="lg">
				<h3>{t('admin.liveHoursByTeacher')}</h3>
				{#each d.live_hours_by_teacher as r (r.teacher_id)}
					<div class="row kv">
						<span class="spacer">{r.teacher_name}</span><span class="num">
							{r.hours}
							{t('common.hours')} · {r.lives}
						</span>
					</div>
				{:else}<p class="muted footnote">{t('common.empty')}</p>{/each}
				<h3 class="mt">{t('admin.gradingByTeacher')}</h3>
				{#each d.grading_speed_by_teacher as r (r.teacher_id)}
					<div class="row kv">
						<a class="spacer" href="/admin/teachers/stats?teacher={r.teacher_id}">
							{r.teacher_name}
						</a><span class="num">
							{r.hours_avg ?? '—'}
							{t('common.hours')} · {r.pending}
							{t('teacher.queue')}
						</span>
					</div>
				{:else}<p class="muted footnote">{t('common.empty')}</p>{/each}
			</Card>
		</div>

		<section class="stack">
			<h2>{t('teacher.topLessons')}</h2>
			<Card pad="none">
				{#each d.top_lessons as l (l.id)}
					<a class="row line" href="/lessons/{l.id}">
						<LessonIcon type={l.type} /><span class="spacer">
							{l.title}<span class="footnote muted"> · {l.subject_name}</span>
						</span><span class="footnote num muted">
							{hours(l.watch_seconds)}
							{t('common.hours')} · {l.viewers} · {l.completion_rate ?? 0}%
						</span>
					</a>
				{:else}<p class="muted footnote pad">{t('common.empty')}</p>{/each}
			</Card>
		</section>

		<Card pad="none">
			<ListRow href="/admin/payments" title={t('admin.payments')}>
				{#snippet leading()}<CreditCard size={20} />{/snippet}
			</ListRow>
			<ListRow href="/admin/subscriptions" title={t('admin.subscriptions')}>
				{#snippet leading()}<BadgeCheck size={20} />{/snippet}
			</ListRow>
			<ListRow href="/admin/users" title={t('admin.users')}>
				{#snippet leading()}<Users size={20} />{/snippet}
			</ListRow>
			<ListRow href="/admin/subjects" title={t('admin.subjects')}>
				{#snippet leading()}<BookOpen size={20} />{/snippet}
			</ListRow>
			<ListRow href="/admin/teachers" title={t('admin.teachers')}>
				{#snippet leading()}<GraduationCap size={20} />{/snippet}
			</ListRow>
			<ListRow href="/admin/chats" title={t('admin.chats')}>
				{#snippet leading()}<MessageCircle size={20} />{/snippet}
			</ListRow>
			<ListRow href="/admin/late" title={t('admin.late')}>
				{#snippet leading()}<CircleAlert size={20} />{/snippet}
			</ListRow>
			<ListRow href="/admin/broadcast" title={t('admin.broadcast')}>
				{#snippet leading()}<Megaphone size={20} />{/snippet}
			</ListRow>
			<ListRow href="/admin/bank" title={t('admin.bank')}>
				{#snippet leading()}<Library size={20} />{/snippet}
			</ListRow>
			<ListRow href="/admin/games" title={t('admin.games')}>
				{#snippet leading()}<Gamepad2 size={20} />{/snippet}
			</ListRow>
			<ListRow href="/admin/ai" title={t('admin.ai')}>
				{#snippet leading()}<Bot size={20} />{/snippet}
			</ListRow>
			<ListRow href="/admin/releases" title={t('admin.releases')}>
				{#snippet leading()}<Rocket size={20} />{/snippet}
			</ListRow>
			<ListRow href="/admin/audit" title={t('admin.audit')}>
				{#snippet leading()}<ScrollText size={20} />{/snippet}
			</ListRow>
			<ListRow href="/admin/settings" title={t('admin.settings')}>
				{#snippet leading()}<Settings size={20} />{/snippet}
			</ListRow>
		</Card>
	{/if}
</div>

<style>
	.cols {
		display: grid;
		gap: var(--s-4);
	}
	@media (min-width: 900px) {
		.cols {
			grid-template-columns: 1fr 1fr;
		}
	}
	.bars {
		display: flex;
		align-items: flex-end;
		gap: var(--s-2);
		block-size: 160px;
		margin-block-start: var(--s-4);
	}
	.bar-col {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		gap: 4px;
		block-size: 100%;
	}
	.bar {
		inline-size: 100%;
		max-inline-size: 36px;
		min-block-size: 2px;
		border-radius: 6px 6px 0 0;
		background: var(--c-brand);
	}
	.kv {
		padding-block: var(--s-2);
		border-block-end: 1px solid var(--c-border);
	}
	.mt {
		margin-block-start: var(--s-6);
	}
	.panel-heading {
		padding: var(--s-4) var(--s-4) var(--s-2);
	}
	.panel-empty {
		padding: var(--s-4);
	}
	.line {
		padding: var(--s-3) var(--s-4);
		border-block-end: 1px solid var(--c-border);
		color: inherit;
	}
	.line:last-child {
		border-block-end: 0;
	}
	.pad {
		padding: var(--s-4);
	}
	:global(:root[data-role='admin']) .admin-kpis {
		grid-template-columns: repeat(5, minmax(0, 1fr));
	}
	:global(:root[data-role='admin']) .admin-kpis :global(.tile) {
		min-block-size: 106px;
		justify-content: center;
	}
	@media (max-width: 1100px) {
		:global(:root[data-role='admin']) .admin-kpis {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}
	@media (max-width: 680px) {
		:global(:root[data-role='admin']) .admin-kpis {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
</style>

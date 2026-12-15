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
		BadgeCheck,
		ChartColumn,
		Clock,
		Coins,
		Wallet
	} from '@lucide/svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import StatTile from '#lib/components/ui/StatTile.svelte';
	import ListRow from '#lib/components/ui/ListRow.svelte';
	import Skeleton from '#lib/components/ui/Skeleton.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import SectionHeader from '#lib/components/ui/SectionHeader.svelte';
	import Sparkline from '#lib/components/ui/Sparkline.svelte';
	import LineChart from '#lib/components/ui/LineChart.svelte';
	import LessonIcon from '#lib/components/LessonIcon.svelte';
	import { t, dayKey, fmtDate, fmtMoney, fmtNumber, fmtRelative } from '#lib/i18n/index.svelte.ts';
	import { monthSeries, serverNow } from '#lib/domain/time.ts';
	import { api } from '#lib/services/api.ts';
	import { query } from '#lib/stores/query.svelte.ts';

	const dash = query(() => api.adminDashboard(), { watch: [{ table: 'payments' }], poll: 120_000 });
	const hours = (s: number) => fmtNumber(Math.round((Number(s) / 3600) * 10) / 10);
	/** Change against last month as an arrow and a signed percent; null when there is no basis. */
	const growth = (g: number | null) =>
		g === null ? null : `${g > 0 ? '↑ +' : g < 0 ? '↓ ' : ''}${g}%`;
	/** Monthly income up to this month (server clock, Algiers time): `MM/YY` on the axis, the full
	 * month name for screen readers. Months without approved payments are real zeros. */
	const months = $derived(
		monthSeries(dash.data?.revenue.by_month ?? [], dayKey(new Date(serverNow())).slice(0, 7)).map(
			(m) => ({
				label: `${m.month.slice(5)}/${m.month.slice(2, 4)}`,
				full: fmtDate(`${m.month}-15`, { month: 'long', year: 'numeric' }),
				value: m.value
			})
		)
	);
</script>

{#snippet kpiHead(Icon: typeof Users, label: string, value: string, tint: string, revenue = false)}
	<span class="kpi-label">
		<span class="kpi-ic" style:--tint={tint}><Icon size={18} /></span>{label}
	</span>
	<span class="kpi-value num" class:revenue>{value}</span>
{/snippet}

<div class="page admin-dashboard">
	<PageHeader title={t('admin.dashboard')} subtitle={t('admin.subtitle')} />
	{#if dash.loading && !dash.data}
		<div class="grid" style:--min="170px"><Skeleton h={100} count={8} r="var(--r-md)" /></div>
	{:else if dash.error}
		<ErrorState error={dash.error} onretry={dash.reload} />
	{:else if dash.data}
		{@const d = dash.data}
		{@const g = growth(d.revenue.growth_percent)}
		<!-- KPI cards (design.md §3.8.10). Only income has a monthly series and a growth figure in
		     the data today; sparklines and growth for the other three are data gaps (§3.9.3). -->
		<div class="kpis">
			<Card href="/admin/subscriptions" pad="none">
				<div class="kpi">
					{@render kpiHead(
						CreditCard,
						t('admin.kpiSubs'),
						fmtNumber(d.subscriptions.active),
						'var(--c-brand)'
					)}
				</div>
			</Card>
			<Card
				pad="none"
				style="--card-bg-image: var(--g-revenue-card); --shadow-2: var(--shadow-2-warm)"
			>
				<div class="kpi">
					{@render kpiHead(
						Coins,
						t('admin.kpiRevenue'),
						fmtMoney(d.revenue.month),
						'var(--c-accent)',
						true
					)}
					<div class="kpi-foot">
						<Sparkline values={months.map((m) => m.value)} color="var(--c-chart-2)" />
						{#if g}
							<span class="growth" class:down={(d.revenue.growth_percent ?? 0) < 0}>
								<span class="visually-hidden">{t('admin.monthlyGrowth')}:</span>
								<span class="num" dir="ltr">{g}</span>
							</span>
						{/if}
					</div>
				</div>
			</Card>
			<Card href="/admin/users" pad="none">
				<div class="kpi">
					{@render kpiHead(
						Users,
						t('admin.kpiStudents'),
						fmtNumber(d.users.students),
						'var(--c-chart-1)'
					)}
				</div>
			</Card>
			<Card href="/admin/teachers" pad="none">
				<div class="kpi">
					{@render kpiHead(
						GraduationCap,
						t('admin.kpiTeachers'),
						fmtNumber(d.users.teachers),
						'var(--c-accent-2)'
					)}
				</div>
			</Card>
		</div>

		<div class="cols">
			<!-- Platform chart (design.md §3.8.14): monthly income is the only series with data today. -->
			<Card style="--card-bg-image: var(--g-chart-card); --shadow-2: var(--shadow-2-warm)">
				<div class="stack">
					<SectionHeader icon={ChartColumn} title={t('admin.platformStats')} />
					{#if months.length}
						<p class="legend">
							<span class="dot" aria-hidden="true"></span>{t('admin.revenueSeries')}
						</p>
						<LineChart
							name={t('admin.incomeByMonth')}
							points={months}
							format={(n) => fmtNumber(n)}
							color="var(--c-chart-2)"
						/>
					{:else}
						<p class="muted footnote">{t('common.empty')}</p>
					{/if}
				</div>
			</Card>

			<!-- Pending payments (design.md §3.8.13) -->
			<Card pad="sm" style="--card-bg: var(--c-surface-2); --shadow-2: var(--shadow-2-warm)">
				<div class="stack">
					<SectionHeader
						icon={Clock}
						tone="accent"
						title={t('admin.pendingPayments')}
						href="/admin/payments"
						linkLabel={t('common.seeAll')}
					/>
					{#each d.pending_payments as payment (payment.id)}
						<ListRow
							variant="card"
							href="/admin/payments"
							chevron={false}
							title={payment.full_name ?? t('admin.roleStudent')}
							subtitle={fmtRelative(payment.created_at)}
						>
							{#snippet leading()}<span class="wallet"><Wallet size={18} /></span>{/snippet}
							{#snippet trailing()}<span class="amount num">
									{fmtMoney(payment.amount_dzd)}
								</span>{/snippet}
						</ListRow>
					{:else}
						<p class="muted footnote">{t('common.empty')}</p>
					{/each}
				</div>
			</Card>
		</div>

		<!-- Blocks that are not in the reference keep their order after it (design.md §3.9). -->
		<div class="more-stats">
			<StatTile
				label={t('admin.pendingPayments')}
				value={d.payments.pending}
				tone={d.payments.pending ? 'warning' : 'default'}
				href="/admin/payments"
				hint={d.payments.oldest_pending_at ? fmtRelative(d.payments.oldest_pending_at) : undefined}
			/>
			<StatTile
				label={t('admin.expiringSoon')}
				value={fmtNumber(d.subscriptions.expiring_30d)}
				tone={d.subscriptions.expiring_30d ? 'warning' : 'default'}
				href="/admin/subscriptions?f=expiring"
			/>
			<StatTile
				label={t('admin.revenueYear')}
				value={fmtMoney(d.revenue.year)}
				hint="{t('admin.previousMonthRevenue')}: {fmtMoney(d.revenue.previous_month)}"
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

		<div class="cols">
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
	/* KPI grid: 2 columns on phones, 4 from 900px (design.md §3.8.10) */
	.kpis {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: var(--s-3);
	}
	.kpi {
		display: flex;
		flex-direction: column;
		gap: var(--s-1);
		block-size: 100%;
		min-block-size: 88px;
		padding: var(--s-3);
	}
	.kpi-label {
		display: flex;
		align-items: center;
		gap: var(--s-2);
		font: var(--t-kpi-label);
		color: var(--c-kpi-label);
	}
	.kpi-ic {
		display: inline-grid;
		place-items: center;
		flex: none;
		inline-size: 28px;
		block-size: 28px;
		border-radius: 50%;
		background: color-mix(in srgb, var(--tint) 14%, var(--c-surface));
		color: var(--tint);
	}
	.kpi-value {
		font: var(--t-figure-l);
		color: var(--c-figure);
		overflow-wrap: anywhere;
	}
	/* Gradient figure only in the light admin theme; dark keeps the solid figure colour for contrast. */
	:global(:root[data-role='admin']:not([data-theme='dark'])) .kpi-value.revenue {
		background-image: var(--g-figure-revenue);
		-webkit-background-clip: text;
		background-clip: text;
		-webkit-text-fill-color: transparent;
	}
	.kpi-foot {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: var(--s-2);
		margin-block-start: auto;
	}
	.growth {
		font: var(--t-growth);
		color: var(--c-growth);
	}
	.growth.down {
		color: var(--c-danger);
	}
	.legend {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
		font: var(--t-caption);
		color: var(--c-legend);
	}
	.legend .dot {
		inline-size: 8px;
		block-size: 8px;
		border-radius: 50%;
		background: var(--c-chart-2);
	}
	.wallet {
		display: grid;
		place-items: center;
		inline-size: 32px;
		block-size: 32px;
		border-radius: var(--r-sm);
		background: var(--c-surface-3);
		color: var(--c-brand-strong);
	}
	.amount {
		font: var(--t-label);
		color: var(--c-amount);
		white-space: nowrap;
	}
	.more-stats {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(160px, 100%), 1fr));
		gap: var(--s-3);
	}
	.cols {
		display: grid;
		gap: var(--s-4);
	}
	@media (min-width: 900px) {
		.kpis {
			grid-template-columns: repeat(4, minmax(0, 1fr));
		}
		.cols {
			grid-template-columns: 1fr 1fr;
			align-items: start;
		}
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
</style>

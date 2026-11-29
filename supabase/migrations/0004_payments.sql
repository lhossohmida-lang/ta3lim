-- 0004_payments.sql — manual payments (receipt upload), annual subscriptions.

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  payment_id uuid unique,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  source text not null default 'payment' check (source in ('payment', 'manual', 'gift')),
  note text not null default '' check (char_length(note) <= 500),
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  cancelled_at timestamptz,
  reminded jsonb not null default '{}',
  check (ends_at > starts_at)
);
create index subscriptions_user_idx on public.subscriptions (user_id, ends_at desc);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete set null,
  payer_name text not null default '' check (char_length(payer_name) <= 120),
  amount_dzd int not null check (amount_dzd > 0 and amount_dzd < 1000000),
  receipt_path text not null check (char_length(receipt_path) <= 500),
  receipt_sha256 text not null unique check (receipt_sha256 ~ '^[0-9a-f]{64}$'),
  transaction_ref text check (transaction_ref is null or char_length(transaction_ref) between 3 and 80),
  status public.payment_status not null default 'pending',
  reject_reason text check (reject_reason is null or char_length(reject_reason) <= 500),
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  subscription_id uuid references public.subscriptions (id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index payments_txref_unique on public.payments (lower(btrim(transaction_ref))) where transaction_ref is not null;
create unique index payments_one_pending on public.payments (user_id) where status = 'pending';
create index payments_status_idx on public.payments (status, created_at desc);

alter table public.subscriptions add constraint subscriptions_payment_fk
  foreign key (payment_id) references public.payments (id) on delete set null;

-- Real implementation (0001 had a placeholder).
create or replace function private.has_active_subscription(p_uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(p_uid is not null and exists (
    select 1 from public.subscriptions s
    where s.user_id = p_uid and s.cancelled_at is null and now() >= s.starts_at and now() < s.ends_at), false);
$$;

alter table public.subscriptions enable row level security;
alter table public.payments enable row level security;

create policy subscriptions_select on public.subscriptions for select to authenticated
  using (user_id = auth.uid() or private.is_admin());
create policy payments_select on public.payments for select to authenticated
  using (user_id = auth.uid() or private.is_admin());

create or replace function public.payment_submit(p_amount int, p_receipt_path text, p_receipt_sha256 text, p_transaction_ref text, p_payer_name text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_signed_in();
  v_price jsonb := private.setting('subscription_price_dzd');
  v_row public.payments;
begin
  if v_price is null or jsonb_typeof(v_price) <> 'number' then
    raise exception 'PAYMENTS_NOT_CONFIGURED' using errcode = '55000';
  end if;
  if private.setting_bool('require_phone_for_payment', false)
     and not exists (select 1 from public.profiles where id = v_uid and phone_verified_at is not null) then
    raise exception 'PHONE_VERIFICATION_REQUIRED' using errcode = '42501';
  end if;
  if split_part(coalesce(p_receipt_path, ''), '/', 1) <> v_uid::text then
    raise exception 'INVALID_RECEIPT_PATH' using errcode = '22023';
  end if;
  if exists (select 1 from public.payments where receipt_sha256 = lower(p_receipt_sha256)) then
    raise exception 'DUPLICATE_RECEIPT' using errcode = '23505';
  end if;
  if nullif(btrim(p_transaction_ref), '') is not null
     and exists (select 1 from public.payments where lower(btrim(transaction_ref)) = lower(btrim(p_transaction_ref))) then
    raise exception 'DUPLICATE_TRANSACTION' using errcode = '23505';
  end if;
  if exists (select 1 from public.payments where user_id = v_uid and status = 'pending') then
    raise exception 'PAYMENT_ALREADY_PENDING' using errcode = '23505';
  end if;

  insert into public.payments (user_id, payer_name, amount_dzd, receipt_path, receipt_sha256, transaction_ref)
  values (v_uid, left(coalesce(p_payer_name, ''), 120), p_amount, p_receipt_path, lower(p_receipt_sha256),
          nullif(btrim(p_transaction_ref), ''))
  returning * into v_row;

  perform private.notify_admins('payment', 'دفعة جديدة بانتظار المراجعة',
    coalesce(nullif(v_row.payer_name, ''), private.user_display_name(v_uid)) || ' — ' || p_amount || ' دج',
    jsonb_build_object('payment_id', v_row.id, 'route', '/admin/payments'));
  return jsonb_build_object('ok', true, 'payment', to_jsonb(v_row));
end $$;

-- New subscription starts when the current one ends (renewal never loses days).
create or replace function private.grant_subscription(p_user uuid, p_days int, p_source text, p_payment uuid, p_note text)
returns public.subscriptions language plpgsql security definer set search_path = '' as $$
declare v_start timestamptz; v_row public.subscriptions;
begin
  select greatest(now(), coalesce(max(ends_at), now())) into v_start
  from public.subscriptions where user_id = p_user and cancelled_at is null and ends_at > now();
  insert into public.subscriptions (user_id, payment_id, starts_at, ends_at, source, note)
  values (p_user, p_payment, v_start, v_start + make_interval(days => p_days), p_source, coalesce(p_note, ''))
  returning * into v_row;
  return v_row;
end $$;

create or replace function public.payment_review(p_payment uuid, p_approve boolean, p_reason text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_pay public.payments; v_sub public.subscriptions;
begin
  perform private.require_admin();
  select * into v_pay from public.payments where id = p_payment for update;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if v_pay.status <> 'pending' then raise exception 'ALREADY_REVIEWED' using errcode = '55000'; end if;
  if not p_approve and nullif(btrim(p_reason), '') is null then raise exception 'REASON_REQUIRED' using errcode = '22023'; end if;

  if p_approve then
    v_sub := private.grant_subscription(v_pay.user_id, private.setting_int('subscription_days', 365), 'payment', v_pay.id, null);
    update public.payments set status = 'approved', reviewed_by = auth.uid(), reviewed_at = now(), subscription_id = v_sub.id
    where id = p_payment;
    perform private.notify(v_pay.user_id, 'payment', 'تم تفعيل اشتراكك',
      'اشتراكك صالح حتى ' || to_char(v_sub.ends_at at time zone 'Africa/Algiers', 'YYYY-MM-DD'),
      jsonb_build_object('route', '/subscription'));
  else
    update public.payments set status = 'rejected', reviewed_by = auth.uid(), reviewed_at = now(), reject_reason = left(p_reason, 500)
    where id = p_payment;
    perform private.notify(v_pay.user_id, 'payment', 'تم رفض وصل الدفع', left(p_reason, 500), jsonb_build_object('route', '/subscription'));
  end if;
  perform private.audit(case when p_approve then 'payment.approve' else 'payment.reject' end, 'payments', p_payment::text,
    jsonb_build_object('reason', p_reason, 'amount', v_pay.amount_dzd));
  return jsonb_build_object('ok', true, 'subscription', case when p_approve then to_jsonb(v_sub) end);
end $$;

create or replace function public.subscription_grant(p_user uuid, p_days int, p_source text, p_note text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_sub public.subscriptions;
begin
  perform private.require_admin();
  if p_days < 1 or p_days > 1000 or p_source not in ('manual', 'gift') then raise exception 'INVALID_INPUT' using errcode = '22023'; end if;
  v_sub := private.grant_subscription(p_user, p_days, p_source, null, p_note);
  perform private.notify(p_user, 'payment', 'تم تفعيل اشتراكك',
    'اشتراكك صالح حتى ' || to_char(v_sub.ends_at at time zone 'Africa/Algiers', 'YYYY-MM-DD'), jsonb_build_object('route', '/subscription'));
  perform private.audit('subscription.grant', 'subscriptions', v_sub.id::text, jsonb_build_object('user_id', p_user, 'days', p_days));
  return jsonb_build_object('ok', true, 'subscription', to_jsonb(v_sub));
end $$;

create or replace function public.subscription_cancel(p_subscription uuid, p_note text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  update public.subscriptions set cancelled_at = now(), note = left(coalesce(p_note, note), 500) where id = p_subscription;
  perform private.audit('subscription.cancel', 'subscriptions', p_subscription::text, jsonb_build_object('note', p_note));
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.my_subscription() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := private.require_signed_in();
begin
  return jsonb_build_object(
    'active', private.has_active_subscription(v_uid),
    'current', (select to_jsonb(s) from public.subscriptions s
                where s.user_id = v_uid and s.cancelled_at is null and now() >= s.starts_at and now() < s.ends_at
                order by s.ends_at desc limit 1),
    'ends_at', (select max(s.ends_at) from public.subscriptions s where s.user_id = v_uid and s.cancelled_at is null),
    'price_dzd', private.setting('subscription_price_dzd'),
    'days', private.setting_int('subscription_days', 365),
    'payment_info', private.setting('payment_info'),
    'require_phone', private.setting_bool('require_phone_for_payment', false),
    'payments', coalesce((select jsonb_agg(to_jsonb(p) order by p.created_at desc) from public.payments p where p.user_id = v_uid), '[]'),
    'server_now', now());
end $$;

create or replace function public.admin_payments(p_status text default 'pending', p_limit int default 100, p_offset int default 0)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return coalesce((select jsonb_agg(x) from (
    select p.*, pr.full_name as user_name, pr.phone as user_phone,
           private.has_active_subscription(p.user_id) as user_subscribed
    from public.payments p left join public.profiles pr on pr.id = p.user_id
    where p_status is null or p.status::text = p_status
    order by p.created_at desc limit least(p_limit, 500) offset greatest(p_offset, 0)) x), '[]');
end $$;

create or replace function public.admin_subscriptions(p_filter text default 'active') returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return coalesce((select jsonb_agg(x order by x.ends_at) from (
    select s.*, pr.full_name as user_name, pr.phone as user_phone
    from public.subscriptions s join public.profiles pr on pr.id = s.user_id
    where case p_filter
      when 'active' then s.cancelled_at is null and now() between s.starts_at and s.ends_at
      when 'expiring' then s.cancelled_at is null and s.ends_at between now() and now() + interval '30 days'
      when 'expired' then s.ends_at < now() and not private.has_active_subscription(s.user_id)
      else true end
    limit 1000) x), '[]');
end $$;

grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant select on all tables in schema public to anon;
grant usage, select on all sequences in schema public to authenticated, service_role;
grant execute on all functions in schema private to anon, authenticated, service_role;
grant execute on all functions in schema public to anon, authenticated, service_role;

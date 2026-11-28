-- SHRAMIK — Supabase schema
-- ---------------------------------------------------------------------------
-- Run this file once in the Supabase SQL editor
-- (Dashboard → SQL Editor → New query → paste → Run). It is idempotent: running
-- it again is safe.
--
-- Design
-- ------
-- Every application record already has a stable text id (BKG-2026-001,
-- REQ-2026-0001, chc_xxx, mch_xxx) and a rich, nested TypeScript shape. Postgres
-- keeps the id and the tenant column as real columns (so RLS, indexes and joins
-- work) and stores the record body as `jsonb` in `data`. That means one mapper,
-- no column drift between TS and SQL, and a new optional field on a TypeScript
-- interface needs no migration.
--
-- Tenancy
-- -------
-- A workspace is a `centres` row. `memberships` links auth.users to a centre.
-- Every operational table carries `chc_id` and is protected by `is_member()`.
-- The one cross-tenant table is `requests` (a farmer's requirement): providers
-- read it, nobody writes it directly — farmers create requests through the
-- SECURITY DEFINER RPC below, so the anonymous farmer flow needs no account.
-- ---------------------------------------------------------------------------

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Identity
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  name       text not null default '',
  email      text not null default '',
  data       jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.centres (
  id         text primary key,
  data       jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.memberships (
  id         text primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  chc_id     text not null references public.centres (id) on delete cascade,
  role       text not null default 'owner' check (role in ('owner', 'manager', 'operator')),
  data       jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (user_id, chc_id)
);

create index if not exists memberships_user_idx on public.memberships (user_id);
create index if not exists memberships_chc_idx on public.memberships (chc_id);

-- Every RLS policy funnels through this. SECURITY DEFINER avoids the recursive
-- policy evaluation that a policy reading memberships would otherwise trigger.
create or replace function public.is_member(target text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.memberships m
    where m.chc_id = target and m.user_id = auth.uid()
  );
$$;

-- ---------------------------------------------------------------------------
-- Tenant tables
-- ---------------------------------------------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array[
    'customers', 'machinery', 'operators', 'bookings', 'dispatches',
    'return_records', 'maintenance', 'activity', 'notifications',
    'ai_logs', 'vendors', 'quotes', 'reviews'
  ]
  loop
    execute format(
      'create table if not exists public.%I (
         id text primary key,
         chc_id text not null references public.centres (id) on delete cascade,
         data jsonb not null default ''{}''::jsonb,
         updated_at timestamptz not null default now()
       )', t);
    execute format('create index if not exists %I on public.%I (chc_id)', t || '_chc_idx', t);
  end loop;
end $$;

create index if not exists quotes_request_idx on public.quotes ((data ->> 'requestId'));-- The farmer RPCs look a quote up by the request it answers. It is derived from
-- the record itself, so the sync layer keeps writing only (id, chc_id, data).
alter table public.quotes
  add column if not exists request_id text
  generated always as ((data ->> 'requestId')) stored;

create index if not exists quotes_request_id_idx on public.quotes (request_id);
create index if not exists reviews_booking_idx on public.reviews ((data ->> 'bookingId'));

-- A signed-in user who owns a provider profile — i.e. someone allowed to see
-- farmer requests. Declared after `vendors` exists: PostgreSQL validates the
-- body of a SQL function when it is created.
create or replace function public.is_provider()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.vendors v
    join public.memberships m on m.chc_id = v.chc_id
    where m.user_id = auth.uid()
  );
$$;

-- ---------------------------------------------------------------------------
-- Farmer requests (cross-tenant, written only by the RPCs below)
-- ---------------------------------------------------------------------------

create table if not exists public.requests (
  id           text primary key,
  category_id  text not null,
  district     text not null,
  status       text not null default 'submitted',
  data         jsonb not null default '{}'::jsonb,
  access_token uuid not null default gen_random_uuid(),
  created_at   timestamptz not null default now()
);

create index if not exists requests_status_idx on public.requests (status);
create index if not exists requests_district_idx on public.requests (district);

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.profiles     enable row level security;
alter table public.centres      enable row level security;
alter table public.memberships  enable row level security;
alter table public.requests     enable row level security;

drop policy if exists profiles_self on public.profiles;
create policy profiles_self on public.profiles
  for all using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists centres_member_read on public.centres;
create policy centres_member_read on public.centres
  for select using (public.is_member(id));

drop policy if exists centres_member_update on public.centres;
create policy centres_member_update on public.centres
  for update using (public.is_member(id)) with check (public.is_member(id));

drop policy if exists centres_insert_authenticated on public.centres;
create policy centres_insert_authenticated on public.centres
  for insert to authenticated with check (true);

drop policy if exists centres_member_delete on public.centres;
create policy centres_member_delete on public.centres
  for delete using (public.is_member(id));

drop policy if exists memberships_self_read on public.memberships;
create policy memberships_self_read on public.memberships
  for select using (user_id = auth.uid() or public.is_member(chc_id));

drop policy if exists memberships_self_insert on public.memberships;
create policy memberships_self_insert on public.memberships
  for insert to authenticated with check (user_id = auth.uid() or public.is_member(chc_id));

drop policy if exists memberships_self_update on public.memberships;
create policy memberships_self_update on public.memberships
  for update using (public.is_member(chc_id)) with check (public.is_member(chc_id));

-- Tenant tables: enable RLS and add one membership policy each. Without the
-- `enable row level security` (a policy alone does nothing), every row would be
-- readable with the public anon key.
do $$
declare
  t text;
begin
  foreach t in array array[
    'customers', 'machinery', 'operators', 'bookings', 'dispatches',
    'return_records', 'maintenance', 'activity', 'notifications',
    'ai_logs', 'vendors', 'quotes', 'reviews'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_member', t);
    execute format(
      'create policy %I on public.%I for all
         using (public.is_member(chc_id))
         with check (public.is_member(chc_id))', t || '_member', t);
  end loop;
end $$;

-- Providers may read farm requirements; they never write them here.
drop policy if exists requests_provider_read on public.requests;
create policy requests_provider_read on public.requests
  for select to authenticated using (public.is_provider());

-- Column privileges: the farmer's access token must never reach a provider.
revoke select on public.requests from anon, authenticated;
grant select (id, category_id, district, status, data, created_at)
  on public.requests to authenticated;

-- ---------------------------------------------------------------------------
-- RPC: farmer submits a requirement (no account needed)
-- ---------------------------------------------------------------------------

create or replace function public.submit_service_request(
  p_category text,
  p_acres    numeric,
  p_district text,
  p_village  text,
  p_name     text,
  p_mobile   text,
  p_date     date
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_year    text := to_char(now(), 'YYYY');
  v_id      text;
  v_token   uuid := gen_random_uuid();
  v_seq     int;
  v_attempt int := 0;
begin
  if p_category is null or length(trim(p_category)) = 0 then
    raise exception 'work category is required';
  end if;
  if p_acres is null or p_acres <= 0 then
    raise exception 'field size must be greater than zero';
  end if;
  if p_district is null or length(trim(p_district)) = 0 then
    raise exception 'district is required';
  end if;
  if coalesce(p_mobile, '') !~ '^[6-9][0-9]{9}$' then
    raise exception 'a valid 10 digit mobile number is required';
  end if;

  loop
    v_attempt := v_attempt + 1;
    select coalesce(max(nullif(split_part(id, '-', 3), '')::int), 0) + 1
      into v_seq
      from public.requests
     where id like 'REQ-' || v_year || '-%';
    v_id := 'REQ-' || v_year || '-' || lpad(v_seq::text, 4, '0');
    begin
      insert into public.requests (id, category_id, district, status, data, access_token)
      values (
        v_id,
        p_category,
        p_district,
        'submitted',
        jsonb_build_object(
          'id', v_id,
          'categoryId', p_category,
          'acres', p_acres,
          'district', p_district,
          'village', coalesce(p_village, ''),
          'farmerName', coalesce(nullif(trim(p_name), ''), 'किसान'),
          'mobile', p_mobile,
          'requiredDate', to_char(p_date, 'YYYY-MM-DD'),
          'status', 'submitted',
          'createdAt', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
        ),
        v_token
      );
      exit;
    exception when unique_violation then
      if v_attempt >= 5 then raise; end if;
    end;
  end loop;

  return jsonb_build_object('id', v_id, 'accessToken', v_token);
end $$;

revoke all on function public.submit_service_request(text, numeric, text, text, text, text, date) from public;
grant execute on function public.submit_service_request(text, numeric, text, text, text, text, date)
  to anon, authenticated;

-- ---------------------------------------------------------------------------
-- RPC: farmer reads the quotes for their request (token = the only credential)
-- ---------------------------------------------------------------------------

create or replace function public.service_request_bundle(p_request text, p_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.requests;
begin
  select * into r from public.requests where id = p_request and access_token = p_token;
  if not found then
    return null;
  end if;

  return jsonb_build_object(
    'request', r.data,
    'quotes', coalesce((
      select jsonb_agg(q.data order by (q.data ->> 'total')::numeric)
      from public.quotes q
      where q.request_id = r.id and q.data ->> 'status' = 'sent'
    ), '[]'::jsonb),
    'centres', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id) || c.data)
      from public.centres c
      where c.id in (select q.chc_id from public.quotes q where q.request_id = r.id)
    ), '[]'::jsonb),
    'vendors', coalesce((
      select jsonb_agg(v.data)
      from public.vendors v
      where v.chc_id in (select q.chc_id from public.quotes q where q.request_id = r.id)
    ), '[]'::jsonb),
    'machinery', coalesce((
      select jsonb_agg(m.data)
      from public.machinery m
      where m.id in (
        select q.data ->> 'machineryId' from public.quotes q where q.request_id = r.id
      )
    ), '[]'::jsonb),
    'operators', coalesce((
      select jsonb_agg(o.data)
      from public.operators o
      where o.id in (
        select q.data ->> 'operatorId'
        from public.quotes q
        where q.request_id = r.id and q.data ? 'operatorId'
      )
    ), '[]'::jsonb),
    'reviews', coalesce((
      select jsonb_agg(rv.data)
      from public.reviews rv
      where rv.chc_id in (select q.chc_id from public.quotes q where q.request_id = r.id)
    ), '[]'::jsonb)
  );
end $$;

revoke all on function public.service_request_bundle(text, uuid) from public;
grant execute on function public.service_request_bundle(text, uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- RPC: farmer approves one quote → the vendor gets a normal, locked booking
-- ---------------------------------------------------------------------------

create or replace function public.approve_service_quote(
  p_request text,
  p_token   uuid,
  p_quote   text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r          public.requests;
  q          public.quotes;
  v_machine  jsonb;
  v_year     text := to_char(now(), 'YYYY');
  v_seq      int;
  v_attempt  int := 0;
  v_booking  text;
  v_customer text;
  v_nid      text;
  v_aid      text;
  v_acres    numeric;
  v_total    numeric;
  v_now      text := to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
begin
  select * into r from public.requests
   where id = p_request and access_token = p_token
   for update;
  if not found then
    return jsonb_build_object('error', 'request not found');
  end if;
  if (r.data ->> 'status') not in ('submitted', 'quoted') then
    return jsonb_build_object('error', 'this request is already closed');
  end if;

  select * into q from public.quotes where id = p_quote and request_id = r.id;
  if not found then
    return jsonb_build_object('error', 'quote not found');
  end if;
  if (q.data ->> 'status') <> 'sent' then
    return jsonb_build_object('error', 'this quote is no longer open');
  end if;

  select data into v_machine from public.machinery where id = (q.data ->> 'machineryId');
  if v_machine is null then
    return jsonb_build_object('error', 'the quoted machine no longer exists');
  end if;
  if coalesce((v_machine ->> 'operatorIncluded')::boolean, false) = false
     and (q.data ->> 'operatorId') is null then
    return jsonb_build_object('error', 'the vendor has not assigned an operator yet');
  end if;

  v_total := (q.data ->> 'total')::numeric;
  v_acres := (q.data ->> 'acres')::numeric;

  loop
    v_attempt := v_attempt + 1;
    select coalesce(max(nullif(split_part(id, '-', 3), '')::int), 0) + 1
      into v_seq
      from public.bookings
     where chc_id = q.chc_id and id like 'BKG-' || v_year || '-%';
    v_booking := 'BKG-' || v_year || '-' || lpad(v_seq::text, 3, '0');

    begin
      select id into v_customer
        from public.customers
       where chc_id = q.chc_id and (data ->> 'mobile') = (r.data ->> 'mobile')
       limit 1;

      if v_customer is null then
        v_customer := 'cus_' || replace(gen_random_uuid()::text, '-', '');
        insert into public.customers (id, chc_id, data)
        values (v_customer, q.chc_id, jsonb_build_object(
          'id', v_customer,
          'chcId', q.chc_id,
          'name', r.data ->> 'farmerName',
          'mobile', r.data ->> 'mobile',
          'village', coalesce(r.data ->> 'village', ''),
          'createdAt', v_now
        ));
      end if;

      insert into public.bookings (id, chc_id, data)
      values (v_booking, q.chc_id, jsonb_build_object(
        'id', v_booking,
        'chcId', q.chc_id,
        'customerId', v_customer,
        'farmerName', r.data ->> 'farmerName',
        'mobile', r.data ->> 'mobile',
        'village', coalesce(r.data ->> 'village', ''),
        'categoryId', r.data ->> 'categoryId',
        'machineryId', q.data ->> 'machineryId',
        'landArea', v_acres,
        'requiredDate', r.data ->> 'requiredDate',
        'startTime', '08:00',
        'durationHours', greatest(2, round(v_acres * 1.5)),
        'needsOperator', not coalesce((v_machine ->> 'operatorIncluded')::boolean, false),
        'needsTractor', (r.data ->> 'categoryId') = 'tractor',
        'notes', 'SHRAMIK ' || r.id || ' · quote ' || q.id || ' locked at ₹' || round(v_total),
        'source', 'other',
        'status', 'confirmed',
        'operatorId', q.data -> 'operatorId',
        'rentalAmount', v_total,
        'paymentStatus', 'unpaid',
        'provisional', false,
        'createdAt', v_now,
        'updatedAt', v_now,
        'timeline', jsonb_build_array(
          jsonb_build_object(
            'status', 'new',
            'at', v_now,
            'by', r.data ->> 'farmerName',
            'note', 'Request ' || r.id || ' received through SHRAMIK'
          ),
          jsonb_build_object(
            'status', 'confirmed',
            'at', v_now,
            'by', 'SHRAMIK',
            'note', 'Quote ' || q.id || ' approved by farmer · ₹' || round(v_total) || ' locked'
          )
        )
      ));
      exit;
    exception when unique_violation then
      if v_attempt >= 5 then raise; end if;
    end;
  end loop;

  update public.quotes
     set data = jsonb_set(data, '{status}', '"approved"')
   where id = q.id;

  update public.quotes
     set data = jsonb_set(data, '{status}', '"declined"')
   where request_id = r.id
     and id <> q.id
     and (data ->> 'status') = 'sent';

  update public.requests
     set status = 'approved',
         data = jsonb_set(
                  jsonb_set(data, '{status}', '"approved"'),
                  '{bookingId}', to_jsonb(v_booking)
                )
   where id = r.id;

  v_nid := 'ntf_' || replace(gen_random_uuid()::text, '-', '');
  insert into public.notifications (id, chc_id, data)
  values (v_nid, q.chc_id, jsonb_build_object(
    'id', v_nid,
    'chcId', q.chc_id,
    'at', v_now,
    'title', 'Booking ' || v_booking || ' locked',
    'body', (r.data ->> 'farmerName') || ' approved quote ' || q.id
            || ' · ₹' || round(v_total),
    'read', false,
    'kind', 'success'
  ));

  v_aid := 'act_' || replace(gen_random_uuid()::text, '-', '');
  insert into public.activity (id, chc_id, data)
  values (v_aid, q.chc_id, jsonb_build_object(
    'id', v_aid,
    'chcId', q.chc_id,
    'at', v_now,
    'actor', 'SHRAMIK',
    'action', 'Booking ' || v_booking || ' created from quote ' || q.id,
    'entity', 'booking',
    'entityId', v_booking
  ));

  return jsonb_build_object('bookingId', v_booking, 'quoteId', q.id, 'total', v_total);
end $$;

revoke all on function public.approve_service_quote(text, uuid, text) from public;
grant execute on function public.approve_service_quote(text, uuid, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Notes
-- ---------------------------------------------------------------------------
-- 1. Prices are never stored in `requests`: money exists only on a quote, and a
--    quote is arithmetic over the vendor's own rate card (src/services/marketplace.ts).
-- 2. `approve_service_quote` re-checks the quote server-side, so a tampered
--    browser cannot lock a price the vendor never offered.
-- 3. Double-booking prevention still lives in the application's scheduler
--    (src/services/scheduling.ts); add a btree_gist EXCLUDE constraint if you
--    later need it enforced in the database.
-- 4. Photographs: point `machinery.data.photoUrl` at a Storage object in a
--    private bucket, or at an https URL. No bucket is created by this file.


-- ---------------------------------------------------------------------------
-- RPC: machines a farmer may browse before any quote exists
-- ---------------------------------------------------------------------------
-- Public fields only (no registration number, owner name or hour meter). A
-- machine is returned only when the vendor put a rate on it, it is not
-- withdrawn/under maintenance, and the declared service area covers the
-- farmer's district. Re-run this file after updating; it is idempotent.

create or replace function public.public_machine_listings(p_district text, p_categories text[])
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with area as (
    select
      m.id as machine_id,
      case
        when jsonb_typeof(m.data -> 'serviceDistricts') = 'array'
             and jsonb_array_length(m.data -> 'serviceDistricts') > 0
          then m.data -> 'serviceDistricts'
        when jsonb_typeof(v.data -> 'serviceDistricts') = 'array'
             and jsonb_array_length(v.data -> 'serviceDistricts') > 0
          then v.data -> 'serviceDistricts'
        else jsonb_build_array(coalesce(v.data ->> 'district', c.data ->> 'district', ''))
      end as districts
    from public.machinery m
    join public.centres c on c.id = m.chc_id
    left join public.vendors v on v.chc_id = m.chc_id
  )
  select coalesce(jsonb_agg(item), '[]'::jsonb) from (
    select jsonb_build_object(
      'id', m.id,
      'chcId', m.chc_id,
      'name', m.data ->> 'name',
      'categoryId', m.data ->> 'categoryId',
      'brand', m.data ->> 'brand',
      'model', m.data ->> 'model',
      'photoUrl', m.data ->> 'photoUrl',
      'ratePerAcre', (m.data ->> 'ratePerAcre')::numeric,
      'operatorIncluded', coalesce((m.data ->> 'operatorIncluded')::boolean, false),
      'fuelIncluded', coalesce((m.data ->> 'fuelIncluded')::boolean, false),
      'transportAvailable', coalesce((m.data ->> 'transportAvailable')::boolean, false),
      'centreName', c.data ->> 'name',
      'village', coalesce(v.data ->> 'village', ''),
      'district', coalesce(v.data ->> 'district', c.data ->> 'district', '')
    ) as item
    from public.machinery m
    join public.centres c on c.id = m.chc_id
    left join public.vendors v on v.chc_id = m.chc_id
    join area a on a.machine_id = m.id
    where coalesce((m.data ->> 'ratePerAcre')::numeric, 0) > 0
      and coalesce(m.data ->> 'status', '') not in ('inactive', 'maintenance')
      and coalesce(v.data ->> 'verification', 'pending') in ('verified', 'pending')
      and btrim(coalesce(p_district, '')) <> ''
      and (p_categories is null
           or coalesce(array_length(p_categories, 1), 0) = 0
           or (m.data ->> 'categoryId') = any (p_categories))
      and exists (
        select 1 from jsonb_array_elements_text(a.districts) d
        where btrim(d) <> ''
          and (lower(d) like '%' || lower(btrim(p_district)) || '%'
               or lower(btrim(p_district)) like '%' || lower(btrim(d)) || '%')
      )
    limit 20
  ) t;
$$;

revoke all on function public.public_machine_listings(text, text[]) from public;
grant execute on function public.public_machine_listings(text, text[]) to anon, authenticated;

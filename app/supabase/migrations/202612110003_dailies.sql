-- T3 minimum: Daily (kebiasaan wajib pengguna, mis. push up, sit up, baca buku) dan penyelesaian per tanggal.
-- Tanpa data contoh. Hanya pemilik terverifikasi. Tulis lewat RPC security definer.
-- Penyelesaian dikirim sebagai keadaan yang diinginkan (selesai / belum) dengan op_id; tidak ada perintah toggle.
begin;

alter table private.plan_requests drop constraint plan_requests_entity_check;
alter table private.plan_requests add constraint plan_requests_entity_check check (entity in ('event','program','daily'));

create table public.dailies (
 id uuid primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 name text not null check (char_length(name) between 1 and 50),
 schedule text not null check (schedule in ('daily','days')),
 days smallint[] not null default '{}',                          -- 0 = Minggu … 6 = Sabtu
 start_date date not null,
 archived_on date,
 version integer not null default 1 check (version >= 1),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check ((schedule = 'daily' and days = '{}') or (schedule = 'days' and cardinality(days) between 1 and 7 and days <@ array[0,1,2,3,4,5,6]::smallint[]))
);
create index dailies_user on public.dailies (user_id);

create table public.daily_completions (
 daily_id uuid not null references public.dailies(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 completed_on date not null,
 op_id uuid not null,
 created_at timestamptz not null default now(),
 primary key (daily_id, completed_on)                            -- satu penyelesaian per daily per tanggal
);
create index daily_completions_user_date on public.daily_completions (user_id, completed_on);

create function private.daily_json(d public.dailies) returns jsonb
language sql stable set search_path = ''
as $$
 select jsonb_build_object('id', d.id, 'name', d.name, 'schedule', d.schedule, 'days', to_jsonb(d.days),
  'start_date', d.start_date, 'archived_on', d.archived_on, 'version', d.version)
$$;

-- Buat/ubah daily. Mengubah jadwal tidak menghapus riwayat penyelesaian.
create function public.save_daily(p_request_id uuid, p_daily jsonb, p_expected_version integer default null)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare uid uuid := auth.uid(); v_hash text; v_prev jsonb; v_id uuid; v_name text; v_sched text; v_days smallint[];
 v_start date; v_existing public.dailies%rowtype; v_version integer; v_kind text; v_result jsonb; x jsonb;
begin
 if not public.owner_access() then raise exception 'Owner access required' using errcode = '42501'; end if;
 if p_request_id is null or p_daily is null or jsonb_typeof(p_daily) <> 'object' then raise exception 'payload' using errcode = 'YU422'; end if;
 v_hash := md5(jsonb_build_object('daily', p_daily, 'expected_version', p_expected_version)::text);
 v_prev := private.plan_receipt(p_request_id, v_hash);
 if v_prev is not null then return v_prev; end if;
 begin v_id := (p_daily ->> 'id')::uuid; exception when others then raise exception 'id' using errcode = 'YU422'; end;
 if v_id is null then raise exception 'id' using errcode = 'YU422'; end if;
 v_name := private.json_text(p_daily, 'name', 50);
 if v_name is null then raise exception 'name' using errcode = 'YU422'; end if;
 v_sched := p_daily ->> 'schedule';
 if v_sched is null or v_sched not in ('daily','days') then raise exception 'schedule' using errcode = 'YU422'; end if;
 v_days := '{}';
 if v_sched = 'days' then
  if jsonb_typeof(p_daily -> 'days') <> 'array' then raise exception 'days' using errcode = 'YU422'; end if;
  for x in select value from jsonb_array_elements(p_daily -> 'days') loop
   if jsonb_typeof(x) <> 'number' or (x #>> '{}') !~ '^[0-6]$' then raise exception 'days' using errcode = 'YU422'; end if;
   if not ((x #>> '{}')::smallint = any(v_days)) then v_days := v_days || (x #>> '{}')::smallint; end if;
  end loop;
  if cardinality(v_days) = 0 then raise exception 'days' using errcode = 'YU422'; end if;
  select array_agg(d order by d) into v_days from unnest(v_days) d;
 end if;
 v_start := private.json_date(p_daily, 'start_date', true);

 select * into v_existing from public.dailies where id = v_id for update;
 if found then
  if v_existing.user_id <> uid then raise exception 'version_conflict' using errcode = 'YU409'; end if;
  if p_expected_version is null or v_existing.version <> p_expected_version then
   raise exception 'version_conflict' using errcode = 'YU409', detail = v_existing.version::text;
  end if;
  update public.dailies set name = v_name, schedule = v_sched, days = v_days, start_date = v_start, version = version + 1, updated_at = now()
  where id = v_id returning version into v_version;
  v_kind := 'updated';
 else
  if p_expected_version is not null then raise exception 'not_found' using errcode = 'YU404'; end if;
  insert into public.dailies (id, user_id, name, schedule, days, start_date) values (v_id, uid, v_name, v_sched, v_days, v_start);
  v_version := 1; v_kind := 'created';
 end if;
 v_result := jsonb_build_object('id', v_id, 'version', v_version, 'status', v_kind);
 insert into private.plan_requests (request_id, user_id, entity, operation, payload_hash, result)
 values (p_request_id, uid, 'daily', 'save', v_hash, v_result);
 return v_result || jsonb_build_object('replayed', false);
end
$$;

-- Arsip sebagai keadaan akhir (true = diarsipkan mulai hari ini, false = aktif lagi). Riwayat tetap ada.
create function public.set_daily_archived(p_request_id uuid, p_id uuid, p_expected_version integer, p_archived boolean)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare uid uuid := auth.uid(); v_hash text; v_prev jsonb; v_existing public.dailies%rowtype; v_version integer; v_result jsonb;
begin
 if not public.owner_access() then raise exception 'Owner access required' using errcode = '42501'; end if;
 if p_request_id is null or p_id is null or p_expected_version is null or p_archived is null then raise exception 'payload' using errcode = 'YU422'; end if;
 v_hash := md5(jsonb_build_object('id', p_id, 'expected_version', p_expected_version, 'archived', p_archived)::text);
 v_prev := private.plan_receipt(p_request_id, v_hash);
 if v_prev is not null then return v_prev; end if;
 select * into v_existing from public.dailies where id = p_id and user_id = uid for update;
 if not found then raise exception 'not_found' using errcode = 'YU404'; end if;
 if v_existing.version <> p_expected_version then raise exception 'version_conflict' using errcode = 'YU409', detail = v_existing.version::text; end if;
 update public.dailies set archived_on = case when p_archived then coalesce(archived_on, private.today()) else null end,
  version = version + 1, updated_at = now() where id = p_id returning version into v_version;
 v_result := jsonb_build_object('id', p_id, 'version', v_version);
 insert into private.plan_requests (request_id, user_id, entity, operation, payload_hash, result)
 values (p_request_id, uid, 'daily', 'archive', v_hash, v_result);
 return v_result || jsonb_build_object('replayed', false);
end
$$;

-- Penyelesaian daily: keadaan yang diinginkan untuk (daily, tanggal). Mengulang permintaan yang sama aman.
create function public.set_daily_completion(p_op_id uuid, p_daily_id uuid, p_date date, p_done boolean)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare uid uuid := auth.uid(); d public.dailies%rowtype;
begin
 if not public.owner_access() then raise exception 'Owner access required' using errcode = '42501'; end if;
 if p_op_id is null or p_daily_id is null or p_date is null or p_done is null then raise exception 'payload' using errcode = 'YU422'; end if;
 if p_date > private.today() then raise exception 'date_future' using errcode = 'YU422'; end if;
 select * into d from public.dailies where id = p_daily_id and user_id = uid;
 if not found then raise exception 'not_found' using errcode = 'YU404'; end if;
 if p_done then
  -- Hanya pada tanggal yang dijadwalkan (sejak mulai, sebelum diarsipkan).
  if p_date < d.start_date or (d.archived_on is not null and p_date >= d.archived_on)
     or (d.schedule = 'days' and not (extract(dow from p_date)::smallint = any(d.days))) then
   raise exception 'date_not_scheduled' using errcode = 'YU422';
  end if;
  insert into public.daily_completions (daily_id, user_id, completed_on, op_id) values (p_daily_id, uid, p_date, p_op_id)
  on conflict (daily_id, completed_on) do nothing;
 else
  delete from public.daily_completions where daily_id = p_daily_id and completed_on = p_date;
 end if;
 return jsonb_build_object('daily_id', p_daily_id, 'date', p_date, 'done', p_done);
end
$$;

-- Daftar daily dan seluruh tanggal penyelesaian (untuk api dan streak).
create function public.list_dailies() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare uid uuid := auth.uid();
begin
 if not public.owner_access() then raise exception 'Owner access required' using errcode = '42501'; end if;
 return jsonb_build_object(
  'dailies', coalesce((select jsonb_agg(private.daily_json(d) order by d.created_at) from public.dailies d where d.user_id = uid), '[]'::jsonb),
  'completions', coalesce((select jsonb_agg(jsonb_build_object('daily_id', c.daily_id, 'date', c.completed_on) order by c.completed_on)
    from public.daily_completions c where c.user_id = uid), '[]'::jsonb));
end
$$;

alter table public.dailies enable row level security;
alter table public.daily_completions enable row level security;
revoke all on public.dailies, public.daily_completions from public, anon, authenticated;
grant select on public.dailies, public.daily_completions to authenticated;
create policy owner_reads_dailies on public.dailies for select to authenticated using (user_id = auth.uid() and public.owner_access());
create policy owner_reads_daily_completions on public.daily_completions for select to authenticated using (user_id = auth.uid() and public.owner_access());

revoke all on function public.save_daily(uuid, jsonb, integer), public.set_daily_archived(uuid, uuid, integer, boolean),
 public.set_daily_completion(uuid, uuid, date, boolean), public.list_dailies() from public, anon;
grant execute on function public.save_daily(uuid, jsonb, integer), public.set_daily_archived(uuid, uuid, integer, boolean),
 public.set_daily_completion(uuid, uuid, date, boolean), public.list_dailies() to authenticated;
revoke all on function private.daily_json(public.dailies) from public, anon, authenticated;
commit;

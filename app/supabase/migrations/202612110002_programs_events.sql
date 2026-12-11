-- T5/T6 minimum: Event dan Program (buat, simpan, tampil, ubah, hapus, aktifkan/hentikan).
-- Tanpa data contoh: tabel mulai kosong. Hanya pemilik terverifikasi (owner_access) yang dapat membaca/menulis.
-- Tulis hanya lewat RPC security definer; tulis langsung ke tabel dicabut.
begin;

-- Tanda terima permintaan (idempotensi): retry dengan request_id + isi sama mengembalikan hasil yang sama.
create table private.plan_requests (
 request_id uuid primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 entity text not null check (entity in ('event','program')),
 operation text not null,
 payload_hash text not null,
 result jsonb not null,
 created_at timestamptz not null default now()
);
revoke all on private.plan_requests from public, anon, authenticated;

create function private.today() returns date
language sql stable set search_path = ''
as $$ select (now() at time zone 'Asia/Jakarta')::date $$;

-- Ambil tanda terima; null bila belum ada. Pakai ulang request_id dengan isi lain ditolak.
create function private.plan_receipt(p_request_id uuid, p_hash text) returns jsonb
language plpgsql set search_path = ''
as $$
declare r private.plan_requests%rowtype;
begin
 perform pg_advisory_xact_lock(hashtextextended(p_request_id::text, 0));
 select * into r from private.plan_requests where request_id = p_request_id;
 if not found then return null; end if;
 if r.user_id <> auth.uid() or r.payload_hash <> p_hash then
  raise exception 'request_reused' using errcode = 'YU409';
 end if;
 return r.result || jsonb_build_object('replayed', true);
end
$$;

create function private.json_date(p jsonb, k text, required boolean) returns date
language plpgsql immutable set search_path = ''
as $$
declare v jsonb := p -> k;
begin
 if v is null or v = 'null'::jsonb then
  if required then raise exception '%', k using errcode = 'YU422'; end if;
  return null;
 end if;
 if jsonb_typeof(v) <> 'string' or (v #>> '{}') !~ '^\d{4}-\d{2}-\d{2}$' then raise exception '%', k using errcode = 'YU422'; end if;
 begin
  return (v #>> '{}')::date;
 exception when others then raise exception '%', k using errcode = 'YU422';
 end;
end
$$;

-- ---------------------------------------------------------------------------
-- EVENT
-- ---------------------------------------------------------------------------
create table public.events (
 id uuid primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 sport_id text not null check (sport_id in ('run','gym','swim','padel','other')),
 name text not null check (char_length(name) between 1 and 60),
 event_date date not null,
 location text check (location is null or char_length(location) <= 40),
 distance_m integer check (distance_m is null or distance_m between 1 and 300000),
 status text not null default 'plan' check (status in ('plan','registered')),
 target_s integer check (target_s is null or target_s between 1 and 172800),
 result_s integer check (result_s is null or result_s between 1 and 172800),
 result_text text check (result_text is null or char_length(result_text) <= 40),
 notes text check (notes is null or char_length(notes) <= 300),
 version integer not null default 1 check (version >= 1),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check (distance_m is null or sport_id not in ('gym','padel')),
 check (target_s is null or distance_m is not null),
 check (result_s is null or result_text is null)
);
create index events_user_date on public.events (user_id, event_date);

create function private.event_json(e public.events) returns jsonb
language sql stable set search_path = ''
as $$
 select jsonb_build_object('id', e.id, 'sport_id', e.sport_id, 'name', e.name, 'event_date', e.event_date,
  'location', e.location, 'distance_m', e.distance_m, 'status', e.status, 'target_s', e.target_s,
  'result_s', e.result_s, 'result_text', e.result_text, 'notes', e.notes, 'version', e.version)
$$;

-- p_expected_version null = membuat baru; angka = versi yang dilihat form.
create function public.save_event(p_request_id uuid, p_event jsonb, p_expected_version integer default null)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
 uid uuid := auth.uid();
 v_hash text; v_prev jsonb; v_id uuid; v_sport text; v_name text; v_date date; v_loc text; v_dist integer;
 v_status text; v_target integer; v_res integer; v_rtext text; v_notes text; v_existing public.events%rowtype;
 v_version integer; v_kind text; v_result jsonb;
begin
 if not public.owner_access() then raise exception 'Owner access required' using errcode = '42501'; end if;
 if p_request_id is null or p_event is null or jsonb_typeof(p_event) <> 'object' then raise exception 'payload' using errcode = 'YU422'; end if;
 v_hash := md5(jsonb_build_object('event', p_event, 'expected_version', p_expected_version)::text);
 v_prev := private.plan_receipt(p_request_id, v_hash);
 if v_prev is not null then return v_prev; end if;

 begin v_id := (p_event ->> 'id')::uuid; exception when others then raise exception 'id' using errcode = 'YU422'; end;
 if v_id is null then raise exception 'id' using errcode = 'YU422'; end if;
 v_sport := p_event ->> 'sport_id';
 if v_sport is null or v_sport not in ('run','gym','swim','padel','other') then raise exception 'sport_id' using errcode = 'YU422'; end if;
 v_name := private.json_text(p_event, 'name', 60);
 if v_name is null then raise exception 'name' using errcode = 'YU422'; end if;
 v_date := private.json_date(p_event, 'event_date', true);
 v_loc := private.json_text(p_event, 'location', 40);
 v_dist := private.json_int(p_event, 'distance_m', 1, 300000, false);
 if v_dist is not null and v_sport in ('gym','padel') then raise exception 'distance_m' using errcode = 'YU422'; end if;
 v_status := coalesce(p_event ->> 'status', 'plan');
 if v_status not in ('plan','registered') then raise exception 'status' using errcode = 'YU422'; end if;
 v_target := private.json_int(p_event, 'target_s', 1, 172800, false);
 if v_target is not null and v_dist is null then raise exception 'target_s' using errcode = 'YU422'; end if;
 v_res := private.json_int(p_event, 'result_s', 1, 172800, false);
 v_rtext := private.json_text(p_event, 'result_text', 40);
 -- Hasil hanya untuk event yang tanggalnya sudah tiba; waktu finis hanya bila ada jarak.
 if (v_res is not null or v_rtext is not null) and v_date > private.today() then raise exception 'result' using errcode = 'YU422'; end if;
 if v_res is not null and (v_dist is null or v_rtext is not null) then raise exception 'result' using errcode = 'YU422'; end if;
 if v_rtext is not null and v_dist is not null then raise exception 'result' using errcode = 'YU422'; end if;
 v_notes := private.json_text(p_event, 'notes', 300);

 select * into v_existing from public.events where id = v_id for update;
 if found then
  if v_existing.user_id <> uid then raise exception 'version_conflict' using errcode = 'YU409'; end if;
  if p_expected_version is null or v_existing.version <> p_expected_version then
   raise exception 'version_conflict' using errcode = 'YU409', detail = v_existing.version::text;
  end if;
  update public.events set sport_id = v_sport, name = v_name, event_date = v_date, location = v_loc, distance_m = v_dist,
   status = v_status, target_s = v_target, result_s = v_res, result_text = v_rtext, notes = v_notes,
   version = version + 1, updated_at = now()
  where id = v_id returning version into v_version;
  v_kind := 'updated';
 else
  if p_expected_version is not null then raise exception 'not_found' using errcode = 'YU404'; end if;
  insert into public.events (id, user_id, sport_id, name, event_date, location, distance_m, status, target_s, result_s, result_text, notes)
  values (v_id, uid, v_sport, v_name, v_date, v_loc, v_dist, v_status, v_target, v_res, v_rtext, v_notes);
  v_version := 1; v_kind := 'created';
 end if;
 v_result := jsonb_build_object('id', v_id, 'version', v_version, 'status', v_kind);
 insert into private.plan_requests (request_id, user_id, entity, operation, payload_hash, result)
 values (p_request_id, uid, 'event', 'save', v_hash, v_result);
 return v_result || jsonb_build_object('replayed', false);
end
$$;

-- Hapus event. Program yang tertaut dilepas; program yang sudah berjalan berakhir pada tanggal event itu.
create function public.delete_event(p_request_id uuid, p_id uuid, p_expected_version integer)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare uid uuid := auth.uid(); v_hash text; v_prev jsonb; v_existing public.events%rowtype; v_result jsonb;
begin
 if not public.owner_access() then raise exception 'Owner access required' using errcode = '42501'; end if;
 if p_request_id is null or p_id is null or p_expected_version is null then raise exception 'payload' using errcode = 'YU422'; end if;
 v_hash := md5(jsonb_build_object('id', p_id, 'expected_version', p_expected_version)::text);
 v_prev := private.plan_receipt(p_request_id, v_hash);
 if v_prev is not null then return v_prev; end if;
 select * into v_existing from public.events where id = p_id and user_id = uid for update;
 if not found then raise exception 'not_found' using errcode = 'YU404'; end if;
 if v_existing.version <> p_expected_version then raise exception 'version_conflict' using errcode = 'YU409', detail = v_existing.version::text; end if;
 update public.programs set end_on = case when start_date is not null then coalesce(end_on, v_existing.event_date) else end_on end,
  weeks = case when start_date is null then coalesce(weeks, 8) else weeks end,
  event_id = null, version = version + 1, updated_at = now()
 where event_id = p_id and user_id = uid;
 delete from public.events where id = p_id;
 v_result := jsonb_build_object('id', p_id, 'deleted', true);
 insert into private.plan_requests (request_id, user_id, entity, operation, payload_hash, result)
 values (p_request_id, uid, 'event', 'delete', v_hash, v_result);
 return v_result || jsonb_build_object('replayed', false);
end
$$;

-- ---------------------------------------------------------------------------
-- PROGRAM
-- ---------------------------------------------------------------------------
create table public.programs (
 id uuid primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 name text not null check (char_length(name) between 1 and 50),
 template text check (template is null or template in ('mix','10k','hm','gym3')),
 event_id uuid,
 weeks smallint check (weeks is null or weeks in (4,6,8,12,16)),
 start_date date,
 end_on date,
 version integer not null default 1 check (version >= 1),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check (end_on is null or (start_date is not null and end_on >= start_date - 1))
);
-- Event dihapus lewat delete_event (yang juga memotong program); FK ini hanya penjaga terakhir.
alter table public.programs add constraint programs_event_fk foreign key (event_id) references public.events(id) on delete set null;
create index programs_user on public.programs (user_id, start_date);

create table public.program_sessions (
 id uuid primary key,
 program_id uuid not null references public.programs(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 position smallint not null check (position between 0 and 69),
 weekday smallint not null check (weekday between 0 and 6),           -- 0 = Minggu, 1 = Senin, …
 sport_id text not null check (sport_id in ('run','gym','swim','padel','other','rest')),
 name text not null check (char_length(name) between 1 and 50),
 distance_m integer check (distance_m is null or distance_m between 1 and 100000),
 duration_min smallint check (duration_min is null or duration_min between 1 and 600),
 notes text check (notes is null or char_length(notes) <= 200),
 exercises jsonb not null default '[]'::jsonb check (jsonb_typeof(exercises) = 'array'),
 check (distance_m is null or sport_id = 'run'),
 check (duration_min is null or sport_id not in ('run','rest')),
 check (sport_id = 'gym' or exercises = '[]'::jsonb)
);
create index program_sessions_program on public.program_sessions (program_id, position);

create function private.program_end(p public.programs) returns date
language sql stable set search_path = ''
as $$
 select case
  when p.end_on is not null then p.end_on
  when p.event_id is not null then (select e.event_date from public.events e where e.id = p.event_id)
  when p.weeks is not null and p.start_date is not null then p.start_date + (p.weeks * 7 - 1)
  else null end
$$;

-- Satu program per tanggal: program lain yang bertumpuk dipotong sehari sebelum p_start,
-- program yang dijadwalkan pada/ setelah p_start kembali menjadi Tersimpan. Mengembalikan daftar perubahan.
create function private.apply_program_start(p_id uuid, p_start date) returns jsonb
language plpgsql set search_path = ''
as $$
declare uid uuid := auth.uid(); r public.programs%rowtype; v_end date; v_changes jsonb := '[]'::jsonb;
begin
 for r in select * from public.programs where user_id = uid and id <> p_id and start_date is not null order by start_date for update loop
  v_end := private.program_end(r);
  if v_end is not null and v_end < p_start then continue; end if;
  if r.start_date >= p_start then
   update public.programs set start_date = null, end_on = null, version = version + 1, updated_at = now() where id = r.id;
   v_changes := v_changes || jsonb_build_object('id', r.id, 'name', r.name, 'change', 'unscheduled');
  else
   update public.programs set end_on = p_start - 1, version = version + 1, updated_at = now() where id = r.id;
   v_changes := v_changes || jsonb_build_object('id', r.id, 'name', r.name, 'change', 'ended');
  end if;
 end loop;
 return v_changes;
end
$$;

-- Simpan program (buat/ubah) beserta seluruh jadwal mingguan dalam satu transaksi, idempoten.
-- p_program.start_date: null = "Simpan saja" (Tersimpan); tanggal = aktif/terjadwal mulai tanggal itu.
create function public.save_program(p_request_id uuid, p_program jsonb, p_expected_version integer default null)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
 uid uuid := auth.uid();
 v_hash text; v_prev jsonb; v_id uuid; v_name text; v_tpl text; v_event uuid; v_event_date date; v_weeks integer;
 v_start date; v_existing public.programs%rowtype; v_found boolean; v_version integer; v_kind text; v_changes jsonb := '[]'::jsonb;
 v_sessions jsonb; s jsonb; i integer := 0; v_sid uuid; v_type text; v_sname text; v_wd integer; v_dist integer; v_dur integer;
 v_ex jsonb; x jsonb; v_ex_out jsonb; v_training integer := 0; v_end_on date; v_result jsonb;
begin
 if not public.owner_access() then raise exception 'Owner access required' using errcode = '42501'; end if;
 if p_request_id is null or p_program is null or jsonb_typeof(p_program) <> 'object' then raise exception 'payload' using errcode = 'YU422'; end if;
 v_hash := md5(jsonb_build_object('program', p_program, 'expected_version', p_expected_version)::text);
 v_prev := private.plan_receipt(p_request_id, v_hash);
 if v_prev is not null then return v_prev; end if;

 begin v_id := (p_program ->> 'id')::uuid; exception when others then raise exception 'id' using errcode = 'YU422'; end;
 if v_id is null then raise exception 'id' using errcode = 'YU422'; end if;
 v_name := private.json_text(p_program, 'name', 50);
 if v_name is null then raise exception 'name' using errcode = 'YU422'; end if;
 v_tpl := p_program ->> 'template';
 if v_tpl is not null and v_tpl not in ('mix','10k','hm','gym3') then raise exception 'template' using errcode = 'YU422'; end if;
 if p_program ? 'event_id' and p_program -> 'event_id' <> 'null'::jsonb then
  begin v_event := (p_program ->> 'event_id')::uuid; exception when others then raise exception 'event_id' using errcode = 'YU422'; end;
  select event_date into v_event_date from public.events where id = v_event and user_id = uid;
  if not found then raise exception 'event_id' using errcode = 'YU422'; end if;
 end if;
 v_weeks := private.json_int(p_program, 'weeks', 4, 16, false);
 if v_weeks is not null and v_weeks not in (4,6,8,12,16) then raise exception 'weeks' using errcode = 'YU422'; end if;
 if v_event is not null then v_weeks := null; end if;
 v_start := private.json_date(p_program, 'start_date', false);
 if v_start is not null and v_event_date is not null and v_start > v_event_date then raise exception 'start_date' using errcode = 'YU422'; end if;

 v_sessions := p_program -> 'sessions';
 if v_sessions is null or jsonb_typeof(v_sessions) <> 'array' or jsonb_array_length(v_sessions) > 70 then raise exception 'sessions' using errcode = 'YU422'; end if;

 select * into v_existing from public.programs where id = v_id for update;
 v_found := found;
 if v_found then
  if v_existing.user_id <> uid then raise exception 'version_conflict' using errcode = 'YU409'; end if;
  if p_expected_version is null or v_existing.version <> p_expected_version then
   raise exception 'version_conflict' using errcode = 'YU409', detail = v_existing.version::text;
  end if;
  -- Tanggal akhir manual (hasil pemotongan/penghentian) dipertahankan selama tanggal mulai tidak berubah.
  v_end_on := case when v_start is not null and v_start = v_existing.start_date then v_existing.end_on else null end;
  if v_end_on is not null and v_end_on < v_start - 1 then v_end_on := null; end if;
  update public.programs set name = v_name, template = v_tpl, event_id = v_event, weeks = v_weeks, start_date = v_start,
   end_on = v_end_on, version = version + 1, updated_at = now()
  where id = v_id returning version into v_version;
  delete from public.program_sessions where program_id = v_id;
  v_kind := 'updated';
 else
  if p_expected_version is not null then raise exception 'not_found' using errcode = 'YU404'; end if;
  insert into public.programs (id, user_id, name, template, event_id, weeks, start_date)
  values (v_id, uid, v_name, v_tpl, v_event, v_weeks, v_start);
  v_version := 1; v_kind := 'created';
 end if;

 for s in select value from jsonb_array_elements(v_sessions) loop
  if jsonb_typeof(s) <> 'object' then raise exception 'sessions' using errcode = 'YU422'; end if;
  begin v_sid := (s ->> 'id')::uuid; exception when others then raise exception 'sessions' using errcode = 'YU422'; end;
  if v_sid is null then raise exception 'sessions' using errcode = 'YU422'; end if;
  v_type := s ->> 'sport_id';
  if v_type is null or v_type not in ('run','gym','swim','padel','other','rest') then raise exception 'sessions' using errcode = 'YU422'; end if;
  v_wd := private.json_int(s, 'weekday', 0, 6, true);
  v_sname := private.json_text(s, 'name', 50);
  if v_sname is null then raise exception 'session_name' using errcode = 'YU422'; end if;
  v_dist := private.json_int(s, 'distance_m', 1, 100000, false);
  v_dur := private.json_int(s, 'duration_min', 1, 600, false);
  if v_dist is not null and v_type <> 'run' then raise exception 'sessions' using errcode = 'YU422'; end if;
  if v_dur is not null and v_type in ('run','rest') then raise exception 'sessions' using errcode = 'YU422'; end if;
  v_ex := coalesce(s -> 'exercises', '[]'::jsonb);
  if jsonb_typeof(v_ex) <> 'array' or jsonb_array_length(v_ex) > 20 or (v_type <> 'gym' and jsonb_array_length(v_ex) > 0) then raise exception 'exercises' using errcode = 'YU422'; end if;
  v_ex_out := '[]'::jsonb;
  for x in select value from jsonb_array_elements(v_ex) loop
   if jsonb_typeof(x) <> 'object' or private.json_text(x, 'name', 60) is null then raise exception 'exercises' using errcode = 'YU422'; end if;
   v_ex_out := v_ex_out || jsonb_build_object('name', private.json_text(x, 'name', 60), 'sets', private.json_int(x, 'sets', 1, 20, true), 'reps', private.json_int(x, 'reps', 1, 1000, true));
  end loop;
  insert into public.program_sessions (id, program_id, user_id, position, weekday, sport_id, name, distance_m, duration_min, notes, exercises)
  values (v_sid, v_id, uid, i, v_wd, v_type, v_sname, v_dist, v_dur, private.json_text(s, 'notes', 200), v_ex_out);
  if v_type <> 'rest' then v_training := v_training + 1; end if;
  i := i + 1;
 end loop;
 if v_training = 0 then raise exception 'sessions' using errcode = 'YU422'; end if;

 if v_start is not null and (not v_found or v_existing.start_date is distinct from v_start) then
  v_changes := private.apply_program_start(v_id, v_start);
 end if;
 v_result := jsonb_build_object('id', v_id, 'version', v_version, 'status', v_kind, 'start_date', v_start, 'changes', v_changes);
 insert into private.plan_requests (request_id, user_id, entity, operation, payload_hash, result)
 values (p_request_id, uid, 'program', 'save', v_hash, v_result);
 return v_result || jsonb_build_object('replayed', false);
end
$$;

-- Jadwal program sebagai keadaan yang diinginkan (bukan toggle):
--   p_start = tanggal  -> aktif/terjadwal mulai tanggal itu (program lain yang bertumpuk dipotong);
--   p_start = null     -> dihentikan: bila sudah berjalan sebelum hari ini, berakhir kemarin; bila belum, kembali Tersimpan.
create function public.set_program_schedule(p_request_id uuid, p_id uuid, p_expected_version integer, p_start date)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare uid uuid := auth.uid(); v_hash text; v_prev jsonb; v_existing public.programs%rowtype; v_today date := private.today();
 v_changes jsonb := '[]'::jsonb; v_version integer; v_event_date date; v_result jsonb;
begin
 if not public.owner_access() then raise exception 'Owner access required' using errcode = '42501'; end if;
 if p_request_id is null or p_id is null or p_expected_version is null then raise exception 'payload' using errcode = 'YU422'; end if;
 v_hash := md5(jsonb_build_object('id', p_id, 'expected_version', p_expected_version, 'start', p_start)::text);
 v_prev := private.plan_receipt(p_request_id, v_hash);
 if v_prev is not null then return v_prev; end if;
 select * into v_existing from public.programs where id = p_id and user_id = uid for update;
 if not found then raise exception 'not_found' using errcode = 'YU404'; end if;
 if v_existing.version <> p_expected_version then raise exception 'version_conflict' using errcode = 'YU409', detail = v_existing.version::text; end if;
 if p_start is not null then
  if v_existing.event_id is not null then
   select event_date into v_event_date from public.events where id = v_existing.event_id;
   if v_event_date is not null and p_start > v_event_date then raise exception 'start_date' using errcode = 'YU422'; end if;
  end if;
  update public.programs set start_date = p_start, end_on = null, version = version + 1, updated_at = now() where id = p_id returning version into v_version;
  v_changes := private.apply_program_start(p_id, p_start);
 elsif v_existing.start_date is not null and v_existing.start_date < v_today then
  update public.programs set end_on = least(coalesce(private.program_end(v_existing), v_today - 1), v_today - 1), version = version + 1, updated_at = now()
  where id = p_id returning version into v_version;
 else
  update public.programs set start_date = null, end_on = null, version = version + 1, updated_at = now() where id = p_id returning version into v_version;
 end if;
 v_result := jsonb_build_object('id', p_id, 'version', v_version, 'changes', v_changes);
 insert into private.plan_requests (request_id, user_id, entity, operation, payload_hash, result)
 values (p_request_id, uid, 'program', 'schedule', v_hash, v_result);
 return v_result || jsonb_build_object('replayed', false);
end
$$;

create function public.delete_program(p_request_id uuid, p_id uuid, p_expected_version integer)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare uid uuid := auth.uid(); v_hash text; v_prev jsonb; v_existing public.programs%rowtype; v_result jsonb;
begin
 if not public.owner_access() then raise exception 'Owner access required' using errcode = '42501'; end if;
 if p_request_id is null or p_id is null or p_expected_version is null then raise exception 'payload' using errcode = 'YU422'; end if;
 v_hash := md5(jsonb_build_object('id', p_id, 'expected_version', p_expected_version)::text);
 v_prev := private.plan_receipt(p_request_id, v_hash);
 if v_prev is not null then return v_prev; end if;
 select * into v_existing from public.programs where id = p_id and user_id = uid for update;
 if not found then raise exception 'not_found' using errcode = 'YU404'; end if;
 if v_existing.version <> p_expected_version then raise exception 'version_conflict' using errcode = 'YU409', detail = v_existing.version::text; end if;
 delete from public.programs where id = p_id;   -- sesi ikut terhapus (cascade); aktivitas tercatat tidak tersentuh
 v_result := jsonb_build_object('id', p_id, 'deleted', true);
 insert into private.plan_requests (request_id, user_id, entity, operation, payload_hash, result)
 values (p_request_id, uid, 'program', 'delete', v_hash, v_result);
 return v_result || jsonb_build_object('replayed', false);
end
$$;

-- Baca: program (dengan sesi dan tanggal event tertaut) dan event milik pemilik.
create function public.list_plans() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare uid uuid := auth.uid();
begin
 if not public.owner_access() then raise exception 'Owner access required' using errcode = '42501'; end if;
 return jsonb_build_object(
  'events', coalesce((select jsonb_agg(private.event_json(e) order by e.event_date, e.created_at) from public.events e where e.user_id = uid), '[]'::jsonb),
  'programs', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'template', p.template, 'event_id', p.event_id,
     'weeks', p.weeks, 'start_date', p.start_date, 'end_on', p.end_on, 'version', p.version,
     'sessions', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'weekday', s.weekday, 'sport_id', s.sport_id, 'name', s.name,
        'distance_m', s.distance_m, 'duration_min', s.duration_min, 'notes', s.notes, 'exercises', s.exercises) order by s.position)
       from public.program_sessions s where s.program_id = p.id), '[]'::jsonb)) order by p.created_at)
   from public.programs p where p.user_id = uid), '[]'::jsonb),
  'today', private.today());
end
$$;

alter table public.events enable row level security;
alter table public.programs enable row level security;
alter table public.program_sessions enable row level security;
revoke all on public.events, public.programs, public.program_sessions from public, anon, authenticated;
grant select on public.events, public.programs, public.program_sessions to authenticated;
create policy owner_reads_events on public.events for select to authenticated using (user_id = auth.uid() and public.owner_access());
create policy owner_reads_programs on public.programs for select to authenticated using (user_id = auth.uid() and public.owner_access());
create policy owner_reads_program_sessions on public.program_sessions for select to authenticated using (user_id = auth.uid() and public.owner_access());

revoke all on function public.save_event(uuid, jsonb, integer), public.delete_event(uuid, uuid, integer),
 public.save_program(uuid, jsonb, integer), public.set_program_schedule(uuid, uuid, integer, date),
 public.delete_program(uuid, uuid, integer), public.list_plans() from public, anon;
grant execute on function public.save_event(uuid, jsonb, integer), public.delete_event(uuid, uuid, integer),
 public.save_program(uuid, jsonb, integer), public.set_program_schedule(uuid, uuid, integer, date),
 public.delete_program(uuid, uuid, integer), public.list_plans() to authenticated;
revoke all on function private.today(), private.plan_receipt(uuid, text), private.json_date(jsonb, text, boolean),
 private.event_json(public.events), private.program_end(public.programs), private.apply_program_start(uuid, date) from public, anon, authenticated;
commit;

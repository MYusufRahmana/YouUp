-- T2: master aktivitas, detail lari, katalog gerakan, gerakan dan set gym, riwayat perubahan, idempotensi.
-- Tidak ada INSERT data contoh. Baris sports hanya dibuat saat pemilik menyimpan aktivitas jenis itu.
-- Belum ada foreign key ke program, sesi latihan, atau lampiran; relasi itu ditambahkan pada tahapnya.
begin;

-- ---------------------------------------------------------------------------
-- Jenis olahraga: definisi bawaan sebagai kode, bukan seed.
-- Hanya dipanggil dari RPC tervalidasi ketika pemilik memilih jenis ini secara eksplisit.
-- ---------------------------------------------------------------------------
create function private.enable_sport(p_id text) returns text
language plpgsql security definer set search_path = ''
as $$
begin
 insert into public.sports (id, label, icon, distance_rule, duration_required, position)
 select d.id, d.label, d.icon, d.rule, d.dur, d.pos
 from (values
  ('run',   'Lari',    'run',   'required', false, 1),
  ('gym',   'Gym',     'gym',   'none',     true,  2),
  ('swim',  'Renang',  'swim',  'optional', true,  3),
  ('padel', 'Padel',   'padel', 'optional', true,  4),
  ('other', 'Lainnya', 'other', 'optional', true,  5)
 ) as d(id, label, icon, rule, dur, pos)
 where d.id = p_id
 on conflict (id) do nothing;
 if not exists (select 1 from public.sports s where s.id = p_id and s.active) then
  raise exception 'sport_id' using errcode = 'YU422';
 end if;
 return p_id;
end
$$;
revoke all on function private.enable_sport(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Tabel
-- ---------------------------------------------------------------------------
create table public.activities (
 id uuid primary key,                                         -- dibuat klien; kunci stabil untuk retry
 user_id uuid not null references auth.users(id) on delete cascade,
 sport_id text not null references public.sports(id),
 activity_date date not null check (activity_date >= date '2000-01-01'),  -- tanggal latihan lokal Asia/Jakarta
 name text not null check (char_length(name) between 1 and 60 and name = btrim(name)),
 duration_s integer check (duration_s between 1 and 172800),  -- lari: waktu lari; lainnya: durasi
 distance_m integer check (distance_m between 1 and 300000),  -- null = tidak dicatat
 notes text check (char_length(notes) between 1 and 500),
 source text not null default 'manual' check (source in ('manual','screenshot','session','import')),
 status text not null default 'confirmed' check (status in ('draft','confirmed')),
 version integer not null default 1 check (version >= 1),     -- pemeriksaan versi saat mengubah
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique (id, user_id)
);
create index activities_user_date on public.activities (user_id, activity_date desc, created_at desc);

create table public.run_details (
 activity_id uuid primary key,
 user_id uuid not null,
 time_s integer not null check (time_s between 1 and 172800),
 time_kind text not null default 'unknown' check (time_kind in ('moving','elapsed','unknown')),
 continuity text not null default 'unknown' check (continuity in ('nonstop','run_walk','stopped','unknown')),
 rpe smallint check (rpe between 1 and 10),
 foreign key (activity_id, user_id) references public.activities(id, user_id) on delete cascade
);

create table public.exercise_catalog (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 name text not null check (char_length(name) between 1 and 50),
 name_norm text not null check (char_length(name_norm) between 1 and 50),
 created_at timestamptz not null default now(),
 unique (user_id, name_norm),
 unique (id, user_id)
);

create table public.gym_exercises (
 id uuid primary key default gen_random_uuid(),
 activity_id uuid not null,
 user_id uuid not null,
 position smallint not null check (position between 0 and 29),
 catalog_id uuid not null,
 name text not null check (char_length(name) between 1 and 50),  -- nama seperti diketik saat itu
 unique (activity_id, position),
 unique (id, user_id),
 foreign key (activity_id, user_id) references public.activities(id, user_id) on delete cascade,
 foreign key (catalog_id, user_id) references public.exercise_catalog(id, user_id)
);

create table public.gym_sets (
 id uuid primary key default gen_random_uuid(),
 exercise_id uuid not null,
 user_id uuid not null,
 position smallint not null check (position between 0 and 49),
 reps smallint not null check (reps between 1 and 1000),
 weight_kg numeric(6,2) check (weight_kg between 0 and 1000),  -- null = tidak dicatat; 0 = nol kg
 is_bodyweight boolean not null default false,                 -- bodyweight dibedakan dari 0 dan null
 check (not (is_bodyweight and weight_kg is not null)),
 unique (exercise_id, position),
 foreign key (exercise_id, user_id) references public.gym_exercises(id, user_id) on delete cascade
);

-- Riwayat perubahan penting. Hanya metadata (aksi, versi, nama field); nilai latihan tidak disalin.
create table public.change_log (
 id bigint generated always as identity primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 entity text not null check (entity in ('activity')),
 entity_id uuid not null,
 action text not null check (action in ('create','update','delete')),
 version integer,
 changed_fields text[] not null default '{}',
 at timestamptz not null default now()
);
create index change_log_user_at on public.change_log (user_id, at desc);

-- Tanda terima permintaan: retry dengan request_id + isi sama mengembalikan hasil yang sama.
create table private.activity_requests (
 request_id uuid primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 activity_id uuid not null,
 operation text not null check (operation in ('save','delete')),
 payload_hash text not null,
 result jsonb not null,
 created_at timestamptz not null default now()
);
revoke all on private.activity_requests from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Tanggal mendatang ditolak juga di tingkat tabel
-- ---------------------------------------------------------------------------
create function private.reject_future_activity() returns trigger
language plpgsql set search_path = ''
as $$
begin
 if new.activity_date > (now() at time zone 'Asia/Jakarta')::date then
  raise exception 'activity_date_future' using errcode = 'YU422';
 end if;
 return new;
end
$$;
create trigger activities_reject_future before insert or update of activity_date on public.activities
 for each row execute function private.reject_future_activity();

-- ---------------------------------------------------------------------------
-- RLS: baca hanya milik pemilik terverifikasi; tulis langsung dicabut
-- ---------------------------------------------------------------------------
alter table public.activities enable row level security;
alter table public.run_details enable row level security;
alter table public.exercise_catalog enable row level security;
alter table public.gym_exercises enable row level security;
alter table public.gym_sets enable row level security;
alter table public.change_log enable row level security;
revoke all on public.activities, public.run_details, public.exercise_catalog, public.gym_exercises, public.gym_sets, public.change_log
 from public, anon, authenticated;
grant select on public.activities, public.run_details, public.exercise_catalog, public.gym_exercises, public.gym_sets, public.change_log
 to authenticated;
create policy owner_reads_activities on public.activities for select to authenticated
 using (user_id = auth.uid() and public.owner_access());
create policy owner_reads_run_details on public.run_details for select to authenticated
 using (user_id = auth.uid() and public.owner_access());
create policy owner_reads_catalog on public.exercise_catalog for select to authenticated
 using (user_id = auth.uid() and public.owner_access());
create policy owner_reads_gym_exercises on public.gym_exercises for select to authenticated
 using (user_id = auth.uid() and public.owner_access());
create policy owner_reads_gym_sets on public.gym_sets for select to authenticated
 using (user_id = auth.uid() and public.owner_access());
create policy owner_reads_change_log on public.change_log for select to authenticated
 using (user_id = auth.uid() and public.owner_access());

-- ---------------------------------------------------------------------------
-- Pembantu validasi (pesan error = nama field; aplikasi menerjemahkan)
-- ---------------------------------------------------------------------------
create function private.json_int(p jsonb, k text, lo integer, hi integer, required boolean) returns integer
language plpgsql immutable set search_path = ''
as $$
declare v jsonb := p -> k; n numeric;
begin
 if v is null or v = 'null'::jsonb then
  if required then raise exception '%', k using errcode = 'YU422'; end if;
  return null;
 end if;
 if jsonb_typeof(v) <> 'number' then raise exception '%', k using errcode = 'YU422'; end if;
 n := (v #>> '{}')::numeric;
 if n <> trunc(n) or n < lo or n > hi then raise exception '%', k using errcode = 'YU422'; end if;
 return n::integer;
end
$$;

create function private.json_text(p jsonb, k text, max_len integer) returns text
language plpgsql immutable set search_path = ''
as $$
declare v jsonb := p -> k; t text;
begin
 if v is null or v = 'null'::jsonb then return null; end if;
 if jsonb_typeof(v) <> 'string' then raise exception '%', k using errcode = 'YU422'; end if;
 t := regexp_replace(btrim(v #>> '{}'), '\s+', ' ', 'g');
 if t = '' then return null; end if;
 if char_length(t) > max_len then raise exception '%', k using errcode = 'YU422'; end if;
 return t;
end
$$;

create function private.normalize_exercise(p text) returns text
language sql immutable set search_path = ''
as $$ select lower(regexp_replace(btrim(p), '\s+', ' ', 'g')) $$;

-- Detail aktivitas dalam satu objek JSON (dipakai untuk daftar dan deteksi perubahan)
create function private.activity_json(a public.activities) returns jsonb
language sql stable set search_path = ''
as $$
 select jsonb_build_object(
  'id', a.id, 'sport_id', a.sport_id, 'activity_date', a.activity_date, 'name', a.name,
  'notes', a.notes, 'duration_s', a.duration_s, 'distance_m', a.distance_m,
  'source', a.source, 'status', a.status, 'version', a.version,
  'created_at', a.created_at, 'updated_at', a.updated_at,
  'run', (select jsonb_build_object('time_s', r.time_s, 'time_kind', r.time_kind, 'continuity', r.continuity, 'rpe', r.rpe)
          from public.run_details r where r.activity_id = a.id),
  'exercises', coalesce((
    select jsonb_agg(jsonb_build_object(
      'name', e.name,
      'sets', coalesce((select jsonb_agg(jsonb_build_object('reps', s.reps, 'weight_kg', s.weight_kg, 'bodyweight', s.is_bodyweight) order by s.position)
                        from public.gym_sets s where s.exercise_id = e.id), '[]'::jsonb)
    ) order by e.position)
    from public.gym_exercises e where e.activity_id = a.id), '[]'::jsonb)
 )
$$;

-- ---------------------------------------------------------------------------
-- RPC: simpan aktivitas (buat atau ubah) dalam satu transaksi, idempoten
-- p_expected_version null = membuat baru; angka = versi yang dilihat form
-- ---------------------------------------------------------------------------
create function public.save_activity(p_request_id uuid, p_activity jsonb, p_expected_version integer default null)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
 uid uuid := auth.uid();
 v_hash text;
 v_receipt private.activity_requests%rowtype;
 v_id uuid; v_sport text; v_date date; v_name text; v_notes text; v_dur integer; v_dist integer;
 v_run jsonb; v_exs jsonb; v_ex jsonb; v_sets jsonb; v_set jsonb;
 v_time integer; v_kind text; v_cont text; v_rpe integer;
 v_ex_name text; v_norm text; v_cat uuid; v_ex_id uuid; v_reps integer; v_kg numeric; v_bw boolean;
 v_existing public.activities%rowtype; v_found boolean;
 v_version integer; v_status text; v_old jsonb; v_new jsonb; v_changed text[] := '{}'; v_result jsonb;
 i integer; j integer;
begin
 if uid is null or not public.owner_access() then
  raise exception 'Owner access required' using errcode = '42501';
 end if;
 if p_request_id is null or p_activity is null or jsonb_typeof(p_activity) <> 'object' then
  raise exception 'payload' using errcode = 'YU422';
 end if;

 -- retry permintaan yang sama dibedakan dari payload baru lewat hash isi
 v_hash := md5(jsonb_build_object('activity', p_activity, 'expected_version', p_expected_version)::text);
 perform pg_advisory_xact_lock(hashtextextended(p_request_id::text, 0));
 select * into v_receipt from private.activity_requests where request_id = p_request_id;
 if found then
  if v_receipt.user_id <> uid or v_receipt.operation <> 'save' or v_receipt.payload_hash <> v_hash then
   raise exception 'request_reused' using errcode = 'YU409';
  end if;
  return v_receipt.result || jsonb_build_object('replayed', true);
 end if;

 -- ---- validasi isi ----
 if jsonb_typeof(p_activity -> 'id') <> 'string' or (p_activity ->> 'id') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
  raise exception 'id' using errcode = 'YU422';
 end if;
 v_id := (p_activity ->> 'id')::uuid;

 v_sport := p_activity ->> 'sport_id';
 if v_sport is null or v_sport not in ('run','gym','swim','padel','other') then
  raise exception 'sport_id' using errcode = 'YU422';
 end if;

 if (p_activity ->> 'activity_date') is null or (p_activity ->> 'activity_date') !~ '^\d{4}-\d{2}-\d{2}$' then
  raise exception 'activity_date' using errcode = 'YU422';
 end if;
 begin
  v_date := (p_activity ->> 'activity_date')::date;
 exception when others then
  raise exception 'activity_date' using errcode = 'YU422';
 end;
 if v_date > (now() at time zone 'Asia/Jakarta')::date then
  raise exception 'activity_date_future' using errcode = 'YU422';
 end if;
 if v_date < date '2000-01-01' then raise exception 'activity_date' using errcode = 'YU422'; end if;

 v_name := private.json_text(p_activity, 'name', 60);
 v_notes := private.json_text(p_activity, 'notes', 500);
 v_run := p_activity -> 'run';
 v_exs := p_activity -> 'exercises';
 if v_run = 'null'::jsonb then v_run := null; end if;
 if v_exs = 'null'::jsonb then v_exs := null; end if;
 if v_exs is not null and jsonb_typeof(v_exs) <> 'array' then raise exception 'exercises' using errcode = 'YU422'; end if;

 if v_sport = 'run' then
  if v_run is null or jsonb_typeof(v_run) <> 'object' then raise exception 'run' using errcode = 'YU422'; end if;
  if v_exs is not null and jsonb_array_length(v_exs) > 0 then raise exception 'exercises' using errcode = 'YU422'; end if;
  v_dist := private.json_int(p_activity, 'distance_m', 1, 200000, true);
  v_time := private.json_int(v_run, 'time_s', 1, 172800, true);
  v_dur := v_time;
  v_kind := coalesce(v_run ->> 'time_kind', 'unknown');
  v_cont := coalesce(v_run ->> 'continuity', 'unknown');      -- tidak pernah diasumsikan nonstop
  if v_kind not in ('moving','elapsed','unknown') then raise exception 'time_kind' using errcode = 'YU422'; end if;
  if v_cont not in ('nonstop','run_walk','stopped','unknown') then raise exception 'continuity' using errcode = 'YU422'; end if;
  v_rpe := private.json_int(v_run, 'rpe', 1, 10, false);
 else
  if v_run is not null then raise exception 'run' using errcode = 'YU422'; end if;
  v_dur := private.json_int(p_activity, 'duration_s', 60, 86400, true);
  if v_sport = 'gym' then
   if (p_activity -> 'distance_m') is not null and (p_activity -> 'distance_m') <> 'null'::jsonb then
    raise exception 'distance_m' using errcode = 'YU422';
   end if;
   v_dist := null;
   if v_exs is not null and jsonb_array_length(v_exs) > 30 then raise exception 'exercises' using errcode = 'YU422'; end if;
  else
   if v_exs is not null and jsonb_array_length(v_exs) > 0 then raise exception 'exercises' using errcode = 'YU422'; end if;
   v_dist := private.json_int(p_activity, 'distance_m', 1, 300000, false);
  end if;
 end if;

 perform private.enable_sport(v_sport);
 if v_name is null then
  select s.label into v_name from public.sports s where s.id = v_sport;
 end if;

 -- ---- buat atau ubah ----
 select * into v_existing from public.activities a where a.id = v_id for update;
 v_found := found;
 if v_found then
  if v_existing.user_id <> uid then raise exception 'not_found' using errcode = 'YU404'; end if;
  if p_expected_version is null or v_existing.version <> p_expected_version then
   raise exception 'version_conflict' using errcode = 'YU409', detail = v_existing.version::text;
  end if;
  v_old := private.activity_json(v_existing);
  update public.activities set
   sport_id = v_sport, activity_date = v_date, name = v_name, notes = v_notes,
   duration_s = v_dur, distance_m = v_dist, version = version + 1, updated_at = now()
  where id = v_id
  returning version into v_version;
  delete from public.run_details where activity_id = v_id;
  delete from public.gym_exercises where activity_id = v_id;
  v_status := 'updated';
 else
  if p_expected_version is not null then raise exception 'not_found' using errcode = 'YU404'; end if;
  begin
   insert into public.activities (id, user_id, sport_id, activity_date, name, notes, duration_s, distance_m, source, status)
   values (v_id, uid, v_sport, v_date, v_name, v_notes, v_dur, v_dist, 'manual', 'confirmed');
  exception when unique_violation then
   raise exception 'version_conflict' using errcode = 'YU409';
  end;
  v_version := 1;
  v_status := 'created';
 end if;

 if v_sport = 'run' then
  insert into public.run_details (activity_id, user_id, time_s, time_kind, continuity, rpe)
  values (v_id, uid, v_time, v_kind, v_cont, v_rpe);
 elsif v_sport = 'gym' and v_exs is not null then
  for i in 0 .. jsonb_array_length(v_exs) - 1 loop
   v_ex := v_exs -> i;
   if jsonb_typeof(v_ex) <> 'object' then raise exception 'exercises.%', i using errcode = 'YU422'; end if;
   v_ex_name := private.json_text(v_ex, 'name', 50);
   if v_ex_name is null then raise exception 'exercises.%.name', i using errcode = 'YU422'; end if;
   v_sets := v_ex -> 'sets';
   if v_sets is null or jsonb_typeof(v_sets) <> 'array' or jsonb_array_length(v_sets) not between 1 and 50 then
    raise exception 'exercises.%.sets', i using errcode = 'YU422';
   end if;
   v_norm := private.normalize_exercise(v_ex_name);
   insert into public.exercise_catalog (user_id, name, name_norm) values (uid, v_ex_name, v_norm)
   on conflict (user_id, name_norm) do nothing;
   select c.id into v_cat from public.exercise_catalog c where c.user_id = uid and c.name_norm = v_norm;
   insert into public.gym_exercises (activity_id, user_id, position, catalog_id, name)
   values (v_id, uid, i, v_cat, v_ex_name) returning id into v_ex_id;
   for j in 0 .. jsonb_array_length(v_sets) - 1 loop
    v_set := v_sets -> j;
    if jsonb_typeof(v_set) <> 'object' then raise exception 'exercises.%.sets.%', i, j using errcode = 'YU422'; end if;
    begin
     v_reps := private.json_int(v_set, 'reps', 1, 1000, true);
    exception when sqlstate 'YU422' then
     raise exception 'exercises.%.sets.%.reps', i, j using errcode = 'YU422';
    end;
    v_bw := coalesce((v_set -> 'bodyweight') = 'true'::jsonb, false);
    if (v_set -> 'bodyweight') is not null and jsonb_typeof(v_set -> 'bodyweight') not in ('boolean','null') then
     raise exception 'exercises.%.sets.%.bodyweight', i, j using errcode = 'YU422';
    end if;
    if (v_set -> 'weight_kg') is null or (v_set -> 'weight_kg') = 'null'::jsonb then
     v_kg := null;
    elsif jsonb_typeof(v_set -> 'weight_kg') <> 'number' or v_bw then
     raise exception 'exercises.%.sets.%.weight_kg', i, j using errcode = 'YU422';
    else
     v_kg := (v_set ->> 'weight_kg')::numeric;
     if v_kg < 0 or v_kg > 1000 or v_kg <> round(v_kg, 2) then
      raise exception 'exercises.%.sets.%.weight_kg', i, j using errcode = 'YU422';
     end if;
    end if;
    insert into public.gym_sets (exercise_id, user_id, position, reps, weight_kg, is_bodyweight)
    values (v_ex_id, uid, j, v_reps, v_kg, v_bw);
   end loop;
  end loop;
 end if;

 -- ---- riwayat (nama field saja) ----
 if v_status = 'updated' then
  select * into v_existing from public.activities a where a.id = v_id;
  v_new := private.activity_json(v_existing);
  select coalesce(array_agg(k order by k), '{}') into v_changed
  from unnest(array['sport_id','activity_date','name','notes','duration_s','distance_m','run','exercises']) as k
  where (v_old -> k) is distinct from (v_new -> k);
 end if;
 insert into public.change_log (user_id, entity, entity_id, action, version, changed_fields)
 values (uid, 'activity', v_id, case when v_status = 'created' then 'create' else 'update' end, v_version, v_changed);

 v_result := jsonb_build_object('id', v_id, 'version', v_version, 'status', v_status);
 insert into private.activity_requests (request_id, user_id, activity_id, operation, payload_hash, result)
 values (p_request_id, uid, v_id, 'save', v_hash, v_result);
 return v_result || jsonb_build_object('replayed', false);
end
$$;
revoke all on function public.save_activity(uuid, jsonb, integer) from public, anon;
grant execute on function public.save_activity(uuid, jsonb, integer) to authenticated;

-- ---------------------------------------------------------------------------
-- RPC: hapus aktivitas beserta detail (cascade), dengan versi dan idempotensi
-- ---------------------------------------------------------------------------
create function public.delete_activity(p_request_id uuid, p_id uuid, p_expected_version integer)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
 uid uuid := auth.uid();
 v_hash text; v_receipt private.activity_requests%rowtype; v_existing public.activities%rowtype; v_result jsonb;
begin
 if uid is null or not public.owner_access() then
  raise exception 'Owner access required' using errcode = '42501';
 end if;
 if p_request_id is null or p_id is null or p_expected_version is null then
  raise exception 'payload' using errcode = 'YU422';
 end if;
 v_hash := md5(jsonb_build_object('id', p_id, 'expected_version', p_expected_version)::text);
 perform pg_advisory_xact_lock(hashtextextended(p_request_id::text, 0));
 select * into v_receipt from private.activity_requests where request_id = p_request_id;
 if found then
  if v_receipt.user_id <> uid or v_receipt.operation <> 'delete' or v_receipt.payload_hash <> v_hash then
   raise exception 'request_reused' using errcode = 'YU409';
  end if;
  return v_receipt.result || jsonb_build_object('replayed', true);
 end if;
 select * into v_existing from public.activities a where a.id = p_id for update;
 if not found or v_existing.user_id <> uid then raise exception 'not_found' using errcode = 'YU404'; end if;
 if v_existing.version <> p_expected_version then
  raise exception 'version_conflict' using errcode = 'YU409', detail = v_existing.version::text;
 end if;
 delete from public.activities where id = p_id;
 insert into public.change_log (user_id, entity, entity_id, action, version)
 values (uid, 'activity', p_id, 'delete', v_existing.version);
 v_result := jsonb_build_object('id', p_id, 'deleted', true);
 insert into private.activity_requests (request_id, user_id, activity_id, operation, payload_hash, result)
 values (p_request_id, uid, p_id, 'delete', v_hash, v_result);
 return v_result || jsonb_build_object('replayed', false);
end
$$;
revoke all on function public.delete_activity(uuid, uuid, integer) from public, anon;
grant execute on function public.delete_activity(uuid, uuid, integer) to authenticated;

-- ---------------------------------------------------------------------------
-- RPC baca: daftar aktivitas milik pemilik beserta detail, dengan filter
-- ---------------------------------------------------------------------------
create function public.list_activities(p_from date default null, p_to date default null, p_sport text default null)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare uid uuid := auth.uid(); v_items jsonb; v_total integer;
begin
 if uid is null or not public.owner_access() then
  raise exception 'Owner access required' using errcode = '42501';
 end if;
 select count(*) into v_total from public.activities a
 where a.user_id = uid and (p_from is null or a.activity_date >= p_from) and (p_to is null or a.activity_date <= p_to)
   and (p_sport is null or a.sport_id = p_sport);
 select coalesce(jsonb_agg(private.activity_json(x.a) order by (x.a).activity_date desc, (x.a).created_at desc), '[]'::jsonb) into v_items
 from (
  select a from public.activities a
  where a.user_id = uid and (p_from is null or a.activity_date >= p_from) and (p_to is null or a.activity_date <= p_to)
    and (p_sport is null or a.sport_id = p_sport)
  order by a.activity_date desc, a.created_at desc
  limit 500
 ) x;
 return jsonb_build_object('items', v_items, 'total', v_total, 'truncated', v_total > 500);
end
$$;
revoke all on function public.list_activities(date, date, text) from public, anon;
grant execute on function public.list_activities(date, date, text) to authenticated;

-- Saran nama gerakan dari katalog milik pemilik (hanya berasal dari input nyata)
create function public.list_exercise_names() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare uid uuid := auth.uid();
begin
 if uid is null or not public.owner_access() then
  raise exception 'Owner access required' using errcode = '42501';
 end if;
 return coalesce((select jsonb_agg(c.name order by c.name_norm) from public.exercise_catalog c where c.user_id = uid), '[]'::jsonb);
end
$$;
revoke all on function public.list_exercise_names() from public, anon;
grant execute on function public.list_exercise_names() to authenticated;

commit;

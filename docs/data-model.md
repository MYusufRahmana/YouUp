# Model data — YouUp

> Amendemen 10 Desember 2026: arahan pemilik terbaru menetapkan database awal kosong tanpa seed/demo. Koreksi review dan status implementasi ada di [review-corrections.md](review-corrections.md) dan [implementation-status.md](implementation-status.md). Ketentuan amendemen mengungguli usulan lama yang bertentangan.


| | |
| --- | --- |
| Status | **Rancangan untuk ditinjau.** Belum ada migrasi yang dibuat atau dijalankan |
| Tanggal | 10 Desember 2026 |
| Basis data | PostgreSQL (Supabase) |
| Terkait | [architecture.md](architecture.md), [open-decisions.md](open-decisions.md), [PRD.md](../PRD.md) bagian 8–9 |

Dokumen ini menggantikan DESIGN.md B4. Perubahan terhadap versi tersebut dirangkum di bagian 9.

---

## 1. Prinsip

1. **Satuan baku:** meter, detik, kilogram, tanggal lokal `date` (`YYYY-MM-DD` menurut zona pengguna), stempel waktu `timestamptz` (UTC) [PRD 8.1].
2. **Per pengguna:** akses memerlukan owner_access selain pembatasan user_id; hak tulis langsung dicabut dan RPC menegakkan aturan bisnis. Setiap tabel milik pengguna punya `user_id uuid not null references auth.users on delete cascade` dan RLS `using (user_id = auth.uid()) with check (user_id = auth.uid())`. Tabel acuan global (`sports`, `program_templates`) hanya bisa dibaca.
3. **Kosong berarti tidak diketahui.** Kolom opsional bernilai `null`, bukan 0 atau nilai tebakan. Pilihan berlabel memakai nilai `unknown`.
4. **Turunan tidak disimpan.** Hari aktif, status api, streak, progres, status program, dan status "selesai" sesi rencana dihitung dari data mentah.
5. **Id dari klien** untuk `activities` dan `workout_sessions`, sehingga simpan ulang bersifat idempoten dan bisa dilakukan offline.
6. **Hari dalam minggu** memakai ISO: 1 = Senin … 7 = Minggu.
7. **Waktu dibuat/diubah:** `created_at timestamptz not null default now()`; `updated_at` diisi trigger pada tabel yang bisa diubah.
8. **Penulisan multi-tabel** lewat fungsi RPC dalam satu transaksi.

## 2. ERD

Field yang ditampilkan hanya yang penting; daftar lengkap ada di bagian 3.

```mermaid
erDiagram
  PROFILES ||--o{ ACTIVITIES : memiliki
  PROFILES ||--o{ DAILIES : memiliki
  PROFILES ||--o{ GOALS : memiliki
  PROFILES ||--o{ EVENTS : memiliki
  PROFILES ||--o{ PROGRAMS : memiliki
  PROFILES ||--o| WORKOUT_SESSIONS : "maks. satu terbuka"
  PROFILES ||--o{ EXERCISE_CATALOG : memiliki
  PROFILES ||--o{ ATTACHMENTS : memiliki
  PROFILES ||--o{ CHANGE_LOG : mencatat

  SPORTS ||--o{ ACTIVITIES : jenis
  SPORTS ||--o{ EVENTS : jenis
  SPORTS ||--o{ WORKOUT_SESSIONS : jenis

  ACTIVITIES ||--o| RUN_DETAILS : "detail lari"
  ACTIVITIES ||--o{ GYM_EXERCISES : "gerakan berurutan"
  GYM_EXERCISES ||--o{ GYM_SETS : "set berurutan"
  EXERCISE_CATALOG ||--o{ GYM_EXERCISES : "dirujuk (opsional)"

  DAILIES ||--o{ DAILY_COMPLETIONS : "satu per tanggal"

  ATTACHMENTS ||--o{ EXTRACTIONS : "hasil baca"
  ATTACHMENTS |o--o{ ACTIVITIES : bukti
  EXTRACTIONS }o--o| ACTIVITIES : "dikonfirmasi menjadi"

  PROGRAM_TEMPLATES |o--o{ PROGRAMS : "disalin dari"
  EVENTS |o--o{ PROGRAMS : "menuju (opsional)"
  PROGRAMS ||--o{ PROGRAM_SESSIONS : "pola mingguan"
  PROGRAMS ||--o{ PLANNED_SESSIONS : "jadwal per tanggal"
  PROGRAM_SESSIONS |o--o{ PLANNED_SESSIONS : "asal"
  PLANNED_SESSIONS |o--o| ACTIVITIES : "diselesaikan oleh"
  PLANNED_SESSIONS |o--o{ WORKOUT_SESSIONS : "dijalankan dari"
  GOALS }o--o| ACTIVITIES : "tercapai oleh"

  PROFILES {
    uuid user_id PK
    text display_name
    text timezone "default Asia/Jakarta"
    bool screenshot_ai
  }
  SPORTS {
    text id PK "run, gym, swim, padel, other"
    text label
    text distance_rule "required | optional | none"
  }
  ACTIVITIES {
    uuid id PK "dibuat klien"
    uuid user_id FK
    text sport_id FK
    date activity_date "tanggal latihan lokal"
    text name
    int duration_s "waktu aktif"
    int distance_m "null bila tidak ada"
    int paused_s "dari sesi"
    timestamptz started_at
    timestamptz ended_at
    text source "manual | screenshot | session | import"
    text status "draft | confirmed"
    uuid session_id UK
    uuid planned_session_id UK
    uuid attachment_id FK
  }
  RUN_DETAILS {
    uuid activity_id PK
    int time_s
    text time_kind
    text continuity
    smallint rpe
  }
  GYM_EXERCISES {
    uuid id PK
    uuid activity_id FK
    smallint position
    uuid catalog_id FK
    text name "salinan nama"
  }
  GYM_SETS {
    uuid id PK
    uuid exercise_id FK
    smallint position
    smallint reps
    numeric weight_kg "null = tidak dicatat"
    bool is_bodyweight
  }
  EXERCISE_CATALOG {
    uuid id PK
    text name
    text name_norm UK
  }
  WORKOUT_SESSIONS {
    uuid id PK "dibuat klien"
    uuid user_id UK
    text status "running | paused | ended"
    timestamptz started_at
    bigint acc_ms
    bigint paused_ms
    int version
  }
  DAILIES {
    uuid id PK
    text name
    text schedule
    smallint_arr weekdays
    date start_date
    date archived_on
  }
  DAILY_COMPLETIONS {
    uuid daily_id PK
    date on_date PK
  }
  GOALS {
    uuid id PK
    text kind
    int distance_m
    int time_limit_s
    bool strict_under
    bool require_nonstop
    text status
  }
  EVENTS {
    uuid id PK
    text sport_id FK
    date event_date
    int distance_m
    int target_time_s
  }
  PROGRAMS {
    uuid id PK
    date start_on "null = Tersimpan"
    date end_on "akhir efektif"
    uuid event_id FK
    jsonb goal
  }
  PROGRAM_SESSIONS {
    uuid id PK
    uuid program_id FK
    smallint weekday "1-7"
    text kind
    jsonb target
    jsonb per_week
  }
  PLANNED_SESSIONS {
    uuid id PK
    uuid program_id FK
    date original_on
    date scheduled_on
    text status "planned | skipped"
  }
  ATTACHMENTS {
    uuid id PK
    text sha256 UK
    text storage_path
  }
  EXTRACTIONS {
    uuid id PK
    uuid attachment_id FK
    text status
    jsonb normalized
    uuid activity_id FK
  }
  CHANGE_LOG {
    bigint id PK
    text entity
    uuid entity_id
    text action
    jsonb before
    jsonb after
  }
```

## 3. Struktur tabel

DDL berikut adalah rancangan. Kolom `user_id`, RLS, `created_at`, dan trigger `updated_at` tidak diulang di setiap tabel kecuali relevan. Urutan pembuatan ada di bagian 8.

### 3.1 Profil dan acuan

```sql
create table profiles (
  user_id uuid primary key references auth.users on delete cascade,
  display_name text not null default 'Pelari' check (char_length(display_name) between 1 and 24),
  timezone text not null default 'Asia/Jakarta',          -- OD-08
  flame_scale numeric(3,2) not null default 1 check (flame_scale between 0.7 and 1.3),
  animations boolean not null default true,
  theme text not null default 'system' check (theme in ('system','light','dark')),
  screenshot_ai boolean not null default true,
  screenshot_notice_at timestamptz,                         -- kapan pemberitahuan AI ditampilkan
  context jsonb,                                            -- opsional: pengalaman, hari tersedia, alat, batasan (FR-01)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- data acuan global; hanya bisa dibaca pengguna (OD-06)
create table sports (
  id text primary key,                                      -- 'run','gym','swim','padel','other'
  label text not null,                                      -- 'Lari', 'Gym', ...
  icon text not null,
  distance_rule text not null check (distance_rule in ('required','optional','none')),
  duration_required boolean not null,                       -- run: false (waktu di run_details), lainnya: true
  position smallint not null,
  active boolean not null default true
);
```

### 3.2 Aktivitas

```sql
create table activities (
  id uuid primary key,                                      -- dibuat klien (idempoten)
  user_id uuid not null references auth.users on delete cascade,
  sport_id text not null references sports,
  activity_date date not null,                              -- tanggal latihan lokal, bukan tanggal unggah
  name text not null check (char_length(name) between 1 and 60),  -- kosong di form → label jenis
  duration_s integer check (duration_s between 1 and 86400),      -- waktu aktif (tanpa jeda)
  distance_m integer check (distance_m between 1 and 300000),     -- satu tempat untuk semua jenis
  paused_s integer check (paused_s >= 0),                   -- hanya dari sesi; null bila manual
  started_at timestamptz,                                   -- hanya dari sesi
  ended_at timestamptz,
  session_kind text,                                        -- padel: practice|match; lari: easy|long|tempo|interval|recovery|race
  notes text check (char_length(notes) <= 300),
  source text not null check (source in ('manual','screenshot','session','import')),
  status text not null default 'confirmed' check (status in ('draft','confirmed')),  -- OD-10
  session_id uuid unique,                                   -- satu sesi → satu aktivitas
  planned_session_id uuid references planned_sessions on delete set null,
  attachment_id uuid references attachments on delete set null,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ended_at is null or started_at is null or ended_at >= started_at)
);
create unique index activities_one_per_plan on activities (planned_session_id) where planned_session_id is not null;
create index on activities (user_id, activity_date desc);
create index on activities (user_id, sport_id, activity_date desc);

create table run_details (
  activity_id uuid primary key references activities on delete cascade,
  time_s integer not null check (time_s > 0),               -- waktu lari sesuai sumber
  time_kind text not null default 'unknown' check (time_kind in ('moving','elapsed','unknown')),
  source_pace_s integer check (source_pace_s > 0),          -- pace dari sumber, disimpan terpisah
  continuity text not null default 'unknown' check (continuity in ('nonstop','run_walk','stopped','unknown')),
  rpe smallint check (rpe between 1 and 10),
  elevation_gain_m integer, avg_hr smallint, cadence smallint    -- null bila tidak ada; tidak ditampilkan bila null
);
```

Aturan yang dijaga RPC `save_activity` (tidak bisa dinyatakan sebagai `check` sederhana):

- `activity_date ≤ hari ini` menurut `profiles.timezone`.
- Lari: `distance_m` wajib, ≤ 200.000 m, dan ada baris `run_details`. `duration_s` = `time_s` bila aktivitas manual atau dari screenshot; bila dari sesi, `duration_s` = waktu aktif sesi.
- Gym: `duration_s` wajib; gerakan dan set opsional.
- Renang/padel/lainnya: `duration_s` wajib (1–1440 menit); jarak opsional; tidak dikonversi ke km lari.
- Nama kosong → `sports.label`.
- `sport_id` harus `active`.

### 3.3 Gym

```sql
create table exercise_catalog (                             -- OD-07
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 50),
  name_norm text not null,                                  -- lower(trim(collapse spaces))
  default_load text not null default 'weight' check (default_load in ('weight','bodyweight')),
  archived_at timestamptz,
  unique (user_id, name_norm)
);

create table gym_exercises (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references activities on delete cascade,
  position smallint not null check (position >= 0),
  catalog_id uuid references exercise_catalog on delete set null,
  name text not null,                                       -- salinan saat dicatat; tetap terbaca bila katalog diubah
  load_mode text not null default 'total' check (load_mode in ('total','per_hand')),
  unique (activity_id, position)
);

create table gym_sets (
  id uuid primary key default gen_random_uuid(),
  exercise_id uuid not null references gym_exercises on delete cascade,
  position smallint not null check (position >= 0),
  reps smallint not null check (reps > 0),                  -- hanya set yang selesai disimpan
  target_reps smallint check (target_reps > 0),
  weight_kg numeric(6,2) check (weight_kg >= 0),            -- null = tidak dicatat; 0 = nol kg
  is_bodyweight boolean not null default false,             -- BW dibedakan dari 0 dan null
  check (not (is_bodyweight and weight_kg is not null)),
  unique (exercise_id, position)
);
```

- Saat menyimpan, nama gerakan dinormalisasi lalu dicocokkan ke katalog. Bila belum ada, entri katalog dibuat otomatis.
- Acuan "Sebelumnya": set dari aktivitas gym terkonfirmasi terakhir dengan `catalog_id` yang sama (fallback: `name_norm` sama), tidak termasuk sesi yang sedang berjalan [PRD FR-05].
- Form manual yang mengisi "3 set × 10 rep × 40 kg" disimpan sebagai 3 baris `gym_sets` identik → [OD-09](open-decisions.md#od-09).

### 3.4 Sesi latihan aktif

```sql
create table workout_sessions (
  id uuid primary key,                                      -- dibuat klien
  user_id uuid not null references auth.users on delete cascade,
  sport_id text not null references sports,
  name text not null,
  source text not null check (source in ('free','plan','template')),
  planned_session_id uuid references planned_sessions on delete set null,
  status text not null check (status in ('running','paused','ended')),
  started_at timestamptz not null,
  seg_start timestamptz,                                    -- awal segmen berjalan saat ini
  acc_ms bigint not null default 0 check (acc_ms >= 0),     -- akumulasi waktu aktif segmen sebelumnya
  paused_ms bigint not null default 0 check (paused_ms >= 0),
  pause_start timestamptz,
  ended_at timestamptz,
  target jsonb,                                             -- {km?, min?}
  gym jsonb,                                                -- {rest_default_s, active, exercises:[{name, catalog_id?, sets:[{target_reps, reps, weight_kg, bw, done}]}]}
  rest jsonb,                                               -- {ends_at} atau {paused_left_ms}; null bila tidak istirahat
  kind text,                                                -- padel: practice|match; lainnya: nama aktivitas
  notes text,
  version integer not null default 1,                       -- optimistic concurrency
  updated_at timestamptz not null default now(),
  check ((status = 'running') = (seg_start is not null)),
  check ((status = 'paused') = (pause_start is not null)),
  check ((status = 'ended') = (ended_at is not null))
);
create unique index workout_sessions_one_open on workout_sessions (user_id);
```

- **Persiapan** tidak disimpan; baris dibuat saat sesi dimulai.
- Waktu aktif sekarang = `acc_ms + (status = 'running' ? now − seg_start : 0)`. Waktu jeda = `paused_ms + (status = 'paused' ? now − pause_start : 0)`.
- `save_workout_session(id, review)`: bila sudah ada `activities.session_id = id`, kembalikan aktivitas itu. Bila belum, buat aktivitas (`source = 'session'`, `activity_date` = tanggal lokal `started_at`, `duration_s` = waktu aktif, `paused_s`, `started_at`, `ended_at`), detail lari/gym (hanya set `done`), dan tautan `planned_session_id`. Setelah itu hapus baris sesi dan catat log. Semua dalam satu transaksi.
- `discard_workout_session(id)`: hapus baris dan catat `change_log` (`action = 'discard'`) beserta ringkasannya.

### 3.5 Daily

```sql
create table dailies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  schedule text not null check (schedule in ('daily','weekdays')),
  weekdays smallint[] not null default '{}',                -- ISO 1–7; wajib terisi bila 'weekdays'
  start_date date not null,
  archived_on date,                                         -- tidak tampil mulai tanggal ini; riwayat tetap
  position smallint not null default 0,
  is_sample boolean not null default false,
  check (schedule = 'daily' or cardinality(weekdays) > 0),
  check (weekdays <@ array[1,2,3,4,5,6,7]::smallint[])
);

create table daily_completions (
  daily_id uuid not null references dailies on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  on_date date not null,
  completed_at timestamptz not null default now(),
  primary key (daily_id, on_date)                           -- satu penyelesaian per daily per tanggal
);
create index on daily_completions (user_id, on_date);
```

RPC `set_daily_completion(daily_id, on_date, completed, operation_id, expected_version)` menolak tanggal masa depan dan tanggal sebelum `start_date`. Daily tidak punya kolom jarak atau durasi, jadi tidak pernah menjadi volume latihan [PRD FR-10].

### 3.6 Target

```sql
create table goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  kind text not null check (kind in ('distance_time','distance_nonstop','gym_frequency')),
  title text not null,                                      -- "10K dalam 60 menit"
  distance_m integer check (distance_m > 0),
  time_limit_s integer check (time_limit_s > 0),
  strict_under boolean not null default false,              -- true: < batas (sub-60); false: ≤ batas
  require_nonstop boolean not null default false,
  per_week smallint check (per_week between 1 and 14),      -- gym_frequency
  target_date date,                                         -- belum ditentukan pemilik (PRD 13.2)
  priority smallint not null default 1,
  status text not null default 'active' check (status in ('active','achieved','archived')),
  achieved_activity_id uuid references activities on delete set null,
  achieved_at date
);
```

- Seed untuk pemilik: (1) 10K `time_limit_s = 3600`, ditampilkan dua capaian ≤ 60:00 dan < 60:00 [PRD 3.2]; (2) 21,1 km `require_nonstop`.
- Status capaian dihitung dari aktivitas terkonfirmasi. `achieved_*` hanya cache yang dihitung ulang bila aktivitas acuannya diubah atau dihapus. Label "laporan pengguna" dipakai karena data tidak berasal dari sensor [PRD FR-02].

### 3.7 Event

```sql
create table events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  sport_id text not null references sports,
  name text not null check (char_length(name) between 1 and 60),
  event_date date not null,                                 -- boleh masa depan
  distance_m integer check (distance_m > 0),
  location text check (char_length(location) <= 40),
  status text not null default 'plan' check (status in ('plan','registered')),
  target_time_s integer check (target_time_s > 0),
  result_time_s integer check (result_time_s > 0),          -- untuk event berjarak
  result_text text check (char_length(result_text) <= 40),  -- untuk lainnya, misalnya "Semifinal"
  notes text,
  is_sample boolean not null default false,
  check (target_time_s is null or distance_m is not null)
);
```

### 3.8 Program

```sql
create table program_templates (                            -- acuan global, hanya baca
  id text primary key,                                      -- 'mix','10k','hm','gym3'
  name text not null, version integer not null,
  weeks smallint, description text,
  sessions jsonb not null                                   -- daftar sesi mingguan seperti program_sessions
);

create table programs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  template_id text references program_templates,
  template_version integer,
  event_id uuid references events on delete set null,
  weeks smallint check (weeks between 1 and 52),            -- null = tanpa batas atau mengikuti event
  start_on date,                                            -- null = Tersimpan
  end_on date,                                              -- akhir efektif; null = tanpa batas
  end_reason text check (end_reason in ('weeks','event','stopped','trimmed')),
  goal jsonb,                                               -- {km, sec, runs, gym, generator_version} bila dari target
  is_sample boolean not null default false,
  check (end_on is null or (start_on is not null and end_on >= start_on)),  -- program yang belum mulai lalu dihentikan kembali ke start_on = null
  -- satu program berjalan per tanggal (butuh ekstensi btree_gist)
  exclude using gist (user_id with =, daterange(start_on, end_on, '[]') with &&) where (start_on is not null)
);

create table program_sessions (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references programs on delete cascade,
  weekday smallint not null check (weekday between 1 and 7),
  position smallint not null default 0,
  kind text not null,                                       -- sport id atau 'rest'
  name text not null,
  target jsonb,                                             -- {km?, min?, exercises?:[[nama,set,rep]]}
  detail text check (char_length(detail) <= 200),
  per_week jsonb,                                           -- generator: [{name?,km?,detail?} | null] per indeks minggu
  once boolean not null default false                       -- hanya muncul di minggu yang terisi (hari H)
);

create table planned_sessions (                             -- materialized, OD-05
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  program_id uuid not null references programs on delete cascade,
  program_session_id uuid references program_sessions on delete set null,
  week_index smallint not null,
  original_on date not null,
  scheduled_on date not null,                               -- ≠ original_on berarti dipindah
  kind text not null, name text not null, target jsonb, detail text,
  status text not null default 'planned' check (status in ('planned','skipped')),
  unique (program_session_id, original_on)
);
create index on planned_sessions (user_id, scheduled_on);
```

Status turunan:

- Status program: `saved` (tanpa `start_on`), `scheduled` (`start_on` > hari ini), `done` (`end_on` < hari ini), `active` (selain itu).
- Status sesi rencana: `done` bila ada aktivitas terkonfirmasi dengan `planned_session_id` itu; `skipped` bila `status = 'skipped'`; `moved` bila `scheduled_on ≠ original_on`; selain itu `planned`. Status "selesai" tidak disimpan dua kali.
- `end_on` dihitung saat aktivasi atau perubahan: event → `event_date`; `weeks` → `start_on + weeks×7 − 1`; tanpa batas → `null`. Trigger pada `events` memperbarui `end_on` program tertaut bila tanggal event berubah atau event dihapus.

RPC:

- `activate_program(id, start_on)`: memotong program yang tumpang tindih (yang berjalan: `end_on = start_on − 1`, `end_reason = 'trimmed'`; yang mulai setelahnya: `start_on = null`), menetapkan `end_on`, lalu memanggil `regenerate_planned_sessions`. Daftar program yang terdampak dikembalikan untuk ditampilkan di pesan.
- `regenerate_planned_sessions(program_id, from_date)`: hapus baris dengan `original_on ≥ from_date`, `status = 'planned'`, `scheduled_on = original_on`, dan tanpa aktivitas tertaut; lalu buat ulang dari `program_sessions` (memakai `per_week[week_index]`, melewati `null`, dan `once`) sampai `end_on`. Program tanpa batas dibuat 8 minggu ke depan dan diperpanjang saat dibuka.

### 3.9 Lampiran dan ekstraksi

```sql
create table attachments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  storage_path text not null,                               -- screenshots/{user_id}/{uuid}
  sha256 text not null,
  mime text not null check (mime in ('image/jpeg','image/png','image/webp','image/gif')),
  bytes integer not null check (bytes between 1 and 10485760),
  width integer, height integer,
  uploaded_at timestamptz not null default now(),           -- ≠ tanggal latihan
  unique (user_id, sha256)                                  -- unggahan ulang memakai baris ini + peringatan
);

create table extractions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  attachment_id uuid not null references attachments on delete cascade,
  model text not null,
  prompt_version text not null,
  status text not null check (status in ('filled','none','failed','cancelled')),
  raw jsonb,                                                -- respons model (tanpa gambar)
  normalized jsonb,                                         -- setelah validasi dan batas wajar
  filled_fields text[] not null default '{}',
  input_tokens integer, output_tokens integer, latency_ms integer,
  activity_id uuid references activities on delete set null,  -- diisi saat pengguna menyimpan
  corrected_fields text[],                                  -- field otomatis yang diubah pengguna sebelum simpan
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create table usage_counters (
  user_id uuid not null references auth.users on delete cascade,
  kind text not null,                                       -- 'screenshot_read'
  on_date date not null,
  count integer not null default 0,
  primary key (user_id, kind, on_date)
);
```

Akurasi baca (target ≥ 90%) = 1 − (jumlah `corrected_fields` ÷ jumlah `filled_fields`) pada ekstraksi yang sudah ditinjau. Angka ini melengkapi set uji 30 screenshot.

### 3.10 Riwayat perubahan

```sql
create table change_log (
  id bigserial primary key,
  user_id uuid not null references auth.users on delete cascade,
  entity text not null,                                     -- 'activity','program','event','daily','session','demo'
  entity_id uuid,
  action text not null check (action in ('create','update','delete','discard','activate','stop','reset')),
  before jsonb, after jsonb,                                -- snapshot ringkas, tanpa isi gambar
  at timestamptz not null default now()
);
create index on change_log (user_id, at desc);
```

Yang dicatat (trigger atau RPC): ubah/hapus aktivitas beserta detailnya, simpan/buang sesi, aktivasi/penghentian/hapus program, ubah tanggal atau hapus event, arsip/hapus daily, reset demo. Centang daily tidak dicatat karena terlalu sering dan sudah punya `completed_at`.

## 4. Constraint unik

| Constraint | Menjaga |
| --- | --- |
| `activities.id` (dari klien) | Simpan manual ganda → upsert baris yang sama |
| `activities.session_id unique` | Satu sesi → satu aktivitas |
| `activities_one_per_plan` (parsial) | Satu sesi rencana diselesaikan satu aktivitas |
| `workout_sessions_one_open (user_id)` | Satu sesi terbuka per pengguna |
| `daily_completions (daily_id, on_date)` | Satu penyelesaian per daily per tanggal |
| `exercise_catalog (user_id, name_norm)` | Satu entri katalog per nama gerakan |
| `gym_exercises (activity_id, position)`, `gym_sets (exercise_id, position)` | Urutan tidak ganda |
| `attachments (user_id, sha256)` | Deteksi screenshot yang sama |
| `planned_sessions (program_session_id, original_on)` | Satu baris rencana per sesi pola per tanggal |
| `programs` exclusion pada `daterange(start_on, end_on)` | Satu program berjalan per tanggal |
| `usage_counters (user_id, kind, on_date)` | Batas harian baca screenshot |

## 5. Aturan penghapusan dan koreksi

| Aksi | Akibat | Turunan yang berubah |
| --- | --- | --- |
| Hapus aktivitas (dengan konfirmasi) | Cascade ke `run_details`, `gym_exercises`, `gym_sets`. Lampiran tetap; `extractions.activity_id` → null. Sesi rencana tertaut kembali belum selesai. Snapshot ke `change_log` | Api, streak, progres, target, perkiraan event, status sesi rencana |
| Ubah tanggal aktivitas | Validasi ≤ hari ini; tautan sesi rencana tetap | Api dan streak tanggal lama dan baru |
| Ubah angka aktivitas dari sesi | Diizinkan; `started_at`, `ended_at`, `paused_s` tetap sebagai fakta sesi; perubahan dicatat → [OD-11](open-decisions.md#od-11) | Progres, target |
| Hapus lampiran | Berkas di Storage dihapus; `activities.attachment_id` → null; `extractions` ikut terhapus. Angka aktivitas tetap; UI memberi tahu bukti sumber hilang [PRD FR-16] | Tidak ada |
| Buang sesi | Baris sesi dihapus; log `discard` | Tidak ada (sesi belum dihitung) |
| Arsip daily | `archived_on` diisi; penyelesaian lama tetap | Tidak ada untuk tanggal lampau |
| Hapus daily permanen (konfirmasi, menyebut jumlah penyelesaian) | Cascade ke `daily_completions` | Api dan streak tanggal terkait |
| Batal centang daily | Baris penyelesaian dihapus | Api dan streak tanggal itu |
| Ubah tanggal event | Trigger memperbarui `end_on` program tertaut lalu meregenerasi rencana mulai hari ini | Status program, jadwal |
| Hapus event | `programs.event_id` → null; program mempertahankan `end_on` = tanggal event [PRD FR-12] | Tidak ada |
| Hentikan program | `end_on = kemarin` (`stopped`) atau `start_on = null` bila belum mulai; baris rencana masa depan yang belum tertaut dihapus | Jadwal |
| Hapus program (konfirmasi) | Cascade ke `program_sessions` dan `planned_sessions`; `activities.planned_session_id` → null; aktivitas tetap | Tidak ada pada api/streak |
| Ubah program aktif | Regenerasi mulai hari ini (bagian 3.8) | Jadwal mendatang |
| Arsip entri katalog gerakan | `archived_at`; riwayat tetap merujuk | Tidak ada |
| Ubah/arsip target | Riwayat capaian tidak dihapus [PRD FR-02] | Kartu progres |
| Reset demo | Tidak tersedia pada produksi; seed kosong | Tidak ada |
| Hapus akun | Cascade semua tabel dan berkas Storage | — |

## 6. Perhitungan turunan

| Turunan | Definisi | Implementasi |
| --- | --- | --- |
| Hari ini | `todayIn(profile.timezone, now)` | `domain/dates.ts` |
| Hari aktif | `{activity_date | status = 'confirmed'} ∪ {on_date}` dari penyelesaian daily, ≤ hari ini | `domain/streak.ts`, view `v_active_dates` |
| Status api tanggal D | Merah ⇔ D ∈ hari aktif | `domain/streak.ts` |
| Streak berjalan | Lihat architecture 7.4 (masa tenggang kemarin) | `currentStreak()` |
| Streak terpanjang | Rangkaian tanggal berurutan terpanjang | `longestStreak()` |
| Pace | `time_s ÷ (distance_m / 1000)` | `domain/pace.ts` |
| Pace gabungan | Σ waktu ÷ Σ jarak | `domain/pace.ts` |
| Perkiraan event | Riegel dari lari tercepat (pace) ≥ 3 km: `T × (D2/D1)^1,06`, berlabel "Perkiraan" | `domain/pace.ts` |
| Kesiapan event | Lari terjauh 28 hari terakhir ÷ jarak event | `domain/progress.ts` |
| Minggu | Senin–Minggu di zona pengguna | `domain/dates.ts` |
| Status program dan sesi rencana | Bagian 3.8 | `domain/program.ts` |

## 7. Ekspor

JSON (versi skema disertakan):

```json
{
  "schema_version": 1,
  "exported_at": "2026-12-10T08:00:00Z",
  "units": { "distance": "m", "time": "s", "weight": "kg" },
  "timezone": "Asia/Jakarta",
  "profile": {},
  "activities": [{ "id": "…", "sport_id": "run", "activity_date": "2026-12-09", "source": "manual", "status": "confirmed", "run": {}, "gym": [] }],
  "dailies": [], "daily_completions": [],
  "goals": [], "events": [],
  "programs": [{ "sessions": [], "planned": [] }],
  "attachments": [{ "id": "…", "sha256": "…", "uploaded_at": "…" }],
  "change_log": []
}
```

Berkas gambar tidak masuk JSON, hanya metadatanya. CSV berisi satu baris per aktivitas: tanggal, jenis, nama, jarak km, durasi, pace, cara lari, RPE, sumber.

## 8. Urutan migrasi

1. Ekstensi: `pgcrypto` (UUID), `btree_gist` (exclusion constraint).
2. `profiles`, `sports` (+ seed), `program_templates` (+ seed).
3. `attachments`, `events`, `programs`, `program_sessions`, `planned_sessions`.
4. `activities`, `run_details`, `exercise_catalog`, `gym_exercises`, `gym_sets`, `extractions`.
5. `workout_sessions`, `dailies`, `daily_completions`, `goals`, `usage_counters`, `change_log`.
6. RLS, trigger (`updated_at`, validasi tanggal, `end_on` program dari event, change_log), view `v_active_dates`.
7. RPC: `save_activity`, `set_daily_completion`, `save_workout_session`, `discard_workout_session`, `activate_program`, `regenerate_planned_sessions`, `reset_demo`.

## 9. Perubahan terhadap DESIGN.md B4 (v1.0)

| Perubahan | Alasan |
| --- | --- |
| `enum sport` → tabel `sports` | PRD FR-03: jenis bisa ditambah tanpa mengubah struktur (OD-06) |
| `run_details.distance_m` dihapus; jarak hanya di `activities.distance_m` | Menghindari dua sumber jarak |
| `activities` + `paused_s`, `started_at`, `ended_at` | Durasi berjalan, jeda, dan total dibedakan setelah sesi disimpan |
| `activities.id` tanpa default (dari klien) | Idempotensi simpan manual dan offline |
| Indeks unik parsial `planned_session_id` | Satu sesi rencana diselesaikan satu aktivitas |
| Tabel `exercise_catalog`, `gym_exercises.catalog_id`, `gym_sets.target_reps` | Katalog gerakan dan acuan "Sebelumnya" (OD-07) |
| Tabel `goals` | PRD FR-02 belum punya tabel |
| `programs.end_on` efektif + exclusion constraint + `end_reason`, `template_version` | Satu program per tanggal dijaga database |
| `planned_sessions` materialized; status hanya `planned`/`skipped`; `done` dan `moved` diturunkan | OD-05; satu sumber kebenaran |
| `dailies.weekdays` ISO 1–7 (sebelumnya 0 = Minggu) | Satu konvensi hari |
| `events.result` dipisah menjadi `result_time_s` dan `result_text` | Hasil waktu bisa dihitung, hasil teks tetap ada |
| `extractions` + `prompt_version`, `filled_fields`, `activity_id`, `corrected_fields`, `reviewed_at`, status `cancelled` | Audit dan pengukuran akurasi |
| `profiles.screenshot_notice_at`, `context`; `is_demo` dihapus (demo ditandai per baris `is_sample`) | Pemberitahuan satu kali FR-08; konteks FR-01 |
| Tabel `usage_counters` | Batas laju tanpa layanan tambahan |
| `change_log` + `before`/`after`, daftar aksi | Riwayat perubahan penting yang jelas |

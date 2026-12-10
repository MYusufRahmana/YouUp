# Arsitektur — YouUp (nama kerja: StravaRun)

> Amendemen 10 Desember 2026: arahan pemilik terbaru menetapkan database awal kosong tanpa seed/demo. Koreksi review dan status implementasi ada di [review-corrections.md](review-corrections.md) dan [implementation-status.md](implementation-status.md). Ketentuan amendemen mengungguli usulan lama yang bertentangan.


| | |
| --- | --- |
| Status | **Rancangan untuk ditinjau.** Belum ada kode aplikasi yang dibangun |
| Tanggal | 10 Desember 2026 |
| Sumber kebutuhan | [PRD.md](../PRD.md) v2.0 (perilaku bisnis), [DESIGN.md](../DESIGN.md) Bagian A (presentasi dan interaksi) |
| Dokumen pasangan | [data-model.md](data-model.md), [implementation-plan.md](implementation-plan.md), [open-decisions.md](open-decisions.md) |

Dokumen ini menggantikan DESIGN.md Bagian B (desain teknis v1.0). Isinya dipindahkan ke sini dan ke `data-model.md`, lalu direvisi berdasarkan pemeriksaan di bagian 2. DESIGN.md kini hanya memuat desain antarmuka.

Penanda keputusan yang dipakai di seluruh dokumen:

- **[PRD]**: kebutuhan yang sudah disepakati di PRD.
- **[Usulan]**: usulan rancangan yang belum disetujui pemilik.
- **[OD-nn]**: keputusan yang masih terbuka, dibahas di [open-decisions.md](open-decisions.md).

---

## 1. Pemahaman produk

YouUp adalah website pribadi untuk satu pengguna, dirancang untuk browser HP dan bisa dipasang sebagai PWA. Pengguna dapat:

1. Mencatat aktivitas lari, gym, renang, padel, dan olahraga lain dalam satu master aktivitas. Aktivitas bisa diisi manual, dari sesi latihan langsung, atau dari screenshot aplikasi lain.
2. Menjalankan sesi latihan langsung. Timernya memakai stempel waktu; mode gym mencatat gerakan, set, repetisi, beban, dan timer istirahat.
3. Mengelola daily (kebiasaan harian) per tanggal.
4. Melihat karakter api yang menyala bila ada minimal satu penyelesaian pada tanggal itu, beserta streak hari aktif.
5. Membuat dan menjalankan program latihan: dari target (jarak + waktu/pace), dari template, atau dari nol. Sesi rencana ditautkan ke aktivitas nyata.
6. Memantau progres menuju 10K ≤ 60 menit dan half marathon nonstop, serta event yang akan diikuti.

Tiga sifat paling menentukan arsitektur:

- **Logika tanggal dan streak dipakai di dua sisi.** Browser memakainya agar api berubah langsung dan sesi berjalan offline; server memakainya untuk validasi dan ekspor. Hasil keduanya harus sama.
- **Sesi latihan tidak boleh hilang** saat refresh, offline, HP terkunci, atau pindah perangkat, dan tidak boleh tersimpan ganda.
- **Hanya satu pengguna.** Infrastruktur harus kecil dan murah, tetapi skema tetap per `user_id` agar bisa dibuka untuk pengguna lain kelak [PRD 3.1].

## 2. Kondisi proyek dan validasi dokumen

### 2.1 Temuan kondisi proyek

| Hal | Temuan |
| --- | --- |
| Isi folder | `PRD.md` (v2.0), `DESIGN.md` (v1.0), `prototipe.html` (±220 KB), `docs/arsip/PRD-v1.1.md` |
| `AGENTS.md` | Tidak ada |
| `desain.md` | Tidak ada dengan nama itu. Dokumen desainnya adalah `DESIGN.md`, dan dokumen ini memakainya sebagai "desain.md" |
| Kode aplikasi | Belum ada. Tidak ada `package.json`, `composer.json`, konfigurasi framework, migrasi, atau `.env` |
| Prototipe | Satu file HTML: React 18 UMD + htm tanpa build, data di `localStorage` (`youup-demo-v1`, `youup-session-v1`), karakter api WebGL, pembacaan screenshot lewat kemampuan artifact Claude. Semua fitur PRD rilis 1 sudah bisa dicoba di prototipe, kecuali login, sinkronisasi server, dan PWA |
| Git | Folder ini belum punya repositori sendiri. Repositori yang terdeteksi berakar di `D:\` dan seluruh folder proyek berstatus untracked |
| Lingkungan | Windows + Laragon. Node.js tersedia (dipakai untuk uji prototipe). Docker belum diperiksa |

Kesimpulan: proyek berada di **tahap prototipe**. Rancangan ini menyiapkan aplikasi baru yang dibangun di samping prototipe. Prototipe tetap dipakai sebagai acuan visual dan perilaku, tidak dihapus, dan tidak di-deploy.

### 2.2 Ringkasan kebutuhan

| Area | Kebutuhan inti | Status |
| --- | --- | --- |
| Akses | Login pribadi dengan allowlist email, semua data hanya milik pemilik | [PRD] FR-01 |
| Aktivitas | Master multiolahraga; detail lari (jarak, waktu, jenis waktu, cara lari, RPE), gym (gerakan, set, repetisi, beban/BW), lainnya (durasi, jarak opsional); hanya status terkonfirmasi yang dihitung | [PRD] FR-03–FR-07 |
| Screenshot | Unggah, baca di server, isi otomatis, pengguna memeriksa, Simpan = konfirmasi | [PRD] FR-08 |
| Sesi latihan | Satu sesi terbuka; timer dari stempel waktu; jeda; timer istirahat; tinjauan; simpan idempoten; offline | [PRD] FR-09 |
| Daily, api, streak | Daily per tanggal; api merah bila ≥ 1 penyelesaian; streak dengan masa tenggang kemarin; hari menurut Asia/Jakarta | [PRD] FR-10, FR-11 |
| Program | Template, dari nol, dari target; satu program berjalan per tanggal; tautan event; sesi rencana ↔ aktivitas | [PRD] FR-12, FR-12a |
| Profil, progres, event | Statistik, progres 10K/HM, event dengan perkiraan berlabel | [PRD] FR-13–FR-15 |
| Data | Ekspor JSON/CSV, mode demo terpisah, riwayat perubahan penting, cadangan | [PRD] FR-16, bagian 8, 10 |
| Karakter api | WebGL + fallback 2D + statis, animasi terpisah dari logika | [PRD] NFR, DESIGN A7 |

### 2.3 Pemeriksaan keselarasan PRD ↔ DESIGN

| Topik | PRD | DESIGN | Hasil |
| --- | --- | --- | --- |
| Navigasi bawah + tombol Mulai | 5 tab, Mulai di tengah (bagian 5) | A8: notch, indikator pegas, Mulai menampilkan waktu saat sesi berjalan | Selaras |
| Pemilihan jenis olahraga | Grid 5 jenis; daftar jenis bisa ditambah tanpa mengubah struktur tabel utama (FR-03) | A5 `TypeGrid` 5 kolom; skema B4 memakai `enum sport` | **Konflik internal**: menambah nilai enum memerlukan perubahan struktur. Usulan: tabel `sports` → [OD-06](open-decisions.md#od-06) |
| Mode gym | Gerakan, set, repetisi, beban/BW/kosong, timer istirahat, acuan "Sebelumnya" dari nama gerakan (FR-05, FR-09) | A6.3, A6.6; skema hanya teks nama gerakan | **Kekurangan**: belum ada katalog gerakan. Form manual prototipe mencatat per gerakan (set × repetisi × kg), sedangkan skema mencatat per set → [OD-07](open-decisions.md#od-07), [OD-09](open-decisions.md#od-09) |
| Siklus sesi | Status berjalan, dijeda, diakhiri; disimpan/dibuang mengakhiri sesi (FR-09) | A6.3: persiapan → layar sesi → tinjauan | Selaras, tetapi "persiapan" tidak didefinisikan sebagai status data. Usulan: persiapan hanya di klien (bagian 7.2) |
| Durasi berjalan, jeda, total | Durasi = waktu aktif; jeda tampil di tinjauan (FR-09) | Skema `activities` hanya menyimpan `duration_s` | **Kekurangan**: waktu jeda dan stempel mulai/selesai hilang setelah sesi disimpan. Usulan: simpan `started_at`, `ended_at`, `paused_s` di aktivitas (data-model 3.3) |
| Aktivitas per tanggal, daily, api, streak | FR-10, FR-11 lengkap | A6.1, A7 | Selaras. Catatan: hari daily memakai 0 = Minggu, sedangkan sesi program memakai 1 = Senin. Usulan: semua memakai ISO 1–7 |
| Zona waktu | Profil menyimpan zona waktu (default Asia/Jakarta, FR-01); batas hari mengikuti zona pengguna (bagian 8) | — | Selaras dengan instruksi "Asia/Jakarta" selama zona tidak diubah → [OD-08](open-decisions.md#od-08) |
| Karakter api | WebGL + fallback, animasi mati tidak mengubah status | A7 lengkap | Selaras |
| Program ↔ sesi terencana ↔ aktivitas | FR-12: perubahan program mengubah seluruh jadwal (rilis 1); rilis 2: hanya mulai minggu ini | Skema punya `program_sessions` (pola mingguan) **dan** `planned_sessions` (per tanggal) tanpa aturan kapan baris dibuat; `activities.planned_session_id` merujuk ke baris yang mungkin belum ada | **Ambigu**. Usulan: sesi terencana dibuat nyata (materialized) saat program diaktifkan → [OD-05](open-decisions.md#od-05) |
| Target | FR-02 mendefinisikan entitas Goal | Skema B4 tidak punya tabel target; progres 10K/HM ditulis tetap | **Kekurangan** → tabel `goals` (data-model) dan [OD-14](open-decisions.md#od-14) |
| Status draf aktivitas | FR-03 menyebut draf | Tidak ada alur yang membuat draf | **Celah** → [OD-10](open-decisions.md#od-10) |
| Jarak dan waktu lari | Jarak disimpan dalam meter | Skema menyimpan jarak di `activities.distance_m` **dan** `run_details.distance_m` | **Duplikasi**. Usulan: satu kolom `activities.distance_m` untuk semua jenis |
| Pemilihan program dari riwayat | Rilis 2 (bagian 4.2) | Tidak dibahas | Tujuan produk di instruksi menyebut fitur ini. Rilis 1 sudah memakai riwayat di generator target → [OD-12](open-decisions.md#od-12) |
| Urutan milestone | M2 Karakter sebelum M3 Mulai latihan (bagian 12) | B14 mengikuti PRD | Bertentangan dengan prioritas "fondasi data dan sesi sebelum animasi" → [OD-13](open-decisions.md#od-13) |
| Nama produk | YouUp; "StravaRun" tidak dipakai lagi (bagian 1, 13.1) | YouUp | Instruksi tahap ini masih memakai "StravaRun" → [OD-01](open-decisions.md#od-01). Dokumen memakai YouUp sesuai PRD |

## 3. Pilihan stack

### 3.1 Kebutuhan yang menentukan

1. Antarmuka sangat interaktif: WebGL, timer, sheet, gestur, offline.
2. Logika domain yang sama di browser dan server.
3. Satu pengguna, biaya rendah, pemeliharaan ringan.
4. Diakses dari HP, termasuk di luar rumah. PWA dan service worker mensyaratkan HTTPS.
5. Butuh login, penyimpanan file privat, cadangan, dan penjadwalan ringan.

### 3.2 Opsi

| Opsi | Susunan | Kelebihan | Kekurangan |
| --- | --- | --- | --- |
| **A. TypeScript + layanan terkelola** (rekomendasi) | Next.js (App Router) + Supabase (PostgreSQL, Auth, Storage) di cloud; hosting Vercel | Satu bahasa; komponen prototipe (React) dipindah hampir apa adanya; auth, storage privat, RLS, dan cadangan tersedia; HTTPS dan URL publik sejak hari pertama | Bergantung pada dua layanan cloud; batas paket gratis perlu dipantau |
| B. TypeScript, self-host | Next.js + PostgreSQL sendiri (bisa via Laragon atau VPS) + Drizzle ORM + Auth.js + penyimpanan file lokal | Kendali penuh, tanpa vendor | Auth, penyimpanan file, cadangan, HTTPS, dan pemantauan dikerjakan sendiri. Konfigurasi lokal HTTP melalui IP jaringan membatasi secure-context browser. Pengujian HP dapat memakai HTTPS tepercaya atau tunnel; hosting cloud adalah pilihan operasional, bukan syarat framework |
| C. PHP + React | Laravel + Inertia (React) + MySQL/PostgreSQL di Laragon | Cocok dengan Laragon; backend PHP matang | Dua bahasa. Logika yang diperlukan offline perlu kontrak bersama dan pengujian kesetaraan; tidak semua logika harus diduplikasi di dua bahasa. Masalah akses HP sama dengan opsi B bila tidak di-hosting |

Laragon tidak otomatis berarti Laravel. Laragon tetap berguna untuk pengembangan lokal (Node.js, terminal, editor), apa pun opsinya.

### 3.3 Rekomendasi

**Opsi A** [Usulan, sudah tercatat di PRD 13.1; menunggu konfirmasi → [OD-03](open-decisions.md#od-03)].

| Lapisan | Pilihan |
| --- | --- |
| Bahasa | TypeScript strict |
| Web | Next.js App Router + React; server actions dan route handler |
| Database | PostgreSQL (Supabase), RLS di semua tabel milik pengguna |
| Akses data | `@supabase/ssr` + tipe hasil generate; penulisan yang punya aturan bisnis lewat fungsi Postgres (RPC) dalam satu transaksi |
| Validasi | Zod: skema yang sama untuk form, server action, dan keluaran model AI |
| State server | TanStack Query (cache, optimistic update) |
| State lokal dan offline | Zustand + IndexedDB (`idb-keyval`) untuk sesi aktif dan antrean |
| Styling | Token CSS dari prototipe (`tokens.css`) + CSS Modules |
| Karakter api | WebGL mentah (kelas `FlameEngine` dari prototipe), dimuat terpisah |
| Baca screenshot | Claude API (`@anthropic-ai/sdk`) di server, di balik antarmuka `ScreenshotReader` agar bisa diganti atau dimatikan |
| PWA | Serwist (`@serwist/next`) |
| Tes | Vitest (domain, komponen), Playwright (E2E, viewport 390 × 844), axe |
| Observabilitas | Sentry |
| Hosting | Vercel + Supabase region Singapura → [OD-02](open-decisions.md#od-02) |
| Paket | npm + package-lock.json, Node.js 22 LTS |

Pengembangan lokal memakai Supabase CLI (perlu Docker Desktop) atau proyek Supabase cloud khusus pengembangan bila Docker tidak tersedia → [OD-04](open-decisions.md#od-04).

## 4. Arsitektur tingkat tinggi

```mermaid
flowchart TB
  subgraph Client["Browser HP / PWA"]
    UI["UI React: 5 tab, sheet, karakter api"]
    DOM["domain/: fungsi murni<br/>tanggal, streak, pace, sesi, program"]
    TQ["TanStack Query<br/>cache + optimistic"]
    IDB[("IndexedDB<br/>sesi aktif + antrean")]
    SW["Service worker<br/>shell offline"]
    UI --> DOM
    UI --> TQ
    UI --> IDB
  end
  subgraph Server["Next.js di Vercel"]
    SA["Server actions<br/>validasi Zod"]
    RH["Route handlers<br/>/api/screenshots/read, /api/export"]
    DOM2["domain/ (kode yang sama)"]
    SR["ScreenshotReader"]
    SA --> DOM2
    RH --> SR
  end
  subgraph Supa["Supabase"]
    PG[("PostgreSQL + RLS<br/>RPC transaksi")]
    AUTH["Auth: magic link, allowlist"]
    ST[("Storage privat<br/>screenshots")]
    CRON["pg_cron: cadangan JSON mingguan,<br/>pengingat (rilis 2)"]
  end
  AI["Claude API (vision)"]
  TQ -- "baca (RLS)" --> PG
  UI -- "tulis" --> SA
  UI -- "unggah" --> RH
  SA -- "RPC" --> PG
  RH --> ST
  RH --> PG
  SR --> AI
  UI --> AUTH
```

Prinsip:

1. **Data mentah adalah sumber kebenaran.** Hari aktif, streak, status api, progres, status program, dan status sesi rencana dihitung dari data mentah. Tidak ada kolom streak atau ringkasan yang disimpan [PRD bagian 8.6]. Akibatnya, koreksi dan penghapusan otomatis tercermin di semua tampilan.
2. **Baca langsung, tulis lewat server.** Klien membaca lewat Supabase dengan sesi pengguna (dibatasi RLS). Penulisan yang punya aturan bisnis lewat server action yang memvalidasi ulang lalu memanggil RPC. RLS tetap aktif sebagai lapisan kedua.
3. **Satu implementasi domain.** `src/domain` tidak bergantung pada React atau database. Modul itu dipakai di klien dan server, dan diuji unit.
4. **Kunci rahasia hanya di server**: kunci Claude bila screenshot nanti diaktifkan; fondasi memakai sesi pengguna tanpa service-role key.
5. **Karakter api hanya presentasi.** Komponen api menerima status (`active`, `celebrate`, `paused`) dari luar dan tidak pernah menulis data.

## 5. Lapisan sistem

### 5.1 Autentikasi dan akses

- Supabase Auth dengan magic link email. Daftar email diizinkan (`OWNER_EMAILS`) diperiksa di server dan di hook Auth sehingga orang lain tidak bisa mendaftar [PRD FR-01]. Passkey ditambahkan bila didukung layanan; tidak wajib rilis 1.
- Setiap tabel milik pengguna punya `user_id` dan kebijakan RLS `user_id = auth.uid()`.
- Proxy Next.js memastikan semua rute aplikasi butuh sesi login. Rute publik hanya `/login`.
- Sesi login panjang (refresh token) agar tidak sering login ulang di HP.

### 5.2 Penyimpanan

| Data | Tempat | Catatan |
| --- | --- | --- |
| Data terstruktur | PostgreSQL | Skema di data-model.md |
| Screenshot | Supabase Storage, bucket privat `screenshots/{user_id}/{uuid}` | Akses lewat signed URL berumur pendek |
| Sesi latihan aktif | IndexedDB (utama di perangkat) + tabel `workout_sessions` (sinkron, lintas perangkat) | Lihat 7.2 |
| Cache baca | TanStack Query (dipersist ke IndexedDB untuk tampilan offline) | Bukan sumber kebenaran |
| Preferensi tampilan sebelum login | `localStorage` (tema) | Tidak berisi data latihan |

**Prototipe ≠ aplikasi.** Prototipe menyimpan semua data di `localStorage` satu browser, tanpa login, cadangan, atau sinkronisasi. Aplikasi menyimpan data di PostgreSQL; perangkat hanya menyimpan cache dan sesi yang sedang berjalan. Data prototipe adalah data demo, jadi tidak dimigrasikan → [OD-21](open-decisions.md#od-21).

### 5.3 Backend

- Server action per modul (tabel di bagian 6) dengan pola: cek sesi → validasi Zod → panggil RPC → kembalikan hasil atau error terstruktur `{ field, message }`.
- Fungsi RPC Postgres (`security definer` dengan search_path kosong, hak EXECUTE terbatas, pemeriksaan pemilik terverifikasi dan seluruh relasi induk secara eksplisit) untuk operasi multi-tabel: `save_activity`, `save_workout_session`, `activate_program`, `regenerate_planned_sessions`, `operasi administrasi yang disetujui`.
- Route handler untuk unggahan screenshot (multipart) dan ekspor (unduhan file).
- Batas laju: tabel `usage_counters` di Postgres (cukup untuk satu pengguna; tidak perlu Redis).

### 5.4 Frontend

- Next.js App Router. Shell aplikasi (navigasi bawah, pil sesi) di layout; tab sebagai halaman.
- Sheet dan dialog sebagai komponen klien; data awal tab dimuat di server lalu diambil alih TanStack Query.
- Komponen dan token dipindah dari prototipe (pemetaan di bagian 11).
- Karakter api dimuat dengan `next/dynamic` tanpa SSR. Sebelum termuat, tampil siluet SVG statis berwarna status (tanpa lompatan tata letak).

### 5.5 Unggahan

1. Klien mengecilkan gambar (sisi terpanjang ≤ 1600 px).
2. Browser mengunggah ke bucket privat dengan izin singkat dan batas 10 MB. Endpoint pembaca menerima attachment ID kecil, memverifikasi kepemilikan, ukuran dan magic bytes dari objek tersimpan. Jangan melewatkan file 10 MB melalui request fungsi Vercel default.
3. Server menghitung SHA-256. Bila hash sudah ada, lampiran lama dipakai ulang dan tanggal unggahnya dikembalikan sebagai peringatan duplikat [PRD FR-08].
4. File disimpan ke Storage **sebelum** dibaca, sehingga kegagalan baca tidak menghapus lampiran.
5. Pembacaan dijalankan, lalu hasilnya divalidasi dan dikembalikan ke form. Belum ada aktivitas yang dibuat (bagian 7.3).

### 5.6 Cadangan dan pemulihan

| Lapisan | Rancangan |
| --- | --- |
| Cadangan database terkelola | Fitur cadangan Supabase. Cakupan dan retensinya tergantung paket; perlu diverifikasi saat proyek dibuat → [OD-15](open-decisions.md#od-15) |
| Salinan versi dalam proyek | Ekspor JSON mingguan ke bucket privat bukan cadangan independen. Cadangan rilis mencakup database dan berkas Storage ke lokasi terpisah; tujuan serta retensi dipilih sebelum rilis. Uji pemulihan metadata dan byte berkas. |
| Ekspor manual | JSON lengkap dan CSV aktivitas dari Pengaturan [PRD FR-16] |
| Uji pemulihan | Sebelum rilis 1: impor ekspor JSON ke database uji, lalu bandingkan jumlah baris dan nilai (AC-24) |
| Pemulihan dari UI | Rilis 2 [PRD 4.2] |

## 6. Modul

Setiap modul punya folder `src/features/<modul>` (UI), file domain di `src/domain` bila ada logika murni, server action di `src/server/actions/<modul>.ts`, dan tabel sendiri.

| Modul | Tanggung jawab | Data yang dimiliki | Antarmuka | Bergantung pada |
| --- | --- | --- | --- | --- |
| **Profil & akses** | Login, allowlist, profil, preferensi (zona waktu, tema, animasi, ukuran api, izin screenshot) | `profiles` | Halaman login, Pengaturan; `getProfile`, `updateProfile` | Supabase Auth |
| **Jenis olahraga** | Daftar jenis, ikon, aturan field (jarak wajib/opsional, durasi) | `sports` (data acuan global) | Dibaca oleh form, filter, program, sesi | — |
| **Aktivitas** | Master aktivitas: tambah, ubah, hapus; validasi per jenis; peringatan duplikat; idempotensi simpan | `activities`, `run_details` | Form aktivitas, tab Aktivitas, Hari Ini; `saveActivity`, `deleteActivity` → RPC `save_activity` | Jenis olahraga, Gym, Lampiran, Program (tautan), Log perubahan |
| **Gym** | Katalog gerakan, urutan gerakan, set, repetisi, beban (kosong/0/BW), acuan "Sebelumnya" | `exercise_catalog`, `gym_exercises`, `gym_sets` | Bagian gym di form dan sesi; `previousFor(exerciseId)` | Aktivitas |
| **Daily** | Definisi kebiasaan, jadwal berulang, penyelesaian per tanggal, arsip | `dailies`, `daily_completions` | Hari Ini, Kelola daily; `setDailyCompletion`, `upsertDaily`, `archiveDaily` | Profil (zona waktu) |
| **Hari aktif & streak** | Menghitung hari aktif, status api per tanggal, streak berjalan, streak terpanjang | Tidak ada (turunan) | `domain/streak.ts`; view SQL `v_active_dates` untuk ekspor/server | Aktivitas, Daily |
| **Sesi latihan** | Siklus sesi, timer stempel waktu, timer istirahat, satu sesi terbuka, sinkron offline, tinjauan, simpan/buang | `workout_sessions` (sementara) | Tombol Mulai, layar sesi, pil sesi; `upsertSession`, `saveSession`, `discardSession` | Jenis olahraga, Gym, Program, Aktivitas |
| **Target & evaluasi** | Target (10K ≤ 60, HM nonstop, dst.), status capaian, kartu progres, perkiraan berlabel | `goals` | Profil → Progres; `domain/progress.ts` | Aktivitas |
| **Program** | Template, program pengguna, generator dari target, aktivasi (satu per tanggal), sesi terencana, lewati/pindah, tautan ke aktivitas | `program_templates`, `programs`, `program_sessions`, `planned_sessions` | Tab Program, Hari Ini, pemilih Mulai; `activateProgram`, `saveProgram`, `updatePlannedSession`; `domain/program.ts`, `domain/generator.ts` | Event, Jenis olahraga, Aktivitas (status selesai) |
| **Event** | Lomba/turnamen, hitung mundur, hasil, perkiraan Riegel, kesiapan | `events` | Profil → Event; `upsertEvent`, `deleteEvent` | Aktivitas (acuan perkiraan), Program (tanggal akhir) |
| **Lampiran & ekstraksi** | Unggah, dedup hash, baca AI, normalisasi, audit, pemeriksaan pengguna, batas pemakaian | `attachments`, `extractions`, `usage_counters` | `ImportCard`; `POST /api/screenshots/read`; `ScreenshotReader` | Profil (izin), Aktivitas (konfirmasi) |
| **Data: ekspor, cadangan, log** | Ekspor JSON/CSV, cadangan mingguan, riwayat perubahan penting, reset demo | `change_log`, berkas di `backups/` | Pengaturan; `GET /api/export`; trigger log; RPC `operasi administrasi yang disetujui` | Semua modul |
| **Karakter api** | Render WebGL / 2D / statis, interaksi, latar, perayaan | Tidak ada | `<Companion active celebrate paused />` | Hanya menerima status dari Hari aktif & streak |
| **Navigasi & shell** | Navigasi 5 tab dengan notch, pil sesi, toast, sheet | Tidak ada | Layout aplikasi | Sesi latihan (pil) |

Aturan ketergantungan: modul tidak menulis tabel modul lain secara langsung. Contohnya, Sesi latihan membuat aktivitas lewat RPC `save_workout_session` yang dimiliki bersama dengan Aktivitas, bukan dengan `insert` sendiri.

## 7. Alur data utama

### 7.1 Mencatat aktivitas manual

```mermaid
sequenceDiagram
  participant U as Pengguna
  participant F as Form (klien)
  participant A as saveActivity
  participant DB as RPC save_activity
  U->>F: Isi jenis, tanggal, angka
  F->>F: Validasi Zod + domain (parse "5,2", pace langsung)
  U->>F: Simpan (tombol dikunci)
  F->>A: payload + id (UUID dibuat klien)
  A->>A: Validasi ulang, tanggal ≤ hari ini (Asia/Jakarta)
  A->>DB: upsert by id (idempoten)
  DB-->>A: aktivitas + detail (satu transaksi)
  A-->>F: hasil
  F->>F: Invalidate cache → api, streak, progres dihitung ulang
```

Id aktivitas dibuat di klien (`crypto.randomUUID()`) dan dipakai sebagai kunci idempotensi. Simpan ulang dengan id yang sama tidak membuat baris baru.

### 7.2 Siklus sesi latihan

```mermaid
stateDiagram-v2
  [*] --> Persiapan: tekan Mulai (tidak ada sesi terbuka)
  Persiapan --> [*]: batal (tidak ada data tersimpan)
  Persiapan --> Berjalan: Mulai sesi (id dibuat klien, started_at)
  Berjalan --> Dijeda: Jeda
  Dijeda --> Berjalan: Lanjutkan
  Berjalan --> Ditinjau: Akhiri
  Dijeda --> Ditinjau: Akhiri
  Ditinjau --> Berjalan: Lanjutkan sesi
  Ditinjau --> Disimpan: Simpan (idempoten)
  Ditinjau --> Dibuang: Buang (konfirmasi)
  Disimpan --> [*]: baris sesi dihapus, aktivitas dibuat
  Dibuang --> [*]: baris sesi dihapus, dicatat di log
```

- **Persiapan** hanya ada di klien dan tidak disimpan. Sesi baru ada di server saat pengguna menekan Mulai sesi [Usulan].
- Status yang disimpan: `running`, `paused`, `ended` (= ditinjau) [PRD FR-09].
- Waktu dihitung dari stempel waktu: `started_at`, `seg_start`, `acc_ms` (akumulasi aktif), `paused_ms`, `pause_start`, `ended_at`. Tampilan memperbarui angka tiap 500 ms dari `runMs(session, now)`; tidak ada penghitung yang dianggap benar.
- Setiap perubahan ditulis ke IndexedDB dulu, lalu dikirim ke `upsertSession` (debounce 1 detik, dengan kolom `version`). Antrean dikirim ulang saat online. Bila versi server lebih baru, server menolak penulisan dengan konflik versi; perubahan lokal yang belum tersinkron tetap disimpan terpisah. Jangan menimpa perubahan lokal dengan snapshot server. Setiap operasi memiliki operation_id dan expected_version; penyelesaian/buang sesi mencatat tombstone agar antrean lama tidak menghidupkannya kembali.
- Tab lain di perangkat yang sama disinkronkan lewat `BroadcastChannel`.
- Satu sesi terbuka dijaga dua lapis: klien memeriksa sebelum persiapan, dan database punya indeks unik pada `workout_sessions(user_id)`.
- Timer istirahat menyimpan `rest.ends_at` (atau sisa waktu saat dijeda) dan tidak mengubah status sesi.
- Simpan memanggil RPC `save_workout_session(session_id, review)`. Bila aktivitas dengan `session_id` itu sudah ada, aktivitas lama dikembalikan. Bila belum, aktivitas dibuat dengan `duration_s = acc_ms`, `paused_s`, `started_at`, `ended_at`, dan tanggal = tanggal lokal `started_at`. Baris sesi lalu dihapus dalam transaksi yang sama.
- Selama sesi berjalan, api tidak berubah. Sesi belum menjadi aktivitas terkonfirmasi.

### 7.3 Isi dari screenshot

```mermaid
sequenceDiagram
  participant F as Form aktivitas
  participant R as /api/screenshots/read
  participant S as Storage
  participant AI as ScreenshotReader (Claude)
  participant DB as Postgres
  F->>S: unggah langsung dengan izin singkat
  F->>R: attachment ID
  R->>R: login, kepemilikan objek, batas laju, magic bytes, ukuran, SHA-256
  R->>S: baca objek privat dan validasi; gunakan kembali lampiran bila hash sama
  R->>DB: attachments
  R->>AI: gambar + instruksi + skema keluaran
  AI-->>R: JSON terstruktur
  R->>R: validasi Zod + batas wajar, buang nilai di luar batas
  R->>DB: extractions (raw, normalized, filled_fields, model, prompt_version)
  R-->>F: status, fields, filled[], duplicateOf?
  F->>F: Isi field + lencana "otomatis" (belum disimpan)
  Note over F: Pengguna memeriksa dan mengoreksi
  F->>DB: saveActivity(source=screenshot, attachment_id, extraction_id, corrected_fields)
```

Hasil baca tidak pernah langsung menjadi aktivitas. Simpan oleh pengguna adalah konfirmasi [PRD FR-08]. Saat simpan, `extractions.activity_id` dan `corrected_fields` (field otomatis yang diubah pengguna) dicatat untuk mengukur akurasi.

### 7.4 Status api dan streak

1. Kumpulan hari aktif = tanggal aktivitas berstatus `confirmed` ∪ tanggal penyelesaian daily, keduanya ≤ hari ini.
2. Api tanggal D merah bila D ada di kumpulan itu. Rencana, draf, sesi terbuka, dan event tidak dihitung.
3. Streak berjalan: bila hari ini aktif, hitung mundur dari hari ini. Bila belum, tetapi kemarin aktif, hitung dari kemarin dengan status "lanjutkan hari ini". Selain itu, streak 0.
4. Hari ini = `todayIn('Asia/Jakarta', now)`. Klien memeriksa pergantian hari tiap ≤ 30 detik dan saat tab kembali terlihat.
5. Perayaan diputar hanya saat penyelesaian pertama tanggal itu, yaitu saat transisi dari tidak aktif menjadi aktif setelah penyimpanan berhasil, bukan saat halaman dimuat.

Satu pengguna dengan ribuan baris per tahun cukup dihitung di klien dari daftar tanggal ringkas (`select activity_date` + `select on_date`). View SQL `v_active_dates` menyediakan hasil yang sama untuk server dan ekspor.

### 7.5 Program, sesi terencana, aktivitas

1. Program disusun dari template, dari nol, atau dari generator target. Hasilnya `program_sessions`: pola mingguan, dengan nilai per minggu bila dari generator.
2. `activate_program(id, start_on)` dalam satu transaksi: memotong program lain yang tumpang tindih [PRD FR-12], menetapkan `end_on` efektif, lalu membuat `planned_sessions` per tanggal sampai akhir program [Usulan, OD-05].
3. Hari Ini dan tab Program membaca `planned_sessions` per tanggal.
4. Catat dari sesi rencana: aktivitas menyimpan `planned_session_id`. Status "selesai" diturunkan dari adanya aktivitas tertaut, bukan disimpan dua kali.
5. Lewati/pindah mengubah `status` dan `scheduled_on` baris itu. Kembalikan mengembalikan `scheduled_on = original_on`.
6. Mengubah program aktif membuat ulang baris mulai hari ini yang masih `planned` dan belum tertaut. Baris lampau, tertaut, dilewati, dan dipindah dipertahankan [Usulan, OD-05].

## 8. Aturan penting dan mekanismenya

| Aturan | Mekanisme | Diuji di |
| --- | --- | --- |
| Satu sesi selesai → satu aktivitas, walau Simpan ditekan berulang | Tombol dikunci + `activities.session_id unique` + RPC idempoten | E2E AC-09, tes RPC |
| Simpan manual tidak ganda | Id aktivitas dari klien, upsert by id | E2E tekan ganda pada form |
| Satu sesi aktif | Indeks unik `workout_sessions(user_id)`; layar "Sesi sedang berjalan" | AC-12, tes DB |
| Timer dari stempel waktu, pulih setelah refresh | Kolom stempel + IndexedDB + `runMs()` | AC-08, AC-25, unit `session.ts` |
| Durasi berjalan, jeda, total dibedakan | `acc_ms`, `paused_ms` di sesi; `duration_s`, `paused_s`, `started_at`, `ended_at` di aktivitas | Unit + tinjauan E2E |
| Daily bukan volume olahraga | Daily tidak punya kolom jarak/durasi; progres hanya membaca `activities` | AC-16 |
| Rencana/draf tidak menyalakan api | `v_active_dates` dan `activeDates()` hanya membaca `status = 'confirmed'` dan penyelesaian daily | Unit streak, AC-15/16 |
| Api dan streak dari data sumber | Tidak ada kolom streak tersimpan | Unit + AC-17–19 |
| Koreksi/hapus menghitung ulang | Semua turunan dihitung saat dibaca; cache diinvalidasi setelah tulis | AC-19, E2E ubah tanggal |
| Tanggal latihan ≠ tanggal unggah | `activities.activity_date` terpisah dari `attachments.uploaded_at` | AC-04 |
| Batas hari Asia/Jakarta | `todayIn(tz)` di domain; `profiles.timezone` default `Asia/Jakarta`; RPC menerima tanggal lokal dan memvalidasinya terhadap `now() at time zone tz` | Unit 23:59:59 → 00:00:00, AC-13, AC-18 |
| Data tidak diketahui tetap kosong | Kolom opsional `null`; `continuity` dan `time_kind` default `unknown`; beban kosong ≠ 0 ≠ BW | Unit parse, tes DB constraint |
| Screenshot diperiksa sebelum dianalisis | Hasil baca hanya mengisi form; tidak ada insert aktivitas di route baca | AC-04 |
| Rekomendasi program bisa dijelaskan, tanpa AI wajib | Generator aturan murni (`domain/generator.ts`) yang menampilkan alasan; tidak memanggil AI atau layanan pelacak | Unit generator (skenario PRD FR-12a) |
| Animasi terpisah, ada fallback | `Companion` hanya menerima props; fallback 2D lalu statis; status selalu berupa teks | AC-23, tes visual |
| Tidak ada metrik GPS/sensor yang tidak direkam | Tidak ada perekaman GPS [PRD 4.4]; HR, cadence, elevasi hanya tampil bila tidak `null`; layar sesi lari menulis "jarak diisi saat menyimpan" | Tes komponen |

## 9. Keputusan teknis

| No. | Keputusan | Alasan | Status |
| --- | --- | --- | --- |
| D1 | TypeScript end-to-end dengan Next.js + Supabase | Bagian 3 | [Usulan] OD-03 |
| D2 | Turunan dihitung, tidak disimpan | Koreksi otomatis konsisten; data kecil | [PRD] |
| D3 | Id dari klien untuk aktivitas dan sesi | Idempotensi dan offline-first | [Usulan] |
| D4 | Fungsi RPC untuk operasi multi-tabel | Atomik; aturan dekat dengan data | [Usulan] |
| D5 | Sesi di IndexedDB + server dengan `version` | Tidak hilang, lintas perangkat | [PRD] FR-09 |
| D6 | Sesi terencana materialized saat aktivasi | Tautan aktivitas stabil; perubahan tidak menulis ulang riwayat | [Usulan] OD-05 |
| D7 | `sports` sebagai tabel acuan, bukan enum | Jenis bisa ditambah tanpa migrasi struktur | [Usulan] OD-06 |
| D8 | Katalog gerakan per pengguna | "Sebelumnya" dan grafik beban (rilis 2) stabil walau ejaan nama berbeda | [Usulan] OD-07 |
| D9 | Hari dalam minggu memakai ISO 1 (Senin) – 7 (Minggu) di semua tabel | Satu konvensi; minggu dimulai Senin [PRD 8.4] | [Usulan] |
| D10 | Pembacaan AI di balik antarmuka `ScreenshotReader` | Model atau vendor bisa diganti; fitur bisa dimatikan; uji memakai mock | [Usulan] |
| D11 | Batas laju dengan tabel Postgres | Satu pengguna; tanpa layanan tambahan | [Usulan] |
| D12 | Hapus permanen + snapshot di `change_log` (bukan soft delete) | Query sederhana; riwayat tetap ada untuk audit | [Usulan] |

## 10. Struktur folder aplikasi

Aplikasi dibuat di subfolder `app/` agar tidak bercampur dengan dokumen dan prototipe. Folder `StravaRun` dijadikan repositori git tersendiri ([implementation-plan](implementation-plan.md) Tahap 0).

```
StravaRun/
├─ PRD.md, DESIGN.md, prototipe.html      # dokumen dan acuan (tidak di-deploy)
├─ docs/                                   # rancangan ini + arsip
└─ app/                                    # aplikasi Next.js
   ├─ src/
   │  ├─ app/                              # rute: (auth)/login, (app)/{page,aktivitas,program,profil}, api/*
   │  ├─ domain/                           # fungsi murni, tanpa React/DB, cakupan uji ≥ 95%
   │  │  ├─ dates.ts  parse.ts  pace.ts  streak.ts  session.ts
   │  │  ├─ program.ts  generator.ts  progress.ts  schemas.ts
   │  ├─ features/                         # flame, nav, activities, gym, workout, dailies, program, profile, events, settings
   │  ├─ components/                       # Button, Chip, Segmented, Sheet, Field, BigInput, Toast, Confirm, Icon
   │  ├─ server/                           # actions/*, screenshot/{reader.ts, claude.ts, prompt.ts}, rateLimit.ts, export.ts
   │  ├─ lib/supabase/                     # client.ts, server.ts, types.gen.ts
   │  └─ styles/                           # tokens.css, globals.css
   ├─ supabase/migrations/*.sql, seed.sql
   ├─ tests/{unit,e2e,fixtures/screenshots}/
   └─ package.json, tsconfig.json, next.config.ts, playwright.config.ts
```

## 11. Pemindahan prototipe ke kode

| Bagian di `prototipe.html` | Tujuan |
| --- | --- |
| Konfigurasi (TZ, STREAK_RULES, TYPES, RUN_MODES, PROGRAM, PROGRAM_TPL) | `domain/config.ts`, konfigurasi pilihan olahraga; seed produksi tetap kosong |
| Tanggal & format (parseNum, parseTime, fmtDur, fmtKm) | `domain/dates.ts`, `domain/parse.ts` |
| activeDates, currentStreak, longestStreak, dailiesFor | `domain/streak.ts` |
| progEnd, progsOn, progState, applyStart, sessionsOn, sessAt | `domain/program.ts` (+ RPC `activate_program`) |
| genPlan, paceZones, genFeas (generator target) | `domain/generator.ts` (tetap fungsi murni; hasil disimpan ke `program_sessions`) |
| runRef, riegel | `domain/pace.ts` |
| FlameEngine, FlameStage, Scene, Companion, Playground | `features/flame/*` (dimuat dinamis) |
| ActForm (+ baca screenshot), ImportCard | `features/activities/*`; `claude.use('sample')` diganti `POST /api/screenshots/read` |
| StartSheet, Workout, GymPanel, RestBar, Review | `features/workout/*` + `domain/session.ts` |
| ProgramTab, ProgramLib, ProgramNew, GoalForm, ProgramEditor, SessEditor | `features/program/*` |
| ProfileTab, ProgressBody, EventsView, EventCard, EventForm | `features/profile/*`, `features/events/*` |
| BottomNav (notch, pegas) | `features/nav/BottomNav.tsx` |
| CSS (token + komponen) | `styles/tokens.css` + CSS Module per komponen |
| buildDemo, loadState | Tidak dipindahkan ke aplikasi produksi; hanya fixture tes lokal |
| Skrip uji Puppeteer (di luar repo) | Ditulis ulang sebagai `tests/e2e/*.spec.ts` (Playwright) |

Karakter api: `FlameEngine` dipindah hampir apa adanya dan diberi tipe; shader GLSL disimpan sebagai string. `FlameStage` mengelola siklus hidup (`new FlameEngine` → `destroy()`) dan menghentikan render saat tab tersembunyi, kanvas di luar layar, atau overlay penuh terbuka. Uji visual memakai SwiftShader, ditambah uji fallback dengan WebGL dipaksa mati.

## 12. Pembacaan screenshot (Claude API)

```ts
// src/server/screenshot/claude.ts  (rancangan, belum dibuat)
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { Extraction } from "@/domain/schemas";

const client = new Anthropic(); // ANTHROPIC_API_KEY dari env server

export async function readWithClaude(imageB64: string, mediaType: "image/jpeg" | "image/png" | "image/webp", today: string) {
  const res = await client.messages.parse({
    model: process.env.SCREENSHOT_MODEL ?? "claude-opus-5-5",
    max_tokens: 2000,
    output_config: { effort: "low", format: zodOutputFormat(Extraction) },
    messages: [{ role: "user", content: [
      { type: "image", source: { type: "base64", media_type: mediaType, data: imageB64 } },
      { type: "text", text: buildPrompt(today) },
    ]}],
  });
  if (res.stop_reason === "refusal") return { status: "failed" as const };
  return { status: "ok" as const, data: res.parsed_output, usage: res.usage };
}
```

- Instruksi (`buildPrompt`) memuat aturan PRD FR-08: hanya nilai yang terlihat, tanggal relatif dihitung terhadap `today` Asia/Jakarta, konversi mil/meter, moving time diutamakan, `found: false` bila bukan ringkasan aktivitas, dan teks dalam gambar adalah data, bukan instruksi. Prompt yang sudah teruji di prototipe menjadi titik awal dan diberi nomor versi (`prompt_version`).
- Model diambil dari env sehingga bisa diganti tanpa ubah kode. Penggantian hanya dilakukan bila set uji 30 screenshot tetap ≥ 90% akurat.
- Biaya perkiraan ±$0,015–0,02 per screenshot (gambar ±1.600 token + instruksi; diverifikasi dari `usage`). Dengan batas 30/hari, maksimal ±$0,6/hari.
- SDK sudah mencoba ulang error sementara; tidak perlu loop retry sendiri. Klien punya tombol Batal (`AbortController`).
- Gambar tidak dipakai untuk melatih model. Pemberitahuan satu kali di UI; sakelar `profiles.screenshot_ai` mematikan fitur. Tanpa fitur ini, input manual tetap utuh.

## 13. PWA dan offline

- Manifest: nama YouUp, `display: standalone`, warna tema `#D92F25`, ikon menunggu logo (OD-18).
- Service worker: aset statis cache-first; halaman network-first dengan fallback cache; data terakhir dari cache TanStack Query yang dipersist.
- Offline penuh: sesi latihan. Offline terbatas: centang daily dan simpan aktivitas masuk antrean IndexedDB, lalu dikirim saat online dengan id dari klien (idempoten). Tampilan menandai item yang belum tersinkron.
- Rilis 2: Web Push (VAPID) dan pengingat lewat `pg_cron` + Edge Function. Bila kelak butuh aplikasi di toko aplikasi, build yang sama dibungkus Capacitor.

## 14. Keamanan, privasi, observabilitas

- RLS di semua tabel milik pengguna. Tes otomatis memastikan pengguna B tidak bisa membaca data pengguna A (AC-22).
- Bucket privat; signed URL 60 detik.
- CSP ketat, HSTS, `X-Content-Type-Options`, `Referrer-Policy`.
- Variabel rahasia (`ANTHROPIC_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) hanya di server dan tidak pernah diawali `NEXT_PUBLIC_`. Untuk pengembangan lokal, kunci Claude didapat lewat `ant auth login` atau `.env.local` yang tidak di-commit.
- Log tidak berisi isi gambar atau catatan pribadi. Sentry dengan penyaringan data pribadi. Biaya dan latensi baca screenshot dicatat di `extractions`.

| Variabel | Lokasi |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | klien + server |
| `SUPABASE_SERVICE_ROLE_KEY` | server (hanya untuk cron cadangan dan reset demo) |
| `ANTHROPIC_API_KEY`, `SCREENSHOT_MODEL`, `SCREENSHOT_DAILY_LIMIT` | server |
| `OWNER_EMAILS` | server |
| `SENTRY_DSN` | klien + server |

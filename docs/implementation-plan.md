# Rencana implementasi — YouUp

> Amendemen 10 Desember 2026: arahan pemilik terbaru menetapkan database awal kosong tanpa seed/demo. Koreksi review dan status implementasi ada di [review-corrections.md](review-corrections.md) dan [implementation-status.md](implementation-status.md). Ketentuan amendemen mengungguli usulan lama yang bertentangan.


| | |
| --- | --- |
| Status | **Rancangan untuk ditinjau.** Belum ada tahap yang dikerjakan |
| Tanggal | 10 Desember 2026 |
| Terkait | [architecture.md](architecture.md), [data-model.md](data-model.md), [open-decisions.md](open-decisions.md), [PRD.md](../PRD.md) bagian 11–12 |

Prinsip urutan:

1. Fondasi data dan alur sesi latihan dikerjakan sebelum penyempurnaan animasi. Sampai Tahap 8, karakter api tampil sebagai SVG statis yang mengikuti status.
2. Setiap tahap menghasilkan bagian yang bisa dicoba di HP lewat URL preview.
3. Setiap tahap selesai bila kriteria penerimaan (AC) yang dipetakan lolos sebagai tes otomatis.

Urutan ini berbeda dari milestone PRD bagian 12, yang menempatkan karakter (M2) sebelum Mulai latihan (M3). Perubahan urutan diajukan di [OD-13](open-decisions.md#od-13).

---

## 1. Ringkasan tahap

```mermaid
flowchart LR
  T0["T0 Keputusan & repo"] --> T1["T1 Fondasi"]
  T1 --> T2["T2 Aktivitas"]
  T2 --> T3["T3 Daily, api statis, streak"]
  T2 --> T4["T4 Sesi latihan"]
  T3 --> T4
  T4 --> T5["T5 Program & target"]
  T2 --> T6["T6 Profil, event, ekspor"]
  T5 --> T6
  T2 --> T7["T7 Screenshot"]
  T3 --> T8["T8 Karakter api & PWA"]
  T6 --> T9["T9 Rilis 1"]
  T7 --> T9
  T8 --> T9
```

| Tahap | Isi | Bisa dicoba | AC |
| --- | --- | --- | --- |
| T0 | Keputusan pemblokir, repositori | — | — |
| T1 | Proyek, CI, auth, skema awal, domain dasar, shell 5 tab | Login di HP, berpindah tab | AC-22 |
| T2 | Master aktivitas lari/gym/lainnya | Tambah, ubah, hapus aktivitas | AC-01–03 |
| T3 | Daily, pemilih tanggal, api statis, streak | Centang daily, api berubah, streak | AC-16–19 |
| T4 | Mulai latihan, gym, istirahat, offline | Sesi gym/lari penuh, refresh, offline | AC-08–14, AC-25 |
| T5 | Program (template, nol, target), sesi rencana | Buat program dari target, catat sesi | AC-15, AC-P1–P6 |
| T6 | Profil, progres, target, event, ekspor, demo | Profil lengkap, ekspor JSON | AC-20, 21, 24 |
| T7 | Isi dari screenshot | Unggah screenshot, isi otomatis | AC-04–07 |
| T8 | Karakter api WebGL, latar, navigasi notch, PWA | Pasang ke layar utama | AC-23 |
| T9 | Pengerasan, cadangan, produksi | Dipakai harian | Semua |

T6 dan T7 bisa dikerjakan paralel setelah T5 dan T2. T8 bisa dimulai kapan saja setelah T3 bila ada waktu luang, tetapi tidak boleh menunda T4.

## 2. Rincian tahap

### T0 — Keputusan dan repositori

Pekerjaan:

- Pemilik meninjau dan memutuskan OD pemblokir: OD-01 (nama), OD-02 (hosting), OD-03 (stack), OD-04 (database lokal).
- Inisialisasi git di folder `StravaRun` sebagai repositori sendiri. Saat ini folder ikut repositori di `D:\`. Buat `.gitignore` yang mengecualikan `.env*` dan `node_modules`.
- Buat akun/proyek Supabase dan Vercel bila OD-02 memilih cloud.
- Tambahkan `AGENTS.md` berisi aturan kerja singkat yang menunjuk ke PRD, DESIGN, dan `docs/`.

Selesai bila: keputusan tercatat di open-decisions.md, repositori punya commit awal (dokumen + prototipe), dan proyek cloud tersedia.

### T1 — Fondasi

Bergantung pada: T0.

Pekerjaan:

- Scaffold Next.js (TypeScript strict) di `app/`: npm + package-lock.json, ESLint, Vitest, Playwright; formatter/hook ditambahkan bila diperlukan.
- CI GitHub Actions: lint → typecheck → unit → build → e2e; deploy preview Vercel per branch.
- Migrasi 1: ekstensi, `profiles`, `sports` (tanpa seed), RLS, trigger `updated_at`.
- Auth magic link + allowlist `OWNER_EMAILS`; proxy rute; halaman login; pembuatan profil saat login pertama (zona Asia/Jakarta).
- `domain/dates.ts`, `parse.ts`, `pace.ts` dipindah dari prototipe beserta tes unit.
- `tokens.css` dan komponen dasar (Button, Chip, Segmented, Sheet, Field, BigInput, Toast, ConfirmDialog, Icon).
- Shell: navigasi bawah 5 tab (versi sederhana tanpa animasi notch), halaman kosong per tab.

Selesai bila:

- Login dari HP lewat URL preview berhasil; email di luar allowlist ditolak.
- Tes RLS: pengguna B tidak bisa membaca profil A (AC-22 untuk `profiles`).
- Tes domain hijau: parse "5,2"/"5.2"/"33:48"/"1:02:30", `todayIn` pada 23:59:59 → 00:00:00 Asia/Jakarta.
- Pipeline CI hijau.

### T2 — Master aktivitas

Bergantung pada: T1.

Pekerjaan:

- Migrasi: `activities`, `run_details`, `exercise_catalog`, `gym_exercises`, `gym_sets`, `change_log` + trigger log.
- RPC `save_activity` (upsert by id, validasi per jenis, tanggal ≤ hari ini, nama default, katalog otomatis); `deleteActivity`.
- Form tambah/ubah sesuai DESIGN A6.6: grid jenis, tanggal cepat, input besar, pace langsung, cara lari, RPE, gerakan gym, bagian lipat, error per field, tanpa scrollbar.
- Tab Aktivitas: ringkasan, filter jenis dan periode, daftar per tanggal.
- Peringatan kemungkinan duplikat (tanggal + jenis + jarak/durasi mirip).

Selesai bila:

- AC-01 (5,2 km / 33:48 → pace 6:30/km), AC-02 (nama kosong → nama jenis), AC-03 (tanggal masa depan ditolak) lolos E2E.
- Tekan Simpan dua kali cepat → satu baris (E2E).
- Beban kosong, 0 kg, dan BW tersimpan dan tampil berbeda (tes DB + komponen).
- Hapus aktivitas tercatat di `change_log`.

### T3 — Daily, tanggal, api statis, streak

Bergantung pada: T2.

Pekerjaan:

- Migrasi `dailies`, `daily_completions`, view `v_active_dates`; RPC `set_daily_completion` dengan desired state, operation_id, expected_version dan tombstone.
- `domain/streak.ts` dengan tes (masa tenggang kemarin, putus setelah satu hari penuh, terpanjang, koreksi tanggal lampau).
- Hari Ini: sapaan, pemilih tanggal mingguan + "Kembali ke hari ini", kartu status api (siluet SVG abu-abu/merah + teks status + pil streak), daily, aktivitas tanggal itu.
- Kelola daily: tambah, ubah jadwal, arsip, hapus permanen dengan konfirmasi.
- Pergantian hari tanpa reload (cek tiap ≤ 30 detik dan saat tab terlihat).

Selesai bila:

- AC-16 (daily → api merah; km dan volume tidak berubah), AC-17 (daily + aktivitas = satu hari aktif), AC-18 (pergantian hari dengan jam disimulasikan), AC-19 (batal centang satu-satunya → abu-abu) lolos.
- Mencatat atau menghapus di tanggal lampau mengubah streak (E2E).
- Teks status selalu ada selain warna.

### T4 — Sesi latihan

Bergantung pada: T2, T3. Tahap paling berisiko, jadi dikerjakan sebelum fitur lain.

Pekerjaan:

- Migrasi `workout_sessions`; RPC `save_workout_session`, `discard_workout_session`.
- `domain/session.ts`: transisi status, `runMs`, `pauseMs`, tanggal sesi, aturan tengah malam; tes unit untuk jeda berulang dan melewati tengah malam.
- Store Zustand + IndexedDB, antrean sinkron, `version`, `BroadcastChannel`.
- Pemilih olahraga → persiapan (gym: sumber program/template/bebas + istirahat default; lari: target; padel: latihan/pertandingan; lainnya: nama) → layar sesi → tinjauan.
- Gym: gerakan (tambah, hapus, ubah urutan), set (target, repetisi aktual, beban/BW, tandai selesai), validasi per set, acuan "Sebelumnya" dari katalog.
- Timer istirahat: otomatis saat set selesai, tombol manual, +30 detik, jeda, lewati, getar, notifikasi lokal bila diizinkan.
- Pil sesi di atas navigasi; tombol Mulai menampilkan waktu; "Sesi sedang berjalan" bila ada sesi terbuka.
- Wake Lock (opsional).

Selesai bila:

- AC-08 (refresh → sesi dan waktu berlanjut, id sama), AC-09 (simpan ganda → satu aktivitas), AC-10 (set tanpa repetisi ditolak per set), AC-11 (istirahat mulai otomatis, status tetap Berjalan), AC-12 (Mulai saat ada sesi → Lanjutkan/Akhiri), AC-13 (23.50 → 00.10 dicatat di tanggal mulai dengan pemberitahuan), AC-14 (sesi dibuang → tidak ada aktivitas), AC-25 (offline → timer benar, tersinkron saat online) lolos E2E. Jam dan jaringan disimulasikan di Playwright.
- Aktivitas dari sesi menyimpan `duration_s`, `paused_s`, `started_at`, `ended_at`.
- Api tidak berubah selama sesi berjalan, hanya setelah disimpan.

### T5 — Program dan target

Bergantung pada: T4 (sesi dari program), T2.

Pekerjaan:

- Migrasi `program_templates` (tanpa seed), `programs`, `program_sessions`, `planned_sessions`, `goals` (dibuat atas pilihan pengguna); RPC `activate_program`, `regenerate_planned_sessions`.
- `domain/program.ts` dan `domain/generator.ts` dipindah dari prototipe (`genPlan`, `paceZones`, `genFeas`) dengan tes unit.
- Tab Program: kartu program aktif/terjadwal, navigasi minggu, sesi per hari dengan Catat/Lewati/Pindah/Kembalikan.
- Program saya, Buat program (dari target, template, dari nol), editor program, editor sesi, pratinjau "Program untukmu".
- Sesi rencana tampil di Hari Ini dan di pemilih Mulai; menyimpan sesi atau aktivitas dari rencana menautkan `planned_session_id`.

Kriteria penerimaan tambahan untuk program (diusulkan masuk PRD bagian 11):

| ID | Skenario | Hasil |
| --- | --- | --- |
| AC-P1 | Program dari target 10K / 1:00:00, 4 lari, 1 gym, tertaut event 24 hari lagi | 3–4 minggu; minggu terakhir berisi Hari H di tanggal event; aturan kenaikan long run konsisten dengan batas yang telah ditinjau; tanpa minimum 1 km yang melanggar maksimum persentase |
| AC-P2 | Target jauh di atas perkiraan Riegel | Penilaian "Terlalu agresif" + saran target; tidak memanggil AI |
| AC-P3 | Aktifkan program B saat A berjalan | A berakhir kemarin; program terjadwal setelahnya kembali Tersimpan; pesan menyebut yang terdampak |
| AC-P4 | Catat sesi rencana hari ini | Aktivitas tertaut; sesi berstatus selesai; api menyala |
| AC-P5 | Ubah program aktif | Sesi lampau dan yang sudah tercatat tidak berubah; jadwal mulai hari ini diperbarui (bila OD-05 disetujui) |
| AC-P6 | Tanggal event tertaut dimajukan | Akhir program mengikuti tanggal baru |

Selesai bila: AC-15 dan AC-P1–P6 lolos; tes exclusion constraint menolak dua program tumpang tindih.

### T6 — Profil, progres, event dan ekspor

Bergantung pada: T2 (data), T5 (target, tautan program).

Pekerjaan:

- Migrasi `events` + trigger `end_on` program.
- Profil: header, statistik total, event terdekat, pilihan Progres/Event.
- Progres dari `goals`: KPI minggu ini, grafik 8 minggu, kartu 10K (≤ 60:00 dan < 60:00), kartu HM nonstop; "Belum ada" untuk data kosong.
- Event: form, kartu (H-n, target, perkiraan Riegel berlabel, kesiapan), sudah lewat + hasil.
- Pengaturan: nama, ukuran api, animasi, tema, izin screenshot, ekspor JSON/CSV, reset demo.
- Seed demo + RPC `reset_demo` (hanya `is_sample`), pilihan "mulai kosong / muat contoh" saat masuk pertama.

Selesai bila: AC-20, AC-21, AC-24 (ekspor → impor ke database uji, nilai dan relasi utuh), dan AC-22 untuk semua tabel lolos.

### T7 — Isi dari screenshot

Bergantung pada: T2. Bisa paralel dengan T5/T6.

Pekerjaan:

- Migrasi `attachments`, `extractions`, `usage_counters`; bucket privat.
- Route `POST /api/screenshots/read`: validasi, hash, Storage, `ScreenshotReader` (implementasi Claude + mock untuk tes), validasi hasil, audit.
- `ImportCard` dengan semua status: idle, membaca + Batal, terisi, tidak ada data, gagal + Coba lagi, dimatikan/tidak diizinkan, terlalu sering; pemberitahuan AI satu kali.
- Saat simpan: `source = 'screenshot'`, `attachment_id`, `extractions.activity_id`, `corrected_fields`.
- Set uji 30 screenshot dengan jawaban yang diharapkan (dijalankan manual karena berbayar).

Selesai bila: AC-04–07 lolos dengan mock; set uji nyata menunjukkan ≥ 90% field benar dan 0 field karangan; biaya per baca tercatat.

### T8 — Karakter api, latar, navigasi, PWA

Bergantung pada: T3. Dikerjakan setelah T4 selesai.

Pekerjaan:

- Pindahkan `FlameEngine`, `FlameStage`, `Scene`, gelembung ucapan, perayaan, dan Playground; `next/dynamic` tanpa SSR; fallback 2D lalu statis.
- Navigasi notch SVG dengan indikator pegas.
- PWA: manifest, service worker, ikon (menunggu OD-18), cache data terakhir.
- Audit aksesibilitas (axe + manual VoiceOver/TalkBack), Lighthouse CI.

Selesai bila: AC-23 lolos (animasi mati, reduced motion, WebGL dipaksa mati → status tetap terbaca); LCP ≤ 2,5 detik dan CLS ≤ 0,1 di Lighthouse mobile; aplikasi bisa dipasang ke layar utama Android dan iOS.

### T9 — Pengerasan dan rilis 1

Bergantung pada: T6, T7, T8.

Pekerjaan:

- Cadangan JSON mingguan otomatis; uji pemulihan ke database uji.
- Header keamanan (CSP, HSTS), Sentry, penyaringan log.
- Uji regresi penuh di Chromium dan WebKit (390 × 844); uji manual di HP pemilik selama 1 minggu.
- Deploy produksi; domain (OD-02).

Selesai bila: semua AC PRD dan AC-P lolos, uji pemulihan berhasil, dan pemilik memakai aplikasi harian tanpa kehilangan data selama satu minggu.

## 3. Pemetaan kebutuhan → modul → pengujian

| Kebutuhan PRD | Modul | Tahap | Pengujian |
| --- | --- | --- | --- |
| FR-01 Akun dan profil | Profil & akses | T1, T6 | E2E login/allowlist; tes RLS (AC-22) |
| FR-02 Target | Target & evaluasi | T5, T6 | Unit capaian ≤ / < 60:00, nonstop; E2E kartu progres |
| FR-03 Master aktivitas | Aktivitas | T2 | AC-01–03; tes idempotensi; tes hapus → turunan |
| FR-04 Detail lari | Aktivitas | T2 | Unit parse/pace; tes constraint `continuity`/`time_kind` |
| FR-05 Detail gym | Gym | T2, T4 | Tes BW/0/null; AC-10; unit "Sebelumnya" |
| FR-06 Olahraga lain | Aktivitas | T2 | E2E renang/padel; jarak tidak masuk km lari |
| FR-07 Form aktivitas | Aktivitas (UI) | T2 | Tes komponen: error hilang saat diperbaiki, ganti jenis tidak menghapus nilai |
| FR-08 Isi dari screenshot | Lampiran & ekstraksi | T7 | AC-04–07 (mock); set uji 30 gambar |
| FR-09 Mulai latihan | Sesi latihan, Gym | T4 | AC-08–14, AC-25; unit `session.ts` |
| FR-10 Tanggal dan daily | Daily | T3 | AC-16, AC-18; unit `todayIn` |
| FR-11 Api dan streak | Hari aktif & streak, Karakter api | T3, T8 | AC-17, AC-19, AC-23; unit streak |
| FR-12 Program | Program | T5 | AC-15, AC-P3–P6; tes exclusion constraint |
| FR-12a Program dari target | Program (generator) | T5 | AC-P1, AC-P2; unit generator |
| FR-13 Progres | Target & evaluasi | T6 | E2E angka "Belum ada"; unit pace gabungan |
| FR-14 Profil | Profil | T6 | E2E statistik |
| FR-15 Event | Event | T6 | AC-20, AC-21; unit Riegel |
| FR-16 Pengaturan, demo, ekspor | Data | T6 | AC-24; E2E reset demo tidak menyentuh data nyata |
| FR-17 Notifikasi | — | Rilis 2 | — |
| NFR offline | Sesi latihan, PWA | T4, T8 | AC-25 |
| NFR kinerja | Shell, Karakter api | T8 | Lighthouse CI |
| NFR aksesibilitas | Semua UI | T1–T8 | axe di setiap tab dan sheet |
| NFR pemulihan | Data | T9 | Uji pemulihan |

## 4. Strategi pengujian

| Lapisan | Alat | Target |
| --- | --- | --- |
| Domain | Vitest | ≥ 95% baris `src/domain`; kasus wajib: pergantian hari Jakarta, masa tenggang streak, sesi tengah malam, jeda berulang, parse angka/waktu Indonesia, Riegel, BW/0/null, generator program |
| Database | Vitest + Supabase lokal/dev | Constraint unik, exclusion program, RLS lintas pengguna, idempotensi RPC |
| Komponen | Vitest + Testing Library | Form, `ImportCard`, `RpeScale`, `DateQuick` |
| End-to-end | Playwright (Chromium + WebKit, 390 × 844) | Semua AC; jam disimulasikan (`page.clock`); offline disimulasikan |
| Aksesibilitas | `@axe-core/playwright` | Tanpa pelanggaran serius |
| Visual | Tangkapan layar Playwright | Api netral/menyala terang/gelap (T8) |
| Kinerja | Lighthouse CI | LCP ≤ 2,5 detik, CLS ≤ 0,1 |

Skrip uji Puppeteer prototipe (form, sesi, istirahat, tengah malam, program, generator target, profil, navigasi) menjadi daftar skenario awal untuk spesifikasi Playwright.

## 5. Risiko

| Risiko | Dampak | Mitigasi |
| --- | --- | --- |
| Sinkron sesi offline/lintas perangkat rumit | Sesi hilang atau ganda | T4 lebih dulu; id klien + `version` + RPC idempoten; uji offline otomatis |
| Exclusion constraint atau ekstensi tidak tersedia di proyek | Aturan satu program per tanggal tidak dijaga DB | Verifikasi `btree_gist` di T1; fallback: cek di RPC dengan `lock` baris program pengguna |
| Biaya atau akurasi baca screenshot | Biaya naik atau hasil salah | Batas harian, model lewat env, set uji 30 gambar, pemeriksaan pengguna wajib |
| WebGL berat di HP kelas menengah | LCP dan baterai | Dimuat setelah konten, DPR adaptif, berhenti saat tidak terlihat |
| Paket gratis layanan cloud berubah | Biaya tak terduga | Pantau pemakaian; data bisa diekspor; tidak ada kunci vendor di domain |
| Lingkungan Windows tanpa Docker | Supabase lokal tidak jalan | OD-04: proyek dev cloud terpisah |

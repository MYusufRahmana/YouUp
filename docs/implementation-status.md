# Status implementasi YouUp
Tanggal: 10 Desember 2026.

## Cakupan
T0/T1 (fondasi, login pemilik) dan T2 (Master Aktivitas) sudah ditulis dan diuji lokal. Cloud Supabase dan Vercel belum dibuat atau dihubungkan, jadi semua hasil di bawah adalah hasil lokal.

## T0/T1 — Fondasi
- Repositori khusus proyek (terpisah dari D:\\).
- Aplikasi di app/: Next.js, React, TypeScript, ESLint, Vitest, Playwright.
- Halaman setup dan login, pemeriksaan pemilik terverifikasi di proxy dan lapisan data, callback magic link, logout.
- Kerangka privat lima halaman: Hari Ini, Aktivitas, Mulai, Program, Profil.
- Migrasi 202612100001_foundation.sql: profiles, sports, owner_allowlist privat, fungsi owner_access/ensure_profile, RLS, grant/revoke eksplisit.
- Database kosong setelah migrasi. Tidak ada seed, termasuk data olahraga. Seed Supabase dinonaktifkan.
- Konfigurasi email pemilik disimpan lokal dan tidak masuk Git.
- CI disiapkan tetapi belum pernah dijalankan di GitHub.

## T2 — Master Aktivitas (selesai secara lokal)
Fitur:
- Tab Aktivitas berisi:
  - daftar yang dikelompokkan per tanggal;
  - ringkasan jumlah aktivitas, km lari, dan jam untuk filter yang aktif;
  - pace rata-rata lari, yang hanya muncul bila semua lari memakai jenis waktu yang sama;
  - filter jenis (Semua/Lari/Gym/Renang/Padel/Lainnya) dan periode (Semua/7 hari/30 hari/tanggal tertentu). Filter tersimpan di URL dan dihitung di server.
- Metrik yang belum diketahui ditampilkan "—", bukan nol. Contohnya km lari saat filter Gym, atau semua angka saat data gagal dimuat.
- Status kosong dan status "tidak ada hasil filter" punya tombol Tambah. Ada kerangka saat memuat (loading.tsx). Bila gagal memuat, muncul kartu galat dengan tombol "Coba lagi".
- Form tambah/ubah berupa bottom sheet (`<dialog>` modal, fokus terkunci, Esc/latar/X). Isinya:
  - grid jenis, tanggal cepat (Hari ini/Kemarin/pemilih tanggal);
  - nama dan catatan opsional dalam bagian lipat. Nama kosong disimpan sebagai nama jenis olahraga.
- Lari:
  - jarak boleh pakai koma atau titik; waktu mm:dd atau j:mm:dd; pace dihitung langsung saat mengetik;
  - jenis waktu: bergerak/total/tidak tahu;
  - cara lari: nonstop/lari–jalan/sempat berhenti/tidak dicatat. Default "tidak dicatat", tidak pernah diasumsikan nonstop;
  - RPE opsional.
- Gym:
  - durasi wajib, dengan chip 30/45/60/90;
  - beberapa gerakan, dan set per gerakan dengan repetisi serta beban;
  - beban kosong berarti tidak dicatat, 0 berarti 0 kg, centang BW berarti bodyweight;
  - urutan gerakan dan set dipertahankan;
  - saran nama diambil dari katalog milik pemilik.
- Renang/Padel/Lainnya: durasi wajib dan jarak opsional. Jaraknya tidak dihitung sebagai km lari.
- Validasi per field berlaku di aplikasi, di Server Action (zod), dan di database:
  - tanggal mendatang ditolak di ketiga lapisan, juga oleh trigger tabel;
  - error dari database dipetakan kembali ke field form.
- Isian tidak hilang saat:
  - validasi gagal, konflik versi, sesi berakhir (Server Action mengembalikan pesan, tidak redirect), atau jaringan gagal;
  - pengguna menutup form yang sudah diubah — aplikasi meminta konfirmasi "Buang perubahan?".
- Simpan:
  - ID aktivitas dibuat di klien. `requestId` dipakai ulang bila isi sama (retry) dan dibuat baru bila isi berubah;
  - kunci "pending" mencegah tekan ganda.
- Ubah memakai pemeriksaan versi. Form lama ditolak dengan pesan dan tidak menimpa perubahan terbaru.
- Hapus perlu konfirmasi. Daftar dan ringkasan diperbarui sesudah simpan, ubah, atau hapus.
- Peringatan aktivitas mirip muncul untuk tanggal dan jenis yang sama dengan jarak atau durasi berdekatan. Pilihannya "Periksa dulu" atau "Tetap simpan". Aktivitas tidak pernah digabung atau dihapus otomatis.
- Tidak ada tombol untuk fitur yang belum dibangun. Contohnya, kartu impor screenshot dari DESIGN A6.6 sengaja belum ditampilkan.

Migrasi baru `202612100002_activities.sql`. Migrasi fondasi tidak diubah.
- Tabel `activities`, `run_details`, `exercise_catalog`, `gym_exercises`, `gym_sets`, `change_log` memakai FK komposit `(id, user_id)` sehingga detail selalu milik pemilik yang sama dengan induknya. Penghapusan induk ikut menghapus detail (cascade).
- `private.activity_requests` menyimpan tanda terima idempotensi: hash isi dan hasil. Request yang sama mengembalikan hasil yang sama, sedangkan request yang sama dengan isi berbeda ditolak (`request_reused`).
- RLS hanya untuk SELECT, dengan syarat `user_id = auth.uid()` dan `owner_access()`, pada tabel induk maupun detail.
- Semua hak tulis langsung klien dicabut. Penulisan hanya lewat RPC `security definer`:
  - `save_activity`, `delete_activity`, `list_activities`, `list_exercise_names`;
  - masing-masing memvalidasi pemilik, isi, kepemilikan relasi, dan versi dalam satu transaksi;
  - `anon` tidak punya akses.
- Jenis olahraga tidak di-seed. `private.enable_sport` menyalakan satu jenis bawaan saat pemilik menyimpan aktivitas jenis itu untuk pertama kali. Form langsung berfungsi pada database kosong.
- Katalog gerakan hanya bertambah dari nama yang benar-benar diisi, dicocokkan dengan nama yang dinormalisasi.
- `change_log` hanya mencatat metadata: aksi, versi, dan nama field yang berubah, tanpa nilai latihan. Log ini ditulis oleh RPC, bukan trigger, agar tidak ada nilai yang ikut tercatat. Server Action juga tidak mencatat payload.
- Tidak ada FK ke tabel program, sesi latihan, atau lampiran yang belum ada.

## Hasil pengujian (lokal, 10 Desember 2026)
- `npm run lint`: lolos.
- `npm run typecheck`: lolos.
- `npm test`: 65 tes lolos.
  - `tests/unit/activity.test.ts`:
    - pace 5,2 km/33:48 = 6:30/km;
    - validasi form, nama kosong, beban null/0/BW;
    - ringkasan tanpa nol palsu, pace gabungan yang tidak mencampur jenis waktu;
    - filter, pengelompokan, deteksi aktivitas mirip.
  - `tests/database/activities.test.ts` (PGlite dengan migrasi asli):
    - migrasi tidak memasukkan data; tanggal mendatang ditolak RPC dan trigger;
    - nama default; null/0/BW dibedakan; beberapa gerakan dan set tersimpan berurutan; katalog dinormalisasi;
    - retry dan simpan bersamaan menghasilkan satu baris; request dipakai ulang dengan isi beda ditolak; versi lama ditolak tanpa menimpa;
    - pengguna lain (tidak di-allowlist maupun di-allowlist) tidak bisa membaca atau mengubah induk/detail; tulis langsung ke semua tabel ditolak, juga untuk pemilik; anon ditolak;
    - hapus menghapus detail, idempoten, dan tercatat di `change_log`;
    - filter dihitung di server.
  - Tes fondasi dan domain lama tetap lolos.
- `npm run build`: lolos.
- `npm run test:e2e`: 13 tes lolos di Chromium mobile (Pixel 7).
  - 3 tes setup tanpa Supabase.
  - 10 tes Aktivitas (`playwright.activities.config.ts`):
    - tanpa sesi tetap tertutup;
    - status kosong; tambah lari dengan pace langsung; error hilang setelah dikoreksi;
    - form muat di layar ponsel dan tidak ada scroll horizontal;
    - tanggal mendatang ditolak tanpa kehilangan isian;
    - gym null/0/BW dibaca ulang;
    - filter jenis, tanggal, dan 7 hari;
    - ubah dengan klik ganda; tambah dengan klik ganda menghasilkan satu baris;
    - peringatan aktivitas mirip; versi lama tidak menimpa;
    - hapus dengan konfirmasi menghapus detail.
- E2E Aktivitas memakai layanan tiruan Supabase khusus uji (`tests/e2e-activities/mock-supabase.mjs`).
  - Layanan ini berupa PGlite in-memory dengan migrasi asli dan hanya meniru `/auth/v1/user` serta `/rest/v1/rpc/*`.
  - Aplikasi tetap memeriksa sesi, pemilik, RLS, dan RPC seperti biasa. Tidak ada jalur bypass di kode produksi.
  - Fixture pengguna uji hanya ada di database in-memory tersebut.

## Belum diverifikasi (cloud)
- Migrasi 202612100001 dan 202612100002 belum diterapkan ke proyek Supabase mana pun. Belum ada proyek tujuan yang terverifikasi, jadi tidak ada migrasi atau reset remote yang dijalankan.
- Perilaku PostgREST asli belum diuji terhadap RPC baru: pemetaan kode galat `YU422`/`YU409`/`YU404` ke respons HTTP, dan izin `execute` untuk role `authenticated`.
- Login dengan email sungguhan, GitHub CI, Vercel, dan HP fisik belum diuji.

## Belum dikerjakan
- T3 dan seterusnya: daily, api/streak (bagian "api tanggal itu menyala" pada AC-01 milik T3), sesi latihan, sinkronisasi offline, program, progres, event, screenshot AI, karakter animasi, PWA, cadangan produksi.

## Cara menjalankan
Di folder `app/` (gunakan path huruf kapital `D:\...` di Windows; Vitest gagal menemukan runner bila path drive ditulis huruf kecil):
- `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`
- `npm run test:e2e` menjalankan suite setup lalu suite Aktivitas. `npm run test:e2e:activities` menjalankan suite Aktivitas saja.
- Mencoba di aplikasi sungguhan memerlukan proyek Supabase yang sudah diisi `.env.local` dan diterapkan kedua migrasinya (lihat docs/setup-supabase.md). Setelah itu buka `/aktivitas`.

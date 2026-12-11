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

## Port UI prototipe (11 Desember 2026)
Tampilan dan interaksi halaman pribadi dipindahkan dari `prototipe.html` (dibiarkan utuh). Data, auth, RLS, RPC, dan validasi T2 tidak berubah selain yang disebut di bawah.

Komponen yang dipindahkan:
- Gaya: `app/src/styles/prototype.css` adalah salinan verbatim CSS prototipe (baris 19–657, termasuk token light/dark `light-dark()`). Font Sora/Inter lewat `next/font`. Satu penyesuaian produksi ditandai di akhir file: `.app{overflow-x:clip}` (lihat perbedaan 7). `globals.css` kini hanya berisi gaya halaman publik dan dibatasi `.app-frame`; `tokens.css` dan `activities.css` dihapus.
- Ikon: jalur `IC` prototipe di `components/icon.tsx` (stroke 1,9, ukuran bawaan 20).
- Karakter api: `components/flame/flame-engine.ts` = port TypeScript `FlameEngine` (shader SDF raymarching WebGL disalin verbatim, fallback Canvas 2D, drag dengan inersia dan pegas, ketuk squash-and-stretch, arah pandang mengikuti penunjuk, kedip, rayakan, penurunan DPR saat fps rendah, `prefers-reduced-motion`, pemulihan context WebGL). `companion.tsx` = Scene (sinar, bintang, bukit, bara), cincin, lantai, gelembung bicara, percikan, teks fallback jujur saat WebGL/Canvas tidak ada, dan Playground. Status `active` selalu dari data (ada aktivitas pada tanggal itu); renderer tidak menentukannya.
- Navigasi: `components/shell/nav.tsx` = port `Nav` (geometri takik sama, pegas k=170/d=24, angkat/tenggelam indikator, tombol Mulai merah di tengah, label dan tinggi sama). Tab dipetakan ke rute `/`, `/aktivitas`, `/program`, `/profil`; layout tidak di-mount ulang sehingga pegas berjalan antar halaman.
- Shell: `components/shell/app-shell.tsx` (sheet, toast, StartSheet, Settings, Playground) dan `components/ui/overlays.tsx` (Sheet/Confirm/Toast/Field dengan markup prototipe, ditambah jebakan fokus dan pengembalian fokus).
- Halaman: Beranda (`components/home/home-view.tsx`: salam, DateStrip dengan geser, kartu hero dengan api, judul status, streak dengan aturan "kemarin masih dihitung", Daily, Aktivitas dengan ActCard ubah/hapus, Rencana latihan), Aktivitas (ActRow, ringkasan, chip, seg, grup tanggal menuju Beranda), form Aktivitas (tgrid, tanggal cepat, kartu metrik besar, pace, cara lari, rasa usaha, Nama & catatan), Program (struktur kosong), Profil (avatar, statistik, Progres/Event, ProgressBody dari data nyata).
- Pengaturan: nama, ukuran api 70–130%, animasi. Disimpan lewat migrasi baru `202612110001_profile_settings.sql` (RPC `update_profile_settings`, pemilik saja, nilai keadaan akhir sehingga aman diulang, tanpa seed) dan Server Action. Bila migrasi belum diterapkan, pengaturan dikembalikan dan pesan galat tampil (tidak pura-pura tersimpan). Tombol keluar ada di sheet ini.
- `/mulai` dihapus: tombol Mulai membuka sheet "Mau latihan apa hari ini?"; memilih olahraga membuka form pencatatan manual dengan jenis itu (sesi/timer langsung belum dibangun, tidak ada timer palsu).

Perbedaan visual yang disengaja (aturan produksi menang):
1. Badge "Mode demo", tombol "Reset data demo", dan tag "Contoh program" tidak ada (tidak ada data demo). Tanpa badge, tanggal di Beranda muat satu baris sehingga konten di bawahnya naik ±25 px.
2. Daily: tanpa hitungan, tombol Kelola dan +, karena modul daily belum ada. Kotak kosong tetap.
3. Program: tombol "Program saya", "Buat dari target", dan template tidak ditampilkan; teks kartu kosong diganti "Belum ada program aktif…". Event: tanpa tombol Tambah.
4. Form aktivitas: tanpa kartu impor screenshot; ada pilihan "Jenis waktu" (Bergerak/Total/Tidak tahu) dari T2; gym dicatat per set (repetisi, kg, toggle BW) bukan per gerakan; peringatan aktivitas mirip dan galat server memakai gaya `.gp-feas`.
5. Aktivitas: catatan pace gabungan (aturan T2) di bawah ringkasan; angka tanpa data tampil "—" bukan 0.
6. Judul sheet pengaturan "Pengaturan" (bukan "Pengaturan demo"); catatan penyimpanan menjelaskan status simpan ke akun.
7. Prototipe di Chrome mobile melebar 4 px pada tab Aktivitas (`.chips.row` margin −20 px di dalam padding 16 px) sehingga layout viewport menjadi lebih lebar dan navigasi tampak ±9 px lebih rendah. Aplikasi memotongnya dengan `overflow-x:clip` pada `.app`; tidak ada geser horizontal.
8. Profil 10K "tercapai" mengikuti aturan produksi (`achieved10k`: 10 km, waktu total ≤ 60 menit), lebih ketat dari prototipe.
9. Fitur prototipe yang belum ada di produksi tidak dipindahkan: sesi latihan langsung/pill sesi, daily, program, event, pindah/lewati sesi, `#playground` di URL.

Bukti perbandingan visual: `docs/visual-compare/*-banding.png` (24 gambar, kiri prototipe lokal, kanan aplikasi). Ukuran 390×844, 375×812, dan 1280×800; tema terang; tanggal hari yang sama; `prefers-reduced-motion`; fixture identik (nama "Pemilik Uji", kosong atau satu lari 5,2 km/33:48 hari ini) — localStorage untuk prototipe, database tiruan PGlite untuk aplikasi. Adegan: beranda netral, beranda menyala, tab Aktivitas, Program, Profil, sheet tambah aktivitas, sheet Mulai, beranda digulir ke bawah. Hasil: header, strip tanggal, kartu hero dan karakter WebGL, streak, kartu, sheet, tombol, navigasi bertakik, dan Profil/ProgressBody sama secara piksel kasat mata, kecuali perbedaan di atas. Mode gelap belum dibandingkan dengan screenshot (token sama karena CSS disalin verbatim).

## Hari Ini: Daily dan tanpa daftar aktivitas (11 Desember 2026)
- Atas permintaan pemilik, bagian "Aktivitas" (daftar dan tombol "Tambah aktivitas") dihapus dari Hari Ini. Yang tersisa: api, Daily, dan Rencana latihan. Mencatat aktivitas tetap lewat tombol Mulai; daftar ada di tab Aktivitas.
- Daily (FR-10) dibangun:
  - Migrasi `202612110003_dailies.sql`:
    - tabel `dailies`, `daily_completions` (satu penyelesaian per daily per tanggal);
    - RPC `save_daily` (idempoten, versi), `set_daily_archived` (keadaan akhir), `set_daily_completion` (keadaan selesai/belum dengan `op_id`, bukan toggle; tanggal mendatang dan hari di luar jadwal ditolak), `list_dailies`;
    - pemilik saja, tanpa seed.
  - UI dari prototipe:
    - judul "Daily x/y selesai" dengan tombol "Kelola" dan "+";
    - keadaan kosong dengan tombol "Tambah daily";
    - form (nama, Setiap hari / Hari tertentu, tanggal mulai) dengan validasi yang tidak menghapus isian;
    - Kelola (ubah, arsipkan, pulihkan).
  - Centang tampil seketika (optimistis) lalu dikirim. Ketukan cepat berulang mengirim keadaan terakhir secara berurutan. Bila gagal, kembali ke keadaan server dan pesan tampil. Tanggal mendatang tidak bisa dicentang.
  - Api, titik tanggal, dan streak (Hari Ini dan Profil) kini memakai tanggal aktivitas ∪ tanggal daily selesai. Daily tidak menambah km/durasi.
- Tes: `tests/database/dailies.test.ts` (5), `tests/unit/daily.test.ts` (3), `tests/e2e-activities/daily.spec.ts` (4). Tes UI lama yang mencatat dari Hari Ini kini memakai tombol Mulai.
- Belum: pengingat daily (FR-17) dan antrean offline untuk centang (arsitektur: IndexedDB).

## Perbaikan Program, Event, dan jeda navigasi (11 Desember 2026)

### Program — penyebab dan perbaikan
- Penyebab: tombol bukan tersembunyi oleh CSS/overlay. Modul Program memang belum ada (tidak ada tabel, RPC, form), dan halaman sengaja hanya menampilkan kartu kosong tanpa tombol agar tidak ada tombol palsu.
- Perbaikan: alur minimum buat–simpan–tampil dibangun.
  - Migrasi `202612110002_programs_events.sql`: tabel `programs`, `program_sessions`; RPC `save_program`, `set_program_schedule`, `delete_program`, `list_plans`. Semua pemilik saja (owner_access + RLS baca, tulis langsung dicabut), idempoten dengan `request_id`, memakai versi, tanpa seed.
  - Satu program per tanggal: mengaktifkan memotong program yang sedang berjalan (berakhir sehari sebelumnya), program terjadwal setelahnya kembali Tersimpan. Pesan ke pengguna menyebut program yang terpengaruh.
  - "Hentikan" adalah keadaan akhir (bukan toggle): sudah berjalan → berakhir kemarin; belum berjalan → Tersimpan.
  - UI dari prototipe:
    - tanpa program: kartu kosong dengan tombol utama "Buat program";
    - dengan program: kartu `pc2` dengan "Ubah" dan "Program baru";
    - "Program saya" selalu ada di header (Aktif/Terjadwal/Selesai/Tersimpan, Aktifkan/Mulai hari ini, Hentikan, Ubah, Hapus dengan konfirmasi);
    - pilihan 4 template (disalin, bukan dirujuk) atau "Mulai dari nol";
    - editor program (nama, tautan event, lama 4/8/12/16 minggu atau tanpa batas, mulai Hari ini/Senin depan/tanggal, jadwal Sen–Min dengan banyak sesi per hari);
    - editor sesi (jenis, nama, hari, km/durasi, gerakan gym set×rep, catatan);
    - rencana mingguan, dan "Rencana latihan" di Hari Ini.
  - Klik simpan berulang: kunci sibuk + `request_id` stabil per isi, sehingga tetap satu program (diuji E2E dengan tiga klik dalam satu tick dan latensi 600 ms).
  - Bila migrasi belum diterapkan, tombol tetap tampil, halaman menampilkan pemberitahuan, dan menyimpan menampilkan pesan jelas. Tidak pura-pura tersimpan.
- Belum dibangun:
  - "Buat dari target" (generator FR-12a). Pilihan ini tidak ditampilkan, dan teks pemilih template menyebutnya.
  - Catat hasil / Lewati / Pindah per sesi terencana, beserta titik "Minggu ini x dari y sesi tercatat" (bergantung pada `planned_sessions`, OD-05 belum diputuskan).

### Event — penyebab dan perbaikan
- Penyebab: sama, tabel/RPC/form Event belum ada, sehingga tampilan Event hanya teks "Belum ada event." tanpa tombol.
- Perbaikan:
  - Tabel `events` + RPC `save_event`/`delete_event` (dalam migrasi yang sama). Validasi di database:
    - nama 1–60, tanggal wajib, lokasi ≤ 40;
    - jarak tidak untuk gym/padel;
    - target hanya bila ada jarak;
    - hasil hanya bila tanggal ≤ hari ini (waktu finis bila berjarak, teks ≤ 40 bila tidak);
    - catatan ≤ 300.
  - Menghapus event melepas tautan program; program yang sudah berjalan berakhir pada tanggal event itu.
  - UI dari prototipe:
    - tombol "Tambah event" di judul bagian (selalu) dan di keadaan kosong;
    - form (jenis, nama, tanggal, lokasi, jarak 5K/10K/Half/Full, status Rencana/Sudah daftar, target, hasil, catatan);
    - kartu dengan H-n / Hari ini (disorot ≤ 7 hari), Perkiraan Riegel dari lari tercepat ≥ 3 km, meter lari terjauh 28 hari;
    - daftar "Sudah lewat" (terbaru dulu);
    - kartu "Event terdekat" dan hitungan pada segmen Event;
    - ubah dan hapus dengan konfirmasi.
  - Validasi gagal tidak menghapus isian. Data disimpan di Supabase (bukan localStorage).
  - Halaman Profil kini mengambil aktivitas dan event sejajar.

### Jeda navigasi — diagnosis, perubahan, hasil ukur
Pengukuran dilakukan pada build produksi (`next build` + `next start`) dengan kondisi berikut:
- emulasi Pixel 7 dengan CPU 4× lebih lambat;
- Supabase tiruan PGlite dengan latensi buatan 130 ms per permintaan, setara RTT terukur dari mesin ini ke proyek Supabase (koneksi TLS ±215 ms, permintaan ±130 ms);
- skrip Playwright mencatat waktu klik → indikator bergerak → kerangka tujuan tampil → aria-current/URL berubah → konten asli tampil, plus jumlah panggilan Supabase per navigasi, pemuatan ulang dokumen, konteks WebGL, dan RAF saat diam.

Penyebab yang terukur (sebelum):
- Setiap ketukan tab menunggu render server penuh sebelum ada perubahan konten (tidak ada `loading.tsx` kecuali Aktivitas; prefetch rute dinamis tanpa batas loading tidak memberi apa pun). Ada 4 panggilan Supabase berurutan per navigasi: `getUser` di proxy → `getUser` lagi di `requireOwner` → `owner_access` → data.
- `staleTimes.dynamic` = 0, sehingga kembali ke tab yang baru dibuka tetap menunggu server lagi (putaran kedua sama lambatnya).
- `router.prefetch` keempat tab saat mount hanya menambah 6 permintaan (8 `getUser` ke Supabase saat halaman pertama dibuka) tanpa manfaat.
- aria-current langsung pindah ke tujuan sebelum halaman tiba (indikator, aria-current, dan konten bisa menunjuk target berbeda).
- Tidak ada pemuatan ulang penuh, tidak ada loop RAF saat diam (0/detik). Api membuat konteks WebGL baru setiap kali Hari Ini dibuka, tetapi konteks lama dilepas (`loseContext`). Biaya render di klien sekitar 40 ms, jadi bukan penyebab utama.

Perubahan:
- Shell membedakan tujuan yang sedang dimuat dari halaman aktif.
  - Indikator dan kerangka tujuan (judul tab yang benar) tampil seketika.
  - `aria-current` dan konten asli tetap milik halaman aktif sampai rute ter-commit.
  - Halaman lama tetap ter-mount (disembunyikan) sehingga isian tidak hilang.
  - Ketukan cepat mengikuti tujuan terakhir.
  - Transisi yang selesai tanpa tiba mengembalikan indikator dan posisi gulir serta menampilkan pesan.
  - Saat offline tidak berpindah dan menampilkan pesan.
  - Setelah 8 detik muncul pesan "koneksi lambat".
- `loading.tsx` dengan kerangka untuk semua tab (pemuatan langsung).
- Auth server:
  - `getClaims()` (verifikasi JWT lokal bila kunci asimetris; otomatis kembali ke `getUser` bila tidak);
  - `owner_access` dijalankan sejajar dengan pengambilan data (data RPC sendiri tetap menolak non-pemilik);
  - layout dan halaman mengambil data sejajar.
  - Proxy tetap `getUser` (verifikasi + penyegaran sesi). Auth/RLS tidak dilemahkan.
- `experimental.staleTimes.dynamic = 30`: cache router di memori browser pengguna, bukan cache HTTP/CDN. Header `Cache-Control: private, no-store` tetap. Semua Server Action yang mengubah data memanggil `revalidatePath`, dan form memanggil `router.refresh()`, sehingga data lama dibuang setelah menyimpan.
- Prefetch manual dihapus.

Hasil (ms setelah klik, build produksi, latensi Supabase 130 ms):

| Ukuran | Sebelum | Sesudah |
|---|---|---|
| Indikator mulai bergerak | 17–29 (klik pertama 297) | 11–31 (klik pertama 146–194) |
| Kerangka tujuan tampil | tidak ada (layar lama tetap) | 4–62 |
| Konten asli, kunjungan pertama Aktivitas / Program / Profil / Hari Ini | 1419 / 203* / 776 / 640 | 622 / 505 / 598 / 51** |
| Konten asli, kunjungan ulang (≤ 30 dtk) | 1337 / 181* / 616 / 624 | 69 / 42 / 44 / 48 |
| Panggilan Supabase per navigasi (pertama / ulang) | 4 / 4 | 4 (5 di Profil: aktivitas + event sejajar) / 0 |
| Ketukan cepat 4 tab → konten akhir | 2273, 13 panggilan | 647, 0 panggilan (tujuan sudah di cache) |
| Muat awal Hari Ini | 2067 | 1396 |

\* Program sebelumnya halaman statis tanpa data. Sesudahnya halaman memuat program/event.
\*\* Hari Ini sudah dikunjungi saat muat awal, sehingga diambil dari cache router.

- Dengan latensi 600 ms (jaringan lambat), sesudah perubahan: kerangka tampil dalam 8–38 ms dan konten kunjungan pertama dalam ±1,9 detik. Baseline sebelum perubahan tidak diukur pada 600 ms.
- Di Supabase sungguhan dengan kunci JWT asimetris, `getClaims` tidak memerlukan panggilan jaringan, sehingga navigasi pertama menjadi 2 RTT (proxy + data/owner sejajar). Di mock, `getClaims` kembali ke `getUser` karena token uji tidak ditandatangani. Ini belum diukur pada proyek sungguhan.

### Pengujian (lokal, 11 Desember 2026)
- `npm run lint`, `npm run typecheck`, `npm run build`: lulus.
- `npm test`: 8 file, 96 tes lulus. Tambahan: `tests/database/plans.test.ts` 11 tes (kosong tanpa contoh, idempoten, validasi, satu program per tanggal, hentikan sebagai keadaan akhir, hapus event melepas program, pengguna lain/anon ditolak) dan `tests/unit/plans.test.ts` 11 tes.
- `npm run test:e2e`: 3 + 25 lulus. Tambahan `tests/e2e-activities/plans.spec.ts` (10):
  - Program: tombol "Buat program" tanpa program; "Program baru" dengan program; simpan tidak ganda; validasi.
  - Event: "Tambah event" pada daftar kosong dan berisi; tambah/ubah/lewat/hapus tanpa muat ulang; validasi menahan isian; pengguna lain ditolak.
  - Navigasi: ketukan cepat beruntun dua putaran tanpa muat ulang penuh; jaringan lambat (kerangka seketika, aria-current menunggu); RSC gagal (Next jatuh ke navigasi dokumen; keadaan akhir konsisten); listener dan RAF tidak bertambah setelah bolak-balik.
- `ui.spec.ts` sebelumnya memastikan tab Program tanpa tombol. Tes itu diubah menjadi memastikan "Buat program" tampil.
- Mock E2E mendapat kontrol uji `/__test/net` (latensi, hitungan permintaan, kegagalan). Ini hanya untuk tes.

## Hasil pengujian (lokal, 11 Desember 2026, setelah port UI)
- Semua di bawah dijalankan ulang setelah port UI: lint, typecheck lolos; `npm test` 74 tes lolos (tambahan `tests/unit/streak-state.test.ts` dan `tests/database/profile-settings.test.ts`: pengaturan disimpan pemilik, aman diulang, nilai di luar batas ditolak, pengguna lain dan anon ditolak, database awal tanpa baris profil); build lolos; `npm run test:e2e` 18 tes lolos (3 setup + 10 Aktivitas dengan selektor baru + 5 UI).
- `tests/e2e-activities/ui.spec.ts`: beranda kosong dengan api netral, streak 0, tanpa "Mode demo", konten terakhir tidak tertutup navigasi; mencatat dari Beranda menyalakan api (`data-flame="on"`), merayakan, streak 1, titik di strip; navigasi: indikator berpindah dan berhenti tepat di tengah tombol tujuan, `aria-current` dan rute benar; Mulai → pilihan olahraga → form dengan jenis terpilih; Program tanpa tombol palsu; pengaturan nama/animasi tersimpan ke database; playground: renderer terdeteksi, netral → menyala, drag cepat mengubah orientasi dan berlanjut (inersia), pegas kembali menghadap depan, ketuk memunculkan gelembung.

## Hasil pengujian T2 (lokal, 10 Desember 2026)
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
- Migrasi 202612100001 dan 202612100002 sudah diterapkan pemilik di proyek Supabase (RPC terbukti ada dan anon ditolak 42501 lewat curl). Migrasi baru `202612110001_profile_settings.sql`, `202612110002_programs_events.sql`, dan `202612110003_dailies.sql` belum diterapkan ke Supabase. Tanpa itu, menyimpan pengaturan, program, event, atau daily menampilkan pesan galat, dan halamannya menampilkan pemberitahuan migrasi.
- Jeda navigasi belum diukur terhadap Supabase sungguhan, di Vercel, atau di HP fisik. Angka di atas berasal dari build produksi lokal dengan latensi tiruan.
- Perilaku PostgREST asli untuk `update_profile_settings` dan pembacaan `profiles` dari layout belum diuji terhadap proyek sungguhan.
- Port UI belum diuji di Vercel, HP fisik (iPhone safe area hanya diuji lewat CSS `env()` dan emulasi), dan mode gelap belum dibandingkan secara visual. Login dengan tautan email di Vercel belum dikonfirmasi berhasil.

## Belum dikerjakan
- T3 dan seterusnya: pengingat daily, sesi latihan langsung, sinkronisasi offline, generator program dari target, catat/lewati/pindah sesi terencana, screenshot AI, PWA, cadangan produksi. Karakter api, navigasi, dan tampilan progres dasar sudah dipindahkan dari prototipe.

## Cara menjalankan
Di folder `app/` (gunakan path huruf kapital `D:\...` di Windows; Vitest gagal menemukan runner bila path drive ditulis huruf kecil):
- `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`
- `npm run test:e2e` menjalankan suite setup lalu suite Aktivitas. `npm run test:e2e:activities` menjalankan suite Aktivitas saja.
- Mencoba di aplikasi sungguhan memerlukan proyek Supabase yang sudah diisi `.env.local` dan diterapkan kelima migrasinya (lihat docs/setup-supabase.md). Setelah itu buka `/aktivitas`.

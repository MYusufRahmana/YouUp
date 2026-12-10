# Keputusan terbuka — YouUp

> Amendemen 10 Desember 2026: arahan pemilik terbaru menetapkan database awal kosong tanpa seed/demo. Koreksi review dan status implementasi ada di [review-corrections.md](review-corrections.md) dan [implementation-status.md](implementation-status.md). Ketentuan amendemen mengungguli usulan lama yang bertentangan.


| | |
| --- | --- |
| Status | Menunggu tinjauan pemilik |
| Tanggal | 10 Desember 2026 |
| Terkait | [architecture.md](architecture.md), [data-model.md](data-model.md), [implementation-plan.md](implementation-plan.md) |

Setiap keputusan punya rekomendasi. Bila pemilik setuju, ubah status menjadi **Diputuskan**, catat tanggalnya, lalu perbarui PRD/DESIGN bila keputusan itu mengubah perilaku produk.

Prioritas:

- **Pemblokir**: harus diputuskan sebelum tahap yang disebut dimulai.
- **Sebelum tahap**: dibutuhkan saat tahap itu dikerjakan.
- **Bisa ditunda**: ada nilai default yang aman.

## Ringkasan

| ID | Topik | Rekomendasi | Prioritas | Tahap |
| --- | --- | --- | --- | --- |
| [OD-01](#od-01) | Nama produk | YouUp; "StravaRun" hanya nama folder | Pemblokir | T1 |
| [OD-02](#od-02) | Hosting dan akses dari HP | Cloud: Vercel + Supabase Singapura | Pemblokir | T0 |
| [OD-03](#od-03) | Stack | Next.js + Supabase (TypeScript) | Pemblokir | T0 |
| [OD-04](#od-04) | Database untuk pengembangan lokal | Proyek Supabase dev di cloud bila tidak ada Docker | Pemblokir | T1 |
| [OD-05](#od-05) | Sesi terencana: virtual atau materialized | Materialized; perubahan program berlaku mulai hari ini | Sebelum tahap | T5 |
| [OD-06](#od-06) | Jenis olahraga: enum atau tabel | Tabel `sports` | Sebelum tahap | T1 |
| [OD-07](#od-07) | Katalog gerakan gym | Katalog per pengguna, dibuat otomatis dari nama | Sebelum tahap | T2 |
| [OD-08](#od-08) | Zona waktu tetap atau per profil | Disimpan per profil, rilis 1 dikunci Asia/Jakarta | Sebelum tahap | T1 |
| [OD-09](#od-09) | Input gym manual per gerakan atau per set | Simpan per set; form manual mengembangkan set identik | Sebelum tahap | T2 |
| [OD-10](#od-10) | Status draf aktivitas | Kolom tetap ada; rilis 1 hanya membuat `confirmed` | Bisa ditunda | T2 |
| [OD-11](#od-11) | Mengubah aktivitas dari sesi | Boleh; fakta sesi tetap, perubahan dicatat | Bisa ditunda | T4 |
| [OD-12](#od-12) | Pemilihan program dari riwayat | Rilis 1: generator target memakai riwayat; rekomendasi template di rilis 2 | Sebelum tahap | T5 |
| [OD-13](#od-13) | Urutan milestone | Data dan sesi dulu, karakter api di T8 | Pemblokir | T1 |
| [OD-14](#od-14) | Target dan tanggal target | Tabel `goals` kosong; target dibuat saat dipilih pengguna; tanggal menunggu pemilik | Bisa ditunda | T5 |
| [OD-15](#od-15) | Cadangan | Cadangan terkelola + ekspor JSON mingguan otomatis | Sebelum tahap | T9 |
| [OD-16](#od-16) | Rest day mempertahankan streak | Tidak | Bisa ditunda | — |
| [OD-17](#od-17) | Batas baca screenshot dan retensi lampiran | 30/hari; disimpan sampai dihapus | Bisa ditunda | T7 |
| [OD-18](#od-18) | Logo dan ikon aplikasi | Dibuat berbasis karakter api | Sebelum tahap | T8 |
| [OD-19](#od-19) | Layanan AI untuk screenshot | Claude API di server, bisa dimatikan | Sebelum tahap | T7 |
| [OD-20](#od-20) | Offline untuk selain sesi latihan | Antrean untuk daily dan aktivitas | Bisa ditunda | T4 |
| [OD-21](#od-21) | Migrasi data prototipe | Tidak dimigrasikan | Bisa ditunda | — |

---

## OD-01

**Nama produk — diputuskan: YouUp; bukan penghalang implementasi.**

- Konteks: PRD 1 dan 13.1 menetapkan nama YouUp dan menyatakan "StravaRun" tidak dipakai lagi di produk. Instruksi tahap rancangan ini masih menyebut StravaRun, dan nama folder proyek juga StravaRun.
- Opsi: (a) YouUp di produk, StravaRun hanya nama folder/repo; (b) kembali ke StravaRun; (c) nama lain.
- Rekomendasi: **(a)**. Nama yang mengandung merek aplikasi lain berisiko secara merek, dan PRD sudah menghapusnya. Nama folder boleh tetap.
- Dampak: judul, manifest PWA, domain, logo.

## OD-02

**Hosting dan akses dari HP**

- Konteks: aplikasi dipakai di browser HP, termasuk saat di luar rumah (lari, gym). PWA, service worker, dan notifikasi membutuhkan HTTPS. Laragon melayani `localhost` atau jaringan lokal.
- Opsi:
  - (a) Cloud: Vercel + Supabase region Singapura.
  - (b) VPS sendiri.
  - (c) Hanya lokal di Laragon: HP harus satu Wi-Fi, tanpa HTTPS publik, sehingga PWA dan offline tidak berjalan penuh.
- Rekomendasi: **(a)**. Paket gratis kemungkinan cukup untuk satu pengguna; verifikasi batas paket saat mendaftar. Domain bisa menyusul (awalnya subdomain Vercel).
- Dampak: semua tahap; sampai diputuskan, T1 tidak bisa diuji dari HP.

## OD-03

**Stack — diputuskan untuk fondasi: Next.js + Supabase.**

- Konteks: perbandingan ada di [architecture.md bagian 3](architecture.md#3-pilihan-stack). PRD 13.1 sudah mencatat pilihan ini dan memberi ruang bagi pemilik untuk meninjaunya.
- Opsi: (A) Next.js + Supabase, (B) Next.js + PostgreSQL self-host, (C) Laravel + Inertia React.
- Rekomendasi: **(A)**. Satu bahasa untuk logika domain di klien dan server, komponen prototipe bisa dipakai ulang, serta auth, storage, dan cadangan tersedia.
- Dampak: seluruh rencana.

## OD-04

**Database untuk pengembangan lokal**

- Konteks: Supabase CLI menjalankan database lokal lewat Docker. Docker belum diperiksa di mesin Windows ini.
- Opsi: (a) Docker Desktop + Supabase CLI; (b) proyek Supabase cloud khusus pengembangan (terpisah dari produksi); (c) PostgreSQL Laragon tanpa Auth/Storage, tidak disarankan karena berbeda dari produksi.
- Rekomendasi: **(a)** bila Docker bisa dipasang; bila tidak, **(b)**.
- Dampak: T1.

## OD-05

**Sesi terencana: virtual atau materialized**

- Konteks:
  - Prototipe menghitung sesi rencana saat ditampilkan dari pola mingguan dan hanya menyimpan perubahan (lewati/pindah).
  - PRD FR-12 rilis 1 menerima bahwa "mengubah program mengubah seluruh jadwalnya, termasuk minggu lalu". Rilis 2 meminta perubahan berlaku mulai minggu ini saja.
  - DESIGN B4 punya tabel `planned_sessions`, tetapi tanpa aturan kapan barisnya dibuat.
- Opsi:
  - (a) Virtual seperti prototipe: tabel hanya berisi pengecualian; aktivitas menaut lewat kunci teks `tanggal|id`.
  - (b) Materialized: baris dibuat saat aktivasi dan diperbarui mulai hari ini saat program diubah.
- Rekomendasi: **(b)**.
  - Tautan aktivitas menjadi foreign key yang stabil.
  - Riwayat minggu lalu tidak berubah, sehingga perilaku rilis 2 sudah didapat di rilis 1 tanpa biaya tambahan.
  - Query per tanggal sederhana, dan nilai per minggu dari generator langsung tersimpan per baris.
- Dampak: PRD FR-12 perlu diubah (kalimat "termasuk minggu lalu" diganti "mulai hari ini"); data-model 3.8; AC-P5.

## OD-06

**Jenis olahraga: enum atau tabel**

- Konteks: PRD FR-03 meminta jenis bisa ditambah tanpa mengubah struktur tabel utama. DESIGN B4 memakai `enum`, yang memerlukan migrasi `ALTER TYPE` untuk menambah jenis. Ini pertentangan antardokumen.
- Opsi: (a) tabel acuan `sports`; (b) tetap enum.
- Rekomendasi: **(a)**, sesuai PRD.
- Dampak: data-model 3.1; DESIGN B4 sudah digantikan.

## OD-07

**Katalog gerakan gym**

- Konteks: tujuan produk menyebut katalog gerakan. PRD FR-05 mencocokkan "Sebelumnya" berdasarkan nama (tidak peka huruf besar/kecil). Skema lama hanya punya teks nama.
- Opsi:
  - (a) Katalog per pengguna yang dibuat otomatis dari nama yang diketik, dengan saran nama saat mengetik.
  - (b) Katalog global bawaan + entri pengguna.
  - (c) Tanpa katalog.
- Rekomendasi: **(a)**. Seed awal diambil dari gerakan di template program. Grafik beban per gerakan (rilis 2) memakai `catalog_id`.
- Dampak: data-model 3.3; form dan sesi gym menampilkan saran nama.

## OD-08

**Zona waktu**

- Konteks: instruksi menetapkan batas hari Asia/Jakarta. PRD FR-01 menyimpan zona waktu di profil (default Asia/Jakarta) dan bagian 8 menyebut "zona pengguna".
- Opsi: (a) kolom per profil, rilis 1 tidak menampilkan pengaturannya (selalu Asia/Jakarta); (b) dikunci di kode; (c) bisa diubah dari UI.
- Rekomendasi: **(a)**. Fungsi domain selalu menerima parameter zona, jadi membuka pengaturan kelak tidak memerlukan migrasi. Tanggal aktivitas disimpan sebagai tanggal lokal sehingga tidak bergeser.
- Dampak: profil, domain tanggal.

## OD-09

**Input gym manual: per gerakan atau per set**

- Konteks: form manual di prototipe mengisi per gerakan (set × repetisi × kg). Sesi langsung mencatat per set, dan skema menyimpan per set.
- Opsi:
  - (a) Simpan per set; form manual mengembangkan "3 × 10 × 40 kg" menjadi 3 set identik. Saat diubah, set yang identik ditampilkan ringkas, dan set yang berbeda ditampilkan per baris.
  - (b) Simpan dua bentuk.
- Rekomendasi: **(a)**. Satu bentuk data untuk progres beban.
- Dampak: form aktivitas gym.

## OD-10

**Status draf aktivitas**

- Konteks: PRD FR-03 menyebut status draf. Namun tidak ada alur rilis 1 yang membuat draf: hasil baca screenshot hanya mengisi form, dan sesi terbuka disimpan di `workout_sessions`.
- Opsi: (a) kolom tetap ada, rilis 1 hanya membuat `confirmed`; (b) simpan hasil screenshot sebagai draf agar bertahan setelah refresh; (c) hapus status.
- Rekomendasi: **(a)**. Semua perhitungan sudah menyaring `confirmed`, jadi draf bisa dipakai kelak (misalnya impor file di rilis 2) tanpa perubahan logika.
- Dampak: kecil.

## OD-11

**Mengubah aktivitas yang berasal dari sesi**

- Konteks: PRD tidak mengatur apakah durasi aktivitas dari sesi boleh dikoreksi, misalnya karena lupa menekan Akhiri.
- Opsi: (a) boleh, dengan `started_at`, `ended_at`, dan `paused_s` tetap sebagai fakta sesi dan perubahan dicatat di `change_log`; (b) dikunci.
- Rekomendasi: **(a)**. Lupa mengakhiri sesi sering terjadi, dan riwayat perubahan menjaga kejujuran data.
- Dampak: form ubah aktivitas.

## OD-12

**Pemilihan program berdasarkan riwayat**

- Konteks: tujuan produk menyebut "memilih program latihan berdasarkan riwayat". PRD menempatkan pemilihan program berbasis aturan di rilis 2. Generator target (FR-12a, rilis 1) sudah memakai riwayat: perkiraan Riegel, lari terjauh 4 minggu, dan penilaian realistis/menantang beserta alasannya.
- Opsi: (a) rilis 1 cukup generator target; rekomendasi template dari riwayat di rilis 2; (b) tambahkan rekomendasi template ke rilis 1.
- Rekomendasi: **(a)**. Generator sudah menjelaskan alasannya dan tidak bergantung pada AI atau layanan pelacak aktivitas.
- Dampak: ruang lingkup T5.

## OD-13

**Urutan milestone**

- Konteks: PRD 12 menempatkan M2 Karakter sebelum M3 Mulai latihan. Instruksi rancangan meminta fondasi data dan alur sesi latihan lebih dulu.
- Opsi: (a) urutan [implementation-plan](implementation-plan.md): T2 aktivitas → T3 daily/streak (api statis) → T4 sesi → T5 program → T6/T7 → T8 karakter; (b) urutan PRD.
- Rekomendasi: **(a)**. Risiko terbesar ada di sinkron sesi. Karakter sudah jadi di prototipe, sehingga pemindahannya berisiko rendah.
- Dampak: PRD bagian 12 perlu disesuaikan.

## OD-14

**Target dan tanggal target**

- Konteks: PRD FR-02 mendefinisikan target, tetapi skema lama tidak punya tabelnya dan kartu progres ditulis tetap. Tanggal target 10K dan HM belum ditentukan (PRD 13.2).
- Rekomendasi: tabel `goals` kosong; pilihan target 10K ≤ 60:00 (menampilkan juga < 60:00) dan HM nonstop tersedia saat pengguna membuat target. Rilis 1 cukup mengubah tanggal target dan mengarsipkan target; membuat jenis target baru di rilis 2.
- Pertanyaan untuk pemilik: tanggal target, bila sudah ada.

## OD-15

**Cadangan**

- Konteks: PRD 10 meminta cadangan harian terkelola dengan uji pemulihan. Cakupan dan retensi cadangan terkelola tergantung paket layanan.
- Rekomendasi: (1) aktifkan cadangan terkelola sesuai paket yang dipilih dan verifikasi cakupannya; (2) tambahkan ekspor JSON otomatis mingguan ke bucket privat, menyimpan 8 berkas, sebagai cadangan independen; (3) uji pemulihan sebelum rilis 1.
- Pertanyaan untuk pemilik: bersedia memakai paket berbayar bila cadangan harian hanya tersedia di paket berbayar?

## OD-16

**Rest day mempertahankan streak**

- Konteks: PRD 13.2 masih terbuka. Default saat ini: tidak ada pengecualian.
- Rekomendasi: tetap **tidak** di rilis 1. Daily seperti "Peregangan 5 menit" sudah bisa menyalakan api di hari istirahat tanpa aturan baru.

## OD-17

**Batas baca screenshot dan retensi lampiran**

- Rekomendasi: 30 baca/hari (env `SCREENSHOT_DAILY_LIMIT`), lampiran disimpan sampai dihapus pengguna, maks. 10 MB per file. Tinjau setelah 4 minggu pemakaian.

## OD-18

**Logo dan ikon aplikasi**

- Konteks: belum ada logo YouUp. Ikon PWA (192, 512, maskable) dibutuhkan di T8.
- Rekomendasi: ikon berbasis siluet karakter api di atas latar `#D92F25`. Sampai logo jadi, pakai ikon sementara.

## OD-19

**Layanan AI untuk baca screenshot**

- Konteks: fitur screenshot di prototipe memakai kemampuan artifact Claude. Aplikasi produksi memanggil Claude API dari server dengan kunci rahasia.
- Rekomendasi: Claude API di balik antarmuka `ScreenshotReader`, model dari env, perkiraan ±$0,015–0,02 per baca. Fitur bisa dimatikan; input manual tetap utuh. Tidak ada fitur lain yang bergantung pada AI.
- Pertanyaan untuk pemilik: siapkan akun Claude Console (sign-in `ant auth login` untuk pengembangan, kunci API untuk server produksi).

## OD-20

**Offline untuk selain sesi latihan**

- Konteks: PRD 10 meminta perubahan diantrekan saat offline.
- Rekomendasi: rilis 1 mengantrekan centang daily dan simpan aktivitas (id dari klien sehingga idempoten), dengan penanda "belum tersinkron". Program, event, dan pengaturan membutuhkan koneksi.

## OD-21

**Migrasi data prototipe — diputuskan: tidak dimigrasikan dan tidak diganti seed demo.**

- Konteks: data di prototipe adalah data demo di `localStorage` satu browser.
- Rekomendasi: tidak dimigrasikan. Tidak ada seed demo pada aplikasi; fixture tes hanya di database uji.

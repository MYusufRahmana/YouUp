# DESIGN — YouUp

> Amendemen 10 Desember 2026: arahan pemilik terbaru menetapkan database awal kosong tanpa seed/demo. Koreksi review dan status implementasi ada di [review-corrections.md](docs/review-corrections.md) dan [implementation-status.md](docs/implementation-status.md). Ketentuan amendemen mengungguli usulan lama yang bertentangan.


| | |
| --- | --- |
| Versi | 1.1 |
| Tanggal | 10 Desember 2026 |
| Pasangan dokumen | [PRD.md](PRD.md) v2.0 (aturan produk) |
| Acuan visual | `prototipe.html`: semua nilai di dokumen ini diambil dari prototipe tersebut |

Bagian A menjelaskan desain antarmuka: token, komponen, layar, karakter api. Desain teknis ada di folder [docs/](docs/architecture.md) (lihat Bagian B).

---

# Bagian A — Desain antarmuka

## A1. Prinsip

1. **Api adalah pusat.** Beranda dibangun di sekitar karakter api. Semua yang lain mendukung satu pertanyaan: "Sudah ada yang selesai hari ini?"
2. **Cepat dicatat.** Aksi tersering (centang daily, catat lari, mulai gym) maksimal 3 ketukan dari beranda.
3. **Jujur.** Perkiraan diberi label "Perkiraan", contoh diberi label "Contoh", fallback diberi keterangan. Tidak ada angka karangan.
4. **Tenang, bukan menghukum.** Abu-abu berarti "belum", bukan "gagal". Tidak ada merah untuk kesalahan pengguna kecuali validasi form.
5. **Satu kolom, jempol dulu.** Lebar 360–440 px, aksi utama di separuh bawah layar.

## A2. Token desain

Semua warna dan ukuran dipakai lewat token (CSS custom properties). Komponen tidak boleh memakai nilai hex langsung, kecuali warna karakter api di A7.

### A2.1 Warna

Mode terang dan gelap memakai `light-dark()`; atribut `data-theme` pada `<html>` memaksa salah satu.

| Token | Terang | Gelap | Pemakaian |
| --- | --- | --- | --- |
| `--outer` | `#EFE8E0` | `#0D0A09` | Latar di luar kolom aplikasi (desktop) |
| `--bg` | `#FBF8F4` | `#171311` | Latar halaman, sheet |
| `--card` | `#FFFFFF` | `#211B18` | Kartu, input, chip |
| `--ink` | `#26211E` | `#F4EEE8` | Teks utama, chip terpilih |
| `--mut` | `#6F665E` | `#AEA399` | Teks sekunder, label |
| `--line` | `#ECE4DA` | `#3A302B` | Garis tepi, pemisah |
| `--soft` | `#F5F0EA` | `#2A2320` | Latar isian, chip pasif, track meter |
| `--acc` | `#D92F25` | `#FF5B49` | Aksen merah bara: tombol utama, status aktif, error |
| `--acc2` | `#FF7A2E` | `#FF9B52` | Oranye: gradien, RPE ringan-sedang |
| `--accsoft` | `#FDEBE4` | `#3B1F1A` | Latar lembut aksen (pace, tanggal event) |
| `--ok` | `#2E7A4D` | `#72CF96` | Berhasil, field terisi otomatis |

Bayangan kartu: `--shadow: 0 1px 2px rgb(70 35 20/.05), 0 8px 24px rgb(70 35 20/.06)`.

Aturan kontras: teks `--mut` di atas `--card`/`--bg` harus ≥ 4,5:1 (sudah terpenuhi di kedua mode). Teks putih di atas `--acc` dipakai hanya untuk teks tebal ≥ 14 px.

### A2.2 Tipografi

| Peran | Font | Ukuran / berat |
| --- | --- | --- |
| Judul halaman (`h1` tab) | Sora | 32 px / 700, letter-spacing −0,02em |
| Judul beranda (tanggal) | Sora | 24–26 px / 700 |
| Judul sheet | Sora | 20 px / 700 |
| Status api | Sora | 22 px / 700 |
| Angka besar (KPI, input besar) | Sora | 26–32 px / 700 (`clamp(26px, 8vw, 32px)`) |
| Judul kartu / bagian | Sora | 16–17 px / 700 |
| Teks isi | Inter | 16 px / 400, line-height 1,5 |
| Label field | Inter | 14 px / 600 |
| Teks kecil / meta | Inter | 12–14 px / 400–500 |

Font dimuat dengan `next/font` (self-host, `display: swap`). Angka memakai format Indonesia (koma desimal).

### A2.3 Spasi, radius, ukuran

| Token | Nilai |
| --- | --- |
| Spasi dasar | 4 px; skala 4, 6, 8, 10, 12, 14, 16, 20, 24 |
| Padding halaman | 16 px (+ safe-area) |
| Radius kecil (chip angka, RPE) | 8 px |
| Radius input / tombol | 12–14 px |
| Radius kartu | 16–20 px |
| Radius kartu api (hero) | 28 px |
| Radius sheet | 26 px (atas) |
| Pil | 99 px |
| Target sentuh minimum | 44 × 44 px |
| Lebar kolom aplikasi | maks. 440 px, di tengah pada desktop |
| Tinggi navigasi bawah | 66 px + safe-area |

### A2.4 Lapisan (z-index)

| Lapisan | z-index |
| --- | --- |
| Konten | 0–3 |
| Pil sesi | 19 |
| Navigasi bawah | 20 |
| Layar sesi (overlay) | 30 |
| Sheet + latar gelap | 40 |
| Dialog konfirmasi | 60 |
| Toast | 70 |

### A2.5 Gerak

| Gerak | Nilai |
| --- | --- |
| Sheet muncul | translateY 100% → 0, 250 ms ease |
| Latar sheet | fade 200 ms |
| Pop (gelembung, toast) | scale .7 → 1, 250 ms ease |
| Peralihan warna api / latar | 900–1100 ms |
| Indikator navigasi | pegas: kekakuan 170, redaman 24 (≈ 350–500 ms), bisa dialihkan di tengah jalan |
| Percikan perayaan | 1,3 detik, 10 partikel |
| Bara (api menyala) | naik 170 px, 3,6 detik, berulang |
| Sinar latar | rotasi 120 detik per putaran |

Wajib: `prefers-reduced-motion: reduce` dan pengaturan "Animasi" nonaktif mematikan semua animasi berulang. Perubahan status tetap terjadi seketika.

## A3. Ikon

- Set ikon garis buatan sendiri: viewBox 24, stroke 1,9, `round` cap/join, `fill: none`, `currentColor`.
- Ukuran: 16 (dalam chip), 18–20 (tombol), 22 (navigasi, grid jenis).
- Ikon yang dipakai: flame, list, cal, chart, plus, check, x, left, right, sliders, edit, trash, archive, undo, run, gym, swim, padel, pulse, moon, skip, move, image, cube, play, pause, down, aup, adown, timer, ok, alert, user.
- Tombol ikon tanpa teks wajib punya `aria-label`.
- Di produksi, path ikon dari prototipe disimpan sebagai komponen React per ikon (tree-shakeable).

## A4. Tata letak

- Mobile-first. Satu kolom 360–440 px. Pada desktop, kolom tetap 440 px di tengah dengan latar `--outer` dan bayangan.
- Ruang bawah konten: 116 px + safe-area (170 px saat pil sesi tampil), agar tidak tertutup navigasi.
- Safe-area iOS dihormati di atas, kanan, kiri, bawah.
- Rilis 2 (opsional): pada ≥ 1024 px, beranda dua kolom (api kiri, daftar kanan). Tidak diwajibkan rilis 1.

## A5. Komponen

Setiap komponen di bawah menjadi satu komponen React dengan nama yang sama.

| Komponen | Spesifikasi |
| --- | --- |
| `Button` | Varian: `pri` (latar `--acc`, teks putih), default (kartu + garis), `ghost` (teks aksen), `danger`. Ukuran: default 44 px, `sm` 38 px. Ikon + teks dengan jarak 6 px |
| `IconButton` | 44 × 44 (`sm` 40 × 40), transparan, radius 12 |
| `Chip` | Tinggi 40, pil, garis `--line`. Terpilih (`aria-pressed=true`): latar `--ink`, teks `--bg`. Varian angka `n` (40 × 40) |
| `Segmented` | Latar `--soft`, padding 4, tombol 40 px; terpilih = kartu + bayangan kecil. Varian 2 kolom (`two`) dan 3+ikon |
| `Seg2` | Grid 2 × n tombol 44 px, untuk pilihan berlabel panjang (cara lari, status event) |
| `Card` | Latar `--card`, garis `--line`, radius 20, `--shadow` |
| `Sheet` | Panel bawah: lebar ≤ 440, maks. 92svh, radius 26 atas, pegangan 40 × 4 di tengah atas, header (judul + tutup), badan bergulir **tanpa scrollbar terlihat**, footer tetap (tombol `flex: 1`). Tutup dengan tombol X, Esc, atau ketuk latar. Fokus dikunci di dalam sheet |
| `Field` | Label 14/600 + `(opsional)` abu-abu, input, pesan error 13/500 `--acc` |
| `Input` | Tinggi 46, radius 12, garis `--line`; fokus: outline 2 px aksen 55%; error: garis `--acc` |
| `BigInput` | Kotak `--soft` radius 14; label kecil huruf besar; input Sora 28/700; satuan di kanan; fokus: latar kartu + garis aksen; terisi otomatis: garis `--ok` + lencana "otomatis" |
| `TypeGrid` | 5 kolom, tiap sel ikon 38 × 38 dalam kotak `--soft` + label 12/600. Terpilih: garis + latar `--accsoft`, ikon di kotak `--acc` putih |
| `DateQuick` | Chip Hari ini, Kemarin, dan chip pemilih tanggal yang mengisi sisa lebar (ikon kalender sendiri; ikon bawaan browser disembunyikan tetapi area klik tetap) |
| `RpeScale` | 10 kolom, tombol 44 px radius 8; nilai ≤ pilihan berwarna (`--acc2`, 7–10 `--acc`); pilihan aktif diberi outline `--ink`; label tingkat di kanan judul |
| `Meter` | Track `--soft` tinggi 6–10, isi gradien `--acc2` → `--acc`, `role="img"` + `aria-label` berisi angka |
| `Toast` | Latar `--ink`, teks `--bg`, radius 14, di atas navigasi, hilang otomatis 2,6 detik, `aria-live="polite"` |
| `ConfirmDialog` | Judul, pesan, Batal + aksi (merah untuk hapus/buang/reset) |
| `ImportCard` | Kotak putus-putus aksen; thumbnail 48 × 48; judul ("Isi dari screenshot" / "Ganti screenshot"); status kecil `aria-live`; tombol Batal/Coba lagi; status berhasil = garis `--ok`, gagal = teks `--acc`; spinner di atas thumbnail saat membaca |
| `ActRow` | Ikon jenis 40 × 40 (`--accsoft` / gym `--soft`), nama, meta (jarak, waktu, pace, durasi), ketuk untuk ubah |
| `DailyItem` | Kotak centang bulat 54 px baris; selesai = isi aksen + coret halus |
| `SessionItem` (program) | Jenis, nama, detail, status (direncanakan/selesai/dilewati/dipindah) + aksi |
| `EventCard` | Blok tanggal 50 px (`--accsoft`), nama, lencana H-n (merah bila ≤ 7 hari), meta, target + perkiraan (Sora 16), meter kesiapan + teks |
| `NextEventCard` | Kotak hitung mundur 58 × 58 merah, label "Event terdekat", nama, tanggal · jarak, panah |
| `ProfileHeader` | Avatar 60 × 60 radius 20 gradien `--acc2` → `--acc` dengan inisial Sora 22 putih; nama 24; baris streak |
| `StatRow` | 3 kolom dipisah garis: angka Sora 20 + label 12 |
| `SessionPill` | Pil `--ink` di atas navigasi: titik status (hijau berjalan / kuning jeda), nama, waktu, status, panah |
| `BottomNav` | Lihat A8 |
| `Companion` | Lihat A7 |

## A6. Layar

### A6.1 Hari Ini

Urutan dari atas:

1. Sapaan ("Selamat pagi/siang/sore/malam, {nama}"), tanggal panjang, lencana "Mode demo" (bila demo), tombol pengaturan.
2. "Kembali ke hari ini" (hanya saat tanggal lain dipilih).
3. Pemilih tanggal: kartu dengan bulan + panah minggu, 7 hari (singkatan + angka), tanggal terpilih berlatar `--ink`, titik aksen pada hari aktif.
4. Kartu api (hero): label "Status {tanggal}" di kiri atas bila bukan hari ini; latar adegan + karakter api; gelembung ucapan; judul status; pil streak.
5. Daily: judul + "n/m selesai", Kelola, tombol tambah; daftar daily tanggal itu.
6. Aktivitas tanggal itu + sesi program tanggal itu.

Status kosong: daily kosong → ajakan membuat daily; aktivitas kosong → "Belum ada aktivitas" + tombol Tambah.

### A6.2 Aktivitas

1. Judul + tombol Tambah (pri, sm).
2. Ringkasan 3 kolom: jumlah aktivitas, km lari, jam.
3. Baris chip jenis (Semua, Lari, Gym, Renang, Padel, Lainnya), boleh bergulir horizontal tanpa scrollbar.
4. Segmented periode: Semua, 7 hari, 30 hari, ikon kalender (tanggal tertentu).
5. Daftar per tanggal: header tanggal (ketuk → buka tanggal itu di Hari Ini) dan kartu berisi `ActRow`.

### A6.3 Mulai latihan

- Pemilih olahraga (sheet): 5 kartu olahraga; kartu dengan sesi program hari ini diberi tag.
- Persiapan per olahraga (lihat PRD 6.4 dan 6.5).
- Layar sesi (overlay penuh): header (perkecil, nama, status), timer besar, area isi (gym: daftar gerakan; lainnya: target + catatan tanpa GPS), bilah istirahat (gym), kontrol bawah 54 px (Jeda/Lanjutkan, Istirahat, Akhiri).
- Tinjauan: daftar fakta (mulai, selesai, durasi aktif, jeda, tanggal aktivitas), ringkasan set, pemberitahuan tengah malam, Simpan / Lanjutkan sesi / Buang.

### A6.4 Program

Header: judul + tombol "Program saya". Di bawahnya kartu program (`.pc2`, latar gradasi hangat): label PROGRAM AKTIF dengan titik berdenyut (atau TERJADWAL · tanggal), tag Contoh, nama, baris "Minggu n dari N · sampai tanggal"; cincin progres 66 px di kanan (minggu n dari N; H-n bila terjadwal); chip target (km · waktu, pace/km), sesi per minggu, event H-n; "Minggu ini" berupa segmen per sesi (tercatat = gradasi, hari ini = garis tepi aksen, dilewati = arsir, terlewat = aksen pudar) dengan label hari; kotak "berikutnya" (ikon jenis, tanggal, nama, km); tombol Ubah dan Program baru. Tanpa program: kartu kosong dengan ikon target, "Punya target lari?", tombol utama Buat dari target dan tautan template.

Lalu navigasi minggu ("Minggu ini" atau rentang tanggal) dan daftar 7 hari: blok hari (singkatan + angka; hari ini disorot) dan sesi, atau "Kosong". Catatan sesi hanya tampil bila ada.

Sheet terkait:

- **Program saya**: kartu per program dengan status berwarna (Aktif, Terjadwal, Selesai, Tersimpan), rentang tanggal, aksi Aktifkan/Mulai hari ini atau Hentikan, Ubah, ikon hapus.
- **Buat dari target** (form): select event, chip jarak (5K/10K/Half/Full/Lainnya), kartu metrik dua kolom Waktu finish | Pace (saling menghitung), teks perkiraan kemampuan + chip Realistis/Menantang, segmen Lari per minggu 3×/4×/5× dan Gym Tidak/1×/2×, chip lama program, chip mulai. Tombol Susun program.
- **Program untukmu** (pratinjau): kartu hero (target 3 kotak angka, minggu, sesi/minggu, rentang), kotak penilaian berwarna (hijau realistis, oranye menantang, merah terlalu agresif + tombol Pakai target), daftar zona pace dengan titik warna, grafik batang jarak per minggu (puncak gradasi, minggu hari H gelap), daftar minggu pertama. Footer: Sesuaikan | Simpan & aktifkan.
- **Buat program**: kartu "Buat dari target" (disarankan) di atas, lalu 4 kartu template (nama, durasi, sesi per minggu, deskripsi singkat) + kartu garis putus "Mulai dari nol".
- **Editor program**: nama, select event (opsional), chip durasi 4/8/12/16/Tanpa batas, chip mulai Hari ini / Senin depan / tanggal, ringkasan rentang ("Sen, 14 Des – Min, 3 Jan · 3 minggu menuju …"), baris mingguan Sen–Min berisi chip sesi (ikon jenis, nama, km/menit) dan tombol + bergaris putus (aria-label "Tambah sesi hari …"). Footer: Simpan saja + Simpan & aktifkan (belum mulai) atau Hapus + Simpan (sudah mulai).
- **Editor sesi** (menggantikan isi sheet, dengan tautan "Kembali ke program"): grid 6 jenis, nama, chip hari, km untuk lari atau durasi, daftar gerakan gym (nama, set, rep, hapus), catatan, tombol Simpan sesi.

### A6.5 Profil

`ProfileHeader` → `StatRow` → `NextEventCard` (bila ada) → Segmented Progres / Event (lencana jumlah).

- **Progres**: "Minggu ini: {tgl} – hari ini", 4 KPI (km lari [kartu merah], sesi gym, hari aktif / hari berjalan, streak terpanjang), grafik batang 8 minggu, kartu target 10K, kartu half marathon.
- **Event**: judul + Tambah, daftar `EventCard`, catatan dasar perkiraan, bagian "Sudah lewat".

### A6.6 Form tambah/ubah aktivitas (sheet)

Urutan:

1. `ImportCard` (hanya saat menambah).
2. `TypeGrid`.
3. `DateQuick`.
4. Kartu metrik:
   - lari: 2 `BigInput` (Jarak km, Waktu) + baris pace ("Pace rata-rata", Sora 20);
   - gym: Durasi;
   - lainnya: Durasi + Jarak (opsional).
   - Di bawahnya chip durasi 30/45/60/90 (selain lari).
5. Lari: `Seg2` cara lari + `RpeScale`.
6. Gym: daftar gerakan (nomor bulat, nama, hapus; Set / Repetisi / Beban kg) + "Tambah gerakan" putus-putus.
7. Tombol lipat "Nama & catatan" → nama (placeholder sesuai jenis) + catatan.
8. Footer: Hapus (bila mengubah) + Simpan.

### A6.7 Form event (sheet)

`TypeGrid` → nama → Tanggal + Lokasi (2 kolom) → Jarak (chip 5K/10K/Half 21,1/Full 42,2 untuk lari + input km) → Status (`Seg2`) → Target waktu (bila ada jarak) → Hasil (bila tanggal ≤ hari ini) → Catatan → footer Hapus/Simpan.

## A7. Karakter api

Karakter orisinal milik YouUp, tidak menyalin aset atau kode karakter lain.

### A7.1 Bentuk dan render

- Raymarching SDF di fragment shader WebGL 1: badan dari round-cone yang digabung `smin`, 4–5 lidah api, deformasi noise fbm yang dipersempit di ujung, ramp panas (inti → tengah → tepi), ketebalan untuk efek tembus cahaya, halo, dan bara.
- Wajah: dua mata (dengan kilau), mulut sesuai ekspresi, pipi merona saat menyala. Kedip acak.
- Warna:

| Bagian | Hex |
| --- | --- |
| Menyala: inti | `#FFE7A0` |
| Menyala: tengah | `#FF862A` |
| Menyala: tepi | `#C8170E` |
| Netral: terang | `#BDB7B0` |
| Netral: gelap | `#5E5954` |
| Wajah | `#2B1B15` |
| Pipi | `#FF5A4A` |

- Peralihan netral ↔ menyala diinterpolasi (`act` 0 → 1) sekitar 1 detik. Deformasi ujung api diskalakan `0,4 + 0,6 × act` agar netral tetap tenang.

### A7.2 Fisika dan interaksi

| Interaksi | Perilaku |
| --- | --- |
| Seret horizontal | Memutar karakter (yaw) dengan inersia, lalu pegas kembali ke depan |
| Pointer bergerak | Mata/kepala mengikuti arah (look), dibatasi sudut |
| Ketuk | Squash & stretch berpegas, ekspresi kaget/senang, gelembung ucapan 1,8 detik |
| Tidak aktif | Gerak napas pelan |
| Perayaan | Percikan 10 partikel + denyut cincin saat penyelesaian pertama |

- Gestur hanya di area kanvas. `touch-action: pan-y` agar gulir halaman tetap jalan.
- Kanvas dapat difokus; Enter/Spasi = ketuk; panah = putar.
- DPR adaptif: turun bila fps < 45, naik bila stabil.
- Render berhenti saat tab tersembunyi, kanvas di luar layar, atau sheet/overlay penuh terbuka.

### A7.3 Gelembung ucapan

- Posisi: kanan atas di dalam kartu, lebar maks. min(44%, 190 px), teks boleh turun baris. Tidak boleh terpotong tepi kartu.
- Kalimat (acak):
  - netral: "Nyalakan aku, yuk.", "Satu centang saja cukup.", "Aku masih redup.";
  - kaget: "Eh, kaget!", "Oh! Halo.", "Wah!";
  - menyala: "Hehe, geli!", "Lanjut terus.", "Api kita menyala.", "Konsisten itu keren.";
  - tanggal mendatang: "Itu masih nanti."

### A7.4 Latar adegan

Lapisan CSS di belakang kanvas, dekoratif (`aria-hidden`):

| Lapisan | Netral | Menyala |
| --- | --- | --- |
| Langit | Gradien senja biru keunguan + cahaya pudar di tengah | Cahaya oranye di belakang api + merah di bawah + jingga di atas |
| Sinar | Sinar konik tipis warna tinta, berputar 120 detik | Sinar warna bara |
| Bintang | 12 titik berkelip | Disembunyikan |
| Bukit | Elips lembut di bawah kaki api | Bukit memerah |
| Bara | Tidak ada | 8 partikel naik |

Peralihan antarstatus memakai crossfade opacity 0,8–1,1 detik. Tepi bawah adegan memudar ke warna kartu. Dengan reduced motion: sinar dan bintang diam, bara tampil statis.

### A7.5 Fallback

1. WebGL tidak tersedia → Canvas 2D (bentuk api 2D dengan warna dan interaksi yang sama) + keterangan: "WebGL tidak tersedia, jadi karakter memakai tampilan Canvas 2D sederhana…".
2. Canvas pun tidak ada → keterangan bahwa karakter tidak dapat ditampilkan; status tetap terbaca dari teks.
3. Animasi dimatikan → render satu frame statis.

### A7.6 Playground

Dibuka dari Pengaturan: pilihan Netral/Menyala, Rayakan, Reset pose, info renderer (WebGL/2D, orientasi, kecepatan putar, fps, skala), dan sakelar "Paksa fallback 2D". Untuk uji dan demo, bukan fitur harian.

## A8. Navigasi bawah

- 5 kolom: Hari Ini, Aktivitas, **Mulai** (tengah), Program, Profil.
- Permukaan SVG dengan lekukan (notch) nyata: tepi atas = nilai maksimum dua profil lekukan, yaitu lekukan tetap di tengah untuk tombol Mulai dan lekukan bergerak di bawah indikator aktif.
- Indikator aktif: lingkaran 56 px berlatar kartu dengan garis dan ikon aksen, melayang di atas tab aktif. Sengaja dibedakan dari tombol Mulai yang berlatar merah penuh.
- Perpindahan memakai pegas (k = 170, c = 24) dengan sedikit naik saat bergerak. Ketukan cepat beruntun mengalihkan target tanpa lompat.
- Saat melewati tengah, indikator turun di bawah tombol Mulai.
- Tab aktif: `aria-current="page"`, label tetap terlihat. Tombol Mulai: label "Mulai" atau waktu sesi bila sesi berjalan.
- Reduced motion: indikator berpindah seketika.

## A9. Aksesibilitas

- Semua kontrol bisa dipakai dengan keyboard; urutan fokus mengikuti urutan visual.
- Sheet dan dialog: fokus dikunci, Esc menutup, fokus kembali ke pemicu.
- Status dinamis (status api, toast, status baca screenshot, pace) memakai `aria-live="polite"`.
- Warna tidak pernah satu-satunya penanda: api punya teks status, hitung mundur punya angka, field otomatis punya lencana teks.
- Bahasa dokumen `lang="id"`.
- Uji dengan axe (otomatis) + VoiceOver iOS dan TalkBack (manual) sebelum rilis.

## A10. Bahasa dan penulisan

- Bahasa Indonesia sehari-hari, kalimat pendek, sapaan "kamu".
- Tombol berupa kata kerja: Simpan, Mulai, Lanjutkan, Akhiri, Buang, Lewati, Tambah.
- Pesan error menyebut cara memperbaiki: "Isi jarak dalam km, misalnya 5,2."
- Label wajib: "Contoh" (data demo), "Contoh program", "Perkiraan", "(opsional)".
- Tidak memakai nama atau istilah merek aplikasi lain di antarmuka.
- Hindari kalimat yang menyalahkan ("Kamu gagal…"). Pakai "Belum…" atau ajakan.

---

# Bagian B — Desain teknis

Desain teknis dipindahkan ke folder `docs/` agar tidak ada dua versi:

| Isi | Dokumen |
| --- | --- |
| Stack, arsitektur, modul, alur data, keamanan, PWA, baca screenshot, pemindahan prototipe | [docs/architecture.md](docs/architecture.md) |
| ERD, tabel, constraint, aturan hapus dan koreksi, ekspor | [docs/data-model.md](docs/data-model.md) |
| Tahapan pengerjaan dan kriteria selesai | [docs/implementation-plan.md](docs/implementation-plan.md) |
| Keputusan yang masih terbuka | [docs/open-decisions.md](docs/open-decisions.md) |

Versi lama Bagian B (v1.0) diarsipkan di [docs/arsip/DESIGN-v1.0.md](docs/arsip/DESIGN-v1.0.md).

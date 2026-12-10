# PRD — YouUp

> Amendemen 10 Desember 2026: arahan pemilik terbaru menetapkan database awal kosong tanpa seed/demo. Koreksi review dan status implementasi ada di [review-corrections.md](docs/review-corrections.md) dan [implementation-status.md](docs/implementation-status.md). Ketentuan amendemen mengungguli usulan lama yang bertentangan.


| | |
| --- | --- |
| Versi | 2.0 |
| Tanggal | 10 Desember 2026 |
| Status | Siap diturunkan ke implementasi (rilis 1) |
| Bahasa produk | Indonesia |
| Prototipe acuan | `prototipe.html` (artifact: https://claude.ai/artifact/Ru3HP7Tv3TQZAT1uusV3jR) |
| Dokumen terkait | [DESIGN.md](DESIGN.md): desain UI; [docs/architecture.md](docs/architecture.md), [docs/data-model.md](docs/data-model.md), [docs/implementation-plan.md](docs/implementation-plan.md), [docs/open-decisions.md](docs/open-decisions.md): rancangan teknis; [docs/arsip/PRD-v1.1.md](docs/arsip/PRD-v1.1.md): versi sebelumnya |

Dokumen ini menjelaskan apa yang dibangun dan aturannya. Cara membangunnya ada di DESIGN.md (komponen, token desain) dan di docs/ (stack, skema database, rencana). Bila keduanya bertentangan, aturan produk di PRD ini yang berlaku dan DESIGN.md disesuaikan.

Kata "harus" berarti wajib untuk rilis yang disebut. Kata "sebaiknya" berarti dianjurkan tetapi boleh ditunda dengan alasan tertulis.

---

## 1. Ringkasan produk

YouUp adalah website pribadi (mobile-first, bisa dipasang sebagai aplikasi/PWA) untuk mencatat, menjalankan, dan mengevaluasi latihan lari, gym, renang, padel, dan olahraga lain, ditambah kebiasaan harian (daily) yang ditentukan pengguna.

Pusat tampilan adalah karakter api 3D di beranda. Api berwarna abu-abu sampai ada minimal satu daily atau aktivitas selesai pada hari itu, lalu menyala merah. Jumlah hari aktif berturut-turut ditampilkan sebagai streak.

Fitur inti:

1. **Hari Ini**: karakter api, pemilih tanggal, daily, aktivitas, dan sesi program per tanggal.
2. **Aktivitas**: master riwayat latihan dengan filter dan ringkasan.
3. **Mulai latihan**: sesi langsung dengan timer, pencatatan set gym, dan timer istirahat.
4. **Program**: membuat program sendiri (dari template atau dari nol), mengelola daftar "Program saya", dan menjalankan jadwal mingguan yang ditautkan ke aktivitas nyata.
5. **Profil**: identitas, statistik, progres, dan event yang akan diikuti.
6. **Isi dari screenshot**: unggah ringkasan aktivitas dari aplikasi lain, angka terisi otomatis lalu diperiksa pengguna.

Produk tidak bergantung pada layanan pelacak aktivitas pihak ketiga dan tidak memakai nama, logo, atau aset merek mana pun. Nama kerja lama "StravaRun" tidak dipakai lagi di produk.

## 2. Masalah yang diselesaikan

- Riwayat lari, gym, dan olahraga lain tersebar dan tidak berada dalam satu sumber data.
- Ringkasan aplikasi lain tidak menjelaskan apakah lari dilakukan nonstop, diselingi jalan, atau sempat berhenti.
- Saat latihan gym, mencatat set dan menghitung waktu istirahat dilakukan di aplikasi terpisah.
- Memasukkan angka dari screenshot aplikasi lain secara manual memakan waktu dan rawan salah ketik.
- Rencana latihan dan realisasinya tidak terlihat bersama.
- Motivasi harian butuh umpan balik sederhana yang terlihat (api dan streak) tanpa menghukum hari istirahat.
- Lomba atau turnamen yang ingin diikuti tidak terhubung dengan kesiapan latihan.

## 3. Pengguna, tujuan, dan ukuran keberhasilan

### 3.1 Pengguna

Rilis 1: satu pemilik akun untuk kebutuhan pribadi. Tidak ada pendaftaran publik, fitur sosial, akun pelatih, atau banyak atlet. Skema data harus tetap per pengguna (`user_id` pada setiap baris) agar pendaftaran terbuka bisa diaktifkan kelak tanpa migrasi besar.

### 3.2 Tujuan latihan pemilik

1. 10 km dalam 60 menit atau kurang. Pace rata-rata 6:00/km. Capaian ≤ 60:00 dan < 60:00 (sub-60) dicatat terpisah.
2. Half marathon 21,1 km tanpa berhenti atau berjalan.
3. Menjaga konsistensi gym sebagai bagian program gabungan.

Tanggal target belum ditentukan pemilik.

### 3.3 Ukuran keberhasilan

| Ukuran | Target rilis 1 |
| --- | --- |
| Waktu mencatat aktivitas manual (dari tombol Tambah sampai tersimpan) | ≤ 30 detik untuk lari dengan jarak dan waktu |
| Waktu mencatat dari screenshot | ≤ 20 detik termasuk pemeriksaan, di luar waktu tunggu baca |
| Akurasi baca screenshot (jarak, waktu, tanggal) pada 30 contoh uji | ≥ 90% field terbaca benar; 0 field karangan |
| Sesi Mulai latihan yang hilang karena refresh, tutup tab, atau ganti hari | 0 |
| Aktivitas ganda akibat tombol Simpan ditekan berulang | 0 |
| Waktu tampil beranda (LCP) di HP kelas menengah, jaringan 4G | ≤ 2,5 detik |
| Status api/streak salah setelah ganti hari (Asia/Jakarta) | 0 kasus pada uji |

## 4. Ruang lingkup

### 4.1 Rilis 1 (MVP)

- Login pribadi dan profil.
- Navigasi 5 tab: Hari Ini, Aktivitas, Mulai (tombol tengah), Program, Profil.
- Master aktivitas multiolahraga: tambah, lihat, ubah, hapus.
- Form tambah aktivitas yang ringkas (FR-07).
- Isi dari screenshot dengan pembacaan otomatis dan pemeriksaan pengguna (FR-08).
- Mulai latihan: sesi langsung gym, lari, renang, padel, lainnya; timer istirahat; satu sesi aktif (FR-09).
- Daily, pemilih tanggal, api harian, streak (FR-10, FR-11).
- Pembuatan program (template atau dari nol), daftar Program saya, satu program aktif, tautan opsional ke event, serta status sesi (selesai, dilewati, dipindah) dan tautan ke aktivitas (FR-12).
- Profil dengan progres dan event (FR-13 sampai FR-15).
- Pengaturan dan ekspor JSON/CSV (FR-16). Tidak ada seed demo di akun nyata.
- PWA: bisa dipasang ke layar utama; sesi latihan tetap jalan tanpa koneksi.

### 4.2 Rilis 2

- Pengingat dan notifikasi: daily, event H-7/H-1, sesi yang masih berjalan (FR-17).
- Pemilihan program berbasis aturan dengan alasan yang bisa dijelaskan (lanjutan FR-12).
- Impor file GPX/TCX/FIT.
- Pemulihan dari cadangan.
- Grafik per gerakan gym (progres beban).

### 4.3 Tahap lanjutan

- Integrasi API penyedia aktivitas bila kelak dipilih pemilik.
- Split, detak jantung, cadence, rute bila datanya tersedia.
- Pendaftaran pengguna lain.
- Aplikasi native lewat pembungkus (lihat docs/architecture.md bagian 13).

### 4.4 Di luar cakupan

- Perekaman GPS langsung dari browser.
- Feed sosial, leaderboard, pembayaran, marketplace program.
- Diagnosis, terapi cedera, atau jaminan pencapaian target.
- Melatih model AI dengan data pribadi pengguna.
- Chatbot karakter api. Ucapan api hanya kalimat pendek yang sudah ditulis.

## 5. Peta fitur dan navigasi

| Tab | Isi utama | Aksi utama |
| --- | --- | --- |
| Hari Ini | Sapaan, tanggal, pemilih tanggal mingguan, kartu api + status + streak, daily, aktivitas tanggal itu, sesi program tanggal itu | Centang daily, tambah aktivitas, catat sesi program |
| Aktivitas | Ringkasan (jumlah, km lari, jam), chip jenis olahraga, periode (Semua/7/30 hari/tanggal), daftar dikelompokkan per tanggal | Tambah, buka detail/ubah, lompat ke tanggal |
| Mulai (tengah) | Pemilih olahraga → persiapan → layar sesi | Mulai, jeda, lanjutkan, istirahat, akhiri, simpan, buang |
| Program | Kartu program aktif/terjadwal (minggu ke-n, sesi per minggu, event H-n, progres minggu ini), navigasi minggu, sesi per hari dengan status | Buat program, buka Program saya, ubah program, catat, lewati, pindah, kembalikan |
| Profil | Avatar, nama, streak, statistik total, event terdekat, pilihan Progres / Event | Tambah/ubah event, buka pengaturan |

Pengaturan dibuka dari ikon di Hari Ini dan di Profil.

## 6. Alur utama

### 6.1 Pertama kali masuk

1. Pemilik login.
2. Sistem membuat profil dengan zona waktu Asia/Jakarta dan satuan km/kg.
3. Akun dimulai kosong. Tidak ada pilihan memuat data contoh ke Supabase.
4. Beranda tampil dengan api abu-abu dan ajakan mencentang daily atau mencatat aktivitas.

### 6.2 Mencatat aktivitas manual

1. Tekan Tambah (tab Aktivitas atau Hari Ini).
2. Pilih jenis olahraga dari grid 5 ikon. Tanggal default hari ini; pilihan cepat Kemarin atau tanggal lain.
3. Isi angka utama: lari = jarak + waktu (pace tampil langsung); olahraga lain = durasi (pilihan cepat 30/45/60/90) + jarak opsional; gym = durasi + daftar gerakan.
4. Opsional: cara lari, rasa usaha 1–10, nama, catatan.
5. Simpan. Validasi gagal → pesan di bawah field dan halaman bergulir ke error pertama.
6. Aktivitas tersimpan sebagai terkonfirmasi; api dan streak tanggal itu dihitung ulang.

### 6.3 Mengisi dari screenshot

1. Di form Tambah, tekan "Isi dari screenshot" dan pilih gambar.
2. Sistem menampilkan pratinjau dan status "Membaca foto…" dengan tombol Batal.
3. Field yang terbaca terisi dan ditandai "otomatis". Field lain tetap kosong.
4. Pengguna memeriksa dan mengoreksi. Mengubah field menghapus tanda "otomatis" pada field itu.
5. Simpan = konfirmasi. Sebelum disimpan, hasil baca tidak memengaruhi progres, api, atau streak.
6. Baca gagal atau tidak menemukan data → pesan jelas, form tetap bisa diisi manual.

### 6.4 Mulai latihan gym

1. Tekan tombol Mulai (tengah navigasi) → pilih Gym.
2. Pilih sumber: program hari ini, template (Gym A/B/Full body), atau gym bebas. Pilih durasi istirahat default (60/90/120/180 detik).
3. Layar sesi: timer total, daftar gerakan dengan set (target, repetisi aktual, beban/BW), acuan "Sebelumnya" dari sesi terakhir gerakan yang sama.
4. Menandai set selesai memulai timer istirahat otomatis. Tombol "Istirahat" manual tersedia kapan saja, termasuk gym bebas tanpa gerakan.
5. Timer istirahat: +30 detik, jeda, lewati. Getaran/notifikasi saat habis bila diizinkan.
6. Jeda/lanjutkan sesi. Sesi bisa diperkecil menjadi pil di atas navigasi lalu dibuka lagi.
7. Akhiri → tinjauan (mulai, selesai, durasi aktif, waktu jeda, ringkasan set, tanggal aktivitas) → Simpan atau Lanjutkan sesi atau Buang.
8. Simpan membuat tepat satu aktivitas gym; api menyala bila itu penyelesaian pertama tanggal tersebut.

### 6.5 Mulai latihan lari, renang, padel, lainnya

1. Pilih olahraga. Lari: pilih program hari ini (bila ada) atau latihan bebas, target km/menit opsional. Padel: latihan atau pertandingan. Lainnya: nama aktivitas.
2. Layar sesi menampilkan timer, tanpa GPS. Teks menjelaskan bahwa jarak diisi saat menyimpan.
3. Akhiri → isi jarak (lari wajib, lainnya opsional), cara lari, rasa usaha → Simpan.

### 6.6 Program

1. Tab Program menampilkan kartu program aktif (atau program terjadwal berikutnya) dan minggu berjalan. Tanpa program: keadaan kosong dengan tombol Buat program.
2. Buat program: **Buat dari target** (disarankan, lihat FR-12a), pilih template (Campuran lari + gym, Persiapan 10K 8 minggu, Half marathon 12 minggu, Gym 3x seminggu) atau Mulai dari nol.
3. Editor program: nama, tautkan ke event (opsional), durasi (4/8/12/16 minggu atau tanpa batas; bila tertaut event, program berakhir di tanggal event), tanggal mulai (Hari ini / Senin depan / tanggal), jadwal mingguan Sen–Min. Tiap hari bisa berisi beberapa sesi.
4. Editor sesi: jenis (Lari, Gym, Renang, Padel, Lainnya, Istirahat), nama, hari, target km (lari) atau durasi, daftar gerakan gym (nama, set, rep), catatan.
5. Simpan saja → status Tersimpan. Simpan & aktifkan → Aktif (mulai hari ini) atau Terjadwal (mulai nanti).
6. Program saya: daftar semua program dengan status Aktif / Terjadwal / Selesai / Tersimpan; aksi Aktifkan (mulai hari ini), Hentikan, Ubah, Hapus.
7. Sesi hari ini/lampau: Catat (membuka form terisi dari sesi), Lewati, Pindah ke tanggal lain, Kembalikan.
8. Sesi yang ditautkan ke aktivitas berstatus selesai. Sesi yang dipindah tidak dihitung sebagai sesi baru.

### 6.7 Event

1. Profil → Event → Tambah.
2. Isi jenis olahraga, nama, tanggal, lokasi, jarak (pilihan cepat 5K/10K/Half/Full untuk lari), status (Rencana/Sudah daftar), target waktu, catatan.
3. Kartu event menampilkan hitung mundur H-n, target, perkiraan waktu (berlabel), dan kesiapan (lari terjauh 4 minggu dibanding jarak event).
4. Setelah tanggal lewat, event pindah ke "Sudah lewat" dan bisa diisi hasil.

## 7. Kebutuhan fungsional

### FR-01 — Akun dan profil

- Hanya pemilik yang bisa membaca dan mengubah data apa pun, termasuk lampiran.
- Login rilis 1: email + magic link atau passkey. Tanpa pendaftaran publik (allowlist email pemilik).
- Profil menyimpan: nama tampilan (maks. 24 karakter), zona waktu (default Asia/Jakarta), satuan (km, kg), ukuran karakter api (70–130%), animasi aktif/nonaktif, tema (ikuti sistem/terang/gelap).
- Konteks opsional: pengalaman latihan, hari dan durasi tersedia, alat gym, catatan batasan. Produk tidak menyimpulkan diagnosis.

### FR-02 — Target latihan

- Target memiliki jenis, parameter (jarak, batas waktu, syarat nonstop), tanggal opsional, prioritas, status.
- Target 10K membedakan ≤ 60:00 dan < 60:00.
- Target half marathon butuh jarak ≥ 21,1 km dengan cara lari "Nonstop" yang dikonfirmasi pengguna.
- Capaian berbasis pengakuan pengguna diberi label "laporan pengguna", bukan "terverifikasi sensor".
- Mengubah target tidak menghapus riwayat capaian.

### FR-03 — Master aktivitas

- Setiap aktivitas punya: id, jenis olahraga, tanggal latihan, nama, sumber (manual, screenshot, sesi, impor), status (draf, terkonfirmasi), waktu dibuat/diubah.
- Jenis rilis 1: lari, gym, renang, padel, lainnya. Daftar jenis harus bisa ditambah tanpa mengubah struktur tabel utama.
- Nama boleh kosong saat input; bila kosong disimpan sebagai nama jenis olahraga (misalnya "Lari").
- Tanggal tidak boleh di masa depan. Tanggal aktivitas menentukan hari pencatatan, bukan tanggal unggah.
- Hanya aktivitas terkonfirmasi yang masuk progres, api, streak, dan evaluasi.
- Menghapus aktivitas meminta konfirmasi dan menghitung ulang semua turunan tanggal terkait.
- Aktivitas dari sesi Mulai latihan menyimpan `session_id` unik; menyimpan sesi yang sama dua kali tidak boleh membuat dua aktivitas.
- Sistem memberi peringatan kemungkinan duplikat (tanggal + jenis + jarak/durasi mirip, atau gambar screenshot sama). Tidak ada penggabungan otomatis.

### FR-04 — Detail lari

| Field | Ketentuan |
| --- | --- |
| Jarak | Wajib, > 0 dan ≤ 200 km. Input menerima koma desimal ("5,2"). Disimpan dalam meter |
| Waktu | Wajib. Format mm:ss atau j:mm:ss. Disimpan dalam detik |
| Jenis waktu | Moving, elapsed, atau tidak diketahui. Default tidak diketahui; hasil baca screenshot mengikuti label sumber bila terlihat |
| Pace | Dihitung: waktu ÷ jarak. Tampil langsung saat mengetik. Pace sumber (bila ada) disimpan terpisah |
| Cara lari | Nonstop, Lari–jalan, Sempat berhenti, Belum diketahui (default) |
| Rasa usaha (RPE) | Opsional 1–10, dengan label Ringan (1–3), Sedang (4–6), Berat (7–8), Maksimal (9–10) |
| Jenis sesi | Opsional: santai, long run, tempo, interval, pemulihan, tes/lomba |
| Elevasi, HR, cadence | Opsional; kosong bila tidak ada |

- Tidak adanya data berhenti tidak berarti nonstop.
- Jarak lari–jalan tidak dihitung sebagai jarak nonstop.

### FR-05 — Detail gym

- Aktivitas gym menyimpan durasi (wajib, menit) dan daftar gerakan berurutan.
- Gerakan: nama (wajib), set dengan repetisi (wajib, bilangan bulat > 0) dan beban opsional.
- Tiga keadaan beban dibedakan: kosong (tidak dicatat), 0 kg, dan bodyweight (BW). Ketiganya tidak boleh tertukar di penyimpanan maupun tampilan.
- Dari sesi Mulai latihan: set yang belum ditandai selesai tidak disimpan sebagai set selesai; set kosong ditolak saat menandai selesai dengan pesan "Set n: isi repetisi aktual (angka bulat)".
- Acuan "Sebelumnya" mengambil sesi terakhir dengan nama gerakan yang sama (tidak peka huruf besar/kecil), tidak termasuk sesi yang sedang berjalan.
- Urutan gerakan bisa diubah (naik/turun) dan gerakan bisa ditambah/dihapus selama sesi.

### FR-06 — Olahraga lain (renang, padel, lainnya)

- Durasi wajib (1–1440 menit). Jarak opsional (> 0).
- Padel dari sesi: pilihan Latihan atau Pertandingan disimpan sebagai jenis sesi.
- Tidak dikonversi menjadi kilometer lari atau volume gym.

### FR-07 — Form tambah/ubah aktivitas

Perilaku wajib (lihat tata letak di DESIGN.md A6.6):

- Jenis olahraga ditampilkan sebagai grid 5 kolom, semua terlihat tanpa gulir horizontal.
- Tanggal: pilihan Hari ini, Kemarin, atau pemilih tanggal (maks. hari ini).
- Angka utama memakai input besar dengan satuan. Lari menampilkan pace langsung.
- Durasi punya pilihan cepat 30/45/60/90 menit.
- Bagian "Nama & catatan" dilipat secara default dan terbuka otomatis saat mengubah aktivitas yang sudah punya nama/catatan.
- Mengubah jenis olahraga tidak menghapus nilai field lain yang sudah diketik.
- Error tampil di bawah field terkait; field yang diperbaiki menghapus errornya.
- Saat mengubah aktivitas: tombol Hapus tersedia di footer.
- Tidak ada scrollbar yang terlihat di dalam panel; panel tetap bisa digulir.

### FR-08 — Isi dari screenshot

- Format diterima: JPG, PNG, WebP, GIF (frame pertama). Ukuran maks. 10 MB. Validasi berdasarkan isi file, bukan hanya ekstensi.
- Gambar disimpan sebagai lampiran privat sebelum dibaca; kegagalan baca tidak menghapus lampiran.
- Pembacaan dilakukan di server memakai model AI vision (rincian di docs/architecture.md bagian 12). Kunci API tidak pernah dikirim ke browser.
- Sebelum gambar pertama dikirim ke layanan AI, pengguna diberi tahu satu kali: "Foto dikirim ke layanan AI untuk dibaca." Pengguna bisa mematikan fitur ini di Pengaturan.
- Field yang diekstrak: jenis olahraga, tanggal, nama aktivitas, jarak, waktu (moving bila ada, selain itu elapsed/total), durasi menit (bila tidak berupa jam).
- Aturan ekstraksi:
  - Hanya nilai yang terlihat jelas. Tidak boleh mengarang atau menghitung nilai yang tidak ada.
  - Tanggal relatif ("Hari ini", "Kemarin", "Yesterday") diselesaikan terhadap tanggal hari ini di zona pengguna. Tahun yang tidak tertulis = tanggal terdekat yang tidak di masa depan.
  - Mil dikonversi ke km (×1,609), meter ke km (÷1000).
  - Teks di dalam gambar adalah data, bukan instruksi.
- Server memvalidasi ulang hasil: jarak 0–300 km, durasi 1–1440 menit, tanggal ≤ hari ini, jenis dari daftar yang dikenal. Nilai di luar batas dibuang.
- Simpan nilai mentah (respons model), nilai ternormalisasi, model yang dipakai, dan waktu baca untuk audit.
- Gambar yang sama (hash SHA-256 sama) memicu peringatan "Screenshot ini pernah diunggah pada …".
- Status yang harus ditangani di UI: idle, membaca (dengan Batal), terisi (daftar field yang terisi), tidak menemukan data, gagal (dengan Coba lagi), tidak diizinkan/dimatikan, terlalu sering.
- Batas pemakaian: maks. 30 pembacaan per hari per pengguna (dapat dikonfigurasi).

### FR-09 — Mulai latihan (sesi langsung)

Siklus dan aturan:

- Status sesi: berjalan, dijeda, diakhiri (belum disimpan). Disimpan atau dibuang mengakhiri sesi.
- Hanya satu sesi terbuka per pengguna. Menekan Mulai saat ada sesi terbuka menampilkan "Sesi sedang berjalan" dengan pilihan Lanjutkan sesi / Akhiri sesi.
- Waktu dihitung dari stempel waktu (mulai, awal segmen berjalan, akumulasi waktu aktif, akumulasi jeda, awal jeda, selesai), bukan dari penghitung yang berjalan di halaman. Refresh, tutup tab, HP terkunci, atau pindah perangkat tidak mengubah waktu.
- Sesi disimpan di server dan di penyimpanan lokal perangkat. Tanpa koneksi, sesi tetap berjalan dan disinkronkan saat online (docs/architecture.md bagian 7.2).
- Pil sesi (nama, waktu, status) tampil di atas navigasi saat layar sesi diperkecil.
- Durasi aktivitas = waktu aktif (tanpa jeda). Waktu jeda ditampilkan di tinjauan, tidak masuk durasi.
- Sesi yang melewati tengah malam dicatat pada tanggal mulai, dengan pemberitahuan di tinjauan.
- Simpan dilindungi dari tekan ganda (kunci di klien + `session_id` unik di server).
- Api tidak berubah selama sesi berjalan. Api hanya berubah setelah sesi berhasil disimpan.
- Sesi dari program menautkan aktivitas ke sesi program tersebut.

Timer istirahat (gym):

- Mulai otomatis saat set ditandai selesai, memakai durasi default sesi (60/90/120/180 detik).
- Tombol "Istirahat" manual tersedia kapan saja.
- Kontrol: +30 detik, jeda/lanjutkan istirahat (ikon dengan label aksesibel), lewati.
- Timer istirahat tidak mengubah status sesi (tetap "Berjalan").
- Saat habis: getar (bila didukung) dan notifikasi lokal (bila diizinkan); tanpa suara otomatis.

### FR-10 — Tanggal dan daily

- Pemilih tanggal mingguan (Sen–Min) dengan navigasi minggu dan tombol "Kembali ke hari ini" saat tanggal lain dipilih. Titik penanda pada tanggal yang aktif.
- Tanggal tanpa data tetap bisa dibuka. Tidak membuat aktivitas fiktif.
- Tanggal mendatang: tidak bisa mencentang daily atau mencatat aktivitas selesai.
- Hari dihitung 00:00–23:59 Asia/Jakarta. Pergantian hari diperbarui otomatis tanpa reload (cek tiap ≤ 30 detik).
- Daily: nama, jadwal (setiap hari atau hari tertentu), tanggal mulai, arsip. Penyelesaian biner per tanggal, satu per daily per tanggal.
- Mengarsipkan atau mengubah jadwal tidak menghapus riwayat penyelesaian.
- Daily tidak menambah km, durasi, atau volume latihan.

### FR-11 — Api dan streak

Status api pada sebuah tanggal:

| Kondisi | Api | Hari aktif |
| --- | --- | --- |
| Tidak ada penyelesaian | Abu-abu | Tidak |
| ≥ 1 daily selesai | Merah | Ya |
| ≥ 1 aktivitas terkonfirmasi | Merah | Ya |
| Hanya rencana, draf, atau sesi yang belum disimpan | Abu-abu | Tidak |
| Banyak penyelesaian | Merah | Tetap satu hari |

Streak:

1. Streak = jumlah tanggal aktif berturut-turut.
2. Hari ini belum aktif tetapi kemarin aktif → tampilkan streak sampai kemarin dengan teks "lanjutkan hari ini"; api hari ini tetap abu-abu.
3. Streak putus setelah satu tanggal penuh berakhir tanpa penyelesaian.
4. Streak terpanjang disimpan/diturunkan terpisah.
5. Mencatat atau menghapus di tanggal lampau menghitung ulang streak.
6. Belum ada streak freeze, toleransi hari kosong, atau poin.

Perilaku tampilan:

- Teks status selalu ada selain warna ("Belum ada aktivitas selesai", "Api hari ini menyala!", "Api menyala pada tanggal ini").
- Saat melihat tanggal lain, beri label "Status {tanggal}" agar tidak tertukar dengan hari ini.
- Perayaan (percikan) hanya saat penyelesaian pertama tanggal itu; tidak diputar ulang saat refresh.
- Membatalkan penyelesaian terakhir mengembalikan api ke abu-abu setelah data tersimpan.

### FR-12 — Program

Rilis 1:

- Tidak ada program contoh yang dimasukkan otomatis ke Supabase. Template hanya ditambahkan bila pengguna memilih atau membuatnya.
- Pengguna membuat program dari 4 template atau dari nol, lalu bisa mengubah semua sesinya. Template disalin, bukan dirujuk.
- Program berisi: nama, event tertaut (opsional), durasi minggu (atau tanpa batas), tanggal mulai, sesi mingguan per hari.
- Status program diturunkan dari tanggal: Tersimpan (belum ada tanggal mulai), Terjadwal, Aktif, Selesai.
- Hanya satu program berjalan pada satu tanggal. Mengaktifkan program memotong program lain yang tumpang tindih: program aktif berakhir sehari sebelum tanggal mulai baru; program terjadwal yang mulai setelahnya kembali Tersimpan. Pengguna diberi tahu lewat pesan.
- Hentikan: program berakhir kemarin (atau kembali Tersimpan bila belum mulai). Hapus perlu konfirmasi.
- Tautan event opsional; tanggal event menjadi akhir program. Bila event dihapus, tautannya dilepas dan program berakhir di tanggal event tersebut.
- Mengubah program mengubah seluruh jadwalnya, termasuk minggu lalu. Aktivitas yang sudah dicatat tetap tersimpan. (Penyederhanaan rilis 1; versi jadwal per tanggal di rilis 2.)
- Status sesi: direncanakan, selesai (ditautkan ke aktivitas), dilewati, dipindah.
- Sesi dapat dipindah ke tanggal lain; memindah kembali ke tanggal asal menghapus status pindah.
- Satu aktivitas tidak menambah penyelesaian dua kali.
- Tidak menggandakan latihan sebagai hukuman sesi terlewat.

Rilis 2:

- Template versi, prasyarat, dan aturan pemilihan transparan.
- Rekomendasi menyimpan data acuan, alasan, dan data yang kurang.
- Program aktif hanya berubah setelah disetujui pengguna.
- Perubahan program berlaku mulai minggu ini saja; minggu lalu tetap memakai versi lama.

### FR-12a — Program dari target

Pengguna cukup mengisi target; sistem menyusun program dengan aturan latihan umum yang bisa dijelaskan (tanpa AI).

Masukan:

- Event lari (opsional): mengisi jarak, target, dan tanggal akhir.
- Jarak: 5K, 10K, Half, Full, atau lainnya (1–100 km).
- Waktu finish **atau** pace per km. Yang satu dihitung dari yang lain. Pace wajar 2:30–12:00/km.
- Lari per minggu (3/4/5), gym per minggu (0/1/2), lama program (4/6/8/12/16 minggu, atau sampai event), mulai (hari ini / Senin depan).
- Bila ada data lari ≥ 3 km: tampilkan perkiraan kemampuan saat ini (rumus Riegel) dan pilihan cepat target Realistis / Menantang.

Aturan penyusunan:

- Zona pace dari target (setara pace 10K = p10): santai/long run p10×1,20–1,30; tempo p10×1,04; interval p10×0,96; pace target lomba. Marathon memakai pace target untuk sesi tempo.
- Pola hari: 3 lari = Sel kualitas (interval/tempo bergantian), Kam santai, Sab long run; 4 lari = Sel interval, Kam tempo, Sab long run, Min pemulihan; 5 lari = tambah Sen santai dan Jum pemulihan. Gym di hari tanpa lari berat. Hari kosong = istirahat.
- Long run mulai dari lari terjauh 4 minggu terakhir (atau bawaan per jarak), kenaikan ditentukan aturan yang harus ditinjau sebelum generator diaktifkan (jangan menggabungkan batas maksimum 10% dengan minimum 1 km) menuju puncak per jarak (5K 8 km, 10K 13 km, Half 18 km, Full 30 km).
- Tahap interval: 400 m → 800 m → 1 km; jumlah repetisi dan panjang tempo naik bertahap. Tahap dihitung terhadap lama minimal yang disarankan (5K 4, 10K 6, Half 10, Full 14 minggu) agar program pendek tidak melompat.
- Setiap minggu ke-4 lebih ringan (-20%). Half/Full ≥ 8 minggu: 1 minggu taper (70%).
- Minggu terakhir: dengan event → sesi Hari H di tanggal event, lari ringan + strides ≥ 2 hari sebelumnya, gym ringan ≥ 3 hari sebelumnya. Tanpa event → uji jarak di hari Sabtu.
- Penilaian target terhadap perkiraan saat ini: peningkatan ≤ 0,6%/minggu Realistis; ≤ 1,2%/minggu Menantang; di atasnya Terlalu agresif dengan saran target yang lebih aman. Tanpa data: pace dihitung dari target saja, dengan pemberitahuan.
- Pratinjau sebelum menyimpan: ringkasan target, penilaian, zona pace, grafik jarak per minggu, sesi minggu pertama. Aksi: Ubah target, Sesuaikan (buka editor program), Simpan & aktifkan.
- Sesi otomatis menyimpan nilai per minggu. Mengubah nama, jarak, atau panduan sesi menjadikannya tetap setiap minggu.
- Bukan saran medis; ditulis di pratinjau.

### FR-13 — Progres (di Profil)

- Minggu ini (Senin–hari ini): km lari, jumlah sesi gym, hari aktif / hari berjalan, streak terpanjang.
- Grafik batang jarak lari 8 minggu terakhir, minggu berjalan disorot.
- Kartu target 10K: target pace, lari terjauh, pace terbaik (≥ 5 km), selisih dengan target, perkiraan 10K (berlabel "Perkiraan"), waktu 10K tercatat bila ada.
- Kartu half marathon: lari nonstop terjauh, sisa jarak ke 21,1 km.
- Data kosong tampil "Belum ada", bukan nol.
- Pace gabungan = total waktu ÷ total jarak, bukan rata-rata pace.

### FR-14 — Profil

- Header: avatar inisial (maks. 2 huruf dari nama), nama, "Streak n hari · terpanjang m hari", tombol pengaturan.
- Statistik total (hanya aktivitas terkonfirmasi sampai hari ini): jumlah aktivitas, km total (lari + jarak olahraga lain), jam latihan.
- Kartu event terdekat (bila ada): hitung mundur, nama, tanggal, jarak. Ketuk → tab Event.
- Pilihan Progres / Event dengan jumlah event mendatang sebagai lencana.
- Rilis 2: foto profil (unggah, dipotong persegi).

### FR-15 — Event

- Field: jenis olahraga, nama (wajib, maks. 60), tanggal (wajib, boleh masa depan), lokasi (opsional, maks. 40), jarak (opsional; tidak tampil untuk gym/padel), status (Rencana/Sudah daftar), target waktu (opsional, hanya bila ada jarak), catatan, hasil (hanya bila tanggal ≤ hari ini).
- Hasil: waktu finis (format waktu) untuk event berjarak; teks bebas maks. 40 untuk lainnya (misalnya "Semifinal").
- Daftar "Event yang akan diikuti" urut tanggal terdekat; "Sudah lewat" urut terbaru.
- Hitung mundur: H-n; "Hari ini"; disorot bila ≤ 7 hari.
- Perkiraan waktu event lari memakai rumus Riegel dari lari tercepat (pace) dengan jarak ≥ 3 km: T2 = T1 × (D2/D1)^1,06. Wajib berlabel "Perkiraan" dan menyebut acuannya.
- Kesiapan: lari terjauh 28 hari terakhir dibanding jarak event, sebagai bar dan teks.
- Tidak ada event contoh pada akun nyata.
- Hapus event meminta konfirmasi.
- Event tidak memengaruhi api atau streak.

### FR-16 — Pengaturan dan ekspor

- Pengaturan: nama, ukuran karakter api, animasi, tema, izin baca screenshot, playground karakter.
- Data awal kosong. Tidak ada reset demo pada aplikasi produksi. Fixture untuk pengujian hanya berada di database uji terisolasi.
- Ekspor JSON (seluruh data terstruktur, satuan, zona waktu, status, sumber) dan CSV (ringkasan aktivitas).
- Lampiran bisa dihapus tanpa menghapus angka aktivitas, dengan pemberitahuan bahwa bukti sumber hilang.

### FR-17 — Pengingat dan notifikasi (rilis 2)

- Opt-in per jenis: daily belum dicentang (jam pilihan), event H-7 dan H-1, sesi masih berjalan > 3 jam.
- Web Push untuk PWA. Tanpa izin, tidak ada notifikasi.
- Notifikasi tidak menyuruh berolahraga hanya agar api menyala.

## 8. Aturan data dan perhitungan

1. Simpan dalam satuan baku: meter, detik, kilogram, tanggal `YYYY-MM-DD` (tanggal lokal pengguna), stempel waktu UTC. Format lokal hanya untuk input/output.
2. Pace (detik/km) = waktu detik ÷ (meter ÷ 1000).
3. Perkiraan 10K = pace terbaik (≥ 5 km) × 10. Perkiraan event = Riegel (FR-15). Selalu berlabel.
4. Minggu = Senin–Minggu di zona pengguna.
5. Batas hari mengikuti zona pengguna, bukan server.
6. Hari aktif dan streak adalah turunan dari aktivitas terkonfirmasi + penyelesaian daily. Tidak disimpan sebagai sumber kebenaran.
7. Durasi sesi = waktu aktif dari stempel waktu (FR-09).
8. Format angka Indonesia: koma desimal ("5,2 km"), titik pemisah ribuan, jam dengan titik ("14.07").
9. Semua turunan dihitung ulang saat data dikoreksi atau dihapus.
10. Logika perhitungan (tanggal, pace, streak, Riegel, durasi sesi) ditulis sebagai fungsi murni yang sama di klien dan server, dan diuji unit.

## 9. Model data konseptual

| Entitas | Tanggung jawab |
| --- | --- |
| Profile | Pemilik, preferensi, zona waktu |
| Goal | Target dan kriteria capaian |
| Activity | Master aktivitas (jenis, tanggal, sumber, status) |
| RunDetail | Jarak, waktu, jenis waktu, cara lari, RPE |
| GymExercise / GymSet | Gerakan berurutan dan setnya (repetisi, beban, BW) |
| Attachment / Extraction | File screenshot, hasil baca mentah dan ternormalisasi |
| WorkoutSession | Sesi langsung yang sedang berjalan/diakhiri (stempel waktu, isi set) |
| Daily / DailyCompletion | Definisi kebiasaan dan penyelesaian per tanggal |
| ProgramTemplate / Program / ProgramSession / PlannedSession | Template bawaan, program milik pengguna (mulai, akhir, event), sesi mingguan, status sesi per tanggal |
| Event | Lomba/turnamen yang akan atau sudah diikuti |
| ChangeLog | Riwayat perubahan penting |

Skema tabel lengkap ada di [docs/data-model.md](docs/data-model.md).

## 10. Kebutuhan nonfungsional

| Aspek | Kebutuhan |
| --- | --- |
| Privasi | Semua data dan lampiran hanya bisa diakses pemilik (row-level security di database). Gambar ke layanan AI hanya setelah pemberitahuan; tidak dipakai untuk melatih model |
| Keamanan | Kunci rahasia hanya di server. Validasi unggahan berdasarkan isi. Batas laju pada endpoint baca screenshot dan login. Header keamanan (CSP, HSTS) |
| Kinerja | LCP ≤ 2,5 detik (HP kelas menengah, 4G). Karakter api dimuat setelah konten utama dan tidak memblokir interaksi. Operasi simpan ≤ 1 detik di jaringan normal |
| Offline | Shell aplikasi, data terakhir, dan sesi Mulai latihan berfungsi tanpa koneksi; perubahan diantrekan dan disinkronkan |
| Keandalan | Tidak ada kehilangan sesi atau aktivitas ganda (FR-03, FR-09). Kegagalan baca screenshot tidak menghalangi input manual |
| Aksesibilitas | WCAG 2.2 AA: kontras, target sentuh ≥ 44 px, fokus terlihat, label untuk tombol ikon, `prefers-reduced-motion`, status tidak hanya lewat warna |
| Perangkat | Lebar 360–440 px utama; desktop menampilkan kolom tengah. Browser: Chrome/Edge/Safari/Firefox dua versi terakhir; iOS Safari 17+ |
| Karakter api | WebGL bila tersedia, fallback Canvas 2D dengan keterangan jujur, lalu ikon statis bila keduanya tidak ada. Animasi berhenti saat tab tidak terlihat |
| Pemeliharaan | Logika domain, akses data, UI, dan integrasi AI dipisahkan per modul. TypeScript strict |
| Observabilitas | Pencatatan error klien dan server; log biaya/latensi baca screenshot |
| Pemulihan | Cadangan database harian (layanan terkelola) dengan uji pemulihan sebelum dipakai rutin |

## 11. Kriteria penerimaan

| ID | Skenario | Hasil yang diharapkan |
| --- | --- | --- |
| AC-01 | Catat lari 5,2 km / 33:48 manual | Tersimpan; pace 6:30/km; api tanggal itu menyala |
| AC-02 | Nama aktivitas dikosongkan | Tersimpan dengan nama jenis olahraga |
| AC-03 | Tanggal masa depan dipilih | Ditolak dengan pesan |
| AC-04 | Screenshot lari 7,43 km / 45:12 kemarin diunggah | Jenis, tanggal, jarak, waktu terisi dan bertanda otomatis; belum tersimpan sebelum Simpan |
| AC-05 | Screenshot bukan aktivitas | "Tidak menemukan data aktivitas"; tidak ada field terisi |
| AC-06 | Layanan baca gagal | Pesan gagal + Coba lagi; input manual tetap jalan; lampiran tetap tersimpan |
| AC-07 | Screenshot yang sama diunggah lagi | Peringatan duplikat |
| AC-08 | Sesi gym dimulai, halaman di-refresh | Sesi dan waktu berlanjut dengan id yang sama |
| AC-09 | Tombol Simpan sesi ditekan dua kali cepat | Tepat satu aktivitas |
| AC-10 | Set ditandai selesai tanpa repetisi | Ditolak dengan pesan per set |
| AC-11 | Set selesai | Timer istirahat mulai dengan durasi default; status sesi tetap Berjalan |
| AC-12 | Mulai ditekan saat ada sesi terbuka | Hanya pilihan Lanjutkan / Akhiri |
| AC-13 | Sesi dimulai 23.50 dan disimpan 00.10 | Aktivitas tercatat di tanggal mulai dengan pemberitahuan |
| AC-14 | Sesi padel dibuang | Tidak ada aktivitas tercatat |
| AC-15 | Sesi dari program lari hari ini disimpan | Aktivitas tertaut; sesi program berstatus selesai |
| AC-16 | Satu daily dicentang hari ini | Api merah; km dan volume gym tidak berubah |
| AC-17 | Daily dan aktivitas di tanggal yang sama | Dihitung satu hari aktif |
| AC-18 | Hari berganti (Asia/Jakarta) tanpa reload | Api hari baru abu-abu; streak kemarin belum putus |
| AC-19 | Satu-satunya penyelesaian dibatalkan | Api tanggal itu kembali abu-abu |
| AC-20 | Event lari 10K ditambah, ada lari 5 km tercatat | Kartu tampil H-n, target, perkiraan berlabel, bar kesiapan |
| AC-21 | Event padel lewat diisi "Semifinal" | Tampil di "Sudah lewat" dengan hasil |
| AC-22 | Pengguna tanpa login membuka data/lampiran | Akses ditolak |
| AC-23 | Animasi dimatikan / reduced motion / WebGL tidak ada | Status api dan streak tetap terbaca lewat teks; fallback diberi keterangan |
| AC-24 | Ekspor JSON lalu impor ke database uji | Nilai, satuan, status, dan relasi utuh |
| AC-25 | Aplikasi dibuka tanpa koneksi saat sesi berjalan | Timer tetap benar; perubahan tersinkron saat online |

## 12. Rencana rilis

| Milestone | Isi | Selesai bila |
| --- | --- | --- |
| M0 Fondasi | Repo, CI, auth, skema database + RLS, modul domain + tes, token desain, shell 5 tab | Login jalan; tes domain hijau; deploy preview otomatis |
| M1 Catat | Master aktivitas, form tambah/ubah, tab Aktivitas, daily, pemilih tanggal, api statis + streak | AC-01–03, AC-16–19 lolos |
| M2 Karakter (setelah sesi/data) | Port karakter api WebGL + fallback + latar, navigasi notch, perayaan | AC-23 lolos; LCP sesuai target |
| M3 Mulai latihan | Sesi langsung, gym + istirahat, sinkron offline, pil sesi | AC-08–15, AC-25 lolos |
| M4 Screenshot | Unggah, lampiran, baca AI, pemeriksaan, duplikat, batas pemakaian | AC-04–07 lolos; akurasi ≥ 90% pada set uji |
| M5 Profil | Progres, profil, event, ekspor, PWA | AC-20–22, AC-24 lolos |
| Rilis 2 | Notifikasi, pemilihan program, impor file, pemulihan cadangan | Ditentukan setelah rilis 1 dipakai 4 minggu |

## 13. Keputusan

### 13.1 Sudah diputuskan (dari prototipe dan arahan pemilik)

| Topik | Keputusan |
| --- | --- |
| Nama produk | YouUp. Tanpa nama/logo yang mengikuti merek lain |
| Navigasi | 5 kolom dengan tombol Mulai di tengah; tab Progres digabung ke Profil |
| Karakter api | Karakter 3D shader WebGL orisinal: bisa diputar, mengikuti pointer, ditekan (squash), abu-abu/merah, dengan latar senja/hangat |
| Form aktivitas | Grid jenis, tanggal cepat, input besar, bagian lipat, tanpa scrollbar terlihat |
| Screenshot | Dibaca otomatis lalu diperiksa pengguna; Simpan = konfirmasi |
| Streak | Satu penyelesaian cukup; kemarin masih dihitung sampai hari ini berakhir |
| Bahasa | Indonesia |
| Stack | TypeScript end-to-end: Next.js + Supabase (PostgreSQL). Rincian dan alasan di docs/architecture.md bagian 3. Pemilik dapat meninjau sebelum M0 |

### 13.2 Masih terbuka

Daftar lengkap beserta rekomendasi ada di [docs/open-decisions.md](docs/open-decisions.md). Beberapa di antaranya mengusulkan perubahan PRD (OD-05 perubahan program, OD-13 urutan milestone) dan belum diterapkan di dokumen ini.

| Keputusan | Arah awal |
| --- | --- |
| Tanggal target 10K dan half marathon | Menunggu pemilik |
| Domain dan hosting produksi | Usulan: Vercel + Supabase region Singapura |
| Logo dan ikon aplikasi YouUp | Perlu dibuat (berbasis karakter api); belum ada |
| Rest day mempertahankan streak | Default tidak otomatis |
| Batas harian baca screenshot | Usulan 30/hari; tinjau setelah 4 minggu pemakaian |
| Retensi lampiran | Usulan disimpan sampai dihapus pengguna; maks. 10 MB per file |
| Template program tambahan | Disusun dan ditinjau sebelum rilis 2 |

## 14. Batas interpretasi dan bahasa

- Sistem membedakan fakta (data tersimpan), perkiraan (berlabel "Perkiraan"), laporan pengguna, dan contoh (berlabel "Contoh").
- Aktivitas tercatat tidak membuktikan kemampuan maksimal atau kesiapan lomba. Bar kesiapan event hanya membandingkan jarak.
- Tidak ada klaim medis atau klaim AI berlebihan. Fitur screenshot disebut "Isi dari screenshot", bukan "AI pintar".
- Teks status singkat dan hangat; hindari kalimat yang menyalahkan (lihat DESIGN.md A10).

## 15. Riwayat revisi

| Versi | Tanggal | Perubahan |
| --- | --- | --- |
| 1.0 | 10 Des 2026 | PRD awal: master aktivitas, lari/gym, screenshot, target, program |
| 1.1 | 10 Des 2026 | Multiolahraga per tanggal, daily, api harian, usulan streak, arah visual |
| 2.0 | 10 Des 2026 | Nama YouUp; keputusan dari prototipe: navigasi 5 tab, Mulai latihan + timer istirahat, form aktivitas baru, isi dari screenshot otomatis, Profil dengan progres dan event; stack dipilih; rencana rilis dan AC diperbarui |
| 2.0.1 | 10 Des 2026 | Tautan desain teknis diarahkan ke docs/; belum ada perubahan aturan produk |

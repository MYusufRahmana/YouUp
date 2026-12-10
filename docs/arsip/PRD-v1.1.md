# PRD — StravaRun

Versi: 1.1 (draf kebutuhan produk)  
Tanggal: 10 Desember 2026  
Bahasa produk: Indonesia  
Status: Dokumentasi kebutuhan dan arah visual awal; belum memasuki implementasi atau desain UI final

## 1. Ringkasan produk

StravaRun adalah website pribadi untuk merencanakan, mencatat, dan mengevaluasi latihan lari, gym, serta olahraga lain seperti renang dan padel. Modul Aktivitas menjadi sumber data utama (master aktivitas) untuk seluruh riwayat latihan. Data yang telah diperiksa pengguna dipakai untuk memantau perkembangan dan membantu memilih program latihan yang sesuai dengan tujuan, kondisi terkini, dan ketersediaan waktu pengguna. Setiap tanggal menjadi tempat untuk melihat rencana, aktivitas aktual, dan daily yang ditentukan pengguna. Karakter api di beranda menjadi penanda aktivitas harian serta konsistensi.

Produk tidak bergantung pada Strava. Versi awal mendukung pencatatan manual dan pembacaan screenshot aktivitas, dengan konfirmasi pengguna sebelum hasil pembacaan menjadi data master. Nama proyek StravaRun tidak menyatakan afiliasi dengan Strava.

Dokumen ini menjelaskan kebutuhan, perilaku produk, serta arah visual berdasarkan referensi pengguna. Layout final, tipografi, komponen UI, framework, dan implementasi teknis ditentukan terpisah. Preferensi utama yang telah ditentukan: karakter api besar di beranda, netral/tanpa warna saat belum aktif dan merah saat aktivitas harian terpenuhi.

## 2. Masalah yang ingin diselesaikan

- Riwayat lari dan gym belum berada dalam satu sumber data yang konsisten.
- Ringkasan aktivitas saja belum menjelaskan apakah lari dilakukan nonstop, diselingi berjalan, atau berhenti.
- Pemilihan program perlu mempertimbangkan latihan terkini, bukan hanya rekor pribadi sepanjang masa.
- Rencana lari dan gym perlu disatukan agar jadwal serta beban latihan bisa dilihat bersama.
- Pengguna membutuhkan pencatatan yang tetap berguna tanpa langganan atau integrasi API pihak ketiga.

## 3. Pengguna, tujuan, dan ukuran keberhasilan

### 3.1 Pengguna

Satu pemilik akun yang memakai website untuk kebutuhan pribadi. MVP tidak menyediakan pendaftaran publik, fitur sosial, akun pelatih, atau pengelolaan banyak atlet.

### 3.2 Tujuan latihan

1. Sasaran awal: menyelesaikan 10 km dalam 60 menit atau kurang, dengan pencapaian sub-60 dicatat terpisah sebagai waktu di bawah 60 menit.
2. Sasaran lanjutan: menyelesaikan half marathon 21,1 km tanpa berhenti atau berjalan.
3. Menjaga pencatatan dan konsistensi latihan gym sebagai bagian dari program gabungan.

Pace rata-rata untuk 10 km dalam 60 menit adalah 6:00/km. Target pace dan target waktu harus konsisten secara matematis. Tanggal target belum ditentukan.

### 3.3 Keberhasilan produk

- Pengguna bisa mencatat aktivitas lari dan gym tanpa menghubungkan akun Strava.
- Semua aktivitas yang dipakai untuk evaluasi memiliki status terkonfirmasi.
- Pengguna bisa mengetahui sumber, kelengkapan, dan batas interpretasi datanya.
- Setiap rekomendasi program menyertakan alasan, data acuan, dan kebutuhan data yang masih kurang.
- Jadwal latihan dapat dibandingkan dengan realisasi aktivitas.
- Data dapat diekspor dan dipulihkan dari cadangan.

## 4. Ruang lingkup

### 4.1 MVP

- Akses pribadi untuk satu pengguna.
- Profil latihan, ketersediaan jadwal, dan target.
- Master aktivitas lari, gym, renang, padel, dan olahraga lain: tambah, baca, ubah, hapus. Lari dan gym memiliki detail khusus; olahraga lain memakai detail umum pada MVP.
- Navigasi tanggal, daily yang dapat ditentukan pengguna, penyelesaian daily per tanggal, dan indikator api harian.
- Riwayat hari aktif dan streak dengan aturan awal yang diberi label asumsi pada bagian 15.
- Input manual dan unggah screenshot aktivitas dengan proses pemeriksaan.
- Ringkasan perkembangan berdasarkan data terkonfirmasi.
- Pustaka template program yang terstruktur.
- Pemilihan program berbasis aturan yang dapat dijelaskan.
- Persetujuan pengguna sebelum program dijadikan program aktif.
- Kalender atau daftar jadwal latihan secara fungsional, tanpa keputusan tampilan UI.
- Pencocokan sesi rencana dengan aktivitas aktual.
- Ekspor data dan pencadangan.

### 4.2 Tahap lanjutan

- Impor GPX, TCX, dan FIT, sesuai kemampuan setiap format.
- Integrasi API penyedia aktivitas, termasuk Strava jika nantinya dipilih pengguna.
- Grafik split, detak jantung, cadence, dan rute jika datanya tersedia.
- Usulan perubahan program berdasarkan evaluasi berkala yang lebih rinci.
- Pengingat latihan jika diminta pengguna.

### 4.3 Di luar cakupan saat ini

- Desain UI final dan implementasi UI; arah visual awal dicatat pada bagian 16.
- Perekaman GPS langsung melalui browser.
- Feed sosial, leaderboard, pembayaran, dan marketplace program.
- Diagnosis, terapi cedera, atau jaminan pencapaian target.
- Pelatihan model AI menggunakan data pribadi pengguna.
- Integrasi Strava sebagai syarat penggunaan website.

## 5. Konteks data awal

Data berikut dibaca dari gambar yang dibagikan pengguna. Data ini adalah kandidat data awal, bukan aktivitas produksi yang otomatis dianggap valid.

| Sumber | Nilai yang terlihat | Batas interpretasi |
| --- | --- | --- |
| Screenshot ringkasan rekor | 10K: 1:00:14; 5K: 23:44 | Tanggal, detail aktivitas, dan kesinambungan lari belum diketahui |
| Screenshot aktivitas | Jarak 8,01 km; pace 8:37/km; waktu 1 jam 9 menit; kenaikan elevasi 4 m; elevasi maksimum 10 m | Tanggal, jenis waktu, split, detak jantung, dan status nonstop belum diketahui |

Rekor pada ringkasan tidak membuktikan kondisi terkini. Angka waktu yang ditampilkan per menit dapat merupakan pembulatan. Sistem tidak boleh membuat tanggal aktivitas, durasi presisi, atau detail lain yang tidak ada pada sumber.

## 6. Alur utama

### 6.1 Pengaturan awal

1. Pemilik mengakses akun pribadi.
2. Mengisi target, hari latihan yang tersedia, pengalaman latihan, dan ketersediaan alat gym.
3. Menambahkan riwayat aktivitas atau memilih memulai pencatatan dari sekarang.
4. Sistem menjelaskan apakah data cukup untuk memberi rekomendasi spesifik.

### 6.2 Mencatat aktivitas manual

1. Pilih tanggal dan jenis olahraga: lari, gym, renang, padel, atau olahraga lain.
2. Isi tanggal dan data latihan yang diketahui.
3. Sistem memvalidasi angka dan menunjukkan hasil perhitungan.
4. Pengguna memeriksa dan menyimpan sebagai aktivitas terkonfirmasi.
5. Ringkasan progres diperbarui dan aktivitas dapat ditautkan ke sesi rencana.

### 6.3 Mengunggah screenshot

1. Unggah gambar JPG, JPEG, atau PNG.
2. Sistem memvalidasi file dan mencoba membaca data.
3. Hasil disimpan sebagai draf, lengkap dengan sumber gambar dan field yang belum pasti.
4. Pengguna memeriksa, mengoreksi, dan melengkapi field wajib.
5. Setelah konfirmasi, draf masuk ke master aktivitas dan perhitungan progres.
6. Jika pembacaan gagal, pengguna tetap bisa mengisi secara manual.

### 6.4 Memilih dan menjalankan program

1. Pengguna menentukan sasaran aktif.
2. Sistem mengevaluasi profil, jadwal, aktivitas terkini, dan kelengkapan data.
3. Sistem menawarkan template yang sesuai beserta alasan dan keterbatasannya.
4. Pengguna meninjau lalu mengaktifkan program.
5. Sesi terjadwal ditandai selesai melalui aktivitas aktual, dilewati, atau dijadwalkan ulang.
6. Evaluasi mingguan menampilkan realisasi dan usulan penyesuaian; perubahan perlu persetujuan pengguna.

## 7. Kebutuhan fungsional

### FR-01 — Akses dan profil pribadi

- Hanya pemilik akun yang dapat melihat aktivitas, lampiran, dan program.
- Tidak ada registrasi publik pada MVP.
- Profil menyimpan zona waktu (default Asia/Jakarta), satuan kilometer/kilogram, pengalaman latihan, hari dan durasi latihan yang tersedia, serta alat gym yang dapat digunakan.
- Pengguna dapat mencatat batasan latihan, rasa lelah, dan keluhan sebagai konteks. Produk tidak menyimpulkan diagnosis.

### FR-02 — Target latihan

- Target memiliki jenis, jarak atau parameter sasaran, tanggal target opsional, prioritas, dan status.
- Target 10K menyimpan batas waktu serta membedakan <= 60:00 dan < 60:00.
- Target half marathon memerlukan jarak minimal 21,1 km serta konfirmasi lari kontinu tanpa berjalan atau berhenti.
- Pencapaian yang berbasis pengakuan pengguna ditandai sebagai laporan pengguna; tidak diberi label terverifikasi sensor.
- Target boleh diubah tanpa menghapus riwayat pencapaian sebelumnya.

### FR-03 — Master aktivitas

- Setiap aktivitas memiliki identitas unik, jenis, tanggal latihan, sumber, dan status pemeriksaan.
- Jenis olahraga dapat diperluas. Aktivitas umum menyimpan tanggal, jenis, status selesai, catatan, durasi opsional, dan jarak opsional. Validasi wajib jarak/durasi khusus lari tetap berlaku; olahraga tanpa jarak tidak dipaksa mengisi nol.
- Daily tidak disimpan sebagai aktivitas olahraga kecuali secara eksplisit ditautkan ke aktivitas yang benar-benar dilakukan.
- Sumber: manual, screenshot, file impor, atau integrasi eksternal; dua sumber terakhir disiapkan untuk tahap lanjutan.
- Status pemeriksaan: draf dan terkonfirmasi. Hanya data terkonfirmasi masuk analisis.
- Aktivitas terkonfirmasi dapat diubah; perubahan dicatat dan perhitungan terkait diperbarui.
- Menghapus aktivitas mengeluarkannya dari agregat dan evaluasi yang relevan. Draf tidak pernah menambah progres.
- Sistem memberi peringatan kemungkinan duplikat berdasarkan tanggal, jenis, jarak, durasi, atau identitas sumber jika tersedia. Penggabungan/penghapusan tidak dilakukan otomatis.
- Aktivitas yang sama dari beberapa sumber dapat dihubungkan ke satu aktivitas master setelah pengguna memeriksa.

### FR-04 — Detail lari

Field utama:

| Field | Ketentuan |
| --- | --- |
| Tanggal aktivitas | Wajib sebelum konfirmasi; jam boleh tidak diketahui |
| Jarak | Wajib, lebih dari nol, disimpan dalam meter |
| Durasi | Minimal satu nilai durasi yang diketahui; disimpan dalam detik dengan penanda presisi |
| Jenis durasi | Moving time, elapsed time, atau tidak diketahui |
| Pace sumber | Opsional; dipisahkan dari pace hasil perhitungan |
| Kesinambungan lari | Nonstop, lari–jalan, berhenti, atau tidak diketahui |
| Jenis sesi | Easy run, long run, tempo, interval, recovery, tes/race, atau belum dikategorikan |
| RPE/rasa usaha | Opsional, skala 1–10 |
| Elevasi, HR, cadence | Opsional; kosong jika tidak tersedia |
| Catatan kondisi | Opsional: kelelahan, keluhan, tidur, dan catatan lain |

- Pace dihitung dari durasi dan jarak; jenis waktu yang dipakai selalu ditampilkan.
- Jika sumber menampilkan waktu yang dibulatkan atau pace berbeda dari hasil hitung, simpan nilai sumber dan beri penjelasan. Jangan menimpa diam-diam.
- Tidak adanya data berhenti tidak berarti aktivitas nonstop.
- Total jarak aktivitas lari–jalan tidak otomatis dianggap sebagai jarak lari kontinu.
- Screenshot rute tidak cukup untuk merekonstruksi koordinat GPS atau lokasi presisi.

### FR-05 — Detail gym

- Aktivitas gym menyimpan tanggal, nama sesi, durasi opsional, dan catatan.
- Setiap sesi dapat memuat beberapa gerakan dari katalog atau gerakan buatan pengguna.
- Tiap gerakan memiliki set dengan repetisi dan beban opsional; latihan berbasis waktu dapat menyimpan durasi.
- Beban kosong berbeda dari beban nol/bodyweight. Definisi beban per tangan atau total harus konsisten dan dicatat.
- Simpan urutan gerakan dan catatan usaha opsional.
- Progres dapat dibandingkan untuk gerakan serta definisi beban yang sama.
- Tidak semua aktivitas gym harus memiliki rincian set; kelengkapan ditampilkan agar ringkasan tidak menyesatkan.

### FR-06 — Pembacaan screenshot

- Hasil ekstraksi tidak langsung menjadi data master yang terkonfirmasi.
- Simpan nilai mentah, nilai hasil normalisasi, dan indikator perlu pemeriksaan per field.
- Kenali format lokal, termasuk koma desimal, kilometer, meter, jam, menit, dan pace per kilometer.
- Field yang tidak terbaca tetap kosong; sistem dilarang mengarang nilai.
- Unggahan gambar yang sama diberi peringatan duplikasi.
- Lampiran hanya dapat diakses pemilik akun.
- Jika memakai layanan pembacaan gambar eksternal, pengguna harus diberi tahu sebelum gambar dikirim. Pilihan layanan dan biayanya belum ditentukan.
- Isi teks dalam gambar diperlakukan sebagai data sumber, bukan instruksi untuk sistem.

### FR-07 — Ringkasan perkembangan

- Tampilkan jumlah sesi, total jarak dan durasi lari, frekuensi latihan, serta jumlah sesi gym per minggu/bulan.
- Bedakan jarak aktivitas terpanjang dan jarak nonstop terpanjang yang dikonfirmasi pengguna.
- Bandingkan hasil 5K/10K hanya dari aktivitas dengan bukti jarak dan waktu yang sesuai. Jangan menganggap pace rata-rata aktivitas lebih panjang sebagai split 10K yang tepat.
- Pace gabungan dihitung dari total durasi yang sebanding dibagi total jarak, bukan rata-rata sederhana pace tiap aktivitas.
- Moving time, elapsed time, serta waktu tidak diketahui tidak dicampur tanpa label.
- Perkiraan waktu 10K dari pace aktivitas diberi label proyeksi, bukan rekor atau prediksi pasti.
- Ringkasan tidak menyatakan kemampuan terkini hanya berdasarkan PR lama.
- Data kosong ditampilkan sebagai belum tersedia, bukan nol.

### FR-08 — Pustaka dan pemilihan program

- Program memakai template terstruktur: tujuan, prasyarat, jumlah hari, durasi program, fase, jenis sesi, kebutuhan alat, dan versi.
- MVP memakai aturan yang transparan; AI generatif bukan ketergantungan wajib.
- Masukan pemilihan meliputi tujuan, jadwal, aktivitas lari terkini, frekuensi, volume, jarak nonstop yang diketahui, riwayat gym, rasa usaha, dan kelengkapan data.
- Rekor lama boleh menjadi konteks, tetapi tidak boleh menjadi satu-satunya dasar intensitas.
- Jika data tidak cukup, sistem meminta data relevan atau menawarkan template awal dengan penjelasan keterbatasan. Jangan mengeluarkan program presisi yang seolah telah dipersonalisasi penuh.
- Aturan kecukupan data, jendela riwayat, kenaikan beban, dan intensitas harus dikonfigurasi serta ditinjau sebelum fitur rekomendasi diaktifkan.
- Setiap rekomendasi menyimpan template/aturan versi, waktu evaluasi, data acuan, alasan pemilihan, dan data yang belum diketahui.
- Perubahan riwayat menghasilkan evaluasi baru; tidak mengubah catatan alasan rekomendasi lama secara diam-diam.
- Pengguna wajib menyetujui sebelum rekomendasi menjadi program aktif.

### FR-09 — Rencana gabungan dan evaluasi

- Sesi rencana menyimpan tanggal, jenis latihan, sasaran latihan, dan status: direncanakan, selesai, dilewati, atau dijadwalkan ulang.
- Sesi dapat ditautkan ke beberapa aktivitas aktual; satu aktivitas tidak boleh menambah jumlah penyelesaian secara ganda tanpa penjelasan.
- Pengguna dapat mencatat latihan di luar program.
- Sistem memeriksa benturan jadwal dan menandai kombinasi sesi lari/gym yang perlu ditinjau berdasarkan aturan template.
- Tidak menggandakan latihan sebagai hukuman atas sesi yang terlewat.
- Keluhan atau rasa lelah dicatat sebagai alasan untuk meninjau program, bukan dasar diagnosis otomatis.
- Evaluasi mingguan membandingkan rencana dan realisasi. Sesi yang dipindah tidak dihitung sebagai sesi baru tambahan.
- Usulan penyesuaian tidak mengubah jadwal aktif sebelum diterima pengguna.

### FR-10 — Portabilitas dan pencadangan

- Ekspor data terstruktur dalam JSON dan ringkasan aktivitas dalam CSV.
- Ekspor mencakup satuan, zona waktu, status konfirmasi, dan asal data.
- Lampiran dapat dicadangkan terpisah dengan referensi ke aktivitas terkait.
- Pemulihan cadangan harus menjaga hubungan aktivitas, detail gym, target, dan sesi program.
- Penghapusan lampiran dapat dilakukan tanpa menghapus angka aktivitas yang sudah dikonfirmasi, dengan pemberitahuan bahwa bukti sumber dihapus.

## 8. Model data konseptual

| Entitas | Tanggung jawab |
| --- | --- |
| User/Profile | Pemilik, preferensi, jadwal tersedia, konteks latihan |
| Goal | Sasaran, kriteria pencapaian, prioritas, tanggal opsional |
| Activity | Master aktivitas, jenis, tanggal, status, sumber |
| RunDetail | Jarak, waktu dan jenisnya, pace, kesinambungan, metrik opsional |
| Exercise | Katalog gerakan gym dan definisi beban |
| GymExercise/Set | Gerakan dalam sesi dan hasil tiap set |
| Attachment/Extraction | File sumber, hasil pembacaan, koreksi dan status pemeriksaan |
| ProgramTemplate | Struktur program, prasyarat, aturan dan versi |
| Recommendation | Hasil evaluasi, alasan, data acuan dan status keputusan |
| ActiveProgram/PlannedSession | Program yang dipilih dan jadwal sesi |
| SessionActivityLink | Hubungan rencana dengan realisasi |
| SportType | Katalog jenis olahraga, termasuk lari, gym, renang, dan padel |
| DailyDefinition | Nama kebiasaan, jadwal berulang, periode berlaku, status aktif/arsip |
| DailyOccurrence/Completion | Kemunculan daily dan penyelesaiannya pada tanggal tertentu; unik per daily dan tanggal |
| DailyActivityLink | Tautan opsional penyelesaian daily dengan aktivitas nyata, tanpa membuat aktivitas duplikat |
| DaySummary/Streak | Ringkasan turunan hari aktif dan streak; dihitung dari catatan sumber, bukan sumber kebenaran baru |
| ChangeHistory | Catatan perubahan penting dan waktu perubahan |

Detail lari dan gym memakai Activity sebagai induk. Field opsional tidak diisi nilai palsu untuk memenuhi skema. Lampiran dan hasil pembacaan dapat ada sebelum sebuah aktivitas dikonfirmasi.

## 9. Aturan data dan perhitungan

1. Simpan besaran dalam satuan baku; format lokal digunakan saat input/output.
2. Pace detik/km = durasi detik ÷ (jarak meter / 1.000).
3. Proyeksi 10K = pace detik/km × 10; selalu diberi label estimasi.
4. Angka hasil pembulatan sumber tidak dianggap akurat hingga detik.
5. Status nonstop tidak diturunkan dari moving time atau bentuk rute saja.
6. Rekor historis impor disimpan terpisah dari aktivitas lengkap jika bukti aktivitasnya tidak tersedia.
7. Minggu latihan menggunakan Senin–Minggu dalam zona waktu pengguna; batas tanggal tidak mengikuti zona waktu server.
8. Semua agregat dapat diperbarui ketika aktivitas dikoreksi atau dihapus.
9. Keputusan rekomendasi memiliki jejak data dan versi sehingga dapat dijelaskan kembali.

## 10. Kebutuhan nonfungsional

- Privasi: tidak ada aktivitas atau lampiran yang dapat dibaca tanpa autentikasi.
- Keamanan: validasi unggahan berdasarkan isi dan jenis file; file tidak dapat dieksekusi. Rahasia integrasi disimpan di server jika integrasi ditambahkan.
- Keandalan: kegagalan ekstraksi tidak menghilangkan unggahan yang berhasil disimpan atau menghalangi input manual.
- Integritas: penyimpanan master dan detail aktivitas konsisten; tidak ada set gym atau tautan sesi yang kehilangan induk.
- Kegunaan: alur utama dapat digunakan dari HP dan desktop; arah visual awal mengikuti bagian 16, desain final ditentukan nanti.
- Pemeliharaan: logika pembacaan gambar, penyimpanan aktivitas, perhitungan, dan rekomendasi dipisahkan secara tanggung jawab.
- Independensi: layanan pembacaan gambar maupun penyedia aktivitas dapat diganti tanpa mengubah identitas master aktivitas.
- Target performa awal: operasi aktivitas dan ringkasan selesai dalam 2 detik untuk 10.000 aktivitas pada lingkungan uji yang disepakati, di luar unggah/ekstraksi eksternal. Ini target penerimaan, belum hasil pengukuran.
- Pemulihan: prosedur cadangan dan pemulihan diuji sebelum penggunaan rutin.

## 11. Kriteria penerimaan MVP

| ID | Skenario | Hasil yang diharapkan |
| --- | --- | --- |
| AC-01 | Pemilik mencatat lari manual dengan field wajib lengkap | Aktivitas terkonfirmasi tersimpan dan ringkasan diperbarui |
| AC-02 | Screenshot 8,01 km, 8:37/km, 1j 9m diunggah | Hasil menjadi draf; tanggal dan status nonstop tidak dibuat otomatis; presisi waktu perlu pemeriksaan |
| AC-03 | Draf screenshot belum dikonfirmasi | Tidak masuk volume latihan atau rekomendasi |
| AC-04 | Field tidak terbaca atau pembacaan gagal | Pengguna bisa memperbaiki atau melanjutkan input manual |
| AC-05 | Gambar/aktivitas yang sama dimasukkan kembali | Peringatan duplikat muncul; tidak digabung otomatis |
| AC-06 | Pengguna mencatat beberapa gerakan dan set gym | Detail tersimpan dengan hubungan ke sesi yang benar |
| AC-07 | Aktivitas tidak memiliki status nonstop | Tidak dipakai sebagai bukti pencapaian half marathon nonstop |
| AC-08 | Aktivitas 10 km berdurasi elapsed tepat 60:00 | Target <= 60 menit tercapai; target sub-60 belum tercapai |
| AC-09 | Hanya tersedia PR lama dan data terkini kurang | Sistem menjelaskan kekurangan data dan tidak menyajikan personalisasi presisi |
| AC-10 | Rekomendasi diterima pengguna | Program menjadi aktif dengan versi dan alasan yang dapat ditinjau |
| AC-11 | Riwayat dikoreksi setelah program aktif | Progres diperbarui; jadwal tidak berubah tanpa persetujuan |
| AC-12 | Sesi dipindah atau ditautkan ke aktivitas | Penyelesaian tidak dihitung dua kali |
| AC-13 | Orang tanpa login membuka aktivitas/lampiran | Akses ditolak |
| AC-14 | Data diekspor dan cadangan dipulihkan | Nilai, satuan, status, serta hubungan data tetap konsisten |
| AC-15 | Pengguna memilih tanggal tanpa catatan | Tanggal tetap dapat dibuka; daftar kosong tidak dibuat menjadi aktivitas fiktif |
| AC-16 | Pengguna menyelesaikan satu daily hari ini | Api hari ini menjadi merah; jarak lari dan volume gym tidak berubah |
| AC-17 | Pengguna menyimpan aktivitas selesai dan terkonfirmasi berupa lari, gym, renang, atau padel | Api menyala pada tanggal aktivitas; status jadwal saja tidak menyalakan api |
| AC-18 | Beberapa daily dan aktivitas selesai pada tanggal yang sama | Tetap dihitung satu hari aktif, bukan beberapa hari streak |
| AC-19 | Hari berganti di zona Asia/Jakarta | Api hari baru netral sampai ada penyelesaian; riwayat kemarin tetap tersimpan dan streak kemarin belum putus selama hari baru belum berakhir |
| AC-20 | Satu-satunya penyelesaian dibatalkan atau dihapus | Status api tanggal terkait dihitung ulang; tetap merah jika ada sumber penyelesaian lain |
| AC-21 | Pengguna memilih tanggal lampau | Isi tanggal tersebut berubah; indikator utama hari ini tetap berlabel hari ini dan tidak tertukar |
| AC-22 | Daily diubah jadwalnya atau diarsipkan | Riwayat penyelesaian lama tetap ada; perubahan berlaku sejak tanggal efektif |
| AC-23 | Animasi dimatikan, gagal dimuat, atau perangkat meminta pengurangan gerak | Status api dan jumlah hari tetap terbaca melalui ikon statis serta teks |

## 12. Tahapan pengerjaan yang disarankan

1. Fondasi data: akses pribadi, profil, target, master aktivitas multiolahraga, detail lari dan gym, validasi, ekspor.
2. Kebiasaan harian: navigasi tanggal, definisi daily, penyelesaian, status api dan perhitungan streak; aset visual final dibuat pada tahap UI.
3. Screenshot: unggahan, ekstraksi, pemeriksaan pengguna, dan penanganan duplikat.
4. Perkembangan: agregat, catatan nonstop, rekor, serta perbandingan rencana dengan realisasi.
5. Program: template, aturan kecukupan data dan pemilihan, penjelasan rekomendasi, aktivasi, serta evaluasi.
6. Integrasi opsional: impor file atau API setelah kebutuhan nyata dan ketentuan penyedia diperiksa.

Tahapan ini adalah urutan kebutuhan produk, bukan rencana implementasi teknis atau persetujuan membangun seluruh fitur.

## 13. Keputusan terbuka sebelum implementasi terkait

| Keputusan | Status / arah awal |
| --- | --- |
| Stack dan database | Belum dipilih; lokasi proyek di Laragon tidak otomatis menetapkan framework |
| Akses lokal atau internet | Belum dipilih; menentukan konfigurasi autentikasi dan deployment |
| Tanggal target 10K dan half marathon | Belum diberikan pengguna |
| Hari latihan, pengalaman, alat gym, batasan latihan | Dikumpulkan melalui profil; tidak diasumsikan |
| Template dan aturan progres latihan | Harus disusun serta ditinjau sebelum rekomendasi diaktifkan |
| Minimum riwayat untuk rekomendasi | Belum diputuskan; harus eksplisit dan dapat dikonfigurasi |
| Teknologi ekstraksi screenshot | Belum dipilih; pertimbangkan akurasi, privasi, biaya, serta fallback manual |
| Batas ukuran file dan retensi lampiran | Ditentukan saat desain penyimpanan; harus memiliki batas yang jelas |
| Kebijakan cadangan | Lokasi, frekuensi, serta masa simpan belum dipilih |
| Isi daily | Akan ditentukan pengguna; contoh dalam dokumen bukan daily bawaan yang otomatis diaktifkan |
| Kebijakan streak | Usulan: satu penyelesaian cukup; hari kosong memutus streak setelah hari berakhir; backdate menghitung ulang. Aturan final, rest day, dan fitur freeze belum disepakati |
| Detail karakter api | Bentuk, ekspresi, gerak, respons sentuhan/drag, dan pilihan teknologi ditentukan saat desain UI |
| Detail renang/padel | MVP memakai detail aktivitas umum; metrik khusus belum ditetapkan |

## 14. Batas interpretasi produk

Website membantu pencatatan dan keputusan latihan, tetapi kualitas rekomendasi mengikuti kualitas serta kelengkapan data. Aktivitas yang tercatat tidak otomatis membuktikan kemampuan maksimal, kebugaran terkini, atau kesiapan mengikuti lomba. Sistem harus menyampaikan fakta, proyeksi, laporan pengguna, dan rekomendasi sebagai kategori informasi yang berbeda.

## 15. Aktivitas per tanggal, daily, dan api konsistensi

### 15.1 Kebutuhan yang dinyatakan pengguna

- Setiap tanggal menjadi ruang untuk melihat dan mencatat aktivitas. Tidak berarti pengguna wajib berolahraga setiap tanggal.
- Pengguna dapat menentukan daily sendiri; daftar daily belum diberikan.
- Penyelesaian daily atau aktivitas lain dapat menjaga api tetap hidup, dengan gagasan konsistensi seperti api streak TikTok.
- Sebelum ada aktivitas selesai hari ini, api tidak berwarna/netral. Setelah aktivitas gym, lari, renang, padel, atau aktivitas lain selesai, api berwarna merah.
- Karakter api menjadi fokus tampilan utama, mengadaptasi gagasan companion pada referensi ketiga.

Kata "api" pada fitur ini berarti karakter nyala api, bukan API untuk integrasi data. Perilaku TikTok bukan spesifikasi yang otomatis disalin; aturan produk ini ditulis eksplisit di bawah.

### FR-11 — Hari dan navigasi tanggal

- Beranda menyediakan pemilih tanggal berupa urutan hari/tanggal dengan tanggal terpilih yang jelas, mengambil inspirasi dari referensi pertama.
- Ada akses ke tanggal lampau, tanggal mendatang, pemilihan bulan/tahun, dan kembali ke hari ini. Bentuk kontrol final ditentukan kemudian.
- Untuk tanggal terpilih, tampilkan daily terjadwal, sesi program, aktivitas aktual, dan ringkasan penyelesaian secara terpisah.
- Tanggal tanpa data tetap dapat dibuka. Jangan membuat master aktivitas hanya karena sebuah tanggal ada.
- Tanggal mendatang dapat diisi rencana, tetapi tidak boleh dicentang sebagai hasil latihan atau penyelesaian daily sebelum waktunya.
- Tanggal aktivitas menentukan hari pencatatan, bukan tanggal unggah. Contoh: screenshot latihan kemarin yang diunggah hari ini memengaruhi kemarin.
- Batas hari awal: 00:00 sampai sebelum 00:00 berikutnya di Asia/Jakarta. Saat melewati tengah malam, status hari ini diperbarui tanpa harus logout.
- Perubahan zona waktu tidak boleh diam-diam memindahkan tanggal historis yang sudah dikonfirmasi. Kebijakan migrasi tanggal harus ditinjau jika fitur ganti zona waktu dibuat.

### FR-12 — Daily yang ditentukan pengguna

- Pengguna dapat membuat, mengubah, menjadwalkan, dan mengarsipkan daily.
- Definisi daily minimal menyimpan nama, deskripsi opsional, tanggal mulai, jadwal berulang setiap hari atau hari tertentu, tanggal akhir opsional, dan status aktif/arsip.
- MVP memakai penyelesaian biner: belum selesai atau selesai per tanggal. Target angka seperti liter air atau jumlah langkah belum menjadi kebutuhan MVP.
- Penyelesaian menyimpan tanggal yang dituju dan waktu saat pengguna mencatatnya. Satu daily hanya memiliki satu penyelesaian aktif per tanggal.
- Pengguna dapat membatalkan penyelesaian yang keliru. Hari tidak terjadwal ditandai tidak dijadwalkan, bukan gagal.
- Mengubah jadwal atau mengarsipkan daily tidak menghapus penyelesaian historis. Simpan tanggal efektif atau versi jadwal.
- Penyelesaian daily tidak menambah kilometer, durasi olahraga, jumlah sesi gym, atau volume latihan.
- Jika daily berkaitan dengan sesi olahraga, pengguna dapat menautkannya ke aktivitas aktual. Jangan membuat salinan aktivitas otomatis.
- Rekap daily dan kepatuhan program latihan dipisahkan: menuntaskan daily tidak otomatis berarti sesi program lari selesai.

### FR-13 — Status api harian

Aturan yang diturunkan dari permintaan pengguna: minimal satu daily selesai ATAU satu aktivitas olahraga aktual berstatus selesai dan terkonfirmasi cukup untuk menyalakan api pada tanggal terkait. Semua daily tidak harus selesai. Ini berbeda dari persentase penyelesaian daftar daily.

| Kondisi pada tanggal yang dinilai | Status api | Dampak data |
| --- | --- | --- |
| Tidak ada penyelesaian | Netral/tanpa warna | Bukan hari aktif |
| Minimal satu daily selesai | Merah/menyala | Hari aktif; tidak menambah metrik olahraga |
| Minimal satu olahraga selesai dan terkonfirmasi | Merah/menyala | Hari aktif; metrik olahraga mengikuti jenis serta kelengkapan datanya |
| Hanya ada rencana, draf screenshot, atau aktivitas belum selesai | Netral/tanpa warna | Belum memenuhi hari aktif |
| Banyak penyelesaian pada hari yang sama | Tetap merah | Tetap satu hari aktif |

- Beranda selalu membedakan status api hari ini dari ringkasan tanggal yang sedang dipilih. Jika menampilkan api historis, beri label tanggal eksplisit.
- Status tersimpan berasal dari catatan sumber; refresh browser, perangkat lain, atau membuka ulang website tidak menghilangkan penyelesaian.
- Hapus, koreksi tanggal, atau pembatalan penyelesaian memicu hitung ulang pada tanggal terdampak.
- Jika ada dua sumber penyelesaian dan satu dihapus, api tetap menyala selama sumber lain masih valid.
- Tidak ada ambang jarak/durasi minimum yang ditentukan pengguna saat ini; jangan menambahkan ambang tersembunyi.
- Tampilkan teks status selain warna, misalnya "Belum ada aktivitas selesai hari ini" atau "Aktif hari ini".

### 15.2 Usulan aturan streak lintas hari — belum keputusan final

Pengguna telah menentukan perilaku warna harian. Detail hitungan streak berikut adalah usulan awal untuk ditinjau sebelum implementasi:

1. Streak adalah jumlah tanggal aktif berturut-turut, bukan jumlah aktivitas.
2. Jika hari ini belum aktif tetapi kemarin aktif, tampilkan jumlah streak yang berakhir kemarin dengan status "lanjutkan hari ini". Api hari ini tetap netral.
3. Streak putus setelah satu tanggal penuh berakhir tanpa penyelesaian. Hari yang masih berlangsung belum dianggap gagal.
4. Penyelesaian pertama setelah jeda memulai streak baru satu hari.
5. Simpan/turunkan streak terpanjang terpisah dari streak saat ini.
6. Usulan backdate: pencatatan atau koreksi tanggal lampau menghitung ulang riwayat hari aktif dan streak, dengan jejak waktu input. Hitungan menggambarkan catatan terbaru, bukan klaim bahwa input dilakukan tepat pada hari latihan.
7. Belum ada streak freeze, toleransi hari kosong, pengisian otomatis, atau hadiah poin.
8. Rest day tidak mewajibkan olahraga demi mempertahankan api. Pengguna dapat menentukan daily non-olahraga yang sesuai untuk hari istirahat. Apakah rest day dapat mempertahankan streak secara otomatis masih keputusan terbuka; default usulan tidak otomatis.

### 15.3 Hubungan konsistensi dan pemilihan program

- Streak mengukur kebiasaan pencatatan/penyelesaian yang memenuhi aturan hari aktif; bukan ukuran kebugaran atau kesiapan lomba.
- Daily umum seperti membaca tidak boleh dianggap sebagai volume latihan lari/gym.
- Aktivitas renang dan padel dapat menjadi konteks jadwal serta pemulihan, tetapi tidak dikonversi menjadi kilometer lari atau set gym.
- Pemilihan program tetap memakai detail olahraga, jadwal, kondisi pengguna, dan kecukupan data pada FR-08.
- Aktivitas umum tanpa durasi boleh menyalakan api jika terkonfirmasi selesai, tetapi tidak cukup untuk menyimpulkan beban latihan numerik.
- Sistem tidak menaikkan intensitas hanya karena streak panjang dan tidak menyarankan olahraga tambahan semata-mata agar api menyala.

## 16. Arah visual dan studi referensi awal

### 16.1 Referensi pengguna

| Referensi | Unsur yang dijadikan arah | Batas penggunaan |
| --- | --- | --- |
| Gambar pertama: potongan Activities | Deretan hari/tanggal; tanggal terpilih diberi penekanan | Bukan keputusan menyalin ukuran, font, atau warna persis |
| Gambar kedua: goals/habits tracking | Tampilan bersih, kartu bersudut membulat, pengelompokan aktivitas dan daftar daily | Konten contoh dan ilustrasi bukan fitur yang otomatis harus dibangun |
| Gambar ketiga: Nova companion | Karakter besar sebagai fokus, ruang lega, lingkaran dekoratif dan informasi pendamping | Karakter diganti api milik produk; tidak menyiratkan kebutuhan chatbot |
| https://alfathaannn.id/#companion | Studi interaksi companion, status karakter dan presentasi animasi | Referensi perilaku, bukan ketergantungan layanan atau penyalinan aset/kode |

### 16.2 Hasil peninjauan website pada 10 Desember 2026

- Bagian Companion berhasil dibuka melalui browser; akses lewat alat pembaca halaman teks tidak berhasil.
- Kontrol yang terlihat menyediakan Nexus, Nova, dan Ignis (Flame Sentinel). Nova dipilih untuk dibandingkan dengan screenshot pengguna.
- Nova ditampilkan sebagai karakter putih bermata di dalam lingkaran dengan penanda arah, cahaya latar, teks status mengambang, dan informasi pendamping di samping.
- Halaman menampilkan petunjuk "drag to rotate" dan "click to chat", serta label GLSL shaders/FPS. Label tersebut merupakan informasi yang ditampilkan website, bukan hasil audit implementasi.
- Tampilan situs saat peninjauan memakai tema gelap, sedangkan screenshot pengguna berlatar terang. Tema final produk belum diputuskan.
- Sesi browser peninjauan menampilkan FPS rendah. Detail kelancaran, rotasi saat drag, respons kursor, dan perubahan ekspresi belum dapat diverifikasi secara andal; perlu uji gerak lanjutan saat desain animasi. Jangan menyebut interaksi tersebut telah lolos uji.
- Tidak ada kebutuhan menggunakan pilihan karakter, AI chat, audio, atau seluruh ornamen teknis referensi dalam StravaRun.

### 16.3 Konsep beranda yang diusulkan

1. Tanggal hari ini dan pemilih tanggal cepat.
2. Area utama berisi karakter api besar, status hari ini, dan jumlah streak dengan keterangan yang jelas.
3. Pada desktop, ringkasan dan aksi harian dapat diletakkan di sisi karakter; pada HP ditumpuk agar karakter serta daftar tetap mudah digunakan.
4. Daftar daily pada tanggal terpilih beserta aksi penyelesaian.
5. Daftar aktivitas aktual dan sesi latihan terjadwal pada tanggal tersebut.
6. Akses tambah aktivitas, unggah screenshot, dan perkembangan latihan.

Susunan ini merupakan arah awal, bukan layout yang sudah disetujui atau dibuat. Deretan tanggal mengadopsi kejelasan referensi habit tracker; area utama mengadopsi fokus karakter dari referensi Nova.

### 16.4 Perilaku animasi api yang diusulkan

| Keadaan | Arah visual dan gerak |
| --- | --- |
| Belum aktif hari ini | Siluet api netral/grayscale; tanpa cahaya merah; gerak sangat tenang atau statis |
| Penyelesaian pertama hari ini | Transisi warna dari netral ke merah, muncul cahaya lembut dan perayaan singkat |
| Sudah aktif | Api merah dengan gerak nyala berulang yang halus; tidak menutupi tombol atau daftar |
| Penyelesaian tambahan | Umpan balik singkat pada item; tidak menambah hari streak atau mengulang perayaan besar |
| Penyelesaian terakhir dibatalkan | Transisi kembali netral setelah data berhasil diperbarui |
| Pengurangan gerak / animasi gagal | Ikon api statis dengan status warna dan teks yang sama |

- Warna merah ketika aktif dan netral ketika belum aktif adalah kebutuhan pengguna. Bentuk lidah api, mata/ekspresi, glow, partikel, tempo gerak, dan respons drag masih usulan desain.
- Interaksi sentuh dapat menampilkan ringkasan status; drag/rotasi bersifat opsional dan tidak boleh menjadi satu-satunya cara mengakses informasi.
- Karakter tidak harus memakai 3D/WebGL. Pilihan SVG/CSS, canvas, animasi vektor, atau shader ditentukan setelah prototipe serta evaluasi performa.
- Animasi tidak menjadi sumber kebenaran status. Warna berubah mengikuti penyimpanan yang berhasil; kegagalan simpan tidak boleh menampilkan pencapaian palsu.
- Hindari pemutaran perayaan yang sama setiap refresh. Animasi berulang dijeda ketika halaman tidak aktif dan disederhanakan pada perangkat terbatas.
- Tidak ada audio otomatis atau kilatan cepat. Teks status tetap dapat dibaca pembaca layar dan kontrol tetap dapat dipakai dengan keyboard.
- Buat aset api orisinal. Materi referensi dipakai untuk mempelajari arah tampilan dan interaksi saja.

## 17. Riwayat revisi

| Versi | Tanggal | Perubahan |
| --- | --- | --- |
| 1.0 | 10 Desember 2026 | PRD awal master aktivitas, pencatatan lari/gym, screenshot, target dan pemilihan program |
| 1.1 | 10 Desember 2026 | Aktivitas multiolahraga per tanggal, daily buatan pengguna, api harian, usulan streak, serta arah visual dan studi companion |

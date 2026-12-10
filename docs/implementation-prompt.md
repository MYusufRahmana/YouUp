# Prompt implementasi YouUp

Lanjutkan implementasi YouUp pada folder proyek ini berdasarkan PRD.md, DESIGN.md, docs/architecture.md, docs/data-model.md, docs/implementation-plan.md dan AGENTS.md. Baca juga docs/implementation-status.md agar tidak mengulang pekerjaan yang sudah selesai.

## Arahan pemilik terbaru
- Nama produk YouUp; StravaRun hanya nama folder.
- Gunakan Next.js + TypeScript + Supabase sesuai rancangan yang telah ditinjau.
- Supabase harus dimulai kosong: tidak ada seed otomatis akun, olahraga, aktivitas, daily, target, event, program atau template contoh.
- Email pemilik ada dalam konfigurasi server lokal OWNER_EMAIL. Jangan mencetak konfigurasi atau kunci rahasia ke log.
- Profil hanya dibuat setelah pemilik terverifikasi masuk. Tidak ada registrasi publik.
- Tetap mobile-first mengikuti DESIGN.md dan prototipe.html; jangan deploy prototipe sebagai produk.
- Data dan sesi latihan didahulukan; animasi final mengikuti setelah fondasi berfungsi.

## Koreksi wajib dari review
1. Sinkronisasi offline tidak boleh menimpa perubahan lokal yang belum terkirim. Gunakan compare-and-swap versi; simpan konflik lokal sampai diselesaikan. Cegah sesi yang sudah disimpan/dibuang muncul kembali akibat antrean lama.
2. Gunakan operasi daily yang menyatakan kondisi akhir selesai/belum selesai, bukan toggle. Sertakan operation ID serta urutan/versi agar retry dan respons terlambat tidak membalik status terbaru.
3. Semua penulisan melalui antarmuka database yang dibatasi. Cabut hak penulisan langsung klien; RPC memvalidasi pemilik, data, dan kepemilikan seluruh foreign key. Jangan mengandalkan pemeriksaan UI saja.
4. Jalankan migrasi sesuai dependensi tabel. Tambahkan foreign key program dan lampiran hanya setelah tabel rujukan tersedia.
5. Unggah gambar langsung ke bucket privat dengan izin singkat. Endpoint pembaca menerima attachment ID, memeriksa kepemilikan, magic bytes dan ukuran; jangan mengirim file 10 MB melalui endpoint fungsi berkapasitas lebih kecil.
6. Cadangkan database dan file Storage. Salinan dalam proyek yang sama bukan cadangan independen. Uji pemulihan tanpa menyentuh produksi.
7. Jangan menerapkan aturan generator long run yang bertentangan seperti maksimum 10% sekaligus minimum kenaikan 1 km; tentukan aturan yang konsisten sebelum implementasi generator.

## Cara bekerja
Periksa kondisi kode dan tes terlebih dahulu. Pilih tahap berikutnya yang belum selesai dan tuntaskan sebagai alur yang dapat dicoba. Pertahankan prototipe dan dokumentasi historis. Jangan membuat data palsu agar halaman terlihat penuh; buat empty state yang berguna.

Tidak perlu menunggu layanan cloud untuk menulis kode, migrasi atau menguji SQL secara lokal. Tetapi jangan menyatakan login atau sinkronisasi cloud telah terverifikasi tanpa menjalankannya di proyek sebenarnya.

Jangan menginisialisasi ulang repositori, menimpa .env.local, reset database remote, membuat layanan berbayar, atau deploy publik secara otomatis.

Sebelum menyelesaikan tahap, jalankan lint, typecheck, tes domain/database, build dan E2E yang relevan. Perbarui implementation-status.md dengan perubahan, hasil pengujian, batasan, dan langkah berikutnya.

Tahap berikut setelah fondasi adalah master aktivitas nyata, lalu daily/streak dan sesi latihan. Belum perlu implementasi semua modul sekaligus.

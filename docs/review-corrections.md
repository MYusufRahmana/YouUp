# Koreksi review dan arahan implementasi
Tanggal: 10 Desember 2026. Status: keputusan implementasi awal atas instruksi pemilik untuk mulai membangun dengan Supabase kosong.

## Prioritas dokumen
Arahan terbaru pemilik: database dimulai kosong. Tidak ada seed otomatis pengguna, olahraga, aktivitas, daily, target, program, template atau event. Mode demo/reset demo hanya relevan untuk prototipe historis, tidak dipindahkan ke aplikasi. Fixture tes berada pada database uji terisolasi.

YouUp adalah nama produk. Next.js + TypeScript + Supabase dipakai untuk fondasi sesuai rancangan yang pemilik minta mulai dikerjakan. Hosting belum diaktifkan. Tidak ada langganan, pembuatan proyek cloud atau migrasi remote yang dilakukan.

## 1. Sinkron sesi tanpa kehilangan data
Operasi mutasi membawa operation_id tetap dan expected_version. Server memperbarui dengan compare-and-swap di transaksi. ID sesi yang sama bukan jaminan bahwa dua payload berurutan aman.

Saat konflik, pertahankan snapshot lokal dan server secara terpisah; jangan mengganti data lokal yang belum terkirim. Pengguna dapat meninjau konflik. Penyimpanan/buang final perlu catatan penyelesaian/tombstone, agar upsert antrean lama tidak membuat sesi kembali. Satu sesi aktif secara global hanya dapat dipastikan ketika server dapat dijangkau; dua perangkat offline harus direkonsiliasi dengan mempertahankan kedua catatan.

Pengujian sebelum T4 selesai: dua perangkat mengubah set yang sama, respons hilang setelah commit, offline berkepanjangan, serta antrean lama setelah sesi ditutup.

## 2. Daily idempoten
Gunakan set_daily_completion(daily_id, on_date, completed, operation_id, expected_version), bukan toggle. Simpan versi entity/tombstone ketika completed=false; jangan kehilangan urutan hanya karena baris penyelesaian dihapus.

Skema daily_completions pada rancangan harus mendapat is_completed, version dan aturan completed_at nullable. Hanya is_completed=true masuk view hari aktif. Tabel operation receipts atau mekanisme setara mencegah replay; konflik urutan tidak boleh membalik keadaan lebih baru. Definisi jadwal daily perlu versi/tanggal efektif supaya edit jadwal tidak menulis ulang riwayat.

## 3. Batas akses dan transaksi
Aplikasi memakai publishable key dengan sesi pengguna; tidak membutuhkan service-role key di browser atau untuk fondasi server. RLS membatasi baca, hak tulis langsung ke tabel dicabut.

RPC yang perlu menulis menggunakan security definer dengan search_path kosong, grant EXECUTE terbatas, pemeriksaan pemilik terverifikasi dan kepemilikan setiap objek/foreign key. Fungsi ini harus sempit, tanpa SQL dinamis yang tidak perlu. Jangan mengandalkan user_metadata yang dapat diedit untuk menentukan pemilik.

Migrasi fondasi sudah menerapkan pola ini pada owner_access dan ensure_profile; pola yang sama wajib ditinjau pada RPC tahap berikutnya.

## 4. Migrasi berdasarkan dependensi
T1 hanya profiles/sports dan konfigurasi akses. T2 membuat activities dan detail gym/lari.
Kolom planned_session_id dan attachment_id boleh ditambahkan nullable tanpa foreign key lebih dahulu, atau ditunda; constraint ke tabel masa depan baru ditambahkan pada T5/T7 setelah tabel rujukan ada.
T4 mengikuti aturan yang sama untuk tautan sesi program. Urutan skema lengkap di data-model bukan instruksi untuk merujuk tabel yang belum dibuat.

## 5. Unggah gambar
Izin unggah singkat hanya untuk objek privat milik pengguna, dengan batas ukuran. Browser mengunggah langsung ke Storage; endpoint pembacaan menerima ID lampiran kecil. Server memeriksa akses, ukuran dan magic bytes dengan membaca objek tersebut sebelum mengirim ke penyedia ekstraksi. Kegagalan tidak memublikasikan objek.

Jangan mengandalkan request 10 MB melalui fungsi Vercel default. Tidak ada upload/AI dalam implementasi fondasi.

## 6. Cadangan
Ekspor metadata JSON tidak mencadangkan byte gambar. Rencana rilis harus memuat backup database serta Storage, manifest/checksum dan uji pemulihan hubungan data dan file. Salinan pada bucket proyek yang sama hanyalah salinan versi, bukan cadangan independen. Pilih tujuan terpisah dan retensi sebelum rilis; jangan menganggap backup terkelola tersedia gratis.

## 7. Program latihan
Aturan maksimum kenaikan 10% dan minimum kenaikan 1 km bertentangan untuk jarak pendek. Generator belum diimplementasikan; aturan ini harus disusun konsisten sebelum diaktifkan. Rasio jarak terjauh terhadap jarak event merupakan cakupan jarak latihan, bukan persentase kesiapan fisik.

## 8. Status tahap dan layanan
T0 lokal: repositori sendiri, panduan, dan arah implementasi.
T1: fondasi kode, skema, shell dan pengujian lokal. Penerimaan T1 untuk login melalui email sungguhan/HP cloud masih menunggu konfigurasi Supabase.
Tidak ada data cloud yang dihapus atau direset. Lihat implementation-status.md untuk bukti pemeriksaan yang benar-benar telah dijalankan.

# YouUp
Website latihan pribadi dengan antarmuka mobile. Implementasi awal berada di `app/`; `prototipe.html` tetap menjadi acuan, bukan aplikasi produksi.

## Menjalankan
```powershell
cd D:\Laragon\laragon\www\StravaRun\app
npm install
npm run dev
```
Buka http://localhost:3000. Tanpa konfigurasi Supabase, aplikasi menampilkan halaman pengaturan; tidak ada bypass login atau data demo.

## Yang sudah diimplementasikan
- Next.js + React + TypeScript, token visual mobile dan kerangka lima halaman privat.
- Login email magic link untuk satu pemilik, callback, pemeriksaan pengguna terverifikasi, logout.
- Migrasi awal profil dan jenis olahraga, RLS dan pembatasan penulisan langsung.
- T2 Master Aktivitas: tambah/lihat/ubah/hapus aktivitas lari, gym, renang, padel, lainnya; filter dan ringkasan (lihat docs/implementation-status.md).
- Domain tanggal Jakarta, parsing waktu/angka, pace, target 10K, dan streak beserta pengujian.
- Tes SQL dengan database PostgreSQL in-memory yang terpisah dari Supabase.
- Workflow pemeriksaan otomatis.

## Kondisi awal
Migrasi tidak mengisi satu pun baris data. Seed dinonaktifkan. Bahkan tabel jenis olahraga masih kosong. Satu profil dibuat idempoten setelah pemilik berhasil masuk. Pendaftaran akun pemilik dan allowlist adalah konfigurasi akses, bukan data latihan.

Pencatatan aktivitas, daily, sesi gym, generator program, unggah screenshot, PWA dan karakter animasi belum diimplementasikan. Halaman privat saat ini adalah kerangka dengan penjelasan status, bukan fitur palsu.

Panduan: [Pengaturan Supabase](docs/setup-supabase.md), [prompt implementasi](docs/implementation-prompt.md), [catatan pelaksanaan](docs/implementation-status.md).

# Pengaturan Supabase kosong
Status: skema lokal telah disiapkan; belum diterapkan ke proyek cloud mana pun.

## 1. Siapkan proyek terpisah
Buat proyek Supabase kosong milik Anda. Jangan memakai database yang berisi data lain. Tidak perlu Docker untuk opsi cloud. Jangan bagikan password database, secret/service-role key, atau kunci AI di chat.

## 2. Terapkan migrasi skema
Jalankan berurutan isi `app/supabase/migrations/202612100001_foundation.sql`, `202612100002_activities.sql`, `202612110001_profile_settings.sql` (fungsi `update_profile_settings` untuk menyimpan nama, ukuran api, dan animasi; tidak membuat baris), `202612110002_programs_events.sql`, lalu `202612110003_dailies.sql` (tabel `dailies`, `daily_completions`; RPC `save_daily`, `set_daily_archived`, `set_daily_completion`, `list_dailies`; pemilik saja, tanpa data contoh) (tabel `events`, `programs`, `program_sessions` dan RPC `save_event`, `delete_event`, `save_program`, `set_program_schedule`, `delete_program`, `list_plans`; pemilik saja, tanpa data contoh) melalui SQL Editor proyek yang benar, atau Supabase CLI yang terhubung ke proyek tersebut.

Migrasi ini hanya membuat struktur, fungsi dan kebijakan akses. Tidak menghapus data, tidak membuat akun, dan tidak mengisi baris demo maupun jenis olahraga. Jangan jalankan reset database untuk pemasangan di cloud.

Verifikasi bahwa `profiles`, `sports`, `private.owner_allowlist`, `activities`, `run_details`, `exercise_catalog`, `gym_exercises`, `gym_sets`, `change_log`, dan `private.activity_requests` memiliki nol baris sesudah migrasi. Jenis olahraga baru muncul saat pemilik menyimpan aktivitas jenis itu. Tabel daily/program dibuat pada tahapan berikutnya.

## 3. Konfigurasi akun pemilik
- Di Authentication, matikan pendaftaran pengguna baru/public signup. Email provider tetap aktif.
- Tambahkan satu akun pemilik melalui administrasi Authentication, sesuai email pemilik yang telah Anda tentukan. Akun harus telah memverifikasi emailnya. Login aplikasi memakai `shouldCreateUser: false`; tidak ada pendaftaran otomatis.
- Melalui SQL Editor, masukkan email pemilik sebenarnya (huruf kecil) ke allowlist privat:
```sql
insert into private.owner_allowlist(email)
values ('GANTI_DENGAN_EMAIL_PEMILIK')
on conflict (email) do nothing;
```
Baris konfigurasi akses ini merupakan satu-satunya data administrasi yang diperlukan. Jangan menambah akun contoh atau data latihan.

## 4. URL dan template email
Site URL untuk pengembangan: `http://localhost:3000`.
Tambahkan redirect URL `http://localhost:3000/auth/confirm`. Saat deploy, tambahkan URL HTTPS yang tepat dan ubah APP_URL.

Pada template Magic Link, gunakan:
```html
<a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=email">Masuk ke YouUp</a>
```
Aplikasi hanya memverifikasi token email dan selalu mengarahkan ke root APP_URL. Parameter redirect dari pengguna tidak dipercaya.

Pengiriman email default Supabase mempunyai pembatasan. Konfigurasi SMTP sendiri bila diperlukan; belum ada email sungguhan yang dikirim selama implementasi lokal.

## 5. Isi konfigurasi aplikasi
File `app/.env.local` sudah menampung email pemilik secara lokal dan diabaikan Git. Isi:
```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=KUNCI_PUBLISHABLE_PROYEK
OWNER_EMAIL=email-pemilik-yang-sama
APP_URL=http://localhost:3000
```
Kunci publishable memang diperuntukkan bagi klien. Tidak perlu service-role key. Jangan menaruh secret key pada variabel NEXT_PUBLIC.

Jalankan ulang `npm run dev`. Minta tautan masuk ke email pemilik, klik tautannya, dan pastikan satu profil dibuat setelah verifikasi berhasil. Tidak ada aktivitas, daily, target atau program yang dibuat otomatis.

## 6. Pemeriksaan proyek cloud sebelum digunakan
- Email di luar pemilik tidak bisa masuk atau membaca data.
- Akun Auth lain, jika ada, tidak bisa membaca profil atau menjalankan ensure_profile.
- Pengguna terverifikasi tetap tidak bisa menulis langsung ke tabel.
- Tautan kedaluwarsa dan token palsu tidak membuka halaman privat.
- Uji login nyata dari HP melalui URL HTTPS yang dikonfigurasi. Localhost di PC bukan alamat PC di HP.
- Verifikasi di dashboard Storage/Auth tersendiri; tes lokal bukan bukti konfigurasi layanan cloud sudah benar.

Belum ada deployment, migrasi remote, langganan berbayar atau koneksi ke akun pihak ketiga yang dijalankan oleh implementasi ini.

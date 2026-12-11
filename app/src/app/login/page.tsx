import Link from "next/link";
import { getConfig } from "@/lib/config";
import { Icon } from "@/components/icon";
import { LoginForm } from "./login-form";
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const configured = !!getConfig();
  const { error } = await searchParams;
  return <div className="app-frame"><main id="main" className="setup-page login-page"><header className="wordmark"><Icon name="flame" size={24}/>YouUp<span>Ruang latihan pribadi</span></header><div className="login-mark"><Icon name="lock" size={30}/></div><h1>Kembali ke<br/>ritme Anda.</h1><p className="lead">Satu ruang untuk latihan, kebiasaan, dan perjalanan menuju target Anda.</p>{!configured && <p className="notice">Koneksi Supabase belum disiapkan. <Link href="/setup">Lihat pengaturan</Link>.</p>}{error && <p className="notice" role="alert">{error === "database" ? "Login berhasil, tetapi database menolak akses. Pastikan email pemilik sudah dimasukkan ke private.owner_allowlist (huruf kecil, sama persis dengan OWNER_EMAIL)." : error === "access" ? "Akun ini bukan email pemilik atau emailnya belum terverifikasi." : "Tautan tidak valid atau sudah kedaluwarsa. Minta tautan baru dan buka di browser yang sama dengan tempat Anda memintanya."} <span className="hint">(kode: {error})</span></p>}<section className="card setup-card"><LoginForm configured={configured}/></section><p className="footnote"><Icon name="lock" size={14}/>Hanya pemilik yang dapat mengakses data latihan.</p></main></div>;
}

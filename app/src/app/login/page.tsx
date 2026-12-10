import Link from "next/link";
import { getConfig } from "@/lib/config";
import { Icon } from "@/components/icon";
import { LoginForm } from "./login-form";
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const configured = !!getConfig();
  const { error } = await searchParams;
  return <main id="main" className="setup-page login-page"><header className="wordmark"><Icon name="flame"/>YouUp<span>Ruang latihan pribadi</span></header><div className="login-mark"><Icon name="lock" size={30}/></div><h1>Kembali ke<br/>ritme Anda.</h1><p className="lead">Satu ruang untuk latihan, kebiasaan, dan perjalanan menuju target Anda.</p>{!configured && <p className="notice">Koneksi Supabase belum disiapkan. <Link href="/setup">Lihat pengaturan</Link>.</p>}{error && <p className="notice" role="alert">{error === "database" ? "Akses database belum siap. Periksa migrasi dan email pemilik di panduan pengaturan." : "Tautan tidak valid, sudah kedaluwarsa, atau akun tidak diizinkan. Minta tautan baru."}</p>}<section className="card setup-card"><LoginForm configured={configured}/></section><p className="footnote"><Icon name="lock" size={14}/>Hanya pemilik yang dapat mengakses data latihan.</p></main>;
}

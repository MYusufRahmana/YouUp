import { requireOwner } from "@/lib/auth";
import { signOut } from "@/app/login/actions";
import { EmptyState } from "@/components/empty-state";
export default async function ProfilePage() {
  const { user } = await requireOwner();
  return <><header className="page-heading"><h1>Profil</h1><p>Ruang ini hanya milik Anda.</p></header><section className="card setup-card"><h2>Akun pribadi</h2><p className="email-text">{user.email}</p><form action={signOut}><button className="button secondary">Keluar dari akun</button></form></section><EmptyState icon="profile" title="Progres dimulai dari data Anda">Belum ada angka atau pencapaian contoh. Ringkasan akan tersedia setelah pencatatan latihan dibangun.</EmptyState></>;
}

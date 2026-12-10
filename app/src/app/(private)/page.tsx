import { dateInZone, formatDate } from "@/domain/dates";
import { Icon } from "@/components/icon";
import { EmptyState } from "@/components/empty-state";
export default function HomePage() {
  return <><header className="page-heading"><span className="brand-small">YouUp</span><h1>Hari Ini</h1><p>{formatDate(dateInZone())}</p></header><section className="flame-placeholder card"><div className="flame-orbit" aria-hidden="true"><Icon name="flame" size={96}/></div><h2>Perjalanan Anda dimulai di sini.</h2><p>Status api harian akan tersedia pada tahap berikutnya. Catat dan kelola aktivitas di tab Aktivitas. Tidak ada data contoh yang dimasukkan ke akun Anda.</p></section><EmptyState icon="check" title="Daily Anda">Daily belum dibuat. Pencatatan kebiasaan akan tersedia pada tahap berikutnya.</EmptyState></>;
}

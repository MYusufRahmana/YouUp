import { Icon } from "@/components/icon";

/* Struktur ProgramTab prototipe saat belum ada program (pc-empty). Modul program belum dibangun,
   jadi tombol "Program saya", "Buat dari target", dan template tidak ditampilkan (bukan tombol palsu). */
export default function ProgramPage() {
  return (
    <section className="pad">
      <header className="ph"><h1>Program</h1></header>
      <div style={{ height: 14 }} />
      <div className="card pc-empty">
        <span className="pc-ic"><Icon name="target" size={26} /></span>
        <h2>Punya target lari?</h2>
        <p>Belum ada program aktif. Tidak ada program yang dibuat atau diaktifkan otomatis.</p>
      </div>
    </section>
  );
}

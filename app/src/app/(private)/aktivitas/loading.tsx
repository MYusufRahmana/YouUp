export default function Loading() {
  return (
    <section className="pad" aria-busy="true">
      <header className="ph"><h1>Aktivitas</h1></header>
      <div className="card astats" aria-hidden="true">
        <div><b>—</b><span>aktivitas</span></div><div><b>—</b><span>km lari</span></div><div><b>—</b><span>menit</span></div>
      </div>
      <p className="boot" role="status">Memuat aktivitas…</p>
    </section>
  );
}

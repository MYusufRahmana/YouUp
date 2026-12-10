export default function Loading() {
  return (
    <div aria-busy="true" aria-live="polite">
      <header className="page-heading"><h1>Aktivitas</h1><p>Memuat aktivitas…</p></header>
      <div className="act-summary card skeleton" />
      <div className="act-skeleton-row card skeleton" />
      <div className="act-skeleton-row card skeleton" />
    </div>
  );
}

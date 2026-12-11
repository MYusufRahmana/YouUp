import { NAV_ITEMS, tabIndexOf } from "./nav-items";

/* Kerangka halaman tab: tampil seketika saat tab diketuk (sebelum data server tiba) dan sebagai loading.tsx.
   Tidak memuat data apa pun dan tidak menyimpan state. */
const BLOCKS: Record<string, number[]> = { "/": [210, 120, 92], "/aktivitas": [76, 44, 64, 64, 64], "/program": [150, 96, 96], "/profil": [72, 120, 140] };
export function TabSkeleton({ href }: { href: string }) {
  const [h, label] = NAV_ITEMS[tabIndexOf(href)];
  return (
    <section className="pad" aria-busy="true" data-skeleton={h}>
      <header className="ph"><h1>{label}</h1></header>
      <p className="sr-only" role="status">Memuat {label}…</p>
      <div className="sk-list" aria-hidden="true">{BLOCKS[h].map((px, i) => <div key={i} className="sk" style={{ height: px }} />)}</div>
    </section>
  );
}

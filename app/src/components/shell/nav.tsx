"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Icon, type IconName } from "@/components/icon";

/* Navigasi bawah dipindahkan dari prototipe.html (Nav): indikator lingkaran berpindah dengan pegas,
   permukaan bar = gabungan dua cekungan (indikator dan tombol Mulai), tombol Mulai tetap di tengah.
   Tab dipetakan ke rute; layout tidak di-mount ulang sehingga gerak pegas tetap berjalan. */
export const NAV_ITEMS: [string, string, IconName][] = [["/", "Hari Ini", "flame"], ["/aktivitas", "Aktivitas", "list"], ["/program", "Program", "cal"], ["/profil", "Profil", "user"]];
const NAV_R = 28, NAV_CY = -4, NOTCH_A = 35, NOTCH_W = 56, NOTCH_AX = Math.sqrt(NOTCH_A * NOTCH_A - (10 - NAV_CY) ** 2);
const notchDepth = (dx: number) => { dx = Math.abs(dx); if (dx >= NOTCH_W) return 0; if (dx <= NOTCH_AX) return NAV_CY + Math.sqrt(NOTCH_A * NOTCH_A - dx * dx); return 10 * Math.pow(1 - (dx - NOTCH_AX) / (NOTCH_W - NOTCH_AX), 2.2); };
const edgeD = (a: number, c: number, W: number) => { let d = ""; for (let x = -2; x <= W + 2; x += 1.5) { d += (d ? "L" : "M") + x.toFixed(1) + " " + Math.max(notchDepth(x - a), notchDepth(x - c)).toFixed(2); } return d; };

export const tabIndexOf = (path: string) => {
  const i = NAV_ITEMS.findIndex(([href]) => href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));
  return Math.max(0, i);
};

type Ctl = { go: (snap: boolean) => void; dispose: () => void };

export function Nav({ onStart }: { onStart: () => void }) {
  const path = usePathname();
  const router = useRouter();
  const [pending, setPending] = useState<{ idx: number; from: string } | null>(null);
  if (pending && pending.from !== path) setPending(null);
  // Indikator bergerak saat diketuk, tidak menunggu halaman berikutnya selesai dimuat.
  const idx = pending && pending.from === path ? pending.idx : tabIndexOf(path);
  const idxRef = useRef(idx);
  const navRef = useRef<HTMLElement>(null), btns = useRef<(HTMLButtonElement | null)[]>([]), startRef = useRef<HTMLButtonElement>(null);
  const circ = useRef<HTMLDivElement>(null), surf = useRef<SVGPathElement>(null), edge = useRef<SVGPathElement>(null), svg = useRef<SVGSVGElement>(null);
  const ctl = useRef<Ctl | null>(null);

  useLayoutEffect(() => { idxRef.current = idx; });
  useLayoutEffect(() => {
    const s = { x: null as number | null, v: 0, lift: 0, lv: 0, target: 0, centers: [] as number[], c: 0, W: 0, H: 0, raf: 0, last: 0, kicked: true };
    const reduce = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const paint = () => {
      if (s.x == null || !surf.current || !edge.current || !circ.current) return;
      const d = edgeD(s.x, s.c, s.W);
      surf.current.setAttribute("d", d + `L${s.W + 2} ${s.H + 2}L-2 ${s.H + 2}Z`); edge.current.setAttribute("d", d);
      circ.current.style.transform = `translate3d(${(s.x - NAV_R).toFixed(2)}px,${s.lift.toFixed(2)}px,0)`;
    };
    const step = (now: number) => {
      const dt = s.last ? Math.min(0.032, (now - s.last) / 1000) : 0.016; s.last = now;
      s.v += ((s.target - s.x!) * 170 - s.v * 24) * dt; s.x! += s.v * dt;
      const far = Math.abs(s.target - s.x!);
      if (!s.kicked && far < 6) { s.kicked = true; s.lv -= 75; }
      const sink = Math.min(1, far / 40) * 5 + Math.max(0, 1 - Math.abs(s.x! - s.c) / 70) * 18; s.lv += ((sink - s.lift) * 260 - s.lv * 13) * dt; s.lift += s.lv * dt;
      paint();
      if (far < 0.3 && Math.abs(s.v) < 4 && Math.abs(s.lift) < 0.15 && Math.abs(s.lv) < 3) { s.x = s.target; s.v = 0; s.lift = 0; s.lv = 0; paint(); s.raf = 0; s.last = 0; return; }
      s.raf = requestAnimationFrame(step);
    };
    const go = (snap: boolean) => {
      const t = s.centers[idxRef.current]; if (t == null) return; s.target = t;
      if (snap || s.x == null || reduce()) { cancelAnimationFrame(s.raf); s.raf = 0; s.last = 0; s.x = t; s.v = 0; s.lift = 0; s.lv = 0; s.kicked = true; paint(); return; }
      s.kicked = false; if (!s.raf) s.raf = requestAnimationFrame(step);
    };
    const measure = () => {
      const n = navRef.current; if (!n || !startRef.current || !svg.current) return;
      const r = n.getBoundingClientRect(); const ctr = (b: Element) => { const q = b.getBoundingClientRect(); return q.left - r.left + q.width / 2; };
      s.W = r.width; s.H = r.height; s.centers = btns.current.map(b => (b ? ctr(b) : 0)); s.c = ctr(startRef.current);
      svg.current.setAttribute("viewBox", `0 0 ${s.W} ${s.H}`);
      const moving = !!s.raf; s.target = s.centers[idxRef.current]; if (!moving) s.x = s.target; paint();
    };
    measure();
    let ro: ResizeObserver | undefined;
    if (window.ResizeObserver) { ro = new ResizeObserver(measure); ro.observe(navRef.current!); }
    window.addEventListener("resize", measure);
    ctl.current = { go, dispose: () => { ro?.disconnect(); window.removeEventListener("resize", measure); cancelAnimationFrame(s.raf); } };
    return () => ctl.current?.dispose();
  }, []);
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } ctl.current?.go(false); }, [idx]);
  useEffect(() => { NAV_ITEMS.forEach(([href]) => router.prefetch(href)); }, [router]);

  const setTab = (n: number) => {
    const href = NAV_ITEMS[n][0];
    if (n === idx && path === href) { window.scrollTo(0, 0); return; }
    setPending({ idx: n, from: path });
    router.push(href);
  };
  const cur = NAV_ITEMS[idx];
  const item = (n: number) => {
    const [href, l, i] = NAV_ITEMS[n];
    return (
      <button type="button" key={href} ref={el => { btns.current[n] = el; }} aria-label={l} aria-current={idx === n ? "page" : undefined} onClick={() => setTab(n)}>
        <span className="ni"><Icon name={i} size={22} /></span><span className="nl">{l}</span>
      </button>
    );
  };
  return (
    <nav className="nav" ref={navRef} aria-label="Navigasi utama">
      <svg className="nav-bg" ref={svg} preserveAspectRatio="none" aria-hidden="true"><path className="surf" ref={surf} /><path className="edge" ref={edge} /></svg>
      <div className="nav-ind" ref={circ} aria-hidden="true"><span className="ind-ic" key={cur[0]}><Icon name={cur[2]} size={24} /></span></div>
      <div className="nav-items">{item(0)}{item(1)}
        <button type="button" className="nav-start" ref={startRef} aria-label="Mulai latihan" onClick={onStart}>
          <span className="start-c"><Icon name="play" size={24} /></span><span className="nl">Mulai</span>
        </button>
        {item(2)}{item(3)}
      </div>
    </nav>
  );
}

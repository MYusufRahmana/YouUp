"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Icon } from "@/components/icon";
import { Field, Sheet, Toast, type ToastSpec } from "@/components/ui/overlays";
import { Playground } from "@/components/flame/companion";
import { ActivityForm } from "@/components/activities/activity-form";
import { SPORT_ICON } from "@/components/activities/sport-icon";
import type { Activity, SportId } from "@/domain/activity";
import { saveSettingsAction } from "@/app/(private)/settings-actions";
import { signOut } from "@/app/login/actions";
import { Nav } from "./nav";
import { tabIndexOf } from "./nav-items";
import { TabSkeleton } from "./tab-skeleton";

export type Settings = { name: string; scale: number; anim: boolean };
type ActOpen = { activity?: Activity | null; date?: string; sport?: SportId };
type SheetState = { k: "act"; o: ActOpen } | { k: "start" } | { k: "settings" } | { k: "play" } | null;
type Shell = {
  today: string; settings: Settings; playOpen: boolean;
  openActivity: (o?: ActOpen) => void; openSettings: () => void; say: (msg: string, kind?: "ok" | "err") => void;
  registerKnown: (items: Activity[]) => void;
};
const Ctx = createContext<Shell | null>(null);
export function useShell() { const c = useContext(Ctx); if (!c) throw new Error("useShell di luar AppShell"); return c; }
/** Daftar aktivitas yang sedang tampil, dipakai form untuk peringatan aktivitas mirip. */
export function useKnownActivities(items: Activity[]) {
  const { registerKnown } = useShell();
  useEffect(() => { registerKnown(items); }, [items, registerKnown]);
}

/* Urutan dan label dari prototipe (START_TYPES). */
const START_TYPES: [SportId, string][] = [["gym", "Gym"], ["run", "Lari"], ["swim", "Renang"], ["padel", "Padel"], ["other", "Olahraga lainnya"]];

/* Sesi langsung (timer) belum dibangun. Memilih olahraga membuka pencatatan manual yang sudah berfungsi. */
function StartSheet({ onPick, onClose }: { onPick: (s: SportId) => void; onClose: () => void }) {
  return (
    <Sheet title="Mau latihan apa hari ini?" onClose={onClose}>
      <div className="sport-grid">{START_TYPES.map(([k, l]) => (
        <button type="button" key={k} className="sport" onClick={() => onPick(k)}>
          <span className={`ti t-${k}`}><Icon name={SPORT_ICON[k]} /></span>{l}
        </button>
      ))}</div>
    </Sheet>
  );
}

function SettingsSheet({ s, onChange, onPlay, onClose, status }: { s: Settings; onChange: (p: Partial<Settings>) => void; onPlay: () => void; onClose: () => void; status: string }) {
  const nameErr = s.name.trim() ? undefined : "Isi nama, 1–24 karakter.";
  return (
    <Sheet title="Pengaturan" onClose={onClose}>
      <Field id="s-name" label="Nama pengguna" err={nameErr}><input id="s-name" className={`inp${nameErr ? " bad" : ""}`} maxLength={24} autoComplete="off" value={s.name} onChange={e => onChange({ name: e.target.value })} /></Field>
      <div className="field"><label className="lbl" htmlFor="s-size"><span>Ukuran karakter api</span><span>{Math.round(s.scale * 100)}%</span></label><input id="s-size" type="range" min="0.7" max="1.3" step="0.05" value={s.scale} onChange={e => onChange({ scale: Number(e.target.value) })} /></div>
      <div className="sw-row"><div><b>Animasi</b></div>
        <button type="button" className={`sw${s.anim ? " on" : ""}`} role="switch" aria-checked={s.anim} aria-label="Animasi" onClick={() => onChange({ anim: !s.anim })}><i /></button></div>
      <p className="note-box" style={{ marginBottom: 16 }} aria-live="polite">{status}</p>
      <button type="button" className="btn block" style={{ marginBottom: 10 }} onClick={onPlay}><Icon name="cube" size={18} />Buka playground karakter</button>
      <form action={signOut}><button className="btn danger block"><Icon name="logout" size={18} />Keluar dari akun</button></form>
    </Sheet>
  );
}

type Props = { children: React.ReactNode; today: string; settings: Settings; exerciseNames: string[] };
export function AppShell({ children, today, settings: saved, exerciseNames }: Props) {
  const router = useRouter();
  const [sheet, setSheet] = useState<SheetState>(null);
  const [toast, setToast] = useState<ToastSpec | null>(null);
  const [settings, setSettings] = useState<Settings>(saved);
  const [status, setStatus] = useState("Tersimpan di akun Anda.");
  const [known, setKnown] = useState<Activity[]>([]);
  const savedRef = useRef(saved);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const say = useCallback((msg: string, kind: "ok" | "err" = "ok") => setToast({ msg, kind, id: Date.now() }), []);
  const registerKnown = useCallback((items: Activity[]) => setKnown(items), []);
  const openActivity = useCallback((o: ActOpen = {}) => setSheet({ k: "act", o }), []);
  const openSettings = useCallback(() => setSheet({ k: "settings" }), []);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const changeSettings = (p: Partial<Settings>) => {
    const next = { ...settings, ...p };
    setSettings(next);
    if (timer.current) clearTimeout(timer.current);
    if (!next.name.trim()) { setStatus("Belum disimpan: nama masih kosong."); return; }
    setStatus("Menyimpan…");
    timer.current = setTimeout(async () => {
      const r = await saveSettingsAction({ name: next.name.trim(), scale: next.scale, anim: next.anim }).catch(() => ({ ok: false as const, message: "Belum dapat terhubung ke server. Pengaturan belum tersimpan." }));
      if (r.ok) { savedRef.current = { ...next, name: next.name.trim() }; setStatus("Tersimpan di akun Anda."); }
      else { setSettings(savedRef.current); setStatus(r.message); say(r.message, "err"); }
    }, 500);
  };

  /* Navigasi tab. Tujuan yang sedang dimuat (nav) dibedakan dari halaman aktif (pathname):
     indikator dan kerangka tujuan tampil seketika, aria-current dan konten asli tetap milik halaman aktif
     sampai rute baru benar-benar ter-commit. Ketukan cepat: navigasi terakhir yang menang (router Next
     membatalkan yang lama), dan kerangka selalu mengikuti tujuan terakhir. */
  const path = usePathname();
  const [nav, setNav] = useState<{ target: string; y: number } | null>(null);
  const [navPending, startNav] = useTransition();
  const [wasPending, setWasPending] = useState(false);
  const [restoreY, setRestoreY] = useState<{ y: number } | null>(null);
  if (nav && tabIndexOf(path) === tabIndexOf(nav.target)) setNav(null);
  if (navPending !== wasPending) {
    setWasPending(navPending);
    // Transisi selesai tanpa tiba di tujuan = gagal/dibatalkan: kembalikan indikator dan konten ke halaman aktif.
    if (!navPending && nav && tabIndexOf(path) !== tabIndexOf(nav.target)) {
      setNav(null); setRestoreY({ y: nav.y });
      setToast({ msg: "Halaman belum dapat dibuka. Coba lagi.", kind: "err", id: (toast?.id ?? 0) + 1 });
    }
  }
  useEffect(() => { if (restoreY) window.scrollTo(0, restoreY.y); }, [restoreY]);
  useEffect(() => {
    if (!nav) return;
    const t = setTimeout(() => say("Koneksi lambat, halaman masih dimuat…"), 8000);
    return () => clearTimeout(t);
  }, [nav, say]);
  const onTab = (href: string) => {
    const same = tabIndexOf(href) === tabIndexOf(path);
    if (same && !nav) { window.scrollTo(0, 0); return; }
    if (typeof navigator !== "undefined" && navigator.onLine === false) { say("Tidak ada koneksi internet. Halaman belum dapat dibuka.", "err"); return; }
    setNav(same ? null : { target: href, y: nav?.y ?? window.scrollY });
    if (!same) window.scrollTo(0, 0);
    startNav(() => router.push(href));
  };
  const loadingTarget = nav && tabIndexOf(path) !== tabIndexOf(nav.target) ? nav.target : null;

  const close = () => setSheet(null);
  let sh: React.ReactNode = null;
  if (sheet?.k === "act") {
    const a = sheet.o.activity ?? null;
    sh = <ActivityForm key={a ? `${a.id}:${a.version}` : `new:${sheet.o.sport ?? ""}:${sheet.o.date ?? ""}`} activity={a} today={today}
      defaultDate={sheet.o.date && sheet.o.date <= today ? sheet.o.date : today} defaultSport={sheet.o.sport ?? "run"}
      known={known} exerciseNames={exerciseNames} onClose={close}
      onDone={msg => { close(); say(msg); router.refresh(); }} />;
  } else if (sheet?.k === "start") sh = <StartSheet onClose={close} onPick={sport => setSheet({ k: "act", o: { sport, date: today } })} />;
  else if (sheet?.k === "settings") sh = <SettingsSheet s={settings} onChange={changeSettings} onPlay={() => setSheet({ k: "play" })} onClose={close} status={status} />;
  else if (sheet?.k === "play") sh = <Playground anim={settings.anim} onClose={close} />;

  const value: Shell = { today, settings, playOpen: sheet?.k === "play", openActivity, openSettings, say, registerKnown };
  return (
    <Ctx.Provider value={value}>
      <div className={`app${settings.anim ? "" : " noanim"}`}>
        <main className="main" id="main">
          {/* Halaman aktif tetap ter-mount (state/input tidak hilang) dan hanya disembunyikan selama tujuan dimuat. */}
          <div style={{ display: loadingTarget ? "none" : "contents" }}>{children}</div>
          {loadingTarget ? <TabSkeleton href={loadingTarget} /> : null}
        </main>
        <Nav onStart={() => setSheet({ k: "start" })} target={loadingTarget} onTab={onTab} />
        {sh}
        {toast ? <Toast key={toast.id} t={toast} onDone={() => setToast(null)} /> : null}
      </div>
    </Ctx.Provider>
  );
}

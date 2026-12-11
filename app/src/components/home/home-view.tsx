"use client";
import { useMemo, useRef, useState } from "react";
import { Icon } from "@/components/icon";
import { Companion } from "@/components/flame/companion";
import { useKnownActivities, useShell } from "@/components/shell/app-shell";
import { ActCard } from "@/components/activities/activity-items";
import { useActivityDelete } from "@/components/activities/use-delete";
import { addDays, weekStart } from "@/domain/dates";
import { runBack, streakState } from "@/domain/streak";
import type { Activity } from "@/domain/activity";
import { sessionsOn, type Plans } from "@/domain/plans";
import { SessionItem } from "@/components/plans/program-view";
import { DAYS, MONTHS, MON_S, dnum, greeting, longDate, monthOf, shortDate, wd, yearOf } from "@/lib/date-labels";

/* Beranda dari prototipe.html (DateStrip + Home). Hari aktif dihitung dari aktivitas tersimpan (daily belum dibangun). */
function DateStrip({ sel, setSel, today, act }: { sel: string; setSel: (d: string) => void; today: string; act: ReadonlySet<string> }) {
  const ws = weekStart(sel), days = [0, 1, 2, 3, 4, 5, 6].map(i => addDays(ws, i));
  const tx = useRef<number | null>(null);
  const a = ws, b = days[6];
  const label = monthOf(a) === monthOf(b) ? `${MONTHS[monthOf(a)]} ${yearOf(a)}` : `${MON_S[monthOf(a)]} – ${MON_S[monthOf(b)]} ${yearOf(b)}`;
  return (
    <div className="strip" onTouchStart={e => { tx.current = e.touches[0].clientX; }} onTouchEnd={e => { if (tx.current == null) return; const dx = e.changedTouches[0].clientX - tx.current; tx.current = null; if (Math.abs(dx) > 50) setSel(addDays(sel, dx > 0 ? -7 : 7)); }}>
      <div className="strip-h"><button type="button" className="icon-btn sm" aria-label="Minggu sebelumnya" onClick={() => setSel(addDays(sel, -7))}><Icon name="left" /></button><span>{label}</span><button type="button" className="icon-btn sm" aria-label="Minggu berikutnya" onClick={() => setSel(addDays(sel, 7))}><Icon name="right" /></button></div>
      <div className="days">{days.map(d => (
        <button type="button" key={d} className={`day${d === sel ? " sel" : ""}${d === today ? " today" : ""}${d > today ? " fut" : ""}${act.has(d) ? " has" : ""}`} aria-pressed={d === sel} aria-label={longDate(d) + (d === today ? ", hari ini" : "") + (act.has(d) ? ", ada penyelesaian" : "")} onClick={() => setSel(d)}>
          <span className="dn">{DAYS[wd(d)]}</span><span className="dd">{dnum(d)}</span><i className="dot" />
        </button>
      ))}</div>
    </div>
  );
}

type Props = { today: string; initialSel: string; hour: number; items: Activity[]; loadFailed: boolean; plans: Plans };
export function HomeView({ today, initialSel, hour, items, loadFailed, plans }: Props) {
  const { settings, playOpen, openActivity, openSettings } = useShell();
  useKnownActivities(items);
  const del = useActivityDelete();
  const [sel, setSelRaw] = useState(initialSel);
  const [lastInitial, setLastInitial] = useState(initialSel);
  if (initialSel !== lastInitial) { setLastInitial(initialSel); setSelRaw(initialSel); }
  const setSel = (d: string) => { setSelRaw(d); window.history.replaceState(null, "", d === today ? "/" : `/?tanggal=${d}`); };
  const act = useMemo(() => new Set(items.map(a => a.activity_date).filter(d => d <= today)), [items, today]);
  const isToday = sel === today, future = sel > today, active = !loadFailed && act.has(sel);

  // Rayakan hanya saat tanggal yang sama berubah dari redup ke menyala (setelah data tersimpan dan dimuat ulang).
  const [prev, setPrev] = useState({ sel, active });
  const [cel, setCel] = useState(0);
  if (prev.sel !== sel || prev.active !== active) {
    if (prev.sel === sel && !prev.active && active && sel <= today) setCel(c => c + 1);
    setPrev({ sel, active });
  }

  const acts = items.filter(a => a.activity_date === sel);
  let title: string;
  if (loadFailed) title = "Status belum dapat dimuat";
  else if (future) title = "Tanggal mendatang";
  else if (isToday) title = active ? "Api hari ini menyala!" : "Belum ada aktivitas selesai";
  else title = active ? "Api menyala pada tanggal ini" : "Tidak ada penyelesaian";
  const cs = streakState(act, today);
  const streak = loadFailed || future ? null : isToday
    ? { n: cs.n, cls: cs.st, txt: cs.st === "wait" ? "hari beruntun, lanjutkan hari ini" : "hari beruntun" }
    : { n: runBack(act, sel), cls: active ? "on" : "none", txt: "hari beruntun" };

  return (
    <section className="pad">
      <header className="hd"><div><p className="greet">{greeting(hour)}, {settings.name.trim() || "Anda"}</p><h1 className="date">{longDate(sel)}</h1></div>
        <div className="hd-r"><button type="button" className="icon-btn" aria-label="Pengaturan" onClick={openSettings}><Icon name="sliders" /></button></div></header>
      {!isToday ? <button type="button" className="back" onClick={() => setSel(today)}><Icon name="undo" size={16} />Kembali ke hari ini</button> : null}
      <DateStrip sel={sel} setSel={setSel} today={today} act={act} />
      <div className="hero">
        {!isToday ? <span className="when">Status {shortDate(sel)}</span> : null}
        <Companion active={active} future={future} scale={settings.scale} anim={settings.anim} cel={cel} paused={playOpen} />
        <h2 className="st-title" aria-live="polite">{title}</h2>
        {streak ? <div className={`streak ${streak.cls}`}><b>{streak.n}</b><span>{streak.txt}</span></div> : null}
      </div>

      <div className="sec">
        <div className="sec-h"><h2>Daily</h2></div>
        <div className="empty">Belum ada daily untuk tanggal ini.</div>
      </div>

      <div className="sec">
        <div className="sec-h"><h2>Aktivitas<span className="count">{loadFailed ? "—" : `${acts.length} tercatat`}</span></h2>
          <button type="button" className="btn pri sm" disabled={future} onClick={() => openActivity({ date: sel })}><Icon name="plus" size={16} />Tambah aktivitas</button></div>
        {loadFailed ? <div className="empty" role="alert">Aktivitas belum dapat dimuat. Periksa koneksi lalu muat ulang.</div>
          : acts.length ? <div className="acts">{acts.map(a => <ActCard key={a.id} a={a} showType onEdit={x => openActivity({ activity: x })} onDelete={del.ask} />)}</div>
          : <div className="empty">{future ? "Aktivitas bisa dicatat setelah tanggal ini tiba." : "Belum ada aktivitas tercatat pada tanggal ini."}</div>}
        <h3 className="sub-h"><Icon name="cal" size={18} />Rencana latihan</h3>
        {(() => { const ss = sessionsOn(plans.programs, plans.events, sel); return ss.length
          ? <div className="psess">{ss.map(x => <SessionItem key={x.key} s={x} today={today} />)}</div>
          : <div className="empty">Tidak ada sesi terencana.</div>; })()}
      </div>
      {del.node}
    </section>
  );
}

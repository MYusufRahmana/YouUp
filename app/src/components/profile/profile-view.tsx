"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icon";
import { useKnownActivities, useShell } from "@/components/shell/app-shell";
import { addDays, isoWeekday, weekStart } from "@/domain/dates";
import { achieved10k, paceSeconds } from "@/domain/pace";
import { streakState, streaks } from "@/domain/streak";
import { formatClock, type Activity } from "@/domain/activity";
import { MON_S, dnum, fmtNum, monthOf, shortDate } from "@/lib/date-labels";
import { Confirm, type ConfirmSpec } from "@/components/ui/overlays";
import { EventForm, EventsView } from "@/components/plans/events";
import { useBusy, useRequestId } from "@/components/plans/use-request";
import { daysTo, type PlanEvent, type Plans } from "@/domain/plans";
import { deleteEventAction } from "@/app/(private)/plan-actions";

/* ProfileTab + ProgressBody dari prototipe.html. Semua angka dihitung dari aktivitas tersimpan. */
const GOAL_10K_PACE = 360, GOAL_HM_M = 21100;
const r1 = (n: number) => fmtNum(Math.round(n * 10) / 10, 1);

function ProgressBody({ items, today, act }: { items: Activity[]; today: string; act: ReadonlySet<string> }) {
  const ws = weekStart(today);
  const runs = items.filter(a => a.sport_id === "run" && a.run && a.distance_m !== null && a.activity_date <= today);
  const kmIn = (s: string, e: string) => runs.filter(a => a.activity_date >= s && a.activity_date <= e).reduce((x, a) => x + a.distance_m! / 1000, 0);
  const weekKm = kmIn(ws, today);
  const gymN = items.filter(a => a.sport_id === "gym" && a.activity_date >= ws && a.activity_date <= today).length;
  const daysSoFar = isoWeekday(today);
  const activeN = [...act].filter(d => d >= ws && d <= today).length;
  const longest = streaks([...act], today).longest;
  const weeks = [7, 6, 5, 4, 3, 2, 1, 0].map(i => { const s = addDays(ws, -7 * i); return { s, km: kmIn(s, addDays(s, 6)), cur: i === 0 }; });
  const max = Math.max(...weeks.map(w => w.km), 1);
  const paceOf = (a: Activity) => paceSeconds(a.distance_m!, a.run!.time_s) ?? Infinity;
  const best5 = runs.filter(a => a.distance_m! >= 5000).sort((a, b) => paceOf(a) - paceOf(b))[0];
  const bestPace = best5 ? paceOf(best5) : null;
  const longRun = runs.reduce((m, a) => Math.max(m, a.distance_m! / 1000), 0);
  const nonstop = runs.filter(a => a.run!.continuity === "nonstop").reduce((m, a) => Math.max(m, a.distance_m! / 1000), 0);
  // Aturan produksi: 10K tercapai hanya untuk jarak 10 km dengan waktu total (elapsed) ≤ 60 menit.
  const tenK = runs.filter(a => a.run!.time_kind === "elapsed" && achieved10k(a.distance_m!, a.run!.time_s).withinHour).sort((a, b) => a.run!.time_s - b.run!.time_s)[0];
  const hmDone = runs.some(a => a.distance_m! >= GOAL_HM_M && a.run!.continuity === "nonstop");
  const diff = bestPace !== null ? bestPace - GOAL_10K_PACE : null;
  return (
    <div className="pbody">
      <p className="sub">Minggu ini: {dnum(ws)} {MON_S[monthOf(ws)]} – hari ini</p>
      <div className="kpis">
        <div className="card kpi hot"><div className="v">{r1(weekKm)}<small>km</small></div><div className="l">Lari minggu ini</div></div>
        <div className="card kpi"><div className="v">{gymN}<small>sesi</small></div><div className="l">Gym minggu ini</div></div>
        <div className="card kpi"><div className="v">{activeN}<small>/ {daysSoFar} hari</small></div><div className="l">Hari aktif minggu ini</div></div>
        <div className="card kpi"><div className="v">{longest}<small>hari</small></div><div className="l">Streak terpanjang</div></div>
      </div>
      <div className="card chart"><h2>Jarak lari 8 minggu terakhir</h2>
        <div className="bars">{weeks.map(w => <div key={w.s} className={`bar${w.cur ? " cur" : ""}`}><div className="col"><span className="val">{w.km ? r1(w.km) : "0"}</span><i style={{ height: `${w.km / max * 80}%` }} /></div><span className="wk">{dnum(w.s)}/{monthOf(w.s) + 1}</span></div>)}</div></div>
      <div className="card goal"><div className="goal-h"><h2>10K dalam 60 menit atau kurang</h2>{tenK ? <span className="tag done">Tercapai</span> : <span className="tag">Belum tercatat</span>}</div>
        <dl className="facts">
          <dt>Target pace</dt><dd>6:00/km</dd>
          <dt>Lari terjauh</dt><dd>{fmtNum(longRun)} km</dd>
          <dt>Pace terbaik (≥5 km)</dt><dd>{bestPace !== null ? `${formatClock(bestPace)}/km` : "Belum ada"}</dd>
          {bestPace !== null && diff !== null ? <><dt>Selisih dengan target</dt><dd>{diff <= 0 ? "Sudah di bawah target" : `+${formatClock(diff)}/km`}</dd>
            <dt>Perkiraan 10K</dt><dd>{formatClock(bestPace * 10)}</dd></> : null}
          {tenK ? <><dt>Waktu 10K tercatat</dt><dd>{formatClock(tenK.run!.time_s)}</dd></> : null}
        </dl>
        <div className="meter" role="img" aria-label={`Lari terjauh ${fmtNum(longRun)} dari 10 km`}><i style={{ width: `${Math.min(100, longRun / 10 * 100)}%` }} /></div>
      </div>
      <div className="card goal"><div className="goal-h"><h2>Half marathon 21,1 km nonstop</h2>{hmDone ? <span className="tag done">Tercapai</span> : <span className="tag">Sasaran lanjutan</span>}</div>
        <dl className="facts"><dt>Lari nonstop terjauh</dt><dd>{fmtNum(nonstop)} km</dd><dt>Sisa jarak ke 21,1 km</dt><dd>{fmtNum(Math.max(0, Math.round((21.1 - nonstop) * 10) / 10))} km</dd></dl>
        <div className="meter" role="img" aria-label={`Nonstop terjauh ${fmtNum(nonstop)} dari 21,1 km`}><i style={{ width: `${Math.min(100, nonstop / 21.1 * 100)}%` }} /></div>
      </div>
    </div>
  );
}

type Props = { today: string; items: Activity[]; loadFailed: boolean; plans: Plans; plansFailed: null | "migration" | "error"; dailyDates: string[] };
export function ProfileView({ today, items, loadFailed, plans, plansFailed, dailyDates }: Props) {
  const { settings, openSettings, say } = useShell();
  const router = useRouter();
  useKnownActivities(items);
  const [view, setView] = useState<"prog" | "ev">("prog");
  const [evForm, setEvForm] = useState<{ e: PlanEvent | null; key: string } | null>(null);
  const [confirm, setConfirm] = useState<ConfirmSpec | null>(null);
  const { busy, run } = useBusy();
  const reqId = useRequestId();
  const up = plans.events.filter(e => e.event_date >= today).sort((a, b) => a.event_date.localeCompare(b.event_date));
  const nx = up[0], nd = nx ? daysTo(nx.event_date, today) : 0;
  const done0 = (msg: string) => { setEvForm(null); setConfirm(null); say(msg); router.refresh(); };
  const delEvent = (e: PlanEvent) => setConfirm({ title: "Hapus event?", msg: `"${e.name}" akan dihapus dari daftar event.${plans.programs.some(p => p.event_id === e.id) ? " Program yang tertaut dilepas dan berakhir pada tanggal event ini." : ""}`, ok: "Hapus",
    onOk: () => run(async () => {
      const input = { id: e.id, expectedVersion: e.version };
      const r = await deleteEventAction({ requestId: reqId(input), ...input }).catch(() => null);
      if (r?.ok) done0("Event dihapus."); else { setConfirm(null); say(r?.message ?? "Belum dapat terhubung ke server. Coba lagi.", "err"); }
    }) });
  const act = useMemo(() => new Set([...items.map(a => a.activity_date), ...dailyDates].filter(d => d <= today)), [items, dailyDates, today]);
  const done = items.filter(a => a.activity_date <= today);
  const totKm = done.reduce((x, a) => x + (a.distance_m ?? 0) / 1000, 0);
  const totH = done.reduce((x, a) => x + (a.duration_s ?? a.run?.time_s ?? 0), 0) / 3600;
  const cs = streakState(act, today), longest = streaks([...act], today).longest;
  const name = settings.name.trim() || "Profil";
  const ini = name.split(/\s+/).map(w => w[0]).slice(0, 2).join("").toUpperCase();
  return (
    <section className="pad">
      <header className="prof">
        <div className="avatar" aria-hidden="true">{ini}</div>
        <div className="prof-t"><h1>{name}</h1><p>{loadFailed ? "Data latihan belum dapat dimuat" : `Streak ${cs.n} hari · terpanjang ${longest} hari`}</p></div>
        <button type="button" className="icon-btn" aria-label="Pengaturan" onClick={openSettings}><Icon name="sliders" /></button>
      </header>
      <div className="card pstats">
        <div><b>{loadFailed ? "—" : done.length}</b><span>aktivitas</span></div>
        <div><b>{loadFailed ? "—" : r1(totKm)}</b><span>km total</span></div>
        <div><b>{loadFailed ? "—" : r1(totH)}</b><span>jam latihan</span></div>
      </div>
      {nx ? <button type="button" className="card next-ev" onClick={() => setView("ev")} aria-label={`Event terdekat: ${nx.name}`}>
        <span className="ne-cd"><b>{nd === 0 ? "Hari ini" : nd}</b>{nd > 0 ? <small>hari lagi</small> : null}</span>
        <span className="ne-t"><small>Event terdekat</small><b>{nx.name}</b><span>{shortDate(nx.event_date)}{nx.distance_m ? ` · ${fmtNum(nx.distance_m / 1000)} km` : ""}</span></span>
        <Icon name="right" size={18} /></button> : null}
      <div className="seg two" role="group" aria-label="Bagian profil">
        <button type="button" aria-pressed={view === "prog"} onClick={() => setView("prog")}>Progres</button>
        <button type="button" aria-pressed={view === "ev"} onClick={() => setView("ev")}>Event{up.length ? <> <span className="cnt">{up.length}</span></> : null}</button>
      </div>
      {view === "prog"
        ? loadFailed ? <div className="pbody"><div className="empty" role="alert">Progres belum dapat dihitung karena aktivitas gagal dimuat.</div></div> : <ProgressBody items={items} today={today} act={act} />
        : <>
          {plansFailed ? <p className="note-box" role="alert" style={{ marginTop: 12 }}>{plansFailed === "migration" ? "Database belum siap untuk Event (migrasi 202612110002 belum diterapkan). Event belum dapat disimpan." : "Event belum dapat dimuat. Periksa koneksi lalu buka lagi tab ini."}</p> : null}
          <EventsView events={plans.events} programs={plans.programs} items={items} today={today} onNew={() => setEvForm({ e: null, key: String(Date.now()) })} onEdit={e => setEvForm({ e, key: `${e.id}:${e.version}` })} />
        </>}
      {evForm ? <EventForm key={evForm.key} init={evForm.e} today={today} onClose={() => setEvForm(null)} onDelete={delEvent} onDone={done0} /> : null}
      {confirm ? <Confirm c={confirm} busy={busy} onClose={() => { if (!busy) setConfirm(null); }} /> : null}
    </section>
  );
}

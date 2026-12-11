"use client";
import { useMemo, useState } from "react";
import { Icon } from "@/components/icon";
import { Confirm, Field, Sheet } from "@/components/ui/overlays";
import { SPORT_ICON } from "@/components/activities/sport-icon";
import { SPORTS, SPORT_IDS, formatClock, type Activity } from "@/domain/activity";
import {
  EV_DIST, EV_STATUS, daysTo, eventHasDistance, longest4w, riegel, runRef, validateEvent,
  type EventDraft, type PlanEvent, type Program
} from "@/domain/plans";
import { parseDecimal } from "@/domain/parse";
import { MON_S, dnum, fmtNum, monthOf } from "@/lib/date-labels";
import { newId } from "@/lib/uuid";
import { saveEventAction } from "@/app/(private)/plan-actions";
import { useBusy, useRequestId } from "./use-request";

/* EventCard, EventsView, EventForm dari prototipe.html (bagian 11b), tersambung ke database. */
const km = (m: number) => fmtNum(m / 1000);

function EventCard({ e, today, rref, long4, prog, onEdit }: { e: PlanEvent; today: string; rref: { km: number; sec: number } | null; long4: number; prog: Program | undefined; onEdit: (e: PlanEvent) => void }) {
  const d = daysTo(e.event_date, today), past = d < 0, isRun = e.sport_id === "run" && !!e.distance_m;
  const evKm = e.distance_m ? e.distance_m / 1000 : 0;
  const pred = isRun && !past ? riegel(rref, evKm) : null;
  const res = e.result_s ? formatClock(e.result_s) : e.result_text;
  return (
    <button type="button" className={`ev card${past ? " past" : ""}`} onClick={() => onEdit(e)} aria-label={`Ubah event ${e.name}`}>
      <span className="ev-d" aria-hidden="true"><b>{dnum(e.event_date)}</b><span>{MON_S[monthOf(e.event_date)]}</span></span>
      <span className="ev-m">
        <span className="ev-top"><h3>{e.name}</h3><span className={`cd${d >= 0 && d <= 7 ? " soon" : ""}`}>{d > 0 ? `H-${d}` : d === 0 ? "Hari ini" : "Lewat"}</span></span>
        <ul className="meta"><li>{SPORTS[e.sport_id].label}{e.distance_m ? ` · ${km(e.distance_m)} km` : ""}</li>{e.location ? <li>{e.location}</li> : null}{!past ? <li>{EV_STATUS[e.status]}</li> : null}{prog ? <li>Program: {prog.name}</li> : null}</ul>
        {isRun && !past ? <>
          <span className="ev-f">{e.target_s ? <span><i>Target</i><b>{formatClock(e.target_s)}</b></span> : null}{pred ? <span><i>Perkiraan</i><b>{formatClock(pred)}</b></span> : null}</span>
          <span className="meter" role="img" aria-label={`Lari terjauh 4 minggu ${fmtNum(long4)} dari ${km(e.distance_m!)} km`}><i style={{ width: `${Math.min(100, (long4 / evKm) * 100)}%` }} /></span>
          <small>Lari terjauh 4 minggu terakhir: {fmtNum(long4)} dari {km(e.distance_m!)} km</small>
        </> : null}
        {past ? <small>{res ? `Hasil: ${res}` : "Belum ada hasil. Ketuk untuk mengisi."}</small> : null}
      </span>
    </button>
  );
}

export function EventsView({ events, programs, items, today, onNew, onEdit }: { events: PlanEvent[]; programs: Program[]; items: Activity[]; today: string; onNew: () => void; onEdit: (e: PlanEvent) => void }) {
  const ref = useMemo(() => runRef(items, today), [items, today]);
  const long4 = useMemo(() => longest4w(items, today), [items, today]);
  const up = events.filter(e => e.event_date >= today).sort((a, b) => a.event_date.localeCompare(b.event_date));
  const past = events.filter(e => e.event_date < today).sort((a, b) => b.event_date.localeCompare(a.event_date));
  const card = (e: PlanEvent) => <EventCard key={e.id} e={e} today={today} rref={ref} long4={long4} onEdit={onEdit} prog={programs.find(p => p.event_id === e.id)} />;
  return (
    <div className="pbody">
      <div className="evh"><h2>Event yang akan diikuti</h2><button type="button" className="btn sm" onClick={onNew}><Icon name="plus" size={16} />Tambah event</button></div>
      {up.length ? <div className="evs">{up.map(card)}</div>
        : <div className="empty">Belum ada event. Catat lomba atau turnamen yang ingin Anda ikuti.<button type="button" className="btn pri sm" onClick={onNew}><Icon name="plus" size={16} />Tambah event</button></div>}
      {up.some(e => e.sport_id === "run" && e.distance_m) && ref ? <p className="sub" style={{ marginTop: 10 }}>Perkiraan dihitung dari pace lari terbaik Anda ({fmtNum(ref.km)} km, {formatClock(ref.sec)}). Hanya perkiraan.</p> : null}
      {past.length ? <><div className="evh"><h2>Sudah lewat</h2></div><div className="evs">{past.map(card)}</div></> : null}
    </div>
  );
}

const toDraft = (e: PlanEvent | null): EventDraft => e
  ? { id: e.id, sport: e.sport_id, name: e.name, date: e.event_date, loc: e.location ?? "", km: e.distance_m ? String(e.distance_m / 1000).replace(".", ",") : "", status: e.status,
      target: e.target_s ? formatClock(e.target_s) : "", result: e.result_s ? formatClock(e.result_s) : e.result_text ?? "", notes: e.notes ?? "" }
  : { id: newId(), sport: "run", name: "", date: "", loc: "", km: "", status: "plan", target: "", result: "", notes: "" };
const FIELD_KEY: Record<string, string> = { name: "name", event_date: "date", location: "loc", distance_m: "km", target_s: "target", result: "result", notes: "notes" };

export function EventForm({ init, today, onDone, onDelete, onClose }: { init: PlanEvent | null; today: string; onDone: (msg: string) => void; onDelete: (e: PlanEvent) => void; onClose: () => void }) {
  const editing = !!init;
  const [f, setF] = useState<EventDraft>(() => toDraft(init));
  const [err, setErr] = useState<Record<string, string | undefined>>({});
  const [dirty, setDirty] = useState(false);
  const [askDiscard, setAskDiscard] = useState(false);
  const { busy, run } = useBusy();
  const reqId = useRequestId();
  const set = <K extends keyof EventDraft>(k: K, v: EventDraft[K]) => { setF(p => ({ ...p, [k]: v })); setDirty(true); setErr(e => ({ ...e, [k]: undefined, form: undefined })); };
  const hasDist = eventHasDistance(f.sport), past = !!f.date && f.date <= today, kmN = parseDecimal(f.km);
  const tryClose = () => { if (busy) return; if (dirty) setAskDiscard(true); else onClose(); };
  const submit = (ev: React.FormEvent) => { ev.preventDefault(); void run(async () => {
    const v = validateEvent(f, today);
    if (!v.ok) { setErr(v.errors); return; }
    const input = { expectedVersion: init?.version ?? null, event: v.payload };
    const r = await saveEventAction({ requestId: reqId(input), ...input }).catch(() => null);
    if (!r) { setErr({ form: "Belum dapat terhubung ke server. Isian tetap ada; coba simpan lagi." }); return; }
    if (!r.ok) {
      const k = r.kind === "validation" && r.field ? FIELD_KEY[r.field] : undefined;
      setErr(k ? { [k]: "Isian ini ditolak server. Periksa lagi.", form: r.message } : { form: r.message });
      return;
    }
    onDone(editing ? "Event diperbarui." : "Event ditambahkan.");
  }); };
  return (
    <Sheet title={editing ? "Ubah event" : "Tambah event"} onClose={tryClose} footer={<>
      {editing ? <button className="btn danger" type="button" disabled={busy} onClick={() => onDelete(init!)}><Icon name="trash" size={18} />Hapus</button> : null}
      <button className="btn pri" type="submit" form="evform" disabled={busy}>{busy ? "Menyimpan…" : "Simpan"}</button></>}>
      <form id="evform" className="af" onSubmit={submit} noValidate>
        <div className="tgrid" role="group" aria-label="Jenis olahraga">{SPORT_IDS.map(k => <button type="button" key={k} className="tg" aria-pressed={f.sport === k} onClick={() => set("sport", k)}><span><Icon name={SPORT_ICON[k]} size={22} /></span>{SPORTS[k].label}</button>)}</div>
        <Field id="e-name" label="Nama event" err={err.name}><input id="e-name" className={`inp${err.name ? " bad" : ""}`} maxLength={60} autoComplete="off" placeholder={f.sport === "run" ? "Fun run 10K" : f.sport === "padel" ? "Turnamen padel" : "Nama event"} value={f.name} onChange={e => set("name", e.target.value)} /></Field>
        <div className="g2">
          <Field id="e-date" label="Tanggal" err={err.date}><input id="e-date" type="date" className={`inp${err.date ? " bad" : ""}`} value={f.date} onChange={e => set("date", e.target.value)} /></Field>
          <Field id="e-loc" label="Lokasi" opt err={err.loc}><input id="e-loc" className={`inp${err.loc ? " bad" : ""}`} maxLength={40} autoComplete="off" placeholder="Kota / tempat" value={f.loc} onChange={e => set("loc", e.target.value)} /></Field>
        </div>
        {hasDist ? <div className="field"><label className="lbl" htmlFor="e-km"><span>Jarak <span className="opt">(opsional)</span></span></label>
          {f.sport === "run" ? <div className="qd" role="group" aria-label="Jarak lomba">{EV_DIST.map(([v, l]) => <button type="button" key={v} className="chip" aria-pressed={kmN === v} onClick={() => set("km", String(v).replace(".", ","))}>{l}</button>)}</div> : null}
          <div className="big-row"><input id="e-km" className={`inp${err.km ? " bad" : ""}`} inputMode="decimal" autoComplete="off" placeholder="Jarak lain" value={f.km} onChange={e => set("km", e.target.value)} /><span>km</span></div>
          {err.km ? <p className="err">{err.km}</p> : null}</div> : null}
        <div className="field"><span className="lbl">Status</span><div className="seg2" role="group" aria-label="Status pendaftaran">{(Object.keys(EV_STATUS) as (keyof typeof EV_STATUS)[]).map(k => <button type="button" key={k} aria-pressed={f.status === k} onClick={() => set("status", k)}>{EV_STATUS[k]}</button>)}</div></div>
        {hasDist && kmN && kmN > 0 ? <Field id="e-target" label="Target waktu" opt err={err.target}><input id="e-target" className={`inp${err.target ? " bad" : ""}`} inputMode="numeric" autoComplete="off" placeholder="1:00:00" value={f.target} onChange={e => set("target", e.target.value)} /></Field> : null}
        {past ? <Field id="e-res" label={hasDist && kmN ? "Waktu finis" : "Hasil"} opt err={err.result}><input id="e-res" className={`inp${err.result ? " bad" : ""}`} inputMode={hasDist && kmN ? "numeric" : "text"} maxLength={40} autoComplete="off" placeholder={hasDist && kmN ? "58:12" : "Juara 3 / semifinal"} value={f.result} onChange={e => set("result", e.target.value)} /></Field> : null}
        <Field id="e-notes" label="Catatan" opt err={err.notes}><textarea id="e-notes" className="inp" maxLength={300} placeholder="Race pack, perlengkapan, jam start…" value={f.notes} onChange={e => set("notes", e.target.value)} /></Field>
        {err.form ? <p className="gp-feas risky" role="alert">{err.form}</p> : null}
      </form>
      {askDiscard ? <Confirm c={{ title: "Buang perubahan?", msg: "Isian event ini belum disimpan.", ok: "Buang", onOk: () => { setAskDiscard(false); onClose(); } }} onClose={() => setAskDiscard(false)} /> : null}
    </Sheet>
  );
}

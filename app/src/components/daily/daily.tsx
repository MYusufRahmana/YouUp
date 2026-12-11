"use client";
import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icon";
import { Confirm, Field, Sheet } from "@/components/ui/overlays";
import { useShell } from "@/components/shell/app-shell";
import { useBusy, useRequestId } from "@/components/plans/use-request";
import { WEEK_ORDER, dailiesFor, schedText, validateDaily, type Daily, type DailyData, type DailyDraft } from "@/domain/daily";
import { DAYS, shortDate } from "@/lib/date-labels";
import { newId } from "@/lib/uuid";
import { saveDailyAction, setDailyArchivedAction, setDailyCompletionAction } from "@/app/(private)/plan-actions";

/* Daily dari prototipe.html (Home .sec Daily, DailyForm, DailyMgr), tersambung ke database.
   Centang = keadaan yang diinginkan (selesai/belum) per daily per tanggal. Tampilan berubah seketika
   (optimistis); bila server menolak, dikembalikan ke keadaan server dan pesan tampil. */
const keyOf = (id: string, date: string) => `${id}|${date}`;

export function useDailyState(data: DailyData) {
  const router = useRouter();
  const { say } = useShell();
  const server = useMemo(() => new Set(data.completions.map(c => keyOf(c.daily_id, c.date))), [data.completions]);
  const [over, setOver] = useState<Record<string, boolean>>({});
  const [inFlight, setInFlight] = useState<Record<string, true>>({});
  // Buang override yang sudah sama dengan data server dan tidak sedang dikirim.
  const stale = Object.keys(over).filter(k => !inFlight[k] && server.has(k) === over[k]);
  if (stale.length) setOver(o => { const n = { ...o }; stale.forEach(k => delete n[k]); return n; });
  const want = useRef<Record<string, boolean>>({});
  const flying = useRef<Record<string, boolean>>({});
  const isDone = (id: string, date: string) => { const k = keyOf(id, date); return k in over ? over[k] : server.has(k); };
  const doneDates = useMemo(() => {
    const s = new Set<string>();
    server.forEach(k => { if (over[k] !== false) s.add(k.split("|")[1]); });
    Object.entries(over).forEach(([k, v]) => { if (v) s.add(k.split("|")[1]); });
    return s;
  }, [server, over]);
  const doneIdsOn = (date: string) => new Set(data.dailies.filter(d => isDone(d.id, date)).map(d => d.id));

  const pump = async (id: string, date: string) => {
    const k = keyOf(id, date);
    if (flying.current[k]) return;
    flying.current[k] = true; setInFlight(f => ({ ...f, [k]: true }));
    try {
      for (;;) {
        const desired = want.current[k];
        const r = await setDailyCompletionAction({ opId: newId(), dailyId: id, date, done: desired }).catch(() => null);
        if (!r?.ok) {
          delete want.current[k];
          setOver(o => { const n = { ...o }; delete n[k]; return n; });
          say(r?.message ?? "Belum dapat terhubung ke server. Centang belum tersimpan.", "err");
          break;
        }
        if (want.current[k] === desired) break; // diubah lagi selama terkirim: kirim keadaan terbaru
      }
    } finally {
      flying.current[k] = false;
      setInFlight(f => { const n = { ...f }; delete n[k]; return n; });
      router.refresh();
    }
  };
  const setDone = (id: string, date: string, done: boolean) => {
    const k = keyOf(id, date);
    want.current[k] = done;
    setOver(o => ({ ...o, [k]: done }));
    void pump(id, date);
  };
  return { isDone, doneDates, doneIdsOn, setDone };
}

type Sheet0 = { k: "mgr" } | { k: "form"; d: Daily | null; back: boolean } | null;
export function DailySection({ data, failed, sel, today, state }: { data: DailyData; failed: null | "migration" | "error"; sel: string; today: string; state: ReturnType<typeof useDailyState> }) {
  const router = useRouter();
  const { say } = useShell();
  const [sheet, setSheet] = useState<Sheet0>(null);
  const future = sel > today;
  const doneIds = state.doneIdsOn(sel);
  const dls = dailiesFor(data.dailies, doneIds, sel);
  const doneN = dls.filter(d => doneIds.has(d.id)).length;
  const toggle = (d: Daily) => {
    if (future) { say("Daily tanggal mendatang belum bisa diselesaikan.", "err"); return; }
    state.setDone(d.id, sel, !doneIds.has(d.id));
  };
  let sh: React.ReactNode = null;
  if (sheet?.k === "mgr") sh = <DailyMgr dailies={data.dailies} onClose={() => setSheet(null)} onNew={() => setSheet({ k: "form", d: null, back: true })} onEdit={d => setSheet({ k: "form", d, back: true })} />;
  else if (sheet?.k === "form") {
    const back = sheet.back;
    sh = <DailyForm key={sheet.d ? `${sheet.d.id}:${sheet.d.version}` : "new"} init={sheet.d} today={today} defaultStart={sel <= today ? sel : today}
      onClose={() => setSheet(back ? { k: "mgr" } : null)} onDone={msg => { setSheet(back ? { k: "mgr" } : null); say(msg); router.refresh(); }} />;
  }
  return (
    <div className="sec">
      <div className="sec-h"><h2>Daily{dls.length ? <span className="count">{doneN}/{dls.length} selesai</span> : null}</h2>
        <div className="sec-a"><button type="button" className="btn ghost sm" onClick={() => setSheet({ k: "mgr" })}>Kelola</button>
          <button type="button" className="icon-btn sm" aria-label="Tambah daily" onClick={() => setSheet({ k: "form", d: null, back: false })}><Icon name="plus" /></button></div></div>
      {failed ? <p className="note-box" role="alert" style={{ marginBottom: 10 }}>{failed === "migration" ? "Database belum siap untuk Daily (migrasi 202612110003 belum diterapkan). Daily belum dapat disimpan." : "Daily belum dapat dimuat. Periksa koneksi lalu muat ulang."}</p> : null}
      {dls.length ? <>
        <div className="pbar" role="img" aria-label={`${doneN} dari ${dls.length} daily selesai`}><i style={{ width: `${(doneN / dls.length) * 100}%` }} /></div>
        <ul className="card dl">{dls.map(d => { const dn = doneIds.has(d.id); return (
          <li key={d.id}><button type="button" className={`chk${dn ? " on" : ""}`} disabled={future} aria-pressed={dn} onClick={() => toggle(d)}>
            <span className="box">{dn ? <Icon name="check" size={16} /> : null}</span><span className="dl-name">{d.name}</span>{d.archived_on ? <span className="tag">Diarsipkan</span> : null}</button></li>); })}</ul>
      </> : <div className="empty">Belum ada daily untuk tanggal ini.<button type="button" className="btn sm" onClick={() => setSheet({ k: "form", d: null, back: false })}><Icon name="plus" size={16} />Tambah daily</button></div>}
      {sh}
    </div>
  );
}

function DailyForm({ init, today, defaultStart, onClose, onDone }: { init: Daily | null; today: string; defaultStart: string; onClose: () => void; onDone: (msg: string) => void }) {
  const editing = !!init;
  const [f, setF] = useState<DailyDraft>(() => init ? { id: init.id, name: init.name, schedule: init.schedule, days: init.days, start: init.start_date } : { id: newId(), name: "", schedule: "daily", days: [], start: defaultStart });
  const [err, setErr] = useState<Record<string, string | undefined>>({});
  const [dirty, setDirty] = useState(false);
  const [askDiscard, setAskDiscard] = useState(false);
  const { busy, run } = useBusy();
  const reqId = useRequestId();
  const set = <K extends keyof DailyDraft>(k: K, v: DailyDraft[K]) => { setF(p => ({ ...p, [k]: v })); setDirty(true); setErr(e => ({ ...e, [k]: undefined, form: undefined })); };
  const tryClose = () => { if (busy) return; if (dirty) setAskDiscard(true); else onClose(); };
  const submit = (e: React.FormEvent) => { e.preventDefault(); void run(async () => {
    const v = validateDaily(f);
    if (!v.ok) { setErr(v.errors); return; }
    const input = { expectedVersion: init?.version ?? null, daily: v.payload };
    const r = await saveDailyAction({ requestId: reqId(input), ...input }).catch(() => null);
    if (!r) { setErr({ form: "Belum dapat terhubung ke server. Isian tetap ada; coba simpan lagi." }); return; }
    if (!r.ok) { setErr({ form: r.message }); return; }
    onDone(editing ? "Daily diperbarui." : "Daily ditambahkan.");
  }); };
  return (
    <Sheet title={editing ? "Ubah daily" : "Tambah daily"} onClose={tryClose} footer={<>
      <button className="btn" type="button" disabled={busy} onClick={tryClose}>Batal</button>
      <button className="btn pri" type="submit" form="dform" disabled={busy}>{busy ? "Menyimpan…" : "Simpan"}</button></>}>
      <form id="dform" onSubmit={submit} noValidate>
        <Field id="d-name" label="Nama daily" err={err.name}><input id="d-name" className={`inp${err.name ? " bad" : ""}`} maxLength={50} placeholder="Misalnya: Push up 30×, sit up, baca buku" autoComplete="off" value={f.name} onChange={e => set("name", e.target.value)} /></Field>
        <div className="field"><span className="lbl">Jadwal</span><div className="chips" role="group" aria-label="Jadwal">
          <button type="button" className="chip" aria-pressed={f.schedule === "daily"} onClick={() => set("schedule", "daily")}>Setiap hari</button>
          <button type="button" className="chip" aria-pressed={f.schedule === "days"} onClick={() => set("schedule", "days")}>Hari tertentu</button></div></div>
        {f.schedule === "days" ? <div className="field"><span className="lbl">Pilih hari</span><div className="chips" role="group" aria-label="Pilih hari">
          {WEEK_ORDER.map(x => <button type="button" key={x} className="chip n" style={{ minWidth: 46 }} aria-pressed={f.days.includes(x)} onClick={() => set("days", f.days.includes(x) ? f.days.filter(y => y !== x) : [...f.days, x])}>{DAYS[x]}</button>)}</div>
          {err.days ? <p className="err">{err.days}</p> : null}</div> : null}
        <Field id="d-start" label="Tanggal mulai" err={err.start}><input id="d-start" className={`inp${err.start ? " bad" : ""}`} type="date" value={f.start} onChange={e => set("start", e.target.value)} /></Field>
        {editing ? <p className="sub">Mengubah jadwal tidak menghapus riwayat centang.</p> : f.start > today ? <p className="sub">Daily mulai muncul pada {shortDate(f.start)}.</p> : null}
        {err.form ? <p className="gp-feas risky" role="alert">{err.form}</p> : null}
      </form>
      {askDiscard ? <Confirm c={{ title: "Buang perubahan?", msg: "Isian daily ini belum disimpan.", ok: "Buang", onOk: () => { setAskDiscard(false); onClose(); } }} onClose={() => setAskDiscard(false)} /> : null}
    </Sheet>
  );
}

function DailyMgr({ dailies, onClose, onNew, onEdit }: { dailies: Daily[]; onClose: () => void; onNew: () => void; onEdit: (d: Daily) => void }) {
  const router = useRouter();
  const { say } = useShell();
  const { busy, run } = useBusy();
  const reqId = useRequestId();
  const act = dailies.filter(d => !d.archived_on), arc = dailies.filter(d => d.archived_on);
  const archive = (d: Daily, archived: boolean) => run(async () => {
    const input = { id: d.id, expectedVersion: d.version, archived };
    const r = await setDailyArchivedAction({ requestId: reqId(input), ...input }).catch(() => null);
    if (r?.ok) { say(archived ? `"${d.name}" diarsipkan. Riwayat tetap tersimpan.` : `"${d.name}" dipulihkan.`); router.refresh(); }
    else say(r?.message ?? "Belum dapat terhubung ke server. Coba lagi.", "err");
  });
  const row = (d: Daily, a: boolean) => (
    <li key={d.id} className="card"><div className="nm">{d.name}<small>{schedText(d)}, mulai {shortDate(d.start_date)}{a && d.archived_on ? `, diarsipkan ${shortDate(d.archived_on)}` : ""}</small></div>
      {a ? <button type="button" className="btn sm" disabled={busy} onClick={() => archive(d, false)}><Icon name="undo" size={16} />Pulihkan</button>
        : <><button type="button" className="icon-btn sm" aria-label={`Ubah ${d.name}`} onClick={() => onEdit(d)}><Icon name="edit" size={18} /></button>
          <button type="button" className="icon-btn sm" aria-label={`Arsipkan ${d.name}`} disabled={busy} onClick={() => archive(d, true)}><Icon name="archive" size={18} /></button></>}
    </li>
  );
  return (
    <Sheet title="Kelola daily" onClose={onClose} footer={<button type="button" className="btn pri" onClick={onNew}><Icon name="plus" size={18} />Tambah daily</button>}>
      {act.length ? <ul className="mgr">{act.map(d => row(d, false))}</ul> : <div className="empty" style={{ marginBottom: 12 }}>Belum ada daily aktif.</div>}
      {arc.length ? <><h3 className="sub-h">Diarsipkan</h3><ul className="mgr">{arc.map(d => row(d, true))}</ul></> : null}
    </Sheet>
  );
}

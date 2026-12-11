"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Icon, type IconName } from "@/components/icon";
import { Confirm, Field, Sheet, type ConfirmSpec } from "@/components/ui/overlays";
import { useShell } from "@/components/shell/app-shell";
import { SPORT_ICON } from "@/components/activities/sport-icon";
import { addDays, weekStart } from "@/domain/dates";
import {
  PROG_STATE, PROGRAM_WEEKS, TEMPLATES, WD_ORDER, daysTo, perWeek, progEnd, progState, progsOn, sessionsOn, templateSessions,
  validateProgram, validateSession, type PlanEvent, type PlannedSession, type Plans, type Program, type ProgramDraft,
  type ProgramSession, type SessDraft, type SessType, type TemplateId
} from "@/domain/plans";
import { DAYS, DAYS_FULL, MON_S, dnum, fmtNum, longDate, monthOf, shortDate, wd } from "@/lib/date-labels";
import { newId } from "@/lib/uuid";
import { deleteProgramAction, saveProgramAction, setProgramScheduleAction, type PlanResult } from "@/app/(private)/plan-actions";
import { useBusy, useRequestId } from "./use-request";

/* ProgramTab, ProgramLib, ProgramNew, ProgramEditor, SessEditor dari prototipe.html, tersambung ke database.
   Belum dibangun (dicatat di docs/implementation-status.md): "Buat dari target" (generator FR-12a),
   serta Catat hasil / Lewati / Pindah per sesi (planned_sessions, OD-05). */
export const SESS_TYPES: Record<SessType, { label: string; icon: IconName }> = {
  run: { label: "Lari", icon: SPORT_ICON.run }, gym: { label: "Gym", icon: SPORT_ICON.gym }, swim: { label: "Renang", icon: SPORT_ICON.swim },
  padel: { label: "Padel", icon: SPORT_ICON.padel }, other: { label: "Lainnya", icon: SPORT_ICON.other }, rest: { label: "Istirahat", icon: "moon" }
};
const km = (m: number) => fmtNum(m / 1000);
const progRange = (p: Program, events: PlanEvent[]) => { const e = progEnd(p, events); return p.start_date ? `${shortDate(p.start_date)} – ${e ? shortDate(e) : "tanpa batas"}` : p.weeks ? `${p.weeks} minggu` : "Tanpa batas"; };
const changeMsg = (r: Extract<PlanResult, { ok: true }>) => {
  const ended = r.changes.filter(c => c.change === "ended").map(c => `"${c.name}"`), unsch = r.changes.filter(c => c.change === "unscheduled").map(c => `"${c.name}"`);
  return (ended.length ? ` ${ended.join(", ")} berakhir sehari sebelumnya.` : "") + (unsch.length ? ` Jadwal ${unsch.join(", ")} dibatalkan.` : "");
};

function Ring({ v, max, top, bot, label }: { v: number; max: number; top: string | number; bot: string; label: string }) {
  const r = 27, c = 2 * Math.PI * r, p = max ? Math.min(1, v / max) : 0;
  return (
    <div className="pring" role="img" aria-label={label}>
      <svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r={r} className="rt" />{p ? <circle cx="32" cy="32" r={r} className="rv" style={{ strokeDasharray: c, strokeDashoffset: c * (1 - p) }} /> : null}</svg>
      <b>{top}</b><small>{bot}</small>
    </div>
  );
}

export function SessionItem({ s, today }: { s: PlannedSession; today: string }) {
  const rest = s.sport_id === "rest";
  return (
    <div className="sess">
      <div className="sess-top"><span className={`ti t-${s.sport_id}`}><Icon name={SESS_TYPES[s.sport_id].icon} /></span>
        <div className="act-b"><h3>{s.name}{s.distance_m ? ` · ${km(s.distance_m)} km` : s.duration_min ? ` · ${s.duration_min} mnt` : ""}</h3>
          {s.notes ? <p className="sess-d">{s.notes}</p> : null}
          {s.exercises.length ? <p className="sess-d">{s.exercises.map(x => `${x.name} ${x.sets}×${x.reps}`).join(" · ")}</p> : null}
          <div className="sess-st"><span className="tag">{rest ? "Tidak wajib untuk streak" : s.date < today ? "Belum dicatat" : "Direncanakan"}</span></div></div></div>
    </div>
  );
}

type Sheet0 = { k: "lib" } | { k: "new" } | { k: "edit"; program: Program | null; draft: ProgramDraft } | null;
export function ProgramView({ today, plans, failed }: { today: string; plans: Plans; failed: null | "migration" | "error" }) {
  const router = useRouter();
  const { say } = useShell();
  const { programs, events } = plans;
  const [sheet, setSheet] = useState<Sheet0>(null);
  const [confirm, setConfirm] = useState<ConfirmSpec | null>(null);
  const { busy, run } = useBusy();
  const reqId = useRequestId();
  const [ws, setWs] = useState(weekStart(today));
  const days = [0, 1, 2, 3, 4, 5, 6].map(i => addDays(ws, i));
  const cur = progsOn(programs, events, today)[0] ?? null;
  const next = programs.filter(p => p.start_date && p.start_date > today).sort((a, b) => a.start_date!.localeCompare(b.start_date!))[0] ?? null;
  const shown = cur ?? next;
  const end = shown ? progEnd(shown, events) : null;
  const ev = shown?.event_id ? events.find(e => e.id === shown.event_id) ?? null : null;
  const wkNo = cur ? Math.floor(daysTo(today, cur.start_date!) / 7) + 1 : 0;
  const wkTot = shown && end ? Math.ceil((daysTo(end, shown.start_date!) + 1) / 7) : null;
  let nx: PlannedSession | null = null;
  if (shown) for (let i = 0; i < 14 && !nx; i++) { const d = addDays(today, i); nx = sessionsOn(programs, events, d).find(x => x.sport_id !== "rest") ?? null; }
  const anyRun = programs.some(p => p.start_date);
  const close = () => setSheet(null);
  const done = (msg: string) => { setSheet(null); setConfirm(null); say(msg); router.refresh(); };

  const openNew = () => setSheet({ k: "new" });
  const openEdit = (p: Program) => setSheet({ k: "edit", program: p, draft: { id: p.id, name: p.name, template: p.template, event_id: p.event_id, weeks: p.weeks, start: p.start_date ?? today, sessions: p.sessions } });
  const pick = (t: TemplateId | null) => {
    const tpl = t ? TEMPLATES.find(x => x.id === t)! : null;
    setSheet({ k: "edit", program: null, draft: { id: newId(), name: tpl ? tpl.name : "", template: t, event_id: null, weeks: tpl ? tpl.weeks : 8, start: addDays(weekStart(today), 7), sessions: t ? templateSessions(t, newId) : [] } });
  };
  const schedule = (p: Program, start: string | null, msg: (r: Extract<PlanResult, { ok: true }>) => string) => run(async () => {
    const input = { id: p.id, expectedVersion: p.version, start };
    const r = await setProgramScheduleAction({ requestId: reqId(input), ...input }).catch(() => null);
    if (r?.ok) done(msg(r)); else { setConfirm(null); say(r?.message ?? "Belum dapat terhubung ke server. Coba lagi.", "err"); }
  });
  const activate = (p: Program) => schedule(p, today, r => `"${p.name}" aktif mulai hari ini.${changeMsg(r)}`);
  const stop = (p: Program) => setConfirm({ title: "Hentikan program?", msg: `"${p.name}" tidak lagi dijadwalkan mulai hari ini. Riwayat dan aktivitas yang sudah tercatat tetap ada.`, ok: "Hentikan",
    onOk: () => schedule(p, null, () => "Program dihentikan.") });
  const del = (p: Program) => setConfirm({ title: "Hapus program?", msg: `"${p.name}" dan jadwalnya akan dihapus. Aktivitas yang sudah tercatat tetap ada.`, ok: "Hapus",
    onOk: () => run(async () => {
      const input = { id: p.id, expectedVersion: p.version };
      const r = await deleteProgramAction({ requestId: reqId(input), ...input }).catch(() => null);
      if (r?.ok) done("Program dihapus."); else { setConfirm(null); say(r?.message ?? "Belum dapat terhubung ke server. Coba lagi.", "err"); }
    }) });

  let sh: React.ReactNode = null;
  if (sheet?.k === "lib") sh = <ProgramLib programs={programs} events={events} today={today} busy={busy} onClose={close} onNew={openNew} onEdit={openEdit} onActivate={activate} onStop={stop} onDelete={del} />;
  else if (sheet?.k === "new") sh = <ProgramNew onPick={pick} onClose={close} />;
  else if (sheet?.k === "edit") sh = <ProgramEditor key={sheet.draft.id} init={sheet.draft} program={sheet.program} events={events} today={today} onClose={close} onDelete={del} onDone={done} />;

  return (
    <section className="pad">
      <header className="ph"><h1>Program</h1><button type="button" className="btn sm" onClick={() => setSheet({ k: "lib" })}><Icon name="list" size={16} />Program saya</button></header>
      <div style={{ height: 14 }} />
      {failed ? <p className="note-box" role="alert" style={{ marginBottom: 12 }}>{failed === "migration" ? "Database belum siap untuk Program/Event (migrasi 202612110002 belum diterapkan). Program belum dapat disimpan." : "Program belum dapat dimuat. Periksa koneksi lalu buka lagi tab ini."}</p> : null}
      {shown ? (
        <div className="card pc2">
          <div className="pc2-top"><div>
            <span className="pc2-k">{cur ? <><i className="live" aria-hidden="true" />Program aktif</> : `Terjadwal · ${shortDate(next!.start_date!)}`}</span>
            <h2>{shown.name}</h2>
            <p className="pc2-s">{cur ? (wkTot ? `Minggu ${Math.min(wkNo, wkTot)} dari ${wkTot} · sampai ${shortDate(end!)}` : `Berjalan sejak ${shortDate(cur.start_date!)}`) : `${wkTot ? wkTot + " minggu" : "Tanpa batas"} · mulai ${shortDate(next!.start_date!)}`}</p>
          </div>
            {cur ? (wkTot ? <Ring v={Math.min(wkNo, wkTot)} max={wkTot} top={Math.min(wkNo, wkTot)} bot={`dari ${wkTot}`} label={`Minggu ${Math.min(wkNo, wkTot)} dari ${wkTot}`} />
              : <Ring v={0} max={0} top={wkNo} bot="minggu" label={`Minggu ke-${wkNo}`} />)
              : <Ring v={0} max={0} top={`H-${daysTo(next!.start_date!, today)}`} bot="mulai" label={`${daysTo(next!.start_date!, today)} hari lagi dimulai`} />}
          </div>
          <div className="pc2-chips">
            <span><Icon name="cal" size={14} />{perWeek(shown)} sesi/minggu</span>
            {ev ? <span className="hot"><Icon name="flame" size={14} />{ev.name} · {daysTo(ev.event_date, today) > 0 ? `H-${daysTo(ev.event_date, today)}` : "hari ini"}</span> : null}
          </div>
          {nx ? <div className="pc2-next"><span className={`ic t-${nx.sport_id}`}><Icon name={SESS_TYPES[nx.sport_id].icon} size={18} /></span><span><small>{nx.date === today ? "Hari ini" : shortDate(nx.date)} · berikutnya</small><b>{nx.name}{nx.distance_m ? ` · ${km(nx.distance_m)} km` : nx.duration_min ? ` · ${nx.duration_min} mnt` : ""}</b></span></div> : null}
          <div className="pc2-a"><button type="button" className="btn sm" onClick={() => openEdit(shown)}><Icon name="edit" size={16} />Ubah</button><button type="button" className="btn sm" onClick={openNew}><Icon name="plus" size={16} />Program baru</button></div>
        </div>
      ) : (
        <div className="card pc-empty">
          <span className="pc-ic"><Icon name="target" size={26} /></span>
          <h2>{programs.length ? "Tidak ada program berjalan" : "Belum ada program"}</h2>
          <p>{programs.length ? `${programs.length} program tersimpan di Program saya. Aktifkan salah satu atau buat yang baru.` : "Susun jadwal latihan mingguan dari template atau dari nol. Tidak ada program yang dibuat atau diaktifkan otomatis."}</p>
          <button type="button" className="btn pri" onClick={openNew}><Icon name="plus" size={18} />Buat program</button>
        </div>
      )}
      {anyRun ? <>
        <div className="weeknav"><button type="button" className="icon-btn sm" aria-label="Minggu sebelumnya" onClick={() => setWs(addDays(ws, -7))}><Icon name="left" /></button>
          <span>{ws === weekStart(today) ? "Minggu ini" : `${dnum(ws)} ${MON_S[monthOf(ws)]} – ${dnum(days[6])} ${MON_S[monthOf(days[6])]}`}</span>
          <button type="button" className="icon-btn sm" aria-label="Minggu berikutnya" onClick={() => setWs(addDays(ws, 7))}><Icon name="right" /></button></div>
        <ol className="plan">{days.map(d => { const ss = sessionsOn(programs, events, d); return (
          <li key={d} className={`pday${d === today ? " today" : ""}`}>
            <div className="pdate" aria-label={longDate(d)}><b>{DAYS[wd(d)]}</b><span>{dnum(d)}</span></div>
            <div className="psess">{ss.length ? ss.map(s => <SessionItem key={s.key} s={s} today={today} />) : <div className="empty">Kosong</div>}</div>
          </li>); })}</ol>
      </> : null}
      {sh}
      {confirm ? <Confirm c={confirm} busy={busy} onClose={() => { if (!busy) setConfirm(null); }} /> : null}
    </section>
  );
}

function ProgramLib({ programs, events, today, busy, onClose, onNew, onEdit, onActivate, onStop, onDelete }: {
  programs: Program[]; events: PlanEvent[]; today: string; busy: boolean; onClose: () => void; onNew: () => void;
  onEdit: (p: Program) => void; onActivate: (p: Program) => void; onStop: (p: Program) => void; onDelete: (p: Program) => void;
}) {
  const rank = { active: 0, scheduled: 1, saved: 2, done: 3 };
  const list = [...programs].sort((a, b) => rank[progState(a, events, today)] - rank[progState(b, events, today)]);
  return (
    <Sheet title="Program saya" onClose={onClose} footer={<button type="button" className="btn pri" onClick={onNew}><Icon name="plus" size={18} />Buat program</button>}>
      {list.length ? list.map(p => {
        const s = progState(p, events, today); const ev = p.event_id ? events.find(e => e.id === p.event_id) : null;
        return (
          <div className="card plib" key={p.id}>
            <div className="plib-h"><b>{p.name}</b><span className={`tag${s === "active" ? " done" : s === "scheduled" ? " acc" : ""}`}>{PROG_STATE[s]}</span></div>
            <ul className="meta"><li>{perWeek(p)} sesi/minggu</li><li>{progRange(p, events)}</li>{ev ? <li>Menuju {ev.name}</li> : null}</ul>
            <div className="plib-a">
              {s === "active" ? <button type="button" className="btn sm" disabled={busy} onClick={() => onStop(p)}>Hentikan</button>
                : <button type="button" className="btn sm pri" disabled={busy} onClick={() => onActivate(p)}>{s === "scheduled" ? "Mulai hari ini" : "Aktifkan"}</button>}
              <button type="button" className="btn sm" onClick={() => onEdit(p)}><Icon name="edit" size={16} />Ubah</button>
              <button type="button" className="icon-btn sm" aria-label={`Hapus program ${p.name}`} disabled={busy} onClick={() => onDelete(p)}><Icon name="trash" size={18} /></button>
            </div>
          </div>
        );
      }) : <div className="empty">Belum ada program. Buat dari template atau dari nol.</div>}
    </Sheet>
  );
}

function ProgramNew({ onPick, onClose }: { onPick: (t: TemplateId | null) => void; onClose: () => void }) {
  return (
    <Sheet title="Buat program" onClose={onClose}>
      <h3 className="tpl-sep">Mulai dari template</h3>
      <div className="tpls">
        {TEMPLATES.map(t => { const types = [...new Set(t.sessions.filter(s => s[1] !== "rest").map(s => s[1]))]; return (
          <button type="button" key={t.id} className="card tpl" onClick={() => onPick(t.id)}>
            <span className="tpl-ic">{types.map(k => <span key={k}><Icon name={SESS_TYPES[k].icon} size={16} /></span>)}</span>
            <b>{t.name}</b><small>{t.goal}</small><span className="tpl-m">{t.sessions.filter(s => s[1] !== "rest").length} sesi/minggu · {t.weeks} minggu</span>
          </button>); })}
        <button type="button" className="card tpl blank" onClick={() => onPick(null)}><span className="tpl-ic"><span><Icon name="plus" size={16} /></span></span><b>Mulai dari nol</b><small>Susun sendiri sesi untuk tiap hari.</small></button>
      </div>
      <p className="sub">Template adalah contoh umum, bukan program yang dipersonalisasi. Isinya disalin ke program Anda dan bisa diubah. Program dari target belum tersedia.</p>
    </Sheet>
  );
}

const toSessDraft = (s: ProgramSession): SessDraft => ({
  id: s.id, weekday: s.weekday, type: s.sport_id, name: s.name, km: s.distance_m ? String(s.distance_m / 1000).replace(".", ",") : "",
  dur: s.duration_min ? String(s.duration_min) : "", notes: s.notes ?? "", ex: s.exercises.map(x => ({ key: newId(), name: x.name, sets: String(x.sets), reps: String(x.reps) }))
});
const FIELD_MSG: Record<string, string> = { name: "Nama program belum valid.", sessions: "Jadwal belum valid: tambahkan minimal satu sesi latihan.", start_date: "Tanggal mulai harus sebelum tanggal event.", event_id: "Event tertaut sudah tidak ada.", session_name: "Ada sesi tanpa nama.", exercises: "Ada gerakan gym yang belum valid." };

function ProgramEditor({ init, program, events, today, onClose, onDelete, onDone }: {
  init: ProgramDraft; program: Program | null; events: PlanEvent[]; today: string; onClose: () => void; onDelete: (p: Program) => void; onDone: (msg: string) => void;
}) {
  const editing = !!program, started = !!program?.start_date;
  const [f, setF] = useState<ProgramDraft>(init);
  const [err, setErr] = useState<Record<string, string | undefined>>({});
  const [ed, setEd] = useState<{ i: number; s: SessDraft } | null>(null);
  const [dirty, setDirty] = useState(false);
  const [askDiscard, setAskDiscard] = useState(false);
  const { busy, run } = useBusy();
  const reqId = useRequestId();
  const evs = events.filter(e => e.event_date >= today).sort((a, b) => a.event_date.localeCompare(b.event_date));
  const ev = f.event_id ? evs.find(e => e.id === f.event_id) ?? null : null;
  const set = <K extends keyof ProgramDraft>(k: K, v: ProgramDraft[K]) => { setF(p => ({ ...p, [k]: v })); setDirty(true); setErr(e => ({ ...e, [k === "event_id" ? "start" : k]: undefined, form: undefined })); };
  const nextMon = addDays(weekStart(today), 7);
  const end = ev ? ev.event_date : f.weeks ? addDays(f.start, f.weeks * 7 - 1) : null;
  const tryClose = () => { if (dirty && !busy) setAskDiscard(true); else if (!busy) onClose(); };

  const save = (activate: boolean) => run(async () => {
    const v = validateProgram(f, activate, started, events);
    if (!v.ok) { setErr(v.errors); return; }
    const input = { expectedVersion: program?.version ?? null, program: v.payload };
    const r = await saveProgramAction({ requestId: reqId(input), ...input }).catch(() => null);
    if (!r) { setErr({ form: "Belum dapat terhubung ke server. Isian tetap ada; coba simpan lagi." }); return; }
    if (!r.ok) { setErr({ form: r.kind === "validation" && r.field && FIELD_MSG[r.field] ? FIELD_MSG[r.field] : r.message }); return; }
    const st = v.payload.start_date;
    onDone(activate ? (st! <= today ? `Program aktif mulai ${st === today ? "hari ini" : shortDate(st!)}.` : `Program dijadwalkan mulai ${shortDate(st!)}.`) + changeMsg(r) : editing ? "Program diperbarui." : "Program disimpan.");
  });

  if (ed) return <SessEditor key={ed.s.id} init={ed.s} isNew={ed.i < 0} onClose={() => setEd(null)} onBack={() => setEd(null)}
    onDel={() => { setF(p => ({ ...p, sessions: p.sessions.filter((_, j) => j !== ed.i) })); setDirty(true); setEd(null); }}
    onSave={ns => { setF(p => ({ ...p, sessions: ed.i < 0 ? [...p.sessions, ns] : p.sessions.map((x, j) => j === ed.i ? ns : x) })); setDirty(true); setErr(e => ({ ...e, sessions: undefined })); setEd(null); }} />;

  const footer = started
    ? <>{editing ? <button className="btn danger" type="button" disabled={busy} onClick={() => onDelete(program!)}><Icon name="trash" size={18} />Hapus</button> : null}<button className="btn pri" type="button" disabled={busy} onClick={() => save(false)}>{busy ? "Menyimpan…" : "Simpan"}</button></>
    : <>{editing ? <button className="icon-btn" type="button" aria-label="Hapus program" disabled={busy} onClick={() => onDelete(program!)}><Icon name="trash" /></button> : null}
      <button className="btn" type="button" disabled={busy} onClick={() => save(false)}>Simpan saja</button>
      <button className="btn pri" type="button" disabled={busy} onClick={() => save(true)}>{busy ? "Menyimpan…" : "Simpan & aktifkan"}</button></>;
  return (
    <Sheet title={editing ? "Ubah program" : "Program baru"} onClose={tryClose} footer={footer}>
      <div className="af">
        <Field id="p-name" label="Nama program" err={err.name}><input id="p-name" className={`inp${err.name ? " bad" : ""}`} maxLength={50} autoComplete="off" placeholder="Persiapan 10K" value={f.name} onChange={e => set("name", e.target.value)} /></Field>
        <div className="field"><label className="lbl" htmlFor="p-ev"><span>Tautkan ke event <span className="opt">(opsional)</span></span></label>
          {evs.length ? <select id="p-ev" className="inp" value={ev ? ev.id : ""} onChange={e => set("event_id", e.target.value || null)}>
            <option value="">Tidak ditautkan</option>{evs.map(e => <option key={e.id} value={e.id}>{e.name} · {shortDate(e.event_date)}</option>)}</select>
            : <p className="sub" style={{ margin: 0 }}>Belum ada event mendatang. Tambahkan di Profil → Event.</p>}</div>
        {!ev ? <div className="field"><span className="lbl">Lama program</span><div className="qd five" role="group" aria-label="Lama program">
          {PROGRAM_WEEKS.map(n => <button type="button" key={n} className="chip" aria-pressed={f.weeks === n} onClick={() => set("weeks", n)}>{n} mgg</button>)}
          <button type="button" className="chip" aria-pressed={!f.weeks} onClick={() => set("weeks", null)}>Tanpa batas</button></div></div> : null}
        <div className="field"><span className="lbl">Mulai</span>
          <div className="dq" role="group" aria-label="Tanggal mulai">
            <button type="button" className="chip" aria-pressed={f.start === today} onClick={() => set("start", today)}>Hari ini</button>
            <button type="button" className="chip" aria-pressed={f.start === nextMon} onClick={() => set("start", nextMon)}>Senin depan</button>
            <label className={`chip dq-c${f.start !== today && f.start !== nextMon ? " on" : ""}${err.start ? " bad" : ""}`}><Icon name="cal" size={16} /><input type="date" aria-label="Tanggal mulai lain" value={f.start} onChange={e => set("start", e.target.value)} /></label>
          </div>
          {err.start ? <p className="err">{err.start}</p> : null}
          <p className="sub" style={{ margin: "2px 0 0" }}>{f.start ? `${shortDate(f.start)} – ${end ? shortDate(end) : "tanpa batas"}` : ""}{ev && f.start ? ` · ${Math.max(1, Math.ceil((daysTo(ev.event_date, f.start) + 1) / 7))} minggu menuju ${ev.name}` : ""}</p>
          {!started ? <p className="sub" style={{ margin: "2px 0 0" }}>&ldquo;Simpan saja&rdquo; menyimpan tanpa menjadwalkan. Tanggal mulai dipakai saat Simpan &amp; aktifkan.</p> : null}
        </div>
        <div className="field"><span className="lbl"><span>Jadwal mingguan</span><span className="opt">{perWeek(f)} sesi latihan</span></span>
          <div className="wked">{WD_ORDER.map(w => { const ss = f.sessions.map((s, i) => [s, i] as const).filter(([s]) => s.weekday === w); return (
            <div className="wk-row" key={w}><span className="wk-d">{DAYS[w]}</span><div className="wk-s">
              {ss.map(([s, i]) => <button type="button" key={s.id} className={`wk-i t-${s.sport_id}`} aria-label={`Ubah sesi ${s.name}, ${DAYS_FULL[w]}`} onClick={() => setEd({ i, s: toSessDraft(s) })}>
                <Icon name={SESS_TYPES[s.sport_id].icon} size={16} /><span>{s.name}</span>{s.distance_m ? <small>{km(s.distance_m)} km</small> : s.duration_min ? <small>{s.duration_min} mnt</small> : null}</button>)}
              <button type="button" className="wk-add" aria-label={`Tambah sesi hari ${DAYS_FULL[w]}`} onClick={() => setEd({ i: -1, s: { id: newId(), weekday: w, type: "run", name: "", km: "", dur: "", notes: "", ex: [] } })}><Icon name="plus" size={16} /></button></div></div>); })}</div>
          {err.sessions ? <p className="err">{err.sessions}</p> : null}</div>
        {started ? <p className="sub">Perubahan berlaku untuk seluruh jadwal program ini. Aktivitas yang sudah tercatat tetap tersimpan.</p> : null}
        {err.form ? <p className="gp-feas risky" role="alert">{err.form}</p> : null}
      </div>
      {askDiscard ? <Confirm c={{ title: "Buang perubahan?", msg: "Perubahan program ini belum disimpan.", ok: "Buang", onOk: () => { setAskDiscard(false); onClose(); } }} onClose={() => setAskDiscard(false)} /> : null}
    </Sheet>
  );
}

function SessEditor({ init, isNew, onSave, onDel, onBack, onClose }: { init: SessDraft; isNew: boolean; onSave: (s: ProgramSession) => void; onDel: () => void; onBack: () => void; onClose: () => void }) {
  const [s, setS] = useState<SessDraft>(init);
  const [err, setErr] = useState<Record<string, string | undefined>>({});
  const set = <K extends keyof SessDraft>(k: K, v: SessDraft[K]) => { setS(p => ({ ...p, [k]: v })); setErr(e => ({ ...e, [k]: undefined })); };
  const setEx = (i: number, k: "name" | "sets" | "reps", v: string) => { setS(p => ({ ...p, ex: p.ex.map((x, j) => j === i ? { ...x, [k]: v } : x) })); setErr(e => ({ ...e, ex: undefined })); };
  const submit = () => { const r = validateSession(s); if (!r.ok) { setErr(r.errors); return; } onSave(r.session); };
  const ph = { run: "Lari santai", gym: "Gym A: tubuh atas", swim: "Renang santai", padel: "Padel", other: "Bersepeda", rest: "Istirahat aktif" }[s.type];
  return (
    <Sheet title={isNew ? "Tambah sesi" : "Ubah sesi"} onClose={onClose} footer={<>{!isNew ? <button className="btn danger" type="button" onClick={onDel}><Icon name="trash" size={18} />Hapus</button> : null}<button className="btn pri" type="button" onClick={submit}>Simpan sesi</button></>}>
      <div className="af">
        <button type="button" className="sub-back" onClick={onBack}><Icon name="left" size={16} />Kembali ke program</button>
        <div className="tgrid six" role="group" aria-label="Jenis sesi">{(Object.keys(SESS_TYPES) as SessType[]).map(k => <button type="button" key={k} className="tg" aria-pressed={s.type === k} onClick={() => set("type", k)}><span><Icon name={SESS_TYPES[k].icon} size={20} /></span>{SESS_TYPES[k].label}</button>)}</div>
        <Field id="ss-name" label="Nama sesi" opt={s.type === "rest"} err={err.name}><input id="ss-name" className={`inp${err.name ? " bad" : ""}`} maxLength={50} autoComplete="off" placeholder={ph} value={s.name} onChange={e => set("name", e.target.value)} /></Field>
        <div className="field"><span className="lbl">Hari</span><div className="wdays" role="group" aria-label="Hari">{WD_ORDER.map(w => <button type="button" key={w} aria-pressed={s.weekday === w} aria-label={DAYS_FULL[w]} onClick={() => set("weekday", w)}>{DAYS[w]}</button>)}</div></div>
        {s.type === "run" ? <Field id="ss-km" label="Target jarak (km)" opt err={err.km}><input id="ss-km" className={`inp${err.km ? " bad" : ""}`} inputMode="decimal" autoComplete="off" placeholder="5" value={s.km} onChange={e => set("km", e.target.value)} /></Field> : null}
        {s.type !== "run" && s.type !== "rest" ? <Field id="ss-dur" label="Durasi (menit)" opt err={err.dur}><input id="ss-dur" className={`inp${err.dur ? " bad" : ""}`} inputMode="numeric" autoComplete="off" placeholder="45" value={s.dur} onChange={e => set("dur", e.target.value)} /></Field> : null}
        {s.type === "gym" ? <div className="field"><span className="lbl">Gerakan <span className="opt">(opsional)</span></span>
          {s.ex.length ? <div className="pex pex-h"><span>Nama</span><span>Set</span><span>Rep</span><span /></div> : null}
          {s.ex.map((x, i) => <div className="pex" key={x.key}>
            <input className="inp" aria-label={`Nama gerakan ${i + 1}`} maxLength={60} placeholder="Squat" value={x.name} onChange={e => setEx(i, "name", e.target.value)} />
            <input className="inp" aria-label={`Set gerakan ${i + 1}`} inputMode="numeric" placeholder="3" value={x.sets} onChange={e => setEx(i, "sets", e.target.value)} />
            <input className="inp" aria-label={`Repetisi gerakan ${i + 1}`} inputMode="numeric" placeholder="10" value={x.reps} onChange={e => setEx(i, "reps", e.target.value)} />
            <button type="button" className="icon-btn sm" aria-label={`Hapus gerakan ${i + 1}`} onClick={() => setS(p => ({ ...p, ex: p.ex.filter((_, j) => j !== i) }))}><Icon name="x" size={16} /></button></div>)}
          {err.ex ? <p className="err">{err.ex}</p> : null}
          <button type="button" className="btn sm add-ex" onClick={() => setS(p => ({ ...p, ex: [...p.ex, { key: newId(), name: "", sets: "", reps: "" }] }))}><Icon name="plus" size={16} />Tambah gerakan</button></div> : null}
        <Field id="ss-det" label="Panduan / catatan" opt err={err.notes}><textarea id="ss-det" className="inp" maxLength={200} placeholder="Misalnya: pace nyaman, masih bisa bicara." value={s.notes} onChange={e => set("notes", e.target.value)} /></Field>
      </div>
    </Sheet>
  );
}

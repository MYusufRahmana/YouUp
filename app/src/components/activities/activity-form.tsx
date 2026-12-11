"use client";
import Link from "next/link";
import { useId, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/icon";
import { Confirm, Field, Sheet } from "@/components/ui/overlays";
import { addDays, formatDate } from "@/domain/dates";
import { formatPace } from "@/domain/pace";
import {
  CONTINUITIES, CONTINUITY_LABEL, SPORTS, SPORT_IDS, TIME_KINDS, TIME_KIND_LABEL,
  activityToDraft, emptyDraft, findSimilar, livePace, serverFieldToDraftKey, validateDraft,
  type Activity, type ActivityDraft, type DraftErrors, type ExerciseDraft, type SetDraft, type SportId
} from "@/domain/activity";
import { newId } from "@/lib/uuid";
import { deleteActivityAction, saveActivityAction } from "@/app/(private)/aktivitas/actions";
import { SPORT_ICON } from "./sport-icon";

/* Tampilan mengikuti ActForm di prototipe.html. Aturan produksi (validasi, requestId, versi, peringatan aktivitas mirip,
   set gym per baris, jenis waktu lari) tetap dari T2. */
type Props = {
  activity: Activity | null; today: string; defaultDate: string; defaultSport: SportId;
  known: Activity[]; exerciseNames: string[]; onClose: () => void; onDone: (message: string) => void;
};
type Notice = { text: string; kind?: string };

const newSet = (from?: SetDraft): SetDraft => ({ key: newId(), reps: from?.reps ?? "", weight: from?.weight ?? "", bodyweight: from?.bodyweight ?? false });
const newExercise = (): ExerciseDraft => ({ key: newId(), name: "", sets: [newSet()] });
const PLACEHOLDER: Record<SportId, string> = { run: "Lari santai pagi", gym: "Gym A: tubuh atas", swim: "Renang gaya bebas", padel: "Padel sore", other: "Bersepeda santai" };
const rpeWord = (n: number) => n <= 3 ? "Ringan" : n <= 6 ? "Sedang" : n <= 8 ? "Berat" : "Maksimal";
/* Label pendek agar tiga pilihan muat satu baris di 375–390 px; nama lengkap tetap di TIME_KIND_LABEL. */
const TIME_KIND_SHORT: Record<(typeof TIME_KINDS)[number], string> = { moving: "Bergerak", elapsed: "Total", unknown: "Tidak tahu" };
const SET_GRID = { gridTemplateColumns: "24px minmax(0,1fr) minmax(0,1.3fr) 42px 40px" };

export function ActivityForm({ activity, today, defaultDate, defaultSport, known, exerciseNames, onClose, onDone }: Props) {
  const uid = useId();
  const initial = useMemo(() => activity ? activityToDraft(activity, newId) : emptyDraft(newId(), defaultDate, defaultSport), [activity, defaultDate, defaultSport]);
  const [draft, setDraft] = useState<ActivityDraft>(initial);
  const [errors, setErrors] = useState<DraftErrors>({});
  const [notice, setNotice] = useState<Notice | null>(null);
  const [similar, setSimilar] = useState<Activity | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState<"delete" | "discard" | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [more, setMore] = useState(Boolean(initial.name || initial.notes));
  const busy = useRef(false);
  const attempt = useRef<{ key: string; requestId: string } | null>(null);
  const deleteAttempt = useRef<string | null>(null);
  const similarAck = useRef<string | null>(null);

  const isEdit = activity !== null;
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);
  const pace = draft.sport === "run" ? livePace(draft.distanceKm, draft.time) : null;
  const fid = (k: string) => `${uid}-${k.replace(/\./g, "-")}`;
  const yday = addDays(today, -1);
  const dq = draft.date === today ? "t" : draft.date === yday ? "y" : "c";

  function update(patch: Partial<ActivityDraft>) {
    setDraft(d => ({ ...d, ...patch }));
    setSimilar(null);
    if (patch.sport !== undefined) { setErrors({}); return; }
    const keys = Object.keys(patch).map(k => k === "distanceKm" ? "distance" : k === "durationMin" ? "duration" : k);
    if (keys.some(k => errors[k] !== undefined) || patch.exercises) setErrors(e => {
      const next = { ...e };
      for (const k of keys) delete next[k];
      if (patch.exercises) for (const k of Object.keys(next)) if (k.startsWith("exercises")) delete next[k];
      return next;
    });
  }
  const aria = (k: string) => ({ id: fid(k), "aria-invalid": errors[k] ? true : undefined, "aria-describedby": errors[k] ? `${fid(k)}-err` : undefined });
  const err = (k: string) => errors[k] ? <p className="err" id={`${fid(k)}-err`}>{errors[k]}</p> : null;
  const setExercise = (i: number, ex: ExerciseDraft) => update({ exercises: draft.exercises.map((e, j) => j === i ? ex : e) });

  function focusFirst(errs: DraftErrors) {
    const first = Object.keys(errs)[0];
    if (!first) return;
    requestAnimationFrame(() => {
      const target = document.getElementById(fid(first)) ?? document.getElementById(`${fid(first)}-err`);
      target?.scrollIntoView({ block: "center", behavior: "smooth" });
      target?.focus({ preventScroll: true });
    });
  }

  async function save() {
    if (busy.current) return;
    setNotice(null);
    const result = validateDraft(draft, today);
    if (!result.ok) { setErrors(result.errors); focusFirst(result.errors); return; }
    setErrors({});
    const expectedVersion = activity?.version ?? null;
    const key = JSON.stringify({ payload: result.payload, expectedVersion });
    const match = findSimilar(result.payload, known);
    if (match && similarAck.current !== key) { setSimilar(match); return; }
    if (attempt.current?.key !== key) attempt.current = { key, requestId: newId() };
    busy.current = true; setSaving(true);
    try {
      const r = await saveActivityAction({ requestId: attempt.current.requestId, expectedVersion, activity: result.payload });
      if (r.ok) {
        attempt.current = null;
        onDone(r.status === "created" ? "Aktivitas tersimpan" : "Perubahan tersimpan");
        return;
      }
      if (r.kind === "validation" && r.field) {
        const k = serverFieldToDraftKey(r.field);
        const errs = { [k]: r.field === "activity_date_future" ? "Tanggal aktivitas tidak boleh di masa depan." : "Periksa isian ini." };
        setErrors(errs); focusFirst(errs);
      }
      if (r.kind === "reused") attempt.current = null;
      setNotice({ text: r.message, kind: r.kind });
    } catch {
      setNotice({ text: "Belum dapat terhubung ke server. Isi form tetap ada; coba simpan lagi.", kind: "network" });
    } finally {
      busy.current = false; setSaving(false);
    }
  }

  async function remove() {
    if (!activity || busy.current) return;
    busy.current = true; setDeleting(true);
    deleteAttempt.current ??= newId();
    try {
      const r = await deleteActivityAction({ requestId: deleteAttempt.current, id: activity.id, expectedVersion: activity.version });
      if (r.ok) { onDone("Aktivitas dihapus"); return; }
      if (r.kind !== "network") deleteAttempt.current = null;
      setConfirm(null);
      setNotice({ text: r.kind === "conflict" ? "Aktivitas ini sudah diubah di tempat lain, jadi belum dihapus. Muat ulang lalu periksa lagi." : r.message, kind: r.kind });
    } catch {
      setConfirm(null);
      setNotice({ text: "Belum dapat terhubung ke server. Aktivitas belum dihapus; coba lagi.", kind: "network" });
    } finally {
      busy.current = false; setDeleting(false);
    }
  }

  const requestClose = () => { if (saving || deleting) return; if (dirty) setConfirm("discard"); else onClose(); };
  const big = (k: "distanceKm" | "time" | "durationMin", errKey: string, label: string, unit: string, ph: string, mode: "decimal" | "numeric") => (
    <label className={`big${errors[errKey] ? " bad" : ""}`} htmlFor={fid(errKey)}>
      <span>{label}</span>
      <span className="big-in"><input {...aria(errKey)} inputMode={mode} placeholder={ph} autoComplete="off" value={draft[k]} onChange={e => update({ [k]: e.target.value })} />{unit ? <i>{unit}</i> : null}</span>
    </label>
  );

  return (
    <>
      <Sheet title={isEdit ? "Ubah aktivitas" : "Tambah aktivitas"} onClose={requestClose}
        footer={<>
          {isEdit && <button type="button" className="btn danger" onClick={() => setConfirm("delete")} disabled={saving || deleting}><Icon name="trash" size={18} />Hapus</button>}
          <button type="submit" form={fid("form")} className="btn pri" disabled={saving || deleting} aria-busy={saving}>{saving ? "Menyimpan…" : "Simpan"}</button>
        </>}>
        <form id={fid("form")} className="af" noValidate onSubmit={e => { e.preventDefault(); void save(); }}>
          {notice && (
            <div className="gp-feas risky" role="alert">
              <Icon name="alert" size={18} />
              <div>
                <p>{notice.text}</p>
                {notice.kind === "conflict" && <button type="button" className="btn sm" onClick={onClose}>Tutup dan lihat versi terbaru</button>}
                {notice.kind === "auth" && <Link className="btn sm" href="/login" target="_blank" rel="noopener">Masuk ulang di tab baru</Link>}
              </div>
            </div>
          )}

          <div className="tgrid" role="group" aria-label="Jenis olahraga">
            {SPORT_IDS.map(id => (
              <button type="button" key={id} className="tg" aria-pressed={draft.sport === id} onClick={() => update({ sport: id })}>
                <span><Icon name={SPORT_ICON[id]} size={22} /></span>{SPORTS[id].label}
              </button>
            ))}
          </div>

          <div className="dq" role="group" aria-label="Tanggal">
            <button type="button" className="chip" aria-pressed={dq === "t"} onClick={() => update({ date: today })}>Hari ini</button>
            <button type="button" className="chip" aria-pressed={dq === "y"} onClick={() => update({ date: yday })}>Kemarin</button>
            <label className={`chip dq-c${dq === "c" ? " on" : ""}${errors.date ? " bad" : ""}`}><Icon name="cal" size={16} /><input type="date" aria-label="Tanggal lain" max={today} value={draft.date} {...aria("date")} onChange={e => update({ date: e.target.value })} /></label>
          </div>
          {err("date")}

          <div className="metric">
            {draft.sport === "run" ? <>
              <div className="g2">{big("distanceKm", "distance", "Jarak", "km", "0,0", "decimal")}{big("time", "time", "Waktu", "", "00:00", "numeric")}</div>
              <div className="pace" aria-live="polite"><span>Pace rata-rata</span><b>{pace === null ? "–:–– /km" : formatPace(pace).replace("/km", " /km")}</b></div>
            </> : <>
              <div className={SPORTS[draft.sport].distance === "optional" ? "g2" : ""}>
                {big("durationMin", "duration", "Durasi", "menit", "0", "numeric")}
                {SPORTS[draft.sport].distance === "optional" ? big("distanceKm", "distance", "Jarak (opsional)", "km", "–", "decimal") : null}
              </div>
              <div className="qd" role="group" aria-label="Durasi cepat">
                {[30, 45, 60, 90].map(m => <button key={m} type="button" className="chip" aria-pressed={draft.durationMin === String(m)} onClick={() => update({ durationMin: String(m) })}>{m} mnt</button>)}
              </div>
            </>}
          </div>
          {err("distance")}{err("time")}{err("duration")}

          {draft.sport === "run" && <>
            <div className="field"><span className="lbl">Jenis waktu</span>
              <div className="seg3" role="group" aria-label="Jenis waktu">
                {TIME_KINDS.map(k => <button type="button" key={k} title={TIME_KIND_LABEL[k]} aria-pressed={draft.timeKind === k} onClick={() => update({ timeKind: k })}>{TIME_KIND_SHORT[k]}</button>)}
              </div>
            </div>
            <div className="field"><span className="lbl">Cara lari</span>
              <div className="seg2" role="group" aria-label="Cara lari">
                {CONTINUITIES.map(c => <button type="button" key={c} aria-pressed={draft.continuity === c} onClick={() => update({ continuity: c })}>{CONTINUITY_LABEL[c]}</button>)}
              </div>
            </div>
            <div className="field"><span className="lbl"><span>Rasa usaha <span className="opt">(opsional)</span></span><span className="opt">{draft.rpe ? rpeWord(draft.rpe) : ""}</span></span>
              <div className="rpe" role="group" aria-label="Rasa usaha 1 sampai 10">
                {Array.from({ length: 10 }, (_, i) => i + 1).map(v => (
                  <button key={v} type="button" aria-label={`Rasa usaha ${v}`} aria-pressed={draft.rpe === v} className={draft.rpe !== null && v <= draft.rpe ? "on" : ""} onClick={() => update({ rpe: draft.rpe === v ? null : v })}>{v}</button>
                ))}
              </div>
            </div>
          </>}

          {draft.sport === "gym" && (
            <div className="field"><span className="lbl">Gerakan <span className="opt">(opsional)</span></span>
              <datalist id={fid("names")}>{exerciseNames.map(n => <option key={n} value={n} />)}</datalist>
              {draft.exercises.map((ex, i) => (
                <div className="ex" key={ex.key}>
                  <div className="ex-top"><span className="ex-n">{i + 1}</span>
                    <input className={`inp${errors[`exercises.${i}.name`] ? " bad" : ""}`} list={fid("names")} aria-label={`Nama gerakan ${i + 1}`} placeholder="Nama gerakan, misalnya Squat" autoComplete="off" value={ex.name} {...aria(`exercises.${i}.name`)} onChange={e => setExercise(i, { ...ex, name: e.target.value })} />
                    <button type="button" className="icon-btn sm" aria-label={`Hapus gerakan ${i + 1}`} onClick={() => update({ exercises: draft.exercises.filter((_, j) => j !== i) })}><Icon name="x" size={18} /></button>
                  </div>
                  {err(`exercises.${i}.name`)}
                  <div className="sets-h" style={SET_GRID} aria-hidden="true"><span>Set</span><span>Repetisi</span><span>Beban kg</span><span>BW</span><span /></div>
                  {ex.sets.map((s, j) => {
                    const put = (patch: Partial<SetDraft>) => setExercise(i, { ...ex, sets: ex.sets.map((x, k) => k === j ? { ...x, ...patch } : x) });
                    const rk = `exercises.${i}.sets.${j}.reps`, wk = `exercises.${i}.sets.${j}.weight`;
                    return (
                      <div key={s.key}>
                        <div className="set" style={SET_GRID}>
                          <span className="set-n">{j + 1}</span>
                          <input className={`inp sm${errors[rk] ? " bad" : ""}`} inputMode="numeric" aria-label={`Repetisi set ${j + 1} gerakan ${i + 1}`} placeholder="10" value={s.reps} {...aria(rk)} onChange={e => put({ reps: e.target.value })} />
                          {s.bodyweight
                            ? <span className="bw">BW</span>
                            : <input className={`inp sm${errors[wk] ? " bad" : ""}`} inputMode="decimal" aria-label={`Beban kg set ${j + 1} gerakan ${i + 1}`} placeholder="–" value={s.weight} {...aria(wk)} onChange={e => put({ weight: e.target.value })} />}
                          <button type="button" className={`bw-t${s.bodyweight ? " on" : ""}`} aria-pressed={s.bodyweight} aria-label={`Bodyweight set ${j + 1} gerakan ${i + 1}`} onClick={() => put({ bodyweight: !s.bodyweight, weight: "" })}>BW</button>
                          <button type="button" className="icon-btn sm" aria-label={`Hapus set ${j + 1} gerakan ${i + 1}`} onClick={() => setExercise(i, { ...ex, sets: ex.sets.filter((_, k) => k !== j) })}><Icon name="x" size={16} /></button>
                        </div>
                        {err(rk)}{err(wk)}
                      </div>
                    );
                  })}
                  {err(`exercises.${i}.sets`)}
                  <button type="button" className="btn ghost sm" onClick={() => setExercise(i, { ...ex, sets: [...ex.sets, newSet(ex.sets.at(-1))] })} disabled={ex.sets.length >= 50}><Icon name="plus" size={16} />Tambah set</button>
                </div>
              ))}
              {err("exercises")}
              <button type="button" className="btn sm add-ex" onClick={() => update({ exercises: [...draft.exercises, newExercise()] })} disabled={draft.exercises.length >= 30}><Icon name="plus" size={16} />Tambah gerakan</button>
            </div>
          )}

          <button type="button" className="more" aria-expanded={more} aria-controls={fid("more")} onClick={() => setMore(m => !m)}><span>Nama & catatan</span><Icon name="down" size={18} /></button>
          <div className="more-b" id={fid("more")} hidden={!more}>
            <Field id={fid("name")} label="Nama aktivitas" opt><input {...aria("name")} className="inp" placeholder={PLACEHOLDER[draft.sport]} maxLength={60} autoComplete="off" value={draft.name} onChange={e => update({ name: e.target.value })} /></Field>{err("name")}
            <Field id={fid("notes")} label="Catatan" opt><textarea {...aria("notes")} className="inp" maxLength={500} placeholder="Bagaimana rasanya?" value={draft.notes} onChange={e => update({ notes: e.target.value })} /></Field>{err("notes")}
          </div>

          {similar && (
            <div className="gp-feas hard" role="alert">
              <Icon name="alert" size={18} />
              <div>
                <p>Sudah ada <b>{similar.name}</b> pada {formatDate(similar.activity_date)} dengan angka serupa. Aktivitas tidak akan digabung atau dihapus otomatis.</p>
                <div className="sess-a" style={{ marginTop: 10 }}>
                  <button type="button" className="btn sm" onClick={() => setSimilar(null)}>Periksa dulu</button>
                  <button type="button" className="btn sm pri" onClick={() => {
                    const r = validateDraft(draft, today);
                    if (r.ok) similarAck.current = JSON.stringify({ payload: r.payload, expectedVersion: activity?.version ?? null });
                    setSimilar(null); void save();
                  }}>Tetap simpan</button>
                </div>
              </div>
            </div>
          )}
        </form>
      </Sheet>
      {confirm === "delete" && activity && (
        <Confirm busy={deleting} onClose={() => setConfirm(null)}
          c={{ title: "Hapus aktivitas?", msg: `"${activity.name}" pada ${formatDate(activity.activity_date)} akan dihapus. Streak dan api tanggal itu dihitung ulang.`, ok: "Hapus", onOk: remove }} />
      )}
      {confirm === "discard" && (
        <Confirm onClose={() => setConfirm(null)}
          c={{ title: "Buang perubahan?", msg: "Isi form yang belum disimpan akan hilang.", ok: "Buang", onOk: () => { setConfirm(null); onClose(); } }} />
      )}
    </>
  );
}

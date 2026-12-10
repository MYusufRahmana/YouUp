"use client";
import Link from "next/link";
import { useId, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/icon";
import { addDays, formatDate } from "@/domain/dates";
import { formatPace } from "@/domain/pace";
import {
  CONTINUITIES, CONTINUITY_LABEL, SPORTS, SPORT_IDS, TIME_KINDS, TIME_KIND_LABEL,
  activityToDraft, emptyDraft, findSimilar, livePace, serverFieldToDraftKey, validateDraft,
  type Activity, type ActivityDraft, type DraftErrors, type ExerciseDraft, type SetDraft, type SportId
} from "@/domain/activity";
import { newId } from "@/lib/uuid";
import { deleteActivityAction, saveActivityAction } from "@/app/(private)/aktivitas/actions";
import { ConfirmDialog, Sheet } from "./overlays";
import { SPORT_ICON } from "./sport-icon";

type Props = {
  activity: Activity | null; today: string; defaultDate: string; defaultSport: SportId;
  known: Activity[]; exerciseNames: string[]; onClose: () => void; onDone: (message: string) => void;
};
type Notice = { tone: "error" | "warn"; text: string; kind?: string };

const newSet = (from?: SetDraft): SetDraft => ({ key: newId(), reps: from?.reps ?? "", weight: from?.weight ?? "", bodyweight: from?.bodyweight ?? false });
const newExercise = (): ExerciseDraft => ({ key: newId(), name: "", sets: [newSet()] });
const RPE_LABEL = ["", "Sangat ringan", "Sangat ringan", "Ringan", "Ringan", "Sedang", "Sedang", "Berat", "Berat", "Sangat berat", "Maksimal"];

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
  const [showMore, setShowMore] = useState(Boolean(initial.name || initial.notes));
  const busy = useRef(false);
  const attempt = useRef<{ key: string; requestId: string } | null>(null);
  const deleteAttempt = useRef<string | null>(null);
  const similarAck = useRef<string | null>(null);

  const isEdit = activity !== null;
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);
  const pace = draft.sport === "run" ? livePace(draft.distanceKm, draft.time) : null;
  const fid = (k: string) => `${uid}-${k.replace(/\./g, "-")}`;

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
  const field = (k: string) => ({ id: fid(k), "aria-invalid": errors[k] ? true : undefined, "aria-describedby": errors[k] ? `${fid(k)}-err` : undefined });
  const err = (k: string) => errors[k] ? <p className="field-error" id={`${fid(k)}-err`}>{errors[k]}</p> : null;
  const setExercise = (i: number, ex: ExerciseDraft) => update({ exercises: draft.exercises.map((e, j) => j === i ? ex : e) });

  function focusFirst(errs: DraftErrors) {
    const first = Object.keys(errs)[0];
    if (!first) return;
    requestAnimationFrame(() => {
      const target = document.getElementById(fid(first)) ?? document.getElementById(`${fid(first)}-err`);
      target?.scrollIntoView({ block: "center" });
      target?.focus();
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
      setNotice({ tone: "error", text: r.message, kind: r.kind });
    } catch {
      setNotice({ tone: "error", text: "Belum dapat terhubung ke server. Isi form tetap ada; coba simpan lagi.", kind: "network" });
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
      setNotice({ tone: "error", text: r.kind === "conflict" ? "Aktivitas ini sudah diubah di tempat lain, jadi belum dihapus. Muat ulang lalu periksa lagi." : r.message, kind: r.kind });
    } catch {
      setConfirm(null);
      setNotice({ tone: "error", text: "Belum dapat terhubung ke server. Aktivitas belum dihapus; coba lagi.", kind: "network" });
    } finally {
      busy.current = false; setDeleting(false);
    }
  }

  const requestClose = () => { if (saving || deleting) return; if (dirty) setConfirm("discard"); else onClose(); };

  return (
    <>
      <Sheet title={isEdit ? "Ubah aktivitas" : "Tambah aktivitas"} onRequestClose={requestClose}
        footer={<>
          {isEdit && <button type="button" className="button danger-ghost" onClick={() => setConfirm("delete")} disabled={saving || deleting}><Icon name="trash" size={18} />Hapus</button>}
          <button type="button" className="button primary" onClick={save} disabled={saving || deleting} aria-busy={saving}>{saving ? "Menyimpan…" : isEdit ? "Simpan perubahan" : "Simpan"}</button>
        </>}>
        <form className="act-form" noValidate onSubmit={e => { e.preventDefault(); void save(); }}>
          {notice && (
            <div className={`form-notice ${notice.tone}`} role="alert">
              <p>{notice.text}</p>
              {notice.kind === "conflict" && <button type="button" className="link-button" onClick={onClose}>Tutup dan lihat versi terbaru (isi form ini dibuang)</button>}
              {notice.kind === "auth" && <Link className="link-button" href="/login" target="_blank" rel="noopener">Masuk ulang di tab baru</Link>}
            </div>
          )}

          <fieldset className="type-grid">
            <legend className="field-label">Jenis olahraga</legend>
            {SPORT_IDS.map(id => (
              <label key={id} className="type-cell">
                <input type="radio" name="sport" value={id} checked={draft.sport === id} onChange={() => update({ sport: id })} />
                <span className="type-icon"><Icon name={SPORT_ICON[id]} size={22} /></span>
                <span>{SPORTS[id].label}</span>
              </label>
            ))}
          </fieldset>

          <div className="field">
            <span className="field-label" id={`${fid("date")}-label`}>Tanggal</span>
            <div className="date-quick" role="group" aria-labelledby={`${fid("date")}-label`}>
              <button type="button" className="chip" aria-pressed={draft.date === today} onClick={() => update({ date: today })}>Hari ini</button>
              <button type="button" className="chip" aria-pressed={draft.date === addDays(today, -1)} onClick={() => update({ date: addDays(today, -1) })}>Kemarin</button>
              <input type="date" className="input date-input" max={today} value={draft.date} aria-label="Pilih tanggal" {...field("date")} onChange={e => update({ date: e.target.value })} />
            </div>
            {err("date")}
          </div>

          {draft.sport === "run" ? (
            <div className="metric-card">
              <div className="big-inputs">
                <label className="big-input">
                  <span>Jarak</span>
                  <span className="big-row"><input inputMode="decimal" autoComplete="off" placeholder="5,2" value={draft.distanceKm} {...field("distance")} onChange={e => update({ distanceKm: e.target.value })} /><em>km</em></span>
                </label>
                <label className="big-input">
                  <span>Waktu</span>
                  <span className="big-row"><input inputMode="numeric" autoComplete="off" placeholder="33:48" value={draft.time} {...field("time")} onChange={e => update({ time: e.target.value })} /></span>
                </label>
              </div>
              {err("distance")}{err("time")}
              <p className="pace-row" aria-live="polite"><span>Pace rata-rata</span><b>{pace === null ? "—" : formatPace(pace)}</b></p>
              <p className="hint">Waktu: mm:dd atau j:mm:dd. Jarak boleh memakai koma atau titik.</p>
            </div>
          ) : (
            <div className="metric-card">
              <div className={SPORTS[draft.sport].distance === "optional" ? "two-col" : ""}>
                <label className="field">
                  <span className="field-label">Durasi (menit)</span>
                  <input className="input" inputMode="numeric" autoComplete="off" placeholder="45" value={draft.durationMin} {...field("duration")} onChange={e => update({ durationMin: e.target.value })} />
                </label>
                {SPORTS[draft.sport].distance === "optional" && (
                  <label className="field">
                    <span className="field-label">Jarak km <i>(opsional)</i></span>
                    <input className="input" inputMode="decimal" autoComplete="off" placeholder="1,5" value={draft.distanceKm} {...field("distance")} onChange={e => update({ distanceKm: e.target.value })} />
                  </label>
                )}
              </div>
              {err("duration")}{err("distance")}
              <div className="chip-wrap" role="group" aria-label="Durasi cepat">
                {[30, 45, 60, 90].map(m => <button key={m} type="button" className="chip" aria-pressed={draft.durationMin === String(m)} onClick={() => update({ durationMin: String(m) })}>{m} mnt</button>)}
              </div>
              {draft.sport !== "gym" && <p className="hint">Jarak {SPORTS[draft.sport].label.toLowerCase()} tidak dihitung sebagai km lari.</p>}
            </div>
          )}

          {draft.sport === "run" && (
            <>
              <fieldset className="field">
                <legend className="field-label">Jenis waktu</legend>
                <div className="seg3">
                  {TIME_KINDS.map(k => <label key={k} className="seg-option"><input type="radio" name="time_kind" checked={draft.timeKind === k} onChange={() => update({ timeKind: k })} /><span>{TIME_KIND_LABEL[k]}</span></label>)}
                </div>
              </fieldset>
              <fieldset className="field">
                <legend className="field-label">Cara lari</legend>
                <div className="seg2">
                  {CONTINUITIES.map(c => <label key={c} className="seg-option"><input type="radio" name="continuity" checked={draft.continuity === c} onChange={() => update({ continuity: c })} /><span>{CONTINUITY_LABEL[c]}</span></label>)}
                </div>
              </fieldset>
              <fieldset className="field">
                <legend className="field-label rpe-legend">RPE <i>(opsional)</i><span>{draft.rpe ? `${draft.rpe} · ${RPE_LABEL[draft.rpe]}` : "Belum diisi"}</span></legend>
                <div className="rpe-scale">
                  {Array.from({ length: 10 }, (_, i) => i + 1).map(v => (
                    <button key={v} type="button" aria-pressed={draft.rpe === v} aria-label={`RPE ${v}`} className={`rpe ${draft.rpe !== null && v <= draft.rpe ? (v >= 7 ? "hot" : "warm") : ""}`} onClick={() => update({ rpe: draft.rpe === v ? null : v })}>{v}</button>
                  ))}
                </div>
                {draft.rpe !== null && <button type="button" className="link-button" onClick={() => update({ rpe: null })}>Kosongkan RPE</button>}
              </fieldset>
            </>
          )}

          {draft.sport === "gym" && (
            <section className="gym-list" aria-label="Gerakan gym">
              <datalist id={fid("names")}>{exerciseNames.map(n => <option key={n} value={n} />)}</datalist>
              {draft.exercises.length === 0 && <p className="hint">Gerakan opsional. Tambahkan bila ingin mencatat set, repetisi, dan beban.</p>}
              {draft.exercises.map((ex, i) => (
                <div key={ex.key} className="gym-card">
                  <div className="gym-head">
                    <span className="gym-num" aria-hidden="true">{i + 1}</span>
                    <input className="input" list={fid("names")} placeholder="Nama gerakan" aria-label={`Nama gerakan ${i + 1}`} value={ex.name} {...field(`exercises.${i}.name`)} onChange={e => setExercise(i, { ...ex, name: e.target.value })} />
                    <button type="button" className="icon-button" aria-label={`Hapus gerakan ${i + 1}`} onClick={() => update({ exercises: draft.exercises.filter((_, j) => j !== i) })}><Icon name="trash" size={18} /></button>
                  </div>
                  {err(`exercises.${i}.name`)}
                  <div className="set-table" role="group" aria-label={`Set gerakan ${i + 1}`}>
                    <div className="set-row set-labels" aria-hidden="true"><span>Set</span><span>Repetisi</span><span>Beban kg</span><span>BW</span><span /></div>
                    {ex.sets.map((s, j) => {
                      const put = (patch: Partial<SetDraft>) => setExercise(i, { ...ex, sets: ex.sets.map((x, k) => k === j ? { ...x, ...patch } : x) });
                      return (
                        <div key={s.key}>
                          <div className="set-row">
                            <span className="set-no">{j + 1}</span>
                            <input className="input" inputMode="numeric" aria-label={`Repetisi set ${j + 1} gerakan ${i + 1}`} value={s.reps} {...field(`exercises.${i}.sets.${j}.reps`)} onChange={e => put({ reps: e.target.value })} />
                            <input className="input" inputMode="decimal" aria-label={`Beban kg set ${j + 1} gerakan ${i + 1}`} placeholder={s.bodyweight ? "BW" : "—"} disabled={s.bodyweight} value={s.bodyweight ? "" : s.weight} {...field(`exercises.${i}.sets.${j}.weight`)} onChange={e => put({ weight: e.target.value })} />
                            <label className="bw-toggle"><input type="checkbox" checked={s.bodyweight} onChange={e => put({ bodyweight: e.target.checked, weight: "" })} /><span className="sr-only">Bodyweight set {j + 1} gerakan {i + 1}</span></label>
                            <button type="button" className="icon-button sm" aria-label={`Hapus set ${j + 1} gerakan ${i + 1}`} onClick={() => setExercise(i, { ...ex, sets: ex.sets.filter((_, k) => k !== j) })}><Icon name="x" size={16} /></button>
                          </div>
                          {err(`exercises.${i}.sets.${j}.reps`)}{err(`exercises.${i}.sets.${j}.weight`)}
                        </div>
                      );
                    })}
                    {err(`exercises.${i}.sets`)}
                    <button type="button" className="link-button" onClick={() => setExercise(i, { ...ex, sets: [...ex.sets, newSet(ex.sets.at(-1))] })} disabled={ex.sets.length >= 50}>+ Tambah set</button>
                  </div>
                </div>
              ))}
              {err("exercises")}
              <p className="hint">Beban kosong = tidak dicatat. Isi 0 untuk 0 kg. Centang BW untuk bodyweight.</p>
              <button type="button" className="add-dashed" onClick={() => update({ exercises: [...draft.exercises, newExercise()] })} disabled={draft.exercises.length >= 30}><Icon name="plus" size={18} />Tambah gerakan</button>
            </section>
          )}

          <div className="more">
            <button type="button" className="more-toggle" aria-expanded={showMore} aria-controls={fid("more")} onClick={() => setShowMore(v => !v)}>Nama & catatan <span aria-hidden="true">{showMore ? "−" : "+"}</span></button>
            <div id={fid("more")} hidden={!showMore}>
              <label className="field">
                <span className="field-label">Nama <i>(opsional)</i></span>
                <input className="input" maxLength={80} placeholder={SPORTS[draft.sport].label} value={draft.name} {...field("name")} onChange={e => update({ name: e.target.value })} />
              </label>
              {err("name")}
              <label className="field">
                <span className="field-label">Catatan <i>(opsional)</i></span>
                <textarea className="input" rows={3} maxLength={600} value={draft.notes} {...field("notes")} onChange={e => update({ notes: e.target.value })} />
              </label>
              {err("notes")}
            </div>
          </div>

          {similar && (
            <div className="form-notice warn" role="alert">
              <p>Sudah ada <b>{similar.name}</b> pada {formatDate(similar.activity_date)} dengan angka serupa. Aktivitas tidak akan digabung atau dihapus otomatis.</p>
              <div className="notice-actions">
                <button type="button" className="button secondary sm" onClick={() => setSimilar(null)}>Periksa dulu</button>
                <button type="button" className="button primary sm" onClick={() => {
                  const r = validateDraft(draft, today);
                  if (r.ok) similarAck.current = JSON.stringify({ payload: r.payload, expectedVersion: activity?.version ?? null });
                  setSimilar(null); void save();
                }}>Tetap simpan</button>
              </div>
            </div>
          )}
          <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
        </form>
      </Sheet>
      {confirm === "delete" && activity && (
        <ConfirmDialog title="Hapus aktivitas?" danger busy={deleting} action="Hapus"
          message={`${activity.name} pada ${formatDate(activity.activity_date)} beserta seluruh detailnya akan dihapus.`}
          onCancel={() => setConfirm(null)} onConfirm={() => void remove()} />
      )}
      {confirm === "discard" && (
        <ConfirmDialog title="Buang perubahan?" danger action="Buang" message="Isi form yang belum disimpan akan hilang."
          onCancel={() => setConfirm(null)} onConfirm={() => { setConfirm(null); onClose(); }} />
      )}
    </>
  );
}

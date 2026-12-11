"use client";
import { Icon } from "@/components/icon";
import { CONTINUITY_LABEL, SPORTS, formatClock, type Activity, type GymExercise } from "@/domain/activity";
import { paceSeconds } from "@/domain/pace";
import { fmtNum } from "@/lib/date-labels";
import { SPORT_ICON } from "./sport-icon";

/* ActCard dan ActRow dari prototipe.html, dibaca dari bentuk data produksi. Metrik yang tidak tercatat tidak ditampilkan. */
const km = (m: number) => `${fmtNum(Math.round(m / 10) / 100)} km`;
const mins = (s: number) => `${Math.round(s / 60)} mnt`;
const paceText = (a: Activity) => { const p = a.distance_m && a.run ? paceSeconds(a.distance_m, a.run.time_s) : null; return p === null ? null : `${formatClock(p)}/km`; };
const setCount = (ex: GymExercise[]) => ex.reduce((s, e) => s + e.sets.length, 0);
const weight = (s: GymExercise["sets"][number]) => s.bodyweight ? " BW" : s.weight_kg === null ? "" : ` @${fmtNum(s.weight_kg)} kg`;
function exerciseText(e: GymExercise) {
  const same = e.sets.every(s => s.reps === e.sets[0].reps && s.bodyweight === e.sets[0].bodyweight && s.weight_kg === e.sets[0].weight_kg);
  if (same && e.sets.length) return `${e.name} ${e.sets.length}×${e.sets[0].reps}${weight(e.sets[0])}`;
  return `${e.name} ${e.sets.map(s => `${s.reps}${weight(s)}`).join(", ")}`;
}

function metaOf(a: Activity): React.ReactNode[] {
  if (a.sport_id === "run" && a.run) return [a.distance_m !== null ? <b>{km(a.distance_m)}</b> : null, formatClock(a.run.time_s), paceText(a), CONTINUITY_LABEL[a.run.continuity], a.run.rpe ? `Usaha ${a.run.rpe}/10` : null];
  if (a.sport_id === "gym" && a.exercises.length) return [<b key="g">{a.exercises.length} gerakan</b>, `${setCount(a.exercises)} set`, a.duration_s !== null ? mins(a.duration_s) : null];
  return [a.duration_s !== null ? <b>{mins(a.duration_s)}</b> : null, a.distance_m !== null ? km(a.distance_m) : null];
}

export function ActCard({ a, showType, onEdit, onDelete }: { a: Activity; showType?: boolean; onEdit: (a: Activity) => void; onDelete: (a: Activity) => void }) {
  const gymList = a.sport_id === "gym" ? a.exercises.map(exerciseText).join(", ") : "";
  return (
    <article className="card act">
      <span className={`ti t-${a.sport_id}`}><Icon name={SPORT_ICON[a.sport_id]} /></span>
      <div className="act-b"><h3>{a.name}</h3>
        <ul className="meta">{showType ? <li>{SPORTS[a.sport_id].label}</li> : null}{metaOf(a).filter(Boolean).map((m, i) => <li key={i}>{m}</li>)}</ul>
        {gymList ? <p className="note">{gymList}</p> : null}
        {a.notes ? <p className="note">{a.notes}</p> : null}
      </div>
      <div className="act-x">
        <button type="button" className="icon-btn sm" aria-label={`Ubah ${a.name}`} onClick={() => onEdit(a)}><Icon name="edit" size={18} /></button>
        <button type="button" className="icon-btn sm" aria-label={`Hapus ${a.name}`} onClick={() => onDelete(a)}><Icon name="trash" size={18} /></button>
      </div>
    </article>
  );
}

export function ActRow({ a, onOpen }: { a: Activity; onOpen: (a: Activity) => void }) {
  let main: string, sub: (string | null)[];
  if (a.sport_id === "run" && a.run) { main = a.distance_m !== null ? km(a.distance_m) : "—"; sub = [formatClock(a.run.time_s), paceText(a), CONTINUITY_LABEL[a.run.continuity]]; }
  else if (a.sport_id === "gym") { main = a.duration_s !== null ? mins(a.duration_s) : "—"; sub = a.exercises.length ? [`${a.exercises.length} gerakan`, `${setCount(a.exercises)} set`] : [SPORTS.gym.label]; }
  else { main = a.duration_s !== null ? mins(a.duration_s) : "—"; sub = [SPORTS[a.sport_id].label, a.distance_m !== null ? km(a.distance_m) : null]; }
  return (
    <li><button type="button" className="arow" aria-label={`Buka ${a.name}`} onClick={() => onOpen(a)}>
      <span className={`ti t-${a.sport_id}`}><Icon name={SPORT_ICON[a.sport_id]} /></span>
      <span className="arow-b"><span className="arow-n">{a.name}</span><span className="arow-s">{sub.filter(Boolean).map((x, i) => <span key={i}>{x}</span>)}</span></span>
      <span className="arow-m">{main}</span>
    </button></li>
  );
}

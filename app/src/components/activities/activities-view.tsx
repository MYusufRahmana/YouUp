"use client";
import Link from "next/link";
import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icon";
import { SPORT_ICON } from "./sport-icon";
import { formatDate } from "@/domain/dates";
import { formatPace } from "@/domain/pace";
import {
  SPORTS, SPORT_IDS, activityMeta, filterToQuery, formatDuration, groupByDate, summarize,
  type Activity, type ActivityFilter, type Period
} from "@/domain/activity";
import { ActivityForm } from "./activity-form";
import { Toast } from "./overlays";

const PERIODS: { id: Period; label: string }[] = [{ id: "all", label: "Semua" }, { id: "7", label: "7 hari" }, { id: "30", label: "30 hari" }, { id: "day", label: "Tanggal" }];
const fmt = (n: number, digits = 1) => new Intl.NumberFormat("id-ID", { maximumFractionDigits: digits }).format(n);

type Props = { today: string; filter: ActivityFilter; items: Activity[]; truncated: boolean; loadFailed: boolean; exerciseNames: string[] };
type FormState = { mode: "create" } | { mode: "edit"; activity: Activity } | null;

export function ActivitiesView({ today, filter, items, truncated, loadFailed, exerciseNames }: Props) {
  const router = useRouter();
  const [form, setForm] = useState<FormState>(null);
  const [toast, setToast] = useState<string | null>(null);
  const clearToast = useCallback(() => setToast(null), []);
  const summary = summarize(items);
  const groups = groupByDate(items);
  const href = (f: Partial<ActivityFilter>) => `/aktivitas${filterToQuery({ ...filter, ...f })}`;
  const filtered = filter.sport !== null || filter.period !== "all";

  return (
    <>
      <header className="page-heading act-heading">
        <div><h1>Aktivitas</h1><p>Riwayat olahraga Anda, dalam satu tempat.</p></div>
        <button type="button" className="button primary sm" onClick={() => setForm({ mode: "create" })}><Icon name="plus" size={18} />Tambah</button>
      </header>

      <section className="act-summary card" aria-label="Ringkasan filter ini">
        <div><strong>{loadFailed ? "—" : summary.count}</strong><span>aktivitas</span></div>
        <div><strong>{summary.runKm === null ? "—" : fmt(summary.runKm, 2)}</strong><span>km lari</span></div>
        <div><strong>{summary.durationS === null ? "—" : fmt(summary.durationS / 3600)}</strong><span>jam</span></div>
      </section>
      {summary.runPaceKind && (
        <p className="act-pace-note">
          {summary.runPace !== null
            ? <>Pace rata-rata lari: <b>{formatPace(summary.runPace)}</b> ({summary.runPaceKind === "moving" ? "waktu bergerak" : "waktu total"})</>
            : summary.runPaceKind === "mixed" ? "Pace gabungan tidak dihitung karena jenis waktu lari berbeda (bergerak dan total)." : "Pace gabungan tidak dihitung karena jenis waktu lari tidak diketahui."}
        </p>
      )}

      <nav className="chip-row" aria-label="Filter jenis olahraga">
        <Link href={href({ sport: null })} className="chip" aria-current={filter.sport === null ? "true" : undefined}>Semua</Link>
        {SPORT_IDS.map(id => <Link key={id} href={href({ sport: id })} className="chip" aria-current={filter.sport === id ? "true" : undefined}>{SPORTS[id].label}</Link>)}
      </nav>
      <nav className="segmented" aria-label="Filter periode">
        {PERIODS.map(p => (
          <Link key={p.id} href={href(p.id === "day" ? { period: "day", date: filter.date ?? today } : { period: p.id, date: null })} aria-current={filter.period === p.id ? "true" : undefined}>{p.label}</Link>
        ))}
      </nav>
      {filter.period === "day" && (
        <label className="act-date-filter">
          <span>Tanggal</span>
          <input type="date" max={today} value={filter.date ?? today}
            onChange={e => { if (e.target.value && e.target.value <= today) router.push(href({ period: "day", date: e.target.value })); }} />
        </label>
      )}

      {loadFailed ? (
        <section className="card act-error" role="alert">
          <Icon name="alert" />
          <div><h2>Aktivitas belum dapat dimuat</h2><p>Periksa koneksi lalu coba lagi. Tidak ada data yang diubah.</p></div>
          <button type="button" className="button secondary" onClick={() => router.refresh()}>Coba lagi</button>
        </section>
      ) : items.length === 0 ? (
        <section className="empty-state card">
          <div className="empty-icon"><Icon name="activity" size={30} /></div>
          <h2>{filtered ? "Tidak ada aktivitas pada filter ini" : "Belum ada aktivitas"}</h2>
          <p>{filtered ? "Ubah filter atau catat aktivitas baru." : "Catat lari, gym, renang, padel, atau olahraga lain yang sudah Anda lakukan."}</p>
          <button type="button" className="button primary act-empty-add" onClick={() => setForm({ mode: "create" })}><Icon name="plus" size={18} />Tambah aktivitas</button>
          {filtered && <Link className="button secondary act-empty-add" href="/aktivitas">Lihat semua</Link>}
        </section>
      ) : (
        <div className="act-groups">
          {groups.map(g => (
            <section key={g.date} aria-labelledby={`d-${g.date}`}>
              <h2 className="act-date" id={`d-${g.date}`}>{g.date === today ? "Hari ini · " : ""}{formatDate(g.date)}</h2>
              <ul className="act-list">
                {g.items.map(a => (
                  <li key={a.id}>
                    <button type="button" className="act-row card" onClick={() => setForm({ mode: "edit", activity: a })} aria-label={`${a.name}, ${SPORTS[a.sport_id].label}. Buka untuk melihat atau mengubah`}>
                      <span className={`act-icon ${a.sport_id === "gym" ? "neutral" : ""}`}><Icon name={SPORT_ICON[a.sport_id]} size={22} /></span>
                      <span className="act-text">
                        <span className="act-name">{a.name}</span>
                        <span className="act-meta">{activityMeta(a).join(" · ") || SPORTS[a.sport_id].label}</span>
                      </span>
                      <Icon name="edit" size={18} />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {truncated && <p className="hint">Menampilkan 500 aktivitas terbaru. Persempit filter untuk melihat yang lebih lama.</p>}
          {summary.durationS !== null && <p className="hint act-total">Total durasi tercatat: {formatDuration(summary.durationS)}</p>}
        </div>
      )}

      {form && (
        <ActivityForm
          key={form.mode === "edit" ? `${form.activity.id}:${form.activity.version}` : "create"}
          activity={form.mode === "edit" ? form.activity : null}
          today={today}
          defaultDate={filter.period === "day" && filter.date ? filter.date : today}
          defaultSport={filter.sport ?? "run"}
          known={items}
          exerciseNames={exerciseNames}
          onClose={() => setForm(null)}
          onDone={message => { setForm(null); setToast(message); router.refresh(); }}
        />
      )}
      <div className="toast-region" aria-live="polite">{toast && <Toast message={toast} onDone={clearToast} />}</div>
    </>
  );
}

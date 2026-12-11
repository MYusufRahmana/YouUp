"use client";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icon";
import { useKnownActivities, useShell } from "@/components/shell/app-shell";
import { addDays } from "@/domain/dates";
import { formatPace } from "@/domain/pace";
import { SPORTS, SPORT_IDS, filterToQuery, groupByDate, summarize, type Activity, type ActivityFilter, type Period } from "@/domain/activity";
import { fmtNum, shortDate } from "@/lib/date-labels";
import { ActRow } from "./activity-items";
import { SPORT_ICON } from "./sport-icon";

/* Tab Aktivitas dari prototipe.html (ActivitiesTab). Filter tetap di URL dan dihitung server (T2).
   Ringkasan tanpa data menampilkan "—", bukan nol palsu. */
type Props = { today: string; filter: ActivityFilter; items: Activity[]; truncated: boolean; loadFailed: boolean };
const one = (n: number) => n.toLocaleString("id-ID", { maximumFractionDigits: 1 });

export function ActivitiesView({ today, filter, items, truncated, loadFailed }: Props) {
  const router = useRouter();
  const { openActivity } = useShell();
  useKnownActivities(items);
  const summary = summarize(items);
  const groups = groupByDate(items);
  const go = (f: Partial<ActivityFilter>) => router.push(`/aktivitas${filterToQuery({ ...filter, ...f })}`, { scroll: false });
  const dayName = (d: string) => d === today ? "Hari ini" : d === addDays(today, -1) ? "Kemarin" : shortDate(d);
  const mins = summary.durationS === null ? null : Math.round(summary.durationS / 60);
  const periods: [Period, string][] = [["all", "Semua"], ["7", "7 hari"], ["30", "30 hari"]];

  return (
    <section className="pad">
      <header className="ph"><h1>Aktivitas</h1><button type="button" className="btn pri sm" onClick={() => openActivity({ date: filter.period === "day" && filter.date ? filter.date : today, sport: filter.sport ?? undefined })}><Icon name="plus" size={18} />Tambah</button></header>
      <div className="card astats" aria-label="Ringkasan sesuai filter">
        <div><b>{loadFailed ? "—" : summary.count}</b><span>aktivitas</span></div>
        <div><b>{summary.runKm === null ? "—" : one(Math.round(summary.runKm * 10) / 10)}</b><span>km lari</span></div>
        <div><b>{mins === null ? "—" : mins >= 60 ? one(mins / 60) : mins}</b><span>{mins !== null && mins >= 60 ? "jam" : "menit"}</span></div>
      </div>
      {summary.runPaceKind ? (
        <p className="sub">{summary.runPace !== null
          ? <>Pace rata-rata lari {formatPace(summary.runPace)} ({summary.runPaceKind === "moving" ? "waktu bergerak" : "waktu total"})</>
          : summary.runPaceKind === "mixed" ? "Pace gabungan tidak dihitung karena jenis waktu lari berbeda." : "Pace gabungan tidak dihitung karena jenis waktu lari belum diketahui."}</p>
      ) : null}
      <div className="chips row" role="group" aria-label="Jenis olahraga">
        <button type="button" className="chip" aria-pressed={filter.sport === null} onClick={() => go({ sport: null })}>Semua</button>
        {SPORT_IDS.map(id => <button type="button" key={id} className="chip" aria-pressed={filter.sport === id} onClick={() => go({ sport: id })}><Icon name={SPORT_ICON[id]} size={16} />{SPORTS[id].label}</button>)}
      </div>
      <div className="seg" role="group" aria-label="Rentang tanggal">
        {periods.map(([k, l]) => <button type="button" key={k} aria-pressed={filter.period === k} onClick={() => go({ period: k, date: null })}>{l}</button>)}
        <button type="button" aria-pressed={filter.period === "day"} aria-label="Pilih tanggal" onClick={() => go({ period: "day", date: filter.date ?? today })}><Icon name="cal" size={18} /></button>
      </div>
      {filter.period === "day" ? (
        <div className="day-pick">
          <input className="inp" type="date" aria-label="Tanggal" max={today} value={filter.date ?? today} onChange={e => { if (e.target.value && e.target.value <= today) go({ period: "day", date: e.target.value }); }} />
          <button type="button" className="icon-btn" aria-label="Hapus tanggal" onClick={() => go({ period: "all", date: null })}><Icon name="x" size={18} /></button>
        </div>
      ) : null}
      {loadFailed ? (
        <div className="empty" style={{ marginTop: 16 }} role="alert">Aktivitas belum dapat dimuat. Tidak ada data yang diubah.<button type="button" className="btn sm" onClick={() => router.refresh()}>Coba lagi</button></div>
      ) : groups.length ? groups.map(g => {
        const gm = g.items.filter(a => a.sport_id === "run" && a.distance_m !== null).reduce((x, a) => x + a.distance_m!, 0);
        return (
          <div key={g.date}>
            <button type="button" className="grp" aria-label={`Lihat ${dayName(g.date)} di Hari Ini`} onClick={() => router.push(`/?tanggal=${g.date}`)}><span>{dayName(g.date)}</span><span className="grp-r">{gm ? `${fmtNum(Math.round(gm / 100) / 10)} km` : ""}<Icon name="right" size={16} /></span></button>
            <ul className="card alist">{g.items.map(a => <ActRow key={a.id} a={a} onOpen={x => openActivity({ activity: x })} />)}</ul>
          </div>
        );
      }) : (
        <div className="empty" style={{ marginTop: 16 }}>Tidak ada aktivitas.
          {filter.sport !== null || filter.period !== "all"
            ? <button type="button" className="btn sm" onClick={() => router.push("/aktivitas")}>Hapus filter</button>
            : <button type="button" className="btn sm" onClick={() => openActivity({ date: today })}><Icon name="plus" size={16} />Tambah aktivitas</button>}
        </div>
      )}
      {truncated ? <p className="hint">Menampilkan 500 aktivitas terbaru. Persempit filter untuk melihat yang lebih lama.</p> : null}
    </section>
  );
}

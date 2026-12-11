import { TIME_ZONE } from "@/domain/dates";
/* Label tanggal dari prototipe.html (bagian 2). Tanggal lokal "YYYY-MM-DD" dibaca sebagai UTC agar tidak bergeser. */
export const DAYS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
export const DAYS_FULL = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
export const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
export const MON_S = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const P = (s: string) => { const [y, m, d] = s.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)); };
export const wd = (s: string) => P(s).getUTCDay();
export const dnum = (s: string) => P(s).getUTCDate();
export const monthOf = (s: string) => P(s).getUTCMonth();
export const yearOf = (s: string) => P(s).getUTCFullYear();
export const longDate = (s: string) => { const d = P(s); return `${DAYS_FULL[d.getUTCDay()]}, ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
export const shortDate = (s: string) => { const d = P(s); return `${DAYS[d.getUTCDay()]}, ${d.getUTCDate()} ${MON_S[d.getUTCMonth()]}`; };
export const daysBetween = (a: string, b: string) => Math.round((P(a).getTime() - P(b).getTime()) / 864e5);
export const nowHour = (now = new Date()) => Number(new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, hour: "2-digit", hourCycle: "h23" }).format(now)) % 24;
export const greeting = (h: number) => h < 11 ? "Selamat pagi" : h < 15 ? "Selamat siang" : h < 18 ? "Selamat sore" : "Selamat malam";
/** Angka gaya prototipe (fmtKm): koma desimal, tanpa nol berlebih. */
export const fmtNum = (n: number, max = 2) => n.toLocaleString("id-ID", { minimumFractionDigits: n % 1 ? 1 : 0, maximumFractionDigits: max });

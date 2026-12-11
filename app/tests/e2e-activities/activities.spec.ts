import { expect, test, type Page } from "@playwright/test";
const shot = (page: Page, name: string) => page.screenshot({ path: test.info().outputPath(`${name}.png`) });

const MOCK = "http://127.0.0.1:54329";
const OWNER = { id: "00000000-0000-4000-8000-00000000e2e1", email: "owner@example.test" };

function sessionCookieValue() {
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const exp = Math.floor(Date.now() / 1000) + 365 * 24 * 3600;
  const access = `${b64({ alg: "none", typ: "JWT" })}.${b64({ sub: OWNER.id, role: "authenticated", aud: "authenticated", email: OWNER.email, exp })}.e2e`;
  const user = { id: OWNER.id, aud: "authenticated", role: "authenticated", email: OWNER.email, email_confirmed_at: "2026-01-01T00:00:00Z", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" };
  return "base64-" + b64({ access_token: access, refresh_token: "e2e-refresh", token_type: "bearer", expires_in: 3600, expires_at: exp, user });
}
async function sql<T = Record<string, unknown>>(query: string, params: unknown[] = []): Promise<T[]> {
  const r = await fetch(`${MOCK}/__test/sql`, { method: "POST", body: JSON.stringify({ sql: query, params }) });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}
const countActivities = async () => (await sql<{ n: number }>("select count(*)::int as n from public.activities"))[0].n;
const jakartaDate = (offsetDays = 0) => {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
};
async function noHorizontalOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}
const sheet = (page: Page) => page.getByRole("dialog", { name: /aktivitas/ });
const summaryOf = (page: Page) => page.getByLabel("Ringkasan sesuai filter");
const sports = (page: Page) => page.getByRole("group", { name: "Jenis olahraga" });
const periods = (page: Page) => page.getByRole("group", { name: "Rentang tanggal" });

test.describe.configure({ mode: "serial" });
test.beforeEach(async ({ context }) => {
  // Indikator dev Next (pojok kiri bawah) menutupi tombol navigasi; hanya ada di mode dev.
  await context.addInitScript(() => document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = "nextjs-portal{display:none!important}"; document.head.appendChild(s); }));
  await context.addCookies([{ name: "sb-127-auth-token", value: sessionCookieValue(), domain: "127.0.0.1", path: "/", httpOnly: false, sameSite: "Lax" }]);
});

test("tanpa sesi tetap tertutup", async ({ browser }) => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto("http://127.0.0.1:3101/aktivitas");
  await expect(page).toHaveURL(/\/login/);
  await ctx.close();
});

test("status kosong, tambah lari dengan pace langsung, ringkasan diperbarui", async ({ page }) => {
  expect(await countActivities()).toBe(0);
  await page.goto("/aktivitas");
  await expect(page.getByText("Tidak ada aktivitas.")).toBeVisible();
  await expect(summaryOf(page)).toContainText("0aktivitas");
  await expect(summaryOf(page)).toContainText("—km lari");
  await noHorizontalOverflow(page);

  await page.getByRole("button", { name: "Tambah aktivitas" }).click();
  const s = sheet(page);
  await expect(s).toBeVisible();
  await s.getByRole("button", { name: "Simpan", exact: true }).click();
  await expect(s.getByText("Isi jarak lari, misalnya 5,2.")).toBeVisible();
  await expect(s.getByText("Isi waktu, misalnya 33:48.")).toBeVisible();

  await s.getByRole("textbox", { name: "Jarak km", exact: true }).fill("5,2");
  await s.getByRole("textbox", { name: "Waktu", exact: true }).fill("33:48");
  await expect(s.getByText("6:30 /km")).toBeVisible();
  await expect(s.getByText("Isi jarak lari, misalnya 5,2.")).toBeHidden();
  await s.getByRole("button", { name: "Bergerak", exact: true }).click();
  await expect(s.getByRole("button", { name: "Bergerak", exact: true })).toHaveAttribute("aria-pressed", "true");
  // form muat di layar ponsel: panel tidak lebih lebar dari viewport dan tombol simpan terlihat
  const box = await s.boundingBox();
  const vp = page.viewportSize()!;
  expect(box!.width).toBeLessThanOrEqual(vp.width);
  expect(box!.height).toBeLessThanOrEqual(vp.height);
  await expect(s.getByRole("button", { name: "Simpan", exact: true })).toBeInViewport();
  await noHorizontalOverflow(page);
  await shot(page, "form-lari");

  await s.getByRole("button", { name: "Simpan", exact: true }).click();
  await expect(s).toBeHidden();
  await expect(page.getByText("Aktivitas tersimpan")).toBeVisible();
  const runRow = page.getByRole("button", { name: "Buka Lari" });
  await expect(runRow).toContainText("5,2 km");
  await expect(runRow).toContainText("33:48");
  await expect(runRow).toContainText("6:30/km");
  const summary = summaryOf(page);
  await expect(summary).toContainText("1aktivitas");
  await expect(summary).toContainText("5,2km lari");
  await expect(page.getByText("Pace rata-rata lari 6:30/km (waktu bergerak)")).toBeVisible();
  const row = await sql<{ name: string; continuity: string }>("select a.name, r.continuity from public.activities a join public.run_details r on r.activity_id = a.id");
  expect(row).toEqual([{ name: "Lari", continuity: "unknown" }]);
});

test("tanggal mendatang ditolak tanpa menghilangkan isian", async ({ page }) => {
  await page.goto("/aktivitas");
  await page.getByRole("button", { name: "Tambah", exact: true }).click();
  const s = sheet(page);
  await s.getByRole("button", { name: "Renang", exact: true }).click();
  await s.getByRole("textbox", { name: "Durasi menit" }).fill("40");
  await s.getByLabel("Tanggal lain").fill(jakartaDate(2));
  await s.getByRole("button", { name: "Simpan", exact: true }).click();
  await expect(s.getByText("Tanggal aktivitas tidak boleh di masa depan.")).toBeVisible();
  await expect(s.getByRole("textbox", { name: "Durasi menit" })).toHaveValue("40");
  await s.getByRole("button", { name: "Kemarin" }).click();
  await s.getByRole("textbox", { name: /Jarak/ }).fill("1.5");
  await s.getByRole("button", { name: "Simpan", exact: true }).click();
  await expect(s).toBeHidden();
  const swimRow = page.getByRole("button", { name: "Buka Renang" });
  await expect(swimRow).toContainText("1,5 km");
  await expect(swimRow).toContainText("40 mnt");
  // jarak renang bukan km lari
  await expect(summaryOf(page)).toContainText("5,2km lari");
});

test("gym: beberapa gerakan, null / 0 kg / bodyweight tersimpan dan terbaca kembali", async ({ page }) => {
  await page.goto("/aktivitas");
  await page.getByRole("button", { name: "Tambah", exact: true }).click();
  const s = sheet(page);
  await s.getByRole("button", { name: "Gym", exact: true }).click();
  await s.getByRole("button", { name: "60 mnt" }).click();
  await s.getByRole("button", { name: "Tambah gerakan" }).click();
  await s.getByLabel("Nama gerakan 1").fill("Bench Press");
  await s.getByLabel("Repetisi set 1 gerakan 1").fill("8");
  await s.getByLabel("Beban kg set 1 gerakan 1").fill("42,5");
  await s.getByRole("button", { name: "Tambah set" }).click();
  await s.getByLabel("Beban kg set 2 gerakan 1").fill("");
  await s.getByRole("button", { name: "Tambah gerakan" }).click();
  await s.getByLabel("Nama gerakan 2").fill("Pull-up");
  await s.getByLabel("Repetisi set 1 gerakan 2").fill("6");
  await s.getByRole("button", { name: "Bodyweight set 1 gerakan 2" }).click();
  await s.getByRole("button", { name: "Tambah set" }).nth(1).click();
  await expect(s.getByRole("button", { name: "Bodyweight set 2 gerakan 2" })).toHaveAttribute("aria-pressed", "true");
  await s.getByRole("button", { name: "Bodyweight set 2 gerakan 2" }).click();
  await s.getByLabel("Beban kg set 2 gerakan 2").fill("0");
  await noHorizontalOverflow(page);
  await shot(page, "form-gym");
  await s.getByRole("button", { name: "Simpan", exact: true }).click();
  await expect(s).toBeHidden();
  await shot(page, "daftar");
  const gymRow = page.getByRole("button", { name: "Buka Gym" });
  await expect(gymRow).toContainText("60 mnt");
  await expect(gymRow).toContainText("2 gerakan");
  await expect(gymRow).toContainText("4 set");

  const sets = await sql("select e.position as ex, e.name, s.position as set, s.reps, s.weight_kg::text as kg, s.is_bodyweight as bw from public.gym_sets s join public.gym_exercises e on e.id = s.exercise_id order by e.position, s.position");
  expect(sets).toEqual([
    { ex: 0, name: "Bench Press", set: 0, reps: 8, kg: "42.50", bw: false },
    { ex: 0, name: "Bench Press", set: 1, reps: 8, kg: null, bw: false },
    { ex: 1, name: "Pull-up", set: 0, reps: 6, kg: null, bw: true },
    { ex: 1, name: "Pull-up", set: 1, reps: 6, kg: "0.00", bw: false }
  ]);
  await page.getByRole("button", { name: "Buka Gym" }).click();
  await expect(s.getByLabel("Beban kg set 1 gerakan 1")).toHaveValue("42,5");
  await expect(s.getByLabel("Beban kg set 2 gerakan 1")).toHaveValue("");
  await expect(s.getByRole("button", { name: "Bodyweight set 1 gerakan 2" })).toHaveAttribute("aria-pressed", "true");
  await expect(s.getByLabel("Beban kg set 2 gerakan 2")).toHaveValue("0");
  await s.getByRole("button", { name: "Tutup" }).click();
  await expect(s).toBeHidden();
});

test("filter jenis dan periode memperbarui daftar dan ringkasan", async ({ page }) => {
  await page.goto("/aktivitas");
  await expect(summaryOf(page)).toContainText("3aktivitas");
  await sports(page).getByRole("button", { name: "Lari" }).click();
  await expect(page).toHaveURL(/jenis=run/);
  await expect(summaryOf(page)).toContainText("1aktivitas");
  await expect(page.getByRole("button", { name: "Buka Gym" })).toHaveCount(0);
  await sports(page).getByRole("button", { name: "Gym" }).click();
  await expect(page).toHaveURL(/jenis=gym/);
  await expect(summaryOf(page)).toContainText("—km lari");
  await sports(page).getByRole("button", { name: "Semua" }).click();
  await expect(page).toHaveURL(/\/aktivitas$/);
  await periods(page).getByRole("button", { name: "Pilih tanggal" }).click();
  await expect(page).toHaveURL(new RegExp(`tanggal=${jakartaDate()}`));
  await expect(summaryOf(page)).toContainText("2aktivitas");
  await page.getByLabel("Tanggal", { exact: true }).fill(jakartaDate(-1));
  await expect(page).toHaveURL(new RegExp(`tanggal=${jakartaDate(-1)}`));
  await expect(page.getByRole("button", { name: "Buka Renang" })).toBeVisible();
  await expect(summaryOf(page)).toContainText("1aktivitas");
  await periods(page).getByRole("button", { name: "7 hari" }).click();
  await expect(summaryOf(page)).toContainText("3aktivitas");
  await noHorizontalOverflow(page);
});

test("ubah aktivitas memperbarui daftar; simpan ganda tetap satu perubahan", async ({ page }) => {
  await page.goto("/aktivitas");
  await page.getByRole("button", { name: "Buka Lari" }).click();
  const s = sheet(page);
  await expect(s.getByRole("textbox", { name: "Jarak km", exact: true })).toHaveValue("5,2");
  await s.getByRole("button", { name: "Nama & catatan" }).click();
  await s.getByLabel(/^Nama aktivitas/).fill("Easy run");
  await s.getByRole("textbox", { name: "Jarak km", exact: true }).fill("6");
  await s.getByRole("textbox", { name: "Waktu", exact: true }).fill("39:00");
  await s.getByRole("button", { name: "Simpan", exact: true }).dblclick();
  await expect(s).toBeHidden();
  await expect(page.getByRole("button", { name: "Buka Easy run" })).toContainText("6 km");
  await expect(page.getByRole("button", { name: "Buka Easy run" })).toContainText("39:00");
  await expect(summaryOf(page)).toContainText("6km lari");
  const v = await sql<{ version: number }>("select version from public.activities where sport_id = 'run'");
  expect(v).toEqual([{ version: 2 }]);
});

test("simpan ganda saat menambah hanya menghasilkan satu aktivitas", async ({ page }) => {
  const before = await countActivities();
  await page.goto("/aktivitas");
  await page.getByRole("button", { name: "Tambah", exact: true }).click();
  const s = sheet(page);
  await s.getByRole("button", { name: "Padel", exact: true }).click();
  await s.getByRole("button", { name: "90 mnt" }).click();
  await s.getByLabel("Tanggal lain").fill(jakartaDate(-3));
  await s.getByRole("button", { name: "Simpan", exact: true }).dblclick();
  await expect(s).toBeHidden();
  expect(await countActivities()).toBe(before + 1);
});

test("aktivitas mirip hanya diperingatkan, tidak digabung", async ({ page }) => {
  await page.goto("/aktivitas");
  await page.getByRole("button", { name: "Tambah", exact: true }).click();
  const s = sheet(page);
  await s.getByRole("button", { name: "Padel", exact: true }).click();
  await s.getByRole("button", { name: "90 mnt" }).click();
  await s.getByLabel("Tanggal lain").fill(jakartaDate(-3));
  await s.getByRole("button", { name: "Simpan", exact: true }).click();
  await expect(s.getByText(/angka serupa/)).toBeVisible();
  const before = await countActivities();
  await s.getByRole("button", { name: "Tetap simpan" }).click();
  await expect(s).toBeHidden();
  expect(await countActivities()).toBe(before + 1);
});

test("form versi lama tidak menimpa perubahan terbaru", async ({ page }) => {
  await page.goto("/aktivitas");
  await page.getByRole("button", { name: "Buka Easy run" }).click();
  const s = sheet(page);
  // perubahan dari "perangkat lain"
  await sql("update public.activities set name = 'Dari HP', version = version + 1 where sport_id = 'run'");
  // aktivitas bernama: bagian "Nama & catatan" sudah terbuka
  await expect(s.getByRole("button", { name: "Nama & catatan" })).toHaveAttribute("aria-expanded", "true");
  await s.getByLabel(/^Nama aktivitas/).fill("Form lama");
  await s.getByRole("button", { name: "Simpan", exact: true }).click();
  await expect(s.getByText(/sudah diubah di tempat lain/)).toBeVisible();
  await expect(s.getByLabel(/^Nama aktivitas/)).toHaveValue("Form lama");
  expect(await sql("select name from public.activities where sport_id = 'run'")).toEqual([{ name: "Dari HP" }]);
  await s.getByRole("button", { name: /Tutup dan lihat versi terbaru/ }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: "Buka Dari HP" })).toBeVisible();
});

test("hapus perlu konfirmasi lalu menghapus detail dan memperbarui ringkasan", async ({ page }) => {
  await page.goto("/aktivitas");
  const before = await countActivities();
  await page.getByRole("button", { name: "Buka Gym" }).click();
  const s = sheet(page);
  await s.getByRole("button", { name: "Hapus", exact: true }).click();
  const dialog = page.getByRole("alertdialog", { name: "Hapus aktivitas?" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Batal" }).click();
  expect(await countActivities()).toBe(before);
  await s.getByRole("button", { name: "Hapus", exact: true }).click();
  await dialog.getByRole("button", { name: "Hapus", exact: true }).click();
  await expect(s).toBeHidden();
  await expect(page.getByText("Aktivitas dihapus")).toBeVisible();
  await expect(page.getByRole("button", { name: "Buka Gym" })).toHaveCount(0);
  await expect(summaryOf(page)).toContainText(`${before - 1}aktivitas`);
  expect(await sql("select (select count(*)::int from public.gym_exercises) as ex, (select count(*)::int from public.gym_sets) as sets")).toEqual([{ ex: 0, sets: 0 }]);
});

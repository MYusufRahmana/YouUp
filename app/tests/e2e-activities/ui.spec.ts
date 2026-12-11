import { expect, test, type Page } from "@playwright/test";

// Uji antarmuka hasil port prototipe. Database tiruan (PGlite) dikosongkan di awal; tidak menyentuh Supabase.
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
const shot = (page: Page, name: string) => page.screenshot({ path: test.info().outputPath(`${name}.png`) });
const noHorizontalOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
const nav = (page: Page) => page.getByRole("navigation", { name: "Navigasi utama" });
const indicatorX = (page: Page) => page.locator(".nav-ind").evaluate(el => new DOMMatrix(getComputedStyle(el).transform).m41);

test.describe.configure({ mode: "serial" });
test.beforeAll(async () => { for (const t of ["public.activities", "public.programs", "public.events", "public.dailies"]) await sql(`delete from ${t}`); });
test.beforeEach(async ({ context }) => {
  // Indikator dev Next (pojok kiri bawah) menutupi tombol navigasi; hanya ada di mode dev.
  await context.addInitScript(() => document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = "nextjs-portal{display:none!important}"; document.head.appendChild(s); }));
  await context.addCookies([{ name: "sb-127-auth-token", value: sessionCookieValue(), domain: "127.0.0.1", path: "/", httpOnly: false, sameSite: "Lax" }]);
});

test("beranda kosong: api netral, streak 0, tanpa data contoh", async ({ page }) => {
  await page.goto("/");
  const stage = page.locator(".hero .stage");
  await expect(stage).toHaveAttribute("data-flame", "off");
  await expect(stage.locator("canvas.flame-cv")).toHaveCount(1);
  await expect(page.getByRole("heading", { name: "Belum ada aktivitas selesai" })).toBeVisible();
  await expect(page.locator(".streak b")).toHaveText("0");
  await expect(page.getByText("Belum ada daily untuk tanggal ini.")).toBeVisible();
  await expect(page.getByText("Mode demo")).toHaveCount(0);
  await expect(nav(page).getByRole("button", { name: "Hari Ini" })).toHaveAttribute("aria-current", "page");
  // konten terakhir tidak tertutup navigasi bawah
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const last = await page.locator(".main .empty").last().boundingBox();
  const bar = await page.locator(".nav").boundingBox();
  expect(last!.y + last!.height).toBeLessThanOrEqual(bar!.y);
  await noHorizontalOverflow(page);
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot(page, "home-netral");
});

test("mencatat aktivitas dari beranda menyalakan api dan merayakan", async ({ page }) => {
  await page.goto("/");
  // Hari Ini tidak lagi menampilkan daftar/tombol aktivitas; pencatatan lewat tombol Mulai.
  await expect(page.getByRole("heading", { name: /^Aktivitas/ })).toHaveCount(0);
  await nav(page).getByRole("button", { name: "Mulai latihan" }).click();
  await page.getByRole("dialog", { name: "Mau latihan apa hari ini?" }).getByRole("button", { name: "Lari" }).click();
  const s = page.getByRole("dialog", { name: "Tambah aktivitas" });
  await s.getByRole("textbox", { name: "Jarak km", exact: true }).fill("5,2");
  await s.getByRole("textbox", { name: "Waktu", exact: true }).fill("33:48");
  await shot(page, "sheet-tambah-aktivitas");
  await s.getByRole("button", { name: "Simpan", exact: true }).click();
  await expect(s).toBeHidden();
  const stage = page.locator(".hero .stage");
  await expect(stage).toHaveAttribute("data-flame", "on");
  await expect(stage).toHaveClass(/\bcel\b/);
  await expect(page.getByRole("heading", { name: "Api hari ini menyala!" })).toBeVisible();
  await expect(page.locator(".streak.on b")).toHaveText("1");
  await expect(page.locator(".day.sel.has")).toHaveCount(1);
  await expect(page.locator(".card.act")).toHaveCount(0);
  await expect(stage).not.toHaveClass(/\bcel\b/, { timeout: 4000 });
  await shot(page, "home-menyala");
});

test("navigasi: indikator berpindah, aria-current dan rute benar", async ({ page }) => {
  await page.goto("/");
  const x0 = await indicatorX(page);
  const tabs: [string, RegExp][] = [["Aktivitas", /\/aktivitas$/], ["Program", /\/program$/], ["Profil", /\/profil$/], ["Hari Ini", /\/$/]];
  let prev = x0;
  for (const [name, url] of tabs) {
    await nav(page).getByRole("button", { name }).click();
    await expect(page).toHaveURL(url);
    await expect(nav(page).getByRole("button", { name })).toHaveAttribute("aria-current", "page");
    await expect.poll(() => indicatorX(page)).not.toBeCloseTo(prev, 0);
    // pegas berhenti tepat di tengah tombol tujuan
    const btn = await nav(page).getByRole("button", { name }).boundingBox();
    const navBox = await page.locator(".nav").boundingBox();
    await expect.poll(async () => Math.abs((await indicatorX(page)) + 28 - (btn!.x - navBox!.x + btn!.width / 2)), { timeout: 3000 }).toBeLessThan(1);
    prev = await indicatorX(page);
    await noHorizontalOverflow(page);
    await shot(page, `nav-${name.replace(" ", "-").toLowerCase()}`);
  }
});

test("Mulai membuka pilihan olahraga lalu form manual dengan jenis terpilih", async ({ page }) => {
  await page.goto("/program");
  await expect(page.getByRole("heading", { name: "Program", level: 1 })).toBeVisible();
  await expect(page.locator(".pc-empty")).toBeVisible();
  await expect(page.locator(".pc-empty").getByRole("button", { name: "Buat program" })).toBeVisible();
  await shot(page, "program");
  await nav(page).getByRole("button", { name: "Mulai latihan" }).click();
  const start = page.getByRole("dialog", { name: "Mau latihan apa hari ini?" });
  await expect(start.locator(".sport")).toHaveCount(5);
  await shot(page, "sheet-mulai");
  await start.getByRole("button", { name: "Gym" }).click();
  const form = page.getByRole("dialog", { name: "Tambah aktivitas" });
  await expect(form.getByRole("button", { name: "Gym", exact: true })).toHaveAttribute("aria-pressed", "true");
  await form.getByRole("button", { name: "Tutup" }).click();
  await expect(form).toBeHidden();
});

test("pengaturan tersimpan ke profil; playground: drag, inersia, ketuk", async ({ page }) => {
  await page.goto("/profil");
  await expect(page.locator(".pstats")).toContainText("1aktivitas");
  await expect(page.locator(".kpi.hot")).toContainText("5,2km");
  await shot(page, "profil");
  await page.getByRole("button", { name: "Pengaturan" }).click();
  const st = page.getByRole("dialog", { name: "Pengaturan" });
  await st.getByLabel("Nama pengguna").fill("Pemilik Uji");
  await expect(st.getByText("Tersimpan di akun Anda.")).toBeVisible();
  await expect.poll(async () => (await sql<{ display_name: string }>("select display_name from public.profiles"))[0]?.display_name).toBe("Pemilik Uji");
  await st.getByRole("switch", { name: "Animasi" }).click();
  await expect.poll(async () => (await sql<{ animations: boolean }>("select animations from public.profiles"))[0]?.animations).toBe(false);
  await expect(page.locator(".app")).toHaveClass(/noanim/);
  await st.getByRole("switch", { name: "Animasi" }).click();
  await expect.poll(async () => (await sql<{ animations: boolean }>("select animations from public.profiles"))[0]?.animations).toBe(true);

  await st.getByRole("button", { name: "Buka playground karakter" }).click();
  const pg = page.getByRole("dialog", { name: "Playground karakter" });
  await expect(pg.getByTestId("pg-renderer")).not.toHaveText("Memuat…");
  const renderer = await pg.getByTestId("pg-renderer").textContent();
  test.info().annotations.push({ type: "renderer", description: renderer ?? "" });
  await expect(pg.locator(".stage")).toHaveAttribute("data-flame", "off");
  await pg.getByRole("button", { name: "Menyala" }).click();
  await expect(pg.locator(".stage")).toHaveAttribute("data-flame", "on");
  await pg.locator("canvas.flame-cv").scrollIntoViewIfNeeded();
  const cv = await pg.locator("canvas.flame-cv").boundingBox();
  const cx = cv!.x + cv!.width / 2, cy = cv!.y + cv!.height / 2;
  // drag cepat ke kanan: orientasi berubah dan tetap berputar sesudah dilepas (inersia)
  await page.mouse.move(cx - 80, cy);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(cx - 80 + i * 22, cy, { steps: 1 });
  await page.mouse.up();
  await expect.poll(async () => pg.getByTestId("pg-yaw").textContent(), { timeout: 3000 }).not.toBe("0°");
  // pegas mengembalikan karakter menghadap depan (sisa offset kecil = arah pandang ke penunjuk, seperti di prototipe)
  const yawOffFront = async () => { const d = parseInt((await pg.getByTestId("pg-yaw").textContent()) ?? "0", 10); return Math.abs(((d + 180) % 360) - 180); };
  await expect.poll(yawOffFront, { timeout: 8000 }).toBeLessThan(25);
  // ketuk: gelembung bicara muncul
  await page.mouse.click(cx, cy);
  await expect(pg.locator(".bubble")).toBeVisible();
  await shot(page, "playground");
});

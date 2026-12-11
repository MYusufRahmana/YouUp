import { expect, test, type Page } from "@playwright/test";

// Daily di Hari Ini. Database tiruan (PGlite, migrasi asli) dikosongkan di awal; tidak menyentuh Supabase.
const MOCK = "http://127.0.0.1:54329";
const OWNER = { id: "00000000-0000-4000-8000-00000000e2e1", email: "owner@example.test" };
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
function sessionCookieValue() {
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
const net = (cfg: Record<string, unknown>) => fetch(`${MOCK}/__test/net`, { method: "POST", body: JSON.stringify(cfg) });
const count = async (q: string) => (await sql<{ n: number }>(`select count(*)::int n from ${q}`))[0].n;
const stage = (p: Page) => p.locator(".hero .stage");

test.describe.configure({ mode: "serial" });
test.beforeAll(async () => { for (const t of ["public.dailies", "public.activities", "public.programs", "public.events"]) await sql(`delete from ${t}`); await net({ latencyMs: 0, failures: [] }); });
test.afterEach(async () => { await net({ latencyMs: 0, failures: [] }); });
test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = "nextjs-portal{display:none!important}"; document.head.appendChild(s); }));
  await context.addCookies([{ name: "sb-127-auth-token", value: sessionCookieValue(), domain: "127.0.0.1", path: "/", httpOnly: false, sameSite: "Lax" }]);
});

test("Hari Ini hanya Daily dan Rencana; tambah daily dengan validasi", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Daily", level: 2 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Rencana latihan" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Tambah aktivitas" })).toHaveCount(0);
  await expect(page.getByText("Belum ada daily untuk tanggal ini.")).toBeVisible();
  await page.locator(".empty").getByRole("button", { name: "Tambah daily" }).click();
  const f = page.getByRole("dialog", { name: "Tambah daily" });
  await f.getByRole("button", { name: "Simpan" }).click();
  await expect(f.getByText("Isi nama daily.")).toBeVisible();
  await f.getByLabel("Nama daily").fill("Push up 30×");
  await f.getByRole("button", { name: "Simpan" }).click();
  await expect(f).toBeHidden();
  await expect(page.getByRole("button", { name: "Push up 30×" })).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("button", { name: "Tambah daily" }).click();
  const g = page.getByRole("dialog", { name: "Tambah daily" });
  await g.getByLabel("Nama daily").fill("Baca buku");
  await g.getByRole("button", { name: "Hari tertentu" }).click();
  await g.getByRole("button", { name: "Simpan" }).click();
  await expect(g.getByText("Pilih minimal satu hari.")).toBeVisible();
  await expect(g.getByLabel("Nama daily")).toHaveValue("Baca buku");
  await g.getByRole("button", { name: "Setiap hari" }).click();
  await g.getByRole("button", { name: "Simpan" }).click();
  await expect(page.locator(".dl li")).toHaveCount(2);
  await expect(page.locator(".sec-h .count").first()).toHaveText("0/2 selesai");
  expect(await count("public.dailies")).toBe(2);
});

test("centang menyalakan api seketika, tersimpan, dan klik cepat berulang berakhir pada keadaan terakhir", async ({ page }) => {
  await page.goto("/");
  await expect(stage(page)).toHaveAttribute("data-flame", "off");
  const push = page.getByRole("button", { name: "Push up 30×" });
  await net({ latencyMs: 400 });
  await push.click();
  await expect(push).toHaveAttribute("aria-pressed", "true", { timeout: 300 }); // optimistis, tidak menunggu server
  await expect(stage(page)).toHaveAttribute("data-flame", "on");
  await expect(page.locator(".streak.on b")).toHaveText("1");
  // Tiga ketukan lagi dengan cepat: selesai → belum → selesai.
  await push.evaluate((b: HTMLButtonElement) => { b.click(); b.click(); b.click(); });
  await expect(push).toHaveAttribute("aria-pressed", "false");
  await expect.poll(() => count("public.daily_completions"), { timeout: 15000 }).toBe(0);
  await net({ latencyMs: 0 });
  await push.click();
  await expect.poll(() => count("public.daily_completions")).toBe(1);
  await page.reload();
  await expect(page.getByRole("button", { name: "Push up 30×" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".sec-h .count").first()).toHaveText("1/2 selesai");
  await expect(stage(page)).toHaveAttribute("data-flame", "on");
  await expect(page.locator(".day.sel.has")).toHaveCount(1);
});

test("gagal tersimpan dikembalikan dengan pesan; tanggal mendatang tidak bisa dicentang", async ({ page }) => {
  await page.goto("/");
  const baca = page.getByRole("button", { name: "Baca buku" });
  await net({ failures: [{ path: "set_daily_completion", count: 1 }] });
  await baca.click();
  await expect(page.getByRole("status").filter({ hasText: /Belum dapat terhubung/ })).toBeVisible();
  await expect(baca).toHaveAttribute("aria-pressed", "false");
  expect(await count("public.daily_completions")).toBe(1);
  const tomorrow = (await sql<{ d: string }>("select (private.today() + 1)::text d"))[0].d;
  await page.goto(`/?tanggal=${tomorrow}`);
  await expect(page.getByRole("button", { name: "Baca buku" })).toBeDisabled();
});

test("Kelola: ubah dan arsipkan; riwayat tetap", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Kelola" }).click();
  const m = page.getByRole("dialog", { name: "Kelola daily" });
  await m.getByRole("button", { name: "Ubah Baca buku" }).click();
  const f = page.getByRole("dialog", { name: "Ubah daily" });
  await f.getByLabel("Nama daily").fill("Baca buku 10 halaman");
  await f.getByRole("button", { name: "Simpan" }).click();
  await expect(m.getByText("Baca buku 10 halaman")).toBeVisible();
  await m.getByRole("button", { name: "Arsipkan Push up 30×" }).click();
  await expect(m.getByRole("heading", { name: "Diarsipkan" })).toBeVisible();
  await m.getByRole("button", { name: "Tutup" }).click();
  // Push up sudah selesai hari ini, jadi tetap tampil (riwayat) dengan tanda arsip.
  await expect(page.locator(".dl li", { hasText: "Push up 30×" }).locator(".tag")).toHaveText("Diarsipkan");
  expect(await count("public.daily_completions")).toBe(1);
});

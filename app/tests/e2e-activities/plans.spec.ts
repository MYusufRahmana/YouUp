import { expect, test, type Page } from "@playwright/test";

// Program, Event, dan navigasi tab. Database tiruan (PGlite, migrasi asli) dikosongkan di awal; tidak menyentuh Supabase.
const MOCK = "http://127.0.0.1:54329";
const OWNER = { id: "00000000-0000-4000-8000-00000000e2e1", email: "owner@example.test" };
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
function token(sub: string, email: string) {
  const exp = Math.floor(Date.now() / 1000) + 365 * 24 * 3600;
  return `${b64({ alg: "none", typ: "JWT" })}.${b64({ sub, role: "authenticated", aud: "authenticated", email, exp })}.e2e`;
}
function sessionCookieValue() {
  const user = { id: OWNER.id, aud: "authenticated", role: "authenticated", email: OWNER.email, email_confirmed_at: "2026-01-01T00:00:00Z", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" };
  return "base64-" + b64({ access_token: token(OWNER.id, OWNER.email), refresh_token: "e2e-refresh", token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600 * 24 * 365, user });
}
async function sql<T = Record<string, unknown>>(query: string, params: unknown[] = []): Promise<T[]> {
  const r = await fetch(`${MOCK}/__test/sql`, { method: "POST", body: JSON.stringify({ sql: query, params }) });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}
const net = (cfg: Record<string, unknown>) => fetch(`${MOCK}/__test/net`, { method: "POST", body: JSON.stringify(cfg) });
const nav = (page: Page) => page.getByRole("navigation", { name: "Navigasi utama" });
const tab = (page: Page, name: string) => nav(page).getByRole("button", { name, exact: true });
const plusDays = async (n: number) => (await sql<{ d: string }>("select (private.today() + $1::int)::text d", [n]))[0].d;
const count = async (table: string) => (await sql<{ n: number }>(`select count(*)::int n from ${table}`))[0].n;

test.describe.configure({ mode: "serial" });
test.beforeAll(async () => {
  for (const t of ["public.programs", "public.events", "private.plan_requests", "public.activities"]) await sql(`delete from ${t}`);
  await net({ latencyMs: 0, failures: [] });
});
test.afterEach(async () => { await net({ latencyMs: 0, failures: [] }); });
test.beforeEach(async ({ context }) => {
  // Indikator dev Next (pojok kiri bawah) menutupi tombol navigasi; hanya ada di mode dev.
  await context.addInitScript(() => document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = "nextjs-portal{display:none!important}"; document.head.appendChild(s); }));
  await context.addCookies([{ name: "sb-127-auth-token", value: sessionCookieValue(), domain: "127.0.0.1", path: "/", httpOnly: false, sameSite: "Lax" }]);
});

test.describe("Program", () => {
  test("tanpa program: tombol Buat program tampil dan tidak ada program contoh", async ({ page }) => {
    await page.goto("/program");
    await expect(page.getByRole("heading", { name: "Belum ada program" })).toBeVisible();
    const create = page.getByRole("button", { name: "Buat program" });
    await expect(create).toBeVisible();
    await expect(create).toBeInViewport();
    await expect(page.getByRole("button", { name: "Program saya" })).toBeVisible();
    expect(await count("public.programs")).toBe(0);
    await create.click();
    const sheet = page.getByRole("dialog", { name: "Buat program" });
    for (const n of ["Campuran lari + gym", "Persiapan 10K sub-60", "Persiapan half marathon", "Gym 3× per minggu", "Mulai dari nol"]) await expect(sheet.getByRole("button", { name: new RegExp(n.replace(/[+×]/g, ".")) })).toBeVisible();
  });

  test("dari template: simpan & aktifkan sekali walau diklik berulang, lalu tampil tanpa muat ulang", async ({ page }) => {
    test.setTimeout(60000);
    await page.goto("/program");
    await page.getByRole("button", { name: "Buat program" }).click();
    await page.getByRole("dialog", { name: "Buat program" }).getByRole("button", { name: /Persiapan 10K sub-60/ }).click();
    const ed = page.getByRole("dialog", { name: "Program baru" });
    await expect(ed.getByLabel("Nama program")).toHaveValue("Persiapan 10K sub-60");
    await ed.getByRole("button", { name: "Hari ini" }).click();
    await net({ latencyMs: 600 });
    const save = ed.getByRole("button", { name: "Simpan & aktifkan" });
    // Tiga klik beruntun dalam satu tick (lebih cepat dari jari): hanya satu permintaan yang boleh berjalan.
    await save.evaluate((b: HTMLButtonElement) => { b.click(); b.click(); b.click(); });
    await expect(ed.locator(".sh-foot .btn.pri")).toBeDisabled(); // kunci sibuk aktif selama permintaan berjalan
    await expect(ed.locator(".sh-foot .btn.pri")).toHaveText("Menyimpan…");
    await net({ latencyMs: 0 });
    await expect(page.getByRole("dialog", { name: "Program baru" })).toHaveCount(0, { timeout: 20000 });
    expect(await count("public.programs")).toBe(1);
    await expect(page.locator(".pc2 h2")).toHaveText("Persiapan 10K sub-60");
    await expect(page.locator(".pc2-k")).toContainText("Program aktif");
    await expect(page.getByRole("button", { name: "Program baru" })).toBeVisible();
    await expect(page.locator(".plan .pday")).toHaveCount(7);
    await page.getByRole("button", { name: "Program saya" }).click();
    const lib = page.getByRole("dialog", { name: "Program saya" });
    await expect(lib.locator(".plib")).toHaveCount(1);
    await expect(lib.locator(".plib .tag")).toHaveText("Aktif");
  });

  test("dari nol: validasi menahan isian, sesi ditambahkan, Simpan saja menjadi Tersimpan", async ({ page }) => {
    await page.goto("/program");
    await page.getByRole("button", { name: "Program baru" }).click();
    await page.getByRole("dialog", { name: "Buat program" }).getByRole("button", { name: /Mulai dari nol/ }).click();
    const ed = page.getByRole("dialog", { name: "Program baru" });
    await ed.getByRole("button", { name: "Simpan saja" }).click();
    await expect(ed.getByText("Isi nama program.")).toBeVisible();
    await expect(ed.getByText("Tambahkan minimal satu sesi latihan.")).toBeVisible();
    await ed.getByLabel("Nama program").fill("Rutin pagi");
    await ed.getByRole("button", { name: "Tambah sesi hari Senin" }).click();
    const se = page.getByRole("dialog", { name: "Tambah sesi" });
    await se.getByRole("button", { name: "Gym" }).click();
    await se.getByLabel("Nama sesi").fill("Gym pagi");
    await se.getByLabel("Durasi (menit)").fill("45");
    await se.getByRole("button", { name: "Simpan sesi" }).click();
    await expect(ed.getByRole("button", { name: "Ubah sesi Gym pagi, Senin" })).toBeVisible();
    await expect(ed.getByLabel("Nama program")).toHaveValue("Rutin pagi");
    await ed.getByRole("button", { name: "Simpan saja" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Program disimpan." })).toBeVisible();
    await page.getByRole("button", { name: "Program saya" }).click();
    const lib = page.getByRole("dialog", { name: "Program saya" });
    await expect(lib.locator(".plib")).toHaveCount(2);
    await expect(lib.locator(".plib", { hasText: "Rutin pagi" }).locator(".tag")).toHaveText("Tersimpan");
    expect(await count("public.programs")).toBe(2);
  });
});

test.describe("Event", () => {
  test("Tambah event tampil saat kosong; validasi gagal tidak menghapus isian", async ({ page }) => {
    await page.goto("/profil");
    await page.getByRole("button", { name: "Event", exact: true }).click();
    await expect(page.getByText("Belum ada event.")).toBeVisible();
    const adds = page.getByRole("button", { name: "Tambah event" });
    await expect(adds).toHaveCount(2); // tombol di judul bagian + tombol di keadaan kosong
    await adds.last().click();
    const f = page.getByRole("dialog", { name: "Tambah event" });
    await f.getByLabel("Nama event").fill("Fun run 10K");
    await f.getByRole("button", { name: "Simpan" }).click();
    await expect(f.getByText("Pilih tanggal event.")).toBeVisible();
    await expect(f.getByLabel("Nama event")).toHaveValue("Fun run 10K");
    expect(await count("public.events")).toBe(0);
  });

  test("tambah, ubah, lewat, dan hapus event langsung tampil tanpa muat ulang", async ({ page }) => {
    await page.goto("/profil");
    await page.getByRole("button", { name: "Event", exact: true }).click();
    await page.getByRole("button", { name: "Tambah event" }).first().click();
    let f = page.getByRole("dialog", { name: "Tambah event" });
    await f.getByLabel("Nama event").fill("Fun run 10K");
    await f.getByLabel("Tanggal").fill(await plusDays(10));
    await f.getByRole("button", { name: "10K" }).click();
    await f.getByLabel("Target waktu").fill("58:30");
    await f.getByRole("button", { name: "Sudah daftar" }).click();
    await f.getByRole("button", { name: "Simpan" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Event ditambahkan." })).toBeVisible();
    const card = page.getByRole("button", { name: "Ubah event Fun run 10K" });
    await expect(card).toBeVisible();
    await expect(card).toContainText("H-10");
    await expect(card).toContainText("58:30");
    await expect(page.locator(".seg .cnt")).toHaveText("1");
    await expect(page.getByRole("button", { name: "Event terdekat: Fun run 10K" })).toBeVisible();
    // Masih ada tombol tambah saat daftar berisi.
    await expect(page.getByRole("button", { name: "Tambah event" })).toHaveCount(1);

    await card.click();
    f = page.getByRole("dialog", { name: "Ubah event" });
    await f.getByLabel("Nama event").fill("Fun run 10K kota");
    await f.getByRole("button", { name: "Simpan" }).click();
    await expect(page.getByRole("button", { name: "Ubah event Fun run 10K kota" })).toBeVisible();

    await page.getByRole("button", { name: "Tambah event" }).click();
    f = page.getByRole("dialog", { name: "Tambah event" });
    await f.getByRole("button", { name: "Padel" }).click();
    await f.getByLabel("Nama event").fill("Turnamen padel");
    await f.getByLabel("Tanggal").fill(await plusDays(-3));
    await expect(f.getByLabel("Jarak lain")).toHaveCount(0);
    await f.getByLabel("Hasil").fill("Semifinal");
    await f.getByRole("button", { name: "Simpan" }).click();
    await expect(page.getByRole("heading", { name: "Sudah lewat" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Ubah event Turnamen padel" })).toContainText("Hasil: Semifinal");
    await expect(page.locator(".seg .cnt")).toHaveText("1");

    await page.getByRole("button", { name: "Ubah event Fun run 10K kota" }).click();
    await page.getByRole("dialog", { name: "Ubah event" }).getByRole("button", { name: "Hapus" }).click();
    const c = page.getByRole("alertdialog");
    await expect(c).toContainText("Hapus event?");
    await c.getByRole("button", { name: "Hapus" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Event dihapus." })).toBeVisible();
    await expect(page.getByRole("button", { name: "Ubah event Fun run 10K kota" })).toHaveCount(0);
    await expect(page.getByText("Belum ada event.")).toBeVisible();
    expect(await count("public.events")).toBe(1);
  });

  test("pengguna lain tidak dapat membaca atau mengubah event", async () => {
    const other = token("00000000-0000-4000-8000-0000000000ff", "other@example.test");
    const h = { "content-type": "application/json", authorization: `Bearer ${other}`, apikey: "e2e-mock-publishable-key" };
    const list = await fetch(`${MOCK}/rest/v1/rpc/list_plans`, { method: "POST", headers: h, body: "{}" });
    expect([401, 403]).toContain(list.status);
    const ev = (await sql<{ id: string; version: number }>("select id, version from public.events limit 1"))[0];
    const del = await fetch(`${MOCK}/rest/v1/rpc/delete_event`, { method: "POST", headers: h, body: JSON.stringify({ p_request_id: "00000000-0000-4000-9000-0000000000ff", p_id: ev.id, p_expected_version: ev.version }) });
    expect([401, 403]).toContain(del.status);
    expect(await count("public.events")).toBe(1);
  });
});

test.describe("Navigasi tab", () => {
  const TABS: [string, string, (p: Page) => ReturnType<Page["locator"]>][] = [
    ["Aktivitas", "/aktivitas", p => p.locator(".astats")],
    ["Program", "/program", p => p.locator(".pc2, .pc-empty")],
    ["Profil", "/profil", p => p.locator(".prof-t h1")],
    ["Hari Ini", "/", p => p.locator(".hd .date")]
  ];
  async function settled(page: Page, label: string, path: string) {
    await expect(page).toHaveURL(new RegExp(`${path === "/" ? "/$" : path}$`));
    await expect(tab(page, label)).toHaveAttribute("aria-current", "page");
    await expect(page.locator("[data-skeleton]")).toHaveCount(0);
    await expect(nav(page).locator('button[aria-current="page"]')).toHaveCount(1);
  }

  test("ketukan cepat beruntun: indikator, judul, dan konten berakhir di tab terakhir tanpa muat ulang penuh", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".hd .date")).toBeVisible();
    await page.evaluate(() => { (window as unknown as { __mark: number }).__mark = 1; });
    for (let round = 0; round < 2; round++) {
      await page.evaluate(async () => {
        for (const l of ["Aktivitas", "Program", "Hari Ini", "Profil", "Aktivitas", "Program"]) {
          document.querySelector<HTMLButtonElement>(`nav button[aria-label="${l}"]`)!.click();
          await new Promise(r => setTimeout(r, 35));
        }
      });
      await settled(page, "Program", "/program");
      await expect(page.locator("main h1")).toHaveText("Program");
      const [ind, btn] = await Promise.all([
        page.locator(".nav-ind").evaluate(el => { const r = el.getBoundingClientRect(); return r.left + r.width / 2; }),
        tab(page, "Program").evaluate(el => { const r = el.getBoundingClientRect(); return r.left + r.width / 2; })
      ]);
      await expect.poll(async () => Math.abs(await page.locator(".nav-ind").evaluate(el => { const r = el.getBoundingClientRect(); return r.left + r.width / 2; }) - btn)).toBeLessThan(2);
      expect(typeof ind).toBe("number");
      for (const [label, path, content] of TABS) {
        await tab(page, label).click();
        await settled(page, label, path);
        await expect(content(page)).toBeVisible();
      }
    }
    expect(await page.evaluate(() => (window as unknown as { __mark?: number }).__mark)).toBe(1);
  });

  test("jaringan lambat: kerangka tujuan tampil seketika, aria-current tetap di halaman aktif sampai tiba", async ({ page }) => {
    await page.goto("/aktivitas");
    await expect(page.locator(".astats")).toBeVisible();
    await net({ latencyMs: 1200 });
    const t0 = Date.now();
    await tab(page, "Program").click();
    await expect(page.locator('[data-skeleton="/program"]')).toBeVisible();
    const skeletonMs = Date.now() - t0;
    expect(skeletonMs).toBeLessThan(1000);
    await expect(page.locator('[data-skeleton="/program"] h1')).toHaveText("Program");
    await expect(tab(page, "Aktivitas")).toHaveAttribute("aria-current", "page");
    await expect(tab(page, "Program")).toHaveAttribute("data-pending", "");
    await settled(page, "Program", "/program");
    await expect(page.locator(".pc2, .pc-empty")).toBeVisible();
  });

  test("navigasi gagal: tidak meninggalkan indikator di halaman yang salah", async ({ page }) => {
    await page.goto("/program");
    await expect(page.locator(".pc2, .pc-empty")).toBeVisible();
    await page.route(url => url.pathname === "/aktivitas", route => route.request().headers()["rsc"] ? route.abort("failed") : route.continue());
    await tab(page, "Aktivitas").click();
    // Next jatuh ke navigasi dokumen biasa bila RSC gagal; apa pun jalurnya, keadaan akhir harus konsisten.
    await expect(page.locator("[data-skeleton]")).toHaveCount(0, { timeout: 15000 });
    const current = await nav(page).locator('button[aria-current="page"]').getAttribute("aria-label");
    const path = new URL(page.url()).pathname;
    expect(current).toBe(path === "/aktivitas" ? "Aktivitas" : "Program");
    await expect(page.locator("main h1").first()).toHaveText(path === "/aktivitas" ? "Aktivitas" : "Program");
  });

  test("bolak-balik tab tidak menambah listener atau loop animasi", async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __l: number; __raf: number };
      w.__l = 0; w.__raf = 0;
      const add = window.addEventListener.bind(window), rem = window.removeEventListener.bind(window);
      window.addEventListener = ((t: string, f: EventListenerOrEventListenerObject, o?: boolean | AddEventListenerOptions) => { w.__l++; return add(t, f, o); }) as typeof window.addEventListener;
      window.removeEventListener = ((t: string, f: EventListenerOrEventListenerObject, o?: boolean | EventListenerOptions) => { w.__l--; return rem(t, f, o); }) as typeof window.removeEventListener;
      const raf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = cb => { w.__raf++; return raf(cb); };
    });
    await page.goto("/program");
    await expect(page.locator(".pc2, .pc-empty")).toBeVisible();
    const cycle = async () => { for (const [label, path] of [...TABS, ["Program", "/program"] as const]) { await tab(page, label).click(); await settled(page, label, path); } };
    await cycle();
    await page.waitForTimeout(800);
    const l1 = await page.evaluate(() => (window as unknown as { __l: number }).__l);
    await cycle(); await cycle();
    await page.waitForTimeout(800);
    const l3 = await page.evaluate(() => (window as unknown as { __l: number }).__l);
    expect(l3).toBe(l1);
    const raf = await page.evaluate(async () => { const w = window as unknown as { __raf: number }; const a = w.__raf; await new Promise(r => setTimeout(r, 1000)); return w.__raf - a; });
    expect(raf).toBeLessThan(5); // di tab Program tidak ada loop animasi yang tertinggal
  });
});

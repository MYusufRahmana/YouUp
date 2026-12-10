import {expect,test} from "@playwright/test";
test("fails closed without Supabase and fits a phone",async ({page}) => {
 await page.goto("/");
 await expect(page).toHaveURL(/\/setup$/);
 await expect(page.getByRole("heading",{name:/Mulai dari/})).toBeVisible();
 expect(await page.evaluate(() => document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
 await page.getByRole("link",{name:"Buka halaman masuk"}).click();
 await expect(page.getByLabel("Email pemilik")).toBeDisabled();
 await expect(page.getByRole("button",{name:"Kirim tautan masuk"})).toBeDisabled();
});
test("keeps feature routes private",async ({page}) => {
 for(const route of ["/aktivitas","/mulai","/program","/profil"]) {
  await page.goto(route);
  await expect(page).toHaveURL(/\/setup$/);
  await expect(page.getByRole("navigation",{name:"Navigasi utama"})).toHaveCount(0);
 }
});
test("invalid callback never creates a session",async ({page}) => {
 await page.goto("/auth/confirm?token_hash=invalid&next=https://example.com");
 await expect(page).toHaveURL(/\/setup$/);
});

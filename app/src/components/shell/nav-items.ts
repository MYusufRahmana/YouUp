import type { IconName } from "@/components/icon";
/* Tab navigasi bawah (modul biasa agar bisa dipakai Server Component, mis. loading.tsx). */
export const NAV_ITEMS: [string, string, IconName][] = [["/", "Hari Ini", "flame"], ["/aktivitas", "Aktivitas", "list"], ["/program", "Program", "cal"], ["/profil", "Profil", "user"]];
export const tabIndexOf = (path: string) => {
  const i = NAV_ITEMS.findIndex(([href]) => href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));
  return Math.max(0, i);
};

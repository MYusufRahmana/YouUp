import { ownerLoad, ownerSession } from "@/lib/auth";
import { dateInZone } from "@/domain/dates";
import { AppShell, type Settings } from "@/components/shell/app-shell";
export const dynamic = "force-dynamic";

export default async function PrivateLayout({ children }: { children: React.ReactNode }) {
  const { userId } = await ownerSession();
  const [profile, names] = await ownerLoad(client => Promise.all([
    client.from("profiles").select("display_name, flame_scale, animations").eq("user_id", userId).maybeSingle(),
    client.rpc("list_exercise_names")
  ]));
  const p = profile.data as { display_name: string; flame_scale: number | string; animations: boolean } | null;
  // Profil belum ada = nilai bawaan skema; tidak ada data yang dibuat di sini.
  const settings: Settings = { name: p?.display_name ?? "Anda", scale: p ? Number(p.flame_scale) : 1, anim: p?.animations ?? true };
  return (
    <AppShell today={dateInZone()} settings={settings} exerciseNames={names.error || !Array.isArray(names.data) ? [] : (names.data as string[])}>
      {children}
    </AppShell>
  );
}

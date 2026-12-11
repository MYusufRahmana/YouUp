import { ownerLoad } from "@/lib/auth";
import { loadPlans } from "@/lib/plans";
import { dateInZone } from "@/domain/dates";
import { ProgramView } from "@/components/plans/program-view";

// Program milik pemilik dari database. Tidak ada program contoh yang dibuat atau diaktifkan otomatis.
export default async function ProgramPage() {
  const today = dateInZone();
  const { plans, failed } = await ownerLoad(client => loadPlans(client));
  return <ProgramView today={today} plans={plans} failed={failed} />;
}

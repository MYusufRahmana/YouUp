import { requireOwner } from "@/lib/auth";
import { BottomNav } from "@/components/bottom-nav";
export const dynamic = "force-dynamic";
export default async function PrivateLayout({ children }: { children: React.ReactNode }) {
  await requireOwner();
  return <><main id="main" className="page-content">{children}</main><BottomNav/></>;
}

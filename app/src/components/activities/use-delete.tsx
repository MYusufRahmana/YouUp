"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Confirm } from "@/components/ui/overlays";
import { useShell } from "@/components/shell/app-shell";
import { deleteActivityAction } from "@/app/(private)/aktivitas/actions";
import type { Activity } from "@/domain/activity";
import { shortDate } from "@/lib/date-labels";
import { newId } from "@/lib/uuid";

/** Hapus dari kartu (prototipe: ikon tong sampah → konfirmasi). requestId stabil selama konfirmasi yang sama. */
export function useActivityDelete() {
  const router = useRouter();
  const { say } = useShell();
  const [target, setTarget] = useState<Activity | null>(null);
  const [busy, setBusy] = useState(false);
  const req = useRef<string | null>(null);
  const ask = (a: Activity) => { req.current = null; setTarget(a); };
  const run = async () => {
    if (!target || busy) return;
    setBusy(true);
    req.current ??= newId();
    try {
      const r = await deleteActivityAction({ requestId: req.current, id: target.id, expectedVersion: target.version });
      if (r.ok) { setTarget(null); say("Aktivitas dihapus"); router.refresh(); return; }
      if (r.kind === "network") { say(r.message, "err"); return; }
      req.current = null;
      setTarget(null);
      say(r.kind === "conflict" ? "Aktivitas ini sudah diubah di tempat lain, jadi belum dihapus." : r.message, "err");
      if (r.kind === "conflict" || r.kind === "not_found") router.refresh();
    } catch {
      say("Belum dapat terhubung ke server. Aktivitas belum dihapus.", "err");
    } finally { setBusy(false); }
  };
  const node = target ? <Confirm busy={busy} onClose={() => setTarget(null)}
    c={{ title: "Hapus aktivitas?", msg: `"${target.name}" pada ${shortDate(target.activity_date)} akan dihapus. Streak dan api tanggal itu dihitung ulang.`, ok: "Hapus", onOk: run }} /> : null;
  return { ask, node };
}

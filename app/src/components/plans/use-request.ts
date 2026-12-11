"use client";
import { useCallback, useRef, useState } from "react";
import { newId } from "@/lib/uuid";

/** requestId stabil per isi: coba ulang isi yang sama memakai id yang sama (database mengembalikan hasil
    yang sama, tidak membuat data ganda); isi berbeda mendapat id baru. */
export function useRequestId() {
  const ref = useRef<{ key: string; id: string } | null>(null);
  return useCallback((payload: unknown) => {
    const key = JSON.stringify(payload);
    if (!ref.current || ref.current.key !== key) ref.current = { key, id: newId() };
    return ref.current.id;
  }, []);
}

/** Kunci sibuk: klik berulang saat permintaan berjalan diabaikan. */
export function useBusy() {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const run = useCallback(async <T,>(fn: () => Promise<T>): Promise<T | undefined> => {
    if (lock.current) return undefined;
    lock.current = true; setBusy(true);
    try { return await fn(); } finally { lock.current = false; setBusy(false); }
  }, []);
  return { busy, run };
}

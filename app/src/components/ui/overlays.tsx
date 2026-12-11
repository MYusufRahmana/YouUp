"use client";
import { useEffect, useRef } from "react";
import { Icon } from "@/components/icon";

/* Markup dan perilaku mengikuti Sheet/Confirm/Toast/Field di prototipe.html (bagian 7).
   Tambahan produksi: fokus dipindah ke panel saat dibuka dan dikembalikan saat ditutup, Tab tidak keluar dari panel. */

function useModalFocus(ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const el = ref.current;
    el?.focus({ preventScroll: true });
    const trap = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || !el) return;
      // Hanya panel paling atas yang menjebak fokus.
      const tops = document.querySelectorAll<HTMLElement>("[data-modal]");
      if (tops[tops.length - 1] !== el) return;
      const items = [...el.querySelectorAll<HTMLElement>("button,input,select,textarea,a[href],[tabindex]:not([tabindex='-1'])")].filter(x => !x.hasAttribute("disabled") && x.offsetParent !== null);
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === el)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", trap);
    return () => { window.removeEventListener("keydown", trap); if (prev && document.contains(prev)) prev.focus({ preventScroll: true }); };
  }, [ref]);
}

export function Sheet({ title, onClose, children, footer }: { title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const tops = document.querySelectorAll("[data-modal]");
      if (tops[tops.length - 1] === ref.current) close.current();
    };
    window.addEventListener("keydown", k);
    const o = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", k); document.body.style.overflow = o; };
  }, []);
  useModalFocus(ref);
  return (
    <div className="ov" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} ref={ref} tabIndex={-1} data-modal="">
        <div className="sh-head"><h2>{title}</h2><button type="button" className="icon-btn" onClick={onClose} aria-label="Tutup"><Icon name="x" /></button></div>
        <div className="sh-body">{children}</div>
        {footer ? <div className="sh-foot">{footer}</div> : null}
      </div>
    </div>
  );
}

export type ConfirmSpec = { title: string; msg: string; ok: string; onOk: () => void | Promise<void> };
export function Confirm({ c, onClose, busy = false }: { c: ConfirmSpec; onClose: () => void; busy?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape" && !busy) { e.stopImmediatePropagation(); close.current(); } };
    window.addEventListener("keydown", k, true);
    return () => window.removeEventListener("keydown", k, true);
  }, [busy]);
  useModalFocus(ref);
  return (
    <div className="ov dlg-ov" onMouseDown={e => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div className="dlg" role="alertdialog" aria-modal="true" aria-labelledby="dlg-t" aria-describedby="dlg-m" ref={ref} tabIndex={-1} data-modal="">
        <h2 id="dlg-t">{c.title}</h2><p id="dlg-m">{c.msg}</p>
        <div className="dlg-a">
          <button type="button" className="btn" onClick={onClose} disabled={busy}>Batal</button>
          <button type="button" className="btn pri" autoFocus disabled={busy} aria-busy={busy} onClick={() => void c.onOk()}>{busy ? "Memproses…" : c.ok}</button>
        </div>
      </div>
    </div>
  );
}

export type ToastSpec = { msg: string; kind: "ok" | "err"; id: number };
export function Toast({ t, onDone }: { t: ToastSpec; onDone: () => void }) {
  const done = useRef(onDone);
  useEffect(() => { done.current = onDone; });
  useEffect(() => { const x = setTimeout(() => done.current(), 2600); return () => clearTimeout(x); }, []);
  return <div className={`toast ${t.kind}`} role="status"><Icon name={t.kind === "err" ? "alert" : "ok"} />{t.msg}</div>;
}

export function Field({ id, label, opt, err, children }: { id: string; label: string; opt?: boolean; err?: string; children: React.ReactNode }) {
  return (
    <div className="field">
      <label className="lbl" htmlFor={id}><span>{label}{opt ? <> <span className="opt">(opsional)</span></> : null}</span></label>
      {children}
      {err ? <p className="err" id={`${id}-e`}>{err}</p> : null}
    </div>
  );
}

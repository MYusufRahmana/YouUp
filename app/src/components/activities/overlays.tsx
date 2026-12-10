"use client";
import { useEffect, useRef } from "react";
import { Icon } from "@/components/icon";

/** Panel bawah berbasis <dialog> modal: fokus terkunci, Esc dan ketuk latar memanggil onRequestClose. */
export function Sheet({ title, onRequestClose, children, footer }: { title: string; onRequestClose: () => void; children: React.ReactNode; footer: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    return () => { if (d?.open) d.close(); };
  }, []);
  return (
    <dialog ref={ref} className="sheet" aria-label={title}
      onCancel={e => { e.preventDefault(); onRequestClose(); }}
      onClick={e => { if (e.target === e.currentTarget) onRequestClose(); }}>
      <div className="sheet-panel">
        <div className="sheet-handle" aria-hidden="true" />
        <header className="sheet-head">
          <h2>{title}</h2>
          <button type="button" className="icon-button" aria-label="Tutup" onClick={onRequestClose}><Icon name="x" size={20} /></button>
        </header>
        <div className="sheet-body">{children}</div>
        <footer className="sheet-foot">{footer}</footer>
      </div>
    </dialog>
  );
}

export function ConfirmDialog({ title, message, action, danger, onConfirm, onCancel, busy }: { title: string; message: string; action: string; danger?: boolean; busy?: boolean; onConfirm: () => void; onCancel: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    return () => { if (d?.open) d.close(); };
  }, []);
  return (
    <dialog ref={ref} className="confirm" role="alertdialog" aria-labelledby="confirm-title" aria-describedby="confirm-msg"
      onCancel={e => { e.preventDefault(); if (!busy) onCancel(); }}>
      <h2 id="confirm-title">{title}</h2>
      <p id="confirm-msg">{message}</p>
      <div className="confirm-actions">
        <button type="button" className="button secondary" onClick={onCancel} disabled={busy} autoFocus>Batal</button>
        <button type="button" className={`button ${danger ? "danger" : "primary"}`} onClick={onConfirm} disabled={busy}>{busy ? "Memproses…" : action}</button>
      </div>
    </dialog>
  );
}

export function Toast({ message, onDone }: { message: string; onDone: () => void }) {
  useEffect(() => { const t = setTimeout(onDone, 2600); return () => clearTimeout(t); }, [message, onDone]);
  return <div className="toast">{message}</div>;
}

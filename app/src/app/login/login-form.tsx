"use client";
import { useActionState } from "react";
import { requestLogin } from "./actions";
import { Icon } from "@/components/icon";
export function LoginForm({ configured }: { configured: boolean }) {
  const [state, action, pending] = useActionState(requestLogin, { message: "", sent: false });
  return <form action={action} className="login-form"><label htmlFor="email">Email pemilik</label><input id="email" name="email" type="email" inputMode="email" autoComplete="email" placeholder="Email Anda" required disabled={!configured || pending}/><button className="button primary" disabled={!configured || pending}>{pending ? "Mengirim tautan…" : "Kirim tautan masuk"}<Icon name="arrow" size={20}/></button>{state.message && <p className={state.sent ? "notice success" : "notice"} role="status">{state.message}</p>}<p className="hint">Masuk melalui tautan di email. Tidak ada pendaftaran publik.</p></form>;
}

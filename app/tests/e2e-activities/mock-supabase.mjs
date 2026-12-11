// Layanan tiruan Supabase KHUSUS uji E2E: PGlite in-memory + migrasi asli.
// Hanya mendengarkan 127.0.0.1, tidak pernah dipakai aplikasi produksi, tidak menyimpan apa pun ke disk.
// Meniru subset yang dipakai aplikasi: GET /auth/v1/user dan POST /rest/v1/rpc/:fn.
import { createServer } from "node:http";
import { readFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";

const PORT = Number(process.env.MOCK_SUPABASE_PORT ?? 54329);
export const OWNER = { id: "00000000-0000-4000-8000-00000000e2e1", email: "owner@example.test" };
const migrationsDir = fileURLToPath(new URL("../../supabase/migrations/", import.meta.url));

const db = new PGlite();
await db.exec(`
  create role anon nologin; create role authenticated nologin; create schema auth;
  create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth, public to authenticated;
`);
for (const f of (await readdir(migrationsDir)).filter(f => f.endsWith(".sql")).sort()) await db.exec(await readFile(migrationsDir + f, "utf8"));
// Fixture hanya di database uji ini.
await db.query("insert into auth.users values ($1, $2, now())", [OWNER.id, OWNER.email]);
await db.query("insert into private.owner_allowlist values ($1)", [OWNER.email]);

// Kontrol uji jaringan: latensi buatan (meniru jarak ke Supabase), hitungan permintaan, dan kegagalan sengaja.
let latencyMs = Number(process.env.MOCK_LATENCY_MS ?? 0);
let stats = {};
let failures = []; // { path: substring, count }
const sleep = ms => new Promise(r => setTimeout(r, ms));

let queue = Promise.resolve();
const serial = fn => (queue = queue.then(fn, fn));

function subFromAuth(header) {
  const token = /^Bearer (.+)$/.exec(header ?? "")?.[1];
  if (!token) return null;
  try {
    const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString());
    return payload.role === "authenticated" && payload.sub === OWNER.id ? payload.sub : null;
  } catch { return null; }
}
const send = (res, status, body) => { res.writeHead(status, { "content-type": "application/json" }); res.end(body === undefined ? "" : JSON.stringify(body)); };
const readBody = req => new Promise(r => { let s = ""; req.on("data", c => (s += c)); req.on("end", () => r(s)); });

async function rpc(fn, args, sub) {
  const proc = await db.query(
    "select p.proargnames as names, (select array_agg(format_type(t, null) order by i) from unnest(p.proargtypes) with ordinality as x(t, i)) as types from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = $1",
    [fn]
  );
  if (!proc.rows.length) return { status: 404, body: { code: "PGRST202", message: "function not found", details: null, hint: null } };
  const { names, types } = proc.rows[0];
  const keys = Object.keys(args);
  const params = keys.map(k => { const v = args[k]; return v !== null && typeof v === "object" ? JSON.stringify(v) : v; });
  const call = keys.map((k, i) => {
    const idx = (names ?? []).indexOf(k);
    if (idx < 0) throw Object.assign(new Error("unknown argument"), { code: "PGRST202" });
    return `${k} => $${i + 1}::${types[idx]}`;
  }).join(", ");
  await db.exec(`set role ${sub ? "authenticated" : "anon"}`);
  try {
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [sub ?? ""]);
    const r = await db.query(`select public.${fn}(${call}) as r`, params);
    return { status: 200, body: r.rows[0].r };
  } catch (e) {
    const code = e.code ?? "XX000";
    return { status: code === "42501" ? (sub ? 403 : 401) : code === "PGRST202" ? 404 : 400, body: { code, message: e.message, details: e.detail ?? null, hint: null } };
  } finally {
    await db.exec("reset role");
  }
}

createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  const body = req.method === "POST" ? await readBody(req) : "";
  if (url.pathname.startsWith("/__test/net")) {
    if (req.method === "GET") return send(res, 200, { latencyMs, stats });
    const cfg = body ? JSON.parse(body) : {};
    if (typeof cfg.latencyMs === "number") latencyMs = cfg.latencyMs;
    if (cfg.resetStats) stats = {};
    if (Array.isArray(cfg.failures)) failures = cfg.failures;
    return send(res, 200, { latencyMs, stats });
  }
  if (url.pathname !== "/health" && !url.pathname.startsWith("/__test/")) {
    const key = `${req.method} ${url.pathname}`;
    stats[key] = (stats[key] ?? 0) + 1;
    if (latencyMs) await sleep(latencyMs);
    const f = failures.find(x => x.count > 0 && url.pathname.includes(x.path));
    if (f) { f.count--; return send(res, 503, { code: "PGRST000", message: "simulated failure" }); }
  }
  await serial(async () => {
    try {
      if (req.method === "GET" && url.pathname === "/health") return send(res, 200, { ok: true });
      if (req.method === "GET" && url.pathname === "/auth/v1/user") {
        const sub = subFromAuth(req.headers.authorization);
        if (!sub) return send(res, 401, { code: 401, error_code: "bad_jwt", msg: "invalid JWT" });
        return send(res, 200, { id: OWNER.id, aud: "authenticated", role: "authenticated", email: OWNER.email, email_confirmed_at: "2026-01-01T00:00:00Z", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" });
      }
      if (req.method === "GET" && url.pathname === "/rest/v1/profiles") {
        // Subset PostgREST: select=kolom&user_id=eq.<uuid>, dibaca dengan peran authenticated (RLS tetap berlaku).
        const sub = subFromAuth(req.headers.authorization);
        const cols = (url.searchParams.get("select") ?? "*").replace(/\s/g, "");
        if (!/^(\*|[a-z_]+(,[a-z_]+)*)$/.test(cols)) return send(res, 400, { code: "PGRST100", message: "bad select" });
        const uid = /^eq\.([0-9a-f-]{36})$/.exec(url.searchParams.get("user_id") ?? "")?.[1] ?? null;
        await db.exec(`set role ${sub ? "authenticated" : "anon"}`);
        let rows;
        try {
          await db.query("select set_config('request.jwt.claim.sub', $1, false)", [sub ?? ""]);
          rows = (await db.query(`select ${cols} from public.profiles${uid ? " where user_id = $1" : ""}`, uid ? [uid] : [])).rows;
        } catch (e) { return send(res, sub ? 403 : 401, { code: e.code ?? "42501", message: e.message }); }
        finally { await db.exec("reset role"); }
        if ((req.headers.accept ?? "").includes("vnd.pgrst.object")) {
          if (rows.length !== 1) return send(res, 406, { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned", details: `The result contains ${rows.length} rows` });
          return send(res, 200, rows[0]);
        }
        return send(res, 200, rows);
      }
      const m = /^\/rest\/v1\/rpc\/([a-z_]+)$/.exec(url.pathname);
      if (req.method === "POST" && m) {
        const r = await rpc(m[1], body ? JSON.parse(body) : {}, subFromAuth(req.headers.authorization));
        return send(res, r.status, r.body);
      }
      // Kontrol uji: jalankan SQL sebagai superuser pada database in-memory (hanya untuk menyiapkan skenario).
      if (req.method === "POST" && url.pathname === "/__test/sql") {
        const { sql, params } = JSON.parse(body);
        const r = await db.query(sql, params ?? []);
        return send(res, 200, r.rows);
      }
      send(res, 404, { message: "not found" });
    } catch (e) {
      send(res, 500, { message: String(e?.message ?? e) });
    }
  });
}).listen(PORT, "127.0.0.1", () => console.log(`mock supabase on ${PORT}`));

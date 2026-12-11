"use client";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icon";
import { Sheet } from "@/components/ui/overlays";
import { FlameEngine, type FlameInfo, type FlameMode } from "./flame-engine";

/* Dipindahkan dari prototipe.html (FlameStage, Scene, Companion, Playground).
   Status api (active) selalu datang dari data aplikasi; komponen ini hanya menggambar. */

type EngRef = React.RefObject<FlameEngine | null>;
type StageProps = {
  active: boolean; anim: boolean; cel: number; paused?: boolean; force2d?: boolean;
  onTap?: (expr: "happy" | "oh") => void; onInfo?: (i: FlameInfo) => void; onMode?: (m: FlameMode) => void; engRef?: EngRef;
};

function FlameStage({ active, anim, cel, paused, force2d, onTap, onInfo, onMode, engRef }: StageProps) {
  const host = useRef<HTMLDivElement>(null);
  const eng = useRef<FlameEngine | null>(null);
  const celRef = useRef(cel);
  const latest = useRef({ active, onMode, engRef });
  useEffect(() => { latest.current = { active, onMode, engRef }; });
  useEffect(() => {
    const e = new FlameEngine(host.current!, { force2d });
    eng.current = e;
    const l = latest.current;
    if (l.engRef) l.engRef.current = e;
    e.setActive(l.active, true);
    l.onMode?.(e.mode);
    return () => { e.destroy(); eng.current = null; if (l.engRef) l.engRef.current = null; };
  }, [force2d]);
  useEffect(() => {
    const e = eng.current; if (!e) return;
    e.onTap = onTap ?? null; e.onInfo = onInfo ?? null; e.anim = anim; e.paused = !!paused; e.setActive(active);
  });
  useEffect(() => { if (cel && cel !== celRef.current && eng.current) eng.current.celebrate(); celRef.current = cel; }, [cel]);
  return <div className="flame-host" ref={host} />;
}

const LINES = { happy: ["Hehe, geli!", "Lanjut terus.", "Api kita menyala.", "Konsisten itu keren."], oh: ["Eh, kaget!", "Oh! Halo.", "Wah!"], off: ["Nyalakan aku, yuk.", "Satu centang saja cukup.", "Aku masih redup."], fut: ["Itu masih nanti."] };
/* Latar karakter: senja sejuk saat netral, cahaya hangat + bara saat menyala (CSS murni, dekoratif) */
const STARS: [number, number, number][] = [[12, 14, 0], [24, 30, 1.2], [8, 46, 2.1], [30, 10, .6], [78, 12, 1.6], [90, 28, .3], [70, 34, 2.4], [86, 48, 1], [18, 62, 1.8], [82, 64, .9], [50, 6, 2.7], [40, 22, 1.4]];
const EMBERS: [number, number, number][] = [[30, 0, -14], [42, 1.1, 10], [55, 2.3, -8], [63, .5, 16], [36, 3, 6], [70, 1.7, -12], [48, 2.8, 12], [24, 1.4, 8]];

function Scene() {
  return (
    <div className="scene" aria-hidden="true">
      <div className="sc sc-off" /><div className="sc sc-on" />
      <div className="rays" />
      <div className="stars">{STARS.map(([x, y, d], i) => <i key={i} style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${d}s` }} />)}</div>
      <div className="hill" />
      <div className="embers">{EMBERS.map(([x, d, dx], i) => <i key={i} style={{ left: `${x}%`, animationDelay: `${d}s`, ["--dx" as string]: `${dx}px` }} />)}</div>
    </div>
  );
}

type CompanionProps = {
  active: boolean; future?: boolean; scale?: number; anim: boolean; cel: number; paused?: boolean; force2d?: boolean;
  onInfo?: (i: FlameInfo) => void; engRef?: EngRef;
};
export function Companion({ active, future = false, scale = 1, anim, cel, paused, force2d, onInfo, engRef }: CompanionProps) {
  const [bubble, setBubble] = useState<{ t: string; k: number } | null>(null);
  const [celSeen, setCelSeen] = useState(cel);
  const [celOn, setCelOn] = useState(false);
  const [mode, setMode] = useState<FlameMode | "">("");
  if (cel !== celSeen) { setCelSeen(cel); if (cel) setCelOn(true); }
  useEffect(() => { if (!celOn) return; const t = setTimeout(() => setCelOn(false), 1700); return () => clearTimeout(t); }, [celOn, cel]);
  useEffect(() => { if (!bubble) return; const t = setTimeout(() => setBubble(null), 1800); return () => clearTimeout(t); }, [bubble]);
  const onTap = (expr: "happy" | "oh") => {
    const l = future ? LINES.fut : !active ? (expr === "oh" ? LINES.oh : LINES.off) : expr === "happy" ? LINES.happy : LINES.oh;
    setBubble({ t: l[Math.floor(Math.random() * l.length)], k: Date.now() });
  };
  const sz = Math.round(170 * scale);
  return (
    <div>
      <div className={`stage ${active ? "on" : "off"}${celOn ? " cel" : ""}`} style={{ ["--sz" as string]: `${sz}px` }} data-flame={active ? "on" : "off"}>
        <Scene />
        <div className="ring r1" /><div className="floor" />
        <FlameStage active={active} anim={anim} cel={cel} paused={paused} force2d={force2d} onTap={onTap} onInfo={onInfo} onMode={setMode} engRef={engRef} />
        {bubble ? <div className="bubble" key={bubble.k} aria-live="polite">{bubble.t}</div> : null}
        {celOn ? <div className="sparks" aria-hidden="true">{[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => <i key={i} style={{ ["--a" as string]: `${i * 36}deg`, animationDelay: `${(i % 3) * 60}ms` }} />)}</div> : null}
      </div>
      {mode === "2d" ? <p className="fallback">WebGL tidak tersedia{force2d ? " (dipaksa dari playground)" : ""}, jadi karakter memakai tampilan Canvas 2D sederhana tanpa volume 3D dan shading. Putar, arah pandang, dan ketukan tetap berfungsi.</p> : null}
      {mode === "none" ? <p className="fallback">Browser ini tidak mendukung WebGL maupun Canvas 2D, jadi karakter tidak bisa ditampilkan. Status api tetap terbaca dari teks di bawah.</p> : null}
    </div>
  );
}

export function Playground({ anim, onClose }: { anim: boolean; onClose: () => void }) {
  const [on, setOn] = useState(false);
  const [f2d, setF2d] = useState(false);
  const [info, setInfo] = useState<FlameInfo | null>(null);
  const [cel, setCel] = useState(0);
  const eng = useRef<FlameEngine | null>(null);
  return (
    <Sheet title="Playground karakter" onClose={onClose}>
      <div className="chips" style={{ margin: "0 0 10px" }}>
        <button type="button" className="chip" aria-pressed={!on} onClick={() => setOn(false)}>Netral</button>
        <button type="button" className="chip" aria-pressed={on} onClick={() => setOn(true)}><Icon name="flame" size={16} />Menyala</button>
        <button type="button" className="chip" onClick={() => setCel(Date.now())}>Rayakan</button>
        <button type="button" className="chip" onClick={() => eng.current?.resetPose()}><Icon name="undo" size={16} />Reset pose</button>
      </div>
      <div className="pg"><Companion active={on} scale={1.3} anim={anim} cel={cel} force2d={f2d} onInfo={setInfo} engRef={eng} /></div>
      <dl className="facts">
        <dt>Renderer</dt><dd data-testid="pg-renderer">{info ? (info.mode === "webgl" ? "WebGL shader" : info.mode === "2d" ? "Canvas 2D (fallback)" : "Tidak tersedia") : "Memuat…"}</dd>
        <dt>Orientasi</dt><dd data-testid="pg-yaw">{info ? `${info.yaw}°` : "–"}</dd>
        <dt>Kecepatan putar</dt><dd data-testid="pg-vel">{info ? `${info.vel} rad/s` : "–"}</dd>
        <dt>Frame</dt><dd>{info ? `${info.fps} fps, skala ${String(info.dpr).replace(".", ",")}×` : "–"}</dd>
      </dl>
      <div className="sw-row" style={{ marginTop: 16 }}><div><b>Paksa fallback 2D</b></div>
        <button type="button" className={`sw${f2d ? " on" : ""}`} role="switch" aria-checked={f2d} aria-label="Paksa fallback 2D" onClick={() => setF2d(!f2d)}><i /></button></div>
    </Sheet>
  );
}

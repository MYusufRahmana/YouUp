// Dipindahkan dari prototipe.html (bagian 6, "KARAKTER API"): shader SDF raymarching + fallback Canvas 2D.
// Renderer murni: hanya menerima status (aktif/tidak) dari luar; tidak pernah menentukan sendiri apakah hari aktif.

/* Warna karakter api (dipakai shader WebGL dan fallback 2D) */
export const FLAME_COLORS = {
  active: { core: "#FFE7A0", mid: "#FF862A", edge: "#C8170E" },
  neutral: { light: "#BDB7B0", dark: "#5E5954" },
  face: "#2B1B15", cheek: "#FF5A4A"
};
type Vec3 = [number, number, number];
const hex3 = (h: string): Vec3 => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const TAU = Math.PI * 2;
const VERT = "attribute vec2 p;void main(){gl_Position=vec4(p,0.0,1.0);}";
/* Raymarching SDF: tubuh = round cone utama + dua ujung samping, dideformasi noise prosedural */
const FRAG=`#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 uRes;uniform float uTime;uniform float uYaw;uniform float uTilt;uniform float uPitch;
uniform float uAct;uniform float uEye;uniform float uHappy;uniform float uSmile;uniform float uOh;uniform float uDeform;
uniform vec2 uSq;uniform vec2 uLook;
uniform vec3 cCore;uniform vec3 cMid;uniform vec3 cEdge;uniform vec3 cNL;uniform vec3 cND;uniform vec3 cFace;uniform vec3 cCheek;
float hash(vec3 p){p=fract(p*0.3183099+0.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vnoise(vec3 x){vec3 i=floor(x);vec3 f=fract(x);f=f*f*(3.0-2.0*f);
return mix(mix(mix(hash(i),hash(i+vec3(1.0,0.0,0.0)),f.x),mix(hash(i+vec3(0.0,1.0,0.0)),hash(i+vec3(1.0,1.0,0.0)),f.x),f.y),
mix(mix(hash(i+vec3(0.0,0.0,1.0)),hash(i+vec3(1.0,0.0,1.0)),f.x),mix(hash(i+vec3(0.0,1.0,1.0)),hash(i+vec3(1.0,1.0,1.0)),f.x),f.y),f.z);}
float fbm(vec3 p){return vnoise(p)*0.65+vnoise(p*2.13+vec3(7.3,1.7,4.1))*0.35;}
float sdRC(vec3 p,vec3 a,vec3 b,float r1,float r2){
vec3 ba=b-a;float l2=dot(ba,ba);float rr=r1-r2;float a2=l2-rr*rr;float il2=1.0/l2;
vec3 pa=p-a;float y=dot(pa,ba);float z=y-l2;vec3 xv=pa*l2-ba*y;float x2=dot(xv,xv);float y2=y*y*l2;float z2=z*z*l2;
float k=sign(rr)*rr*rr*x2;
if(sign(z)*a2*z2>k)return sqrt(x2+z2)*il2-r2;
if(sign(y)*a2*y2<k)return sqrt(x2+y2)*il2-r1;
return (sqrt(x2*a2*il2)+y*rr)*il2-r1;}
float smin(float a,float b,float k){float h=clamp(0.5+0.5*(b-a)/k,0.0,1.0);return mix(b,a,h)-k*h*(1.0-h);}
mat2 rot(float a){float c=cos(a);float s=sin(a);return mat2(c,-s,s,c);}
vec3 toObj(vec3 p){
p.y+=0.9;p.xy=rot(uTilt)*p.xy;p.yz=rot(uPitch)*p.yz;p.y-=0.9;
p.xz=rot(uYaw)*p.xz;
p.y+=0.95;p/=vec3(uSq.x,uSq.y,uSq.x);p.y-=0.95;
return p;}
float body(vec3 q){
float t=uTime;float h=smoothstep(-0.5,1.1,q.y);
vec3 s=q;
float bend=(sin(t*1.3)*0.10+sin(t*2.7+1.0)*0.04)*uDeform;
s.x-=bend*h*h*1.6;s.z-=cos(t*1.7)*0.06*h*h*uDeform;
s.x+=sin(t*3.1+q.y*6.0)*0.025*h*uDeform;
float d=sdRC(s,vec3(0.0,-0.44,0.0),vec3(0.03,1.02+sin(t*4.0)*0.05*uDeform,0.0),0.53,0.022);
d=smin(d,sdRC(s,vec3(-0.24,-0.22,0.02),vec3(-0.56,0.42+sin(t*3.3)*0.06*uDeform,-0.02),0.25,0.022),0.17);
d=smin(d,sdRC(s,vec3(0.24,-0.26,0.0),vec3(0.54,0.28+sin(t*2.9+1.7)*0.06*uDeform,0.04),0.23,0.022),0.17);
d=smin(d,sdRC(s,vec3(0.1,-0.02,-0.2),vec3(0.3,0.78+sin(t*3.7+0.6)*0.07*uDeform,-0.22),0.2,0.02),0.15);
d=smin(d,sdRC(s,vec3(-0.12,-0.02,-0.2),vec3(-0.3,0.66+sin(t*3.1+2.4)*0.06*uDeform,-0.18),0.18,0.02),0.15);
d+=(fbm(q*3.0+vec3(0.0,-t*2.0,0.0))-0.5)*(0.02+0.1*h)*uDeform;
return d;}
float map(vec3 p){return body(toObj(p))*min(uSq.x,uSq.y)*0.7;}
vec3 ramp(float x){vec3 c=mix(cEdge,cMid,smoothstep(0.0,0.45,x));c=mix(c,cCore,smoothstep(0.45,0.85,x));return mix(c,vec3(1.0,0.96,0.85),smoothstep(0.93,1.0,x)*0.7);}
void main(){
vec2 uv=(gl_FragCoord.xy-0.5*uRes)/uRes.y;
vec3 ro=vec3(0.0,0.12,3.4);vec3 rd=normalize(vec3(uv,-1.45));
vec3 oc=ro-vec3(0.0,0.12,0.0);float b=dot(oc,rd);float cc=dot(oc,oc)-3.8;float hh=b*b-cc;
vec3 col=vec3(0.0);float alpha=0.0;
if(hh>0.0){
float t=max(0.0,-b-sqrt(hh));float tEnd=-b+sqrt(hh);float md=10.0;bool hit=false;
for(int i=0;i<72;i++){vec3 p=ro+rd*t;float d=map(p);md=min(md,d);if(d<0.0025){hit=true;break;}t+=d;if(t>tEnd)break;}
if(hit){
vec3 p=ro+rd*t;vec2 e=vec2(0.003,0.0);
vec3 n=normalize(vec3(map(p+e.xyy)-map(p-e.xyy),map(p+e.yxy)-map(p-e.yxy),map(p+e.yyx)-map(p-e.yyx)));
vec3 q=toObj(p);
float fres=pow(1.0-max(dot(n,-rd),0.0),1.6);
float h=smoothstep(-0.95,1.05,q.y);
float th=clamp(-body(toObj(p-n*0.22))*3.5,0.0,1.0);
float fl=fbm(vec3(q.x*2.5,q.y*1.6-uTime*1.8,q.z*2.5));
vec3 lit=normalize(vec3(-0.5,0.8,0.6));float lam=max(dot(n,lit),0.0);
float heat=clamp(0.86-h*0.8+th*0.22-fres*0.6+(fl-0.5)*0.35*uDeform,0.0,1.0);
vec3 fire=ramp(heat)*(0.92+0.14*lam)+cMid*pow(fres,2.5)*0.35;
vec3 grey=mix(cND,cNL,clamp(0.28+0.55*lam+0.2*th-fres*0.25,0.0,1.0));
col=mix(grey,fire,uAct);
col+=vec3(1.0)*pow(max(dot(reflect(rd,n),lit),0.0),32.0)*mix(0.16,0.07,uAct);
float fr=smoothstep(0.12,0.32,q.z);
if(fr>0.0){
vec2 f=q.xy;vec2 lk=uLook*vec2(0.07,0.05);
float dark=0.0;float hl=0.0;float ck=0.0;
for(int k=0;k<2;k++){
float sx=k==0?-1.0:1.0;
vec2 d=f-(vec2(sx*0.16,-0.15)+lk);
float op=clamp(uEye,0.06,1.3);
float eo=1.0-smoothstep(0.85,1.0,length(d/vec2(0.068,0.1*op)));
float am=(1.0-smoothstep(0.012,0.024,abs(length(d+vec2(0.0,0.045))-0.068)))*smoothstep(-0.03,-0.01,d.y);
dark=max(dark,mix(eo,am,uHappy));
float h1=1.0-smoothstep(0.014,0.022,length(d-vec2(0.022,0.034*op)));
float h2=1.0-smoothstep(0.006,0.011,length(d-vec2(-0.02,-0.03*op)));
hl=max(hl,max(h1,h2*0.8)*(1.0-uHappy)*step(0.45,op));
ck+=1.0-smoothstep(0.0,0.075,length(f-vec2(sx*0.27,-0.28)));
}
vec2 m=f-(vec2(0.0,-0.31)+lk*0.7);
float mf=(1.0-smoothstep(0.009,0.016,abs(m.y)))*(1.0-smoothstep(0.03,0.04,abs(m.x)));
float ms=(1.0-smoothstep(0.009,0.017,abs(length(m-vec2(0.0,0.06))-0.07)))*step(m.y,0.02)*(1.0-smoothstep(0.05,0.06,abs(m.x)));
float mo=1.0-smoothstep(0.8,1.0,length(m/vec2(0.032,0.042)));
dark=max(dark,max(mix(mf,ms,clamp(uSmile,0.0,1.0))*(1.0-uOh),mo*uOh));
col=mix(col,cCheek,ck*0.32*uAct*fr*(1.0-dark));
col=mix(col,cFace,dark*fr);
col=mix(col,vec3(1.0),hl*fr);
}
alpha=1.0;
}else{float g=exp(-md*5.5)*0.75*uAct;col=mix(cEdge,cMid,exp(-md*9.0))*g;alpha=g;}
}
if(uAct>0.01){for(int i=0;i<7;i++){float fi=float(i);float life=fract(uTime*0.28+fi*0.143);
vec2 ep=vec2(sin(fi*7.13)*0.27+sin(uTime*1.2+fi*2.0)*0.05*life,-0.2+life*0.72);
float r=0.012*(1.0-life*0.7);float ea=(1.0-smoothstep(r*0.3,r,length(uv-ep)))*(1.0-life)*uAct*(1.0-alpha);
col+=mix(cMid,cCore,0.6)*ea;alpha+=ea;}}
gl_FragColor=vec4(col,alpha);
}`;
const UNIFORMS = ["uRes", "uTime", "uYaw", "uTilt", "uPitch", "uAct", "uEye", "uHappy", "uSmile", "uOh", "uDeform", "uSq", "uLook", "cCore", "cMid", "cEdge", "cNL", "cND", "cFace", "cCheek"] as const;
type UniformName = (typeof UNIFORMS)[number];

export type FlameMode = "webgl" | "2d" | "none";
export type FlameInfo = { mode: FlameMode; fps: number; dpr: number; yaw: number; vel: string };
type Pointer = { id: number; x0: number; y0: number; lx: number; t0: number; lt: number; moved: boolean };

export class FlameEngine {
  host: HTMLElement;
  onTap: ((expr: "happy" | "oh") => void) | null = null;
  onInfo: ((info: FlameInfo) => void) | null = null;
  anim = true; paused = false; visible = true; lost = false;
  rm: MediaQueryList | null;
  s = { yaw: 0, vel: 0, look: [0, 0] as [number, number], tilt: 0, tiltV: 0, sq: 0, sqV: 0, act: 0, actT: 0, eye: .6, happy: 0, smile: 0, oh: 0, t: 0 };
  lookT: [number, number] = [0, 0]; hover = false; drag = false; ptr: Pointer | null = null; clock = 0;
  expr: "happy" | "oh" | null = null; exprUntil = 0; blinkIn = 2; blinkT = 0;
  maxDpr = 1.5; frames = 0; acc = 0; slow = 0; fps = 0; dpr = 1; last = 0; raf = 0;
  c: HTMLCanvasElement; mode: FlameMode = "none";
  gl: WebGLRenderingContext | null = null; U = {} as Record<UniformName, WebGLUniformLocation | null>;
  ctx: CanvasRenderingContext2D | null = null;
  ro?: ResizeObserver; io?: IntersectionObserver;
  h: {
    down: (e: PointerEvent) => void; move: (e: PointerEvent) => void; up: (e: PointerEvent) => void; cancel: () => void;
    leave: (e: PointerEvent) => void; key: (e: KeyboardEvent) => void; lost: (e: Event) => void; restored: () => void;
  };

  constructor(host: HTMLElement, opt: { force2d?: boolean } = {}) {
    this.host = host;
    this.rm = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
    this.c = this.mk();
    if (!opt.force2d && this.initGL()) this.mode = "webgl";
    else { this.c.remove(); this.c = this.mk(); this.ctx = this.c.getContext("2d"); this.mode = this.ctx ? "2d" : "none"; }
    const c = this.c;
    this.h = {
      down: e => this.down(e), move: e => this.move(e), up: e => this.up(e), cancel: () => this.cancel(),
      leave: e => { if (e.pointerType === "mouse" && !this.ptr) this.hover = false; }, key: e => this.key(e),
      lost: e => { e.preventDefault(); this.lost = true; }, restored: () => { this.lost = !this.initGL(); }
    };
    c.addEventListener("pointerdown", this.h.down); c.addEventListener("pointermove", this.h.move); c.addEventListener("pointerup", this.h.up);
    c.addEventListener("pointercancel", this.h.cancel); c.addEventListener("pointerleave", this.h.leave); c.addEventListener("keydown", this.h.key);
    c.addEventListener("webglcontextlost", this.h.lost); c.addEventListener("webglcontextrestored", this.h.restored);
    if (window.ResizeObserver) { this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(c); }
    if (window.IntersectionObserver) { this.io = new IntersectionObserver(es => { this.visible = es[0].isIntersecting; }); this.io.observe(c); }
    this.resize(); this.frame = this.frame.bind(this); this.raf = requestAnimationFrame(this.frame);
  }
  mk() {
    const c = document.createElement("canvas"); c.className = "flame-cv"; c.tabIndex = 0; c.setAttribute("role", "button");
    c.setAttribute("aria-label", "Karakter api. Geser ke samping untuk memutar, ketuk atau tekan Enter untuk menyapa, panah kiri dan kanan untuk memutar.");
    this.host.appendChild(c); return c;
  }
  initGL(): boolean {
    try {
      const gl = (this.c.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power" })
        || this.c.getContext("experimental-webgl")) as WebGLRenderingContext | null;
      if (!gl) return false;
      const sh = (t: number, src: string) => { const s = gl.createShader(t)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; } return s; };
      const v = sh(gl.VERTEX_SHADER, VERT), f = sh(gl.FRAGMENT_SHADER, FRAG); if (!v || !f) return false;
      const pr = gl.createProgram()!; gl.attachShader(pr, v); gl.attachShader(pr, f); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return false;
      gl.useProgram(pr); const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      UNIFORMS.forEach(n => { this.U[n] = gl.getUniformLocation(pr, n); });
      const C = FLAME_COLORS;
      ([["cCore", C.active.core], ["cMid", C.active.mid], ["cEdge", C.active.edge], ["cNL", C.neutral.light], ["cND", C.neutral.dark], ["cFace", C.face], ["cCheek", C.cheek]] as const)
        .forEach(([n, h]) => gl.uniform3fv(this.U[n], hex3(h)));
      this.gl = gl; return true;
    } catch (e) { console.warn(e); return false; }
  }
  resize() {
    const r = this.c.getBoundingClientRect(); const d = Math.min(window.devicePixelRatio || 1, this.maxDpr);
    const w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d)); if (this.c.width !== w || this.c.height !== h) { this.c.width = w; this.c.height = h; } this.dpr = d;
  }
  setActive(a: boolean, instant?: boolean) { this.s.actT = a ? 1 : 0; if (instant) this.s.act = this.s.actT; }
  still() { return !this.anim || (this.rm !== null && this.rm.matches); }
  setLook(e: PointerEvent) {
    const r = this.c.getBoundingClientRect(); const cl = (v: number) => Math.max(-1, Math.min(1, v));
    this.lookT = [cl((e.clientX - r.left - r.width / 2) / (r.width * 0.45)), cl((r.top + r.height * 0.55 - e.clientY) / (r.height * 0.5))];
  }
  down(e: PointerEvent) { if (e.button > 0) return; const n = performance.now(); this.ptr = { id: e.pointerId, x0: e.clientX, y0: e.clientY, lx: e.clientX, t0: n, lt: n, moved: false }; this.setLook(e); this.hover = true; }
  move(e: PointerEvent) {
    this.setLook(e); if (e.pointerType === "mouse") this.hover = true; const p = this.ptr; if (!p || p.id !== e.pointerId) return;
    const now = performance.now(), dx = e.clientX - p.lx;
    if (!p.moved && Math.hypot(e.clientX - p.x0, e.clientY - p.y0) > 6) {
      p.moved = true;
      if (Math.abs(e.clientX - p.x0) >= Math.abs(e.clientY - p.y0)) { this.drag = true; try { this.c.setPointerCapture(e.pointerId); } catch { /* abaikan */ } }
    }
    if (this.drag) { const k = 0.011; this.s.yaw -= dx * k; const v = -dx * k / Math.max(0.008, (now - p.lt) / 1000); this.s.vel = this.s.vel * 0.5 + v * 0.5; e.preventDefault(); }
    p.lx = e.clientX; p.lt = now;
  }
  up(e: PointerEvent) {
    const p = this.ptr; if (!p || p.id !== e.pointerId) return; const now = performance.now();
    if (!p.moved && now - p.t0 < 450) this.tap();
    if (this.drag && now - p.lt > 90) this.s.vel *= 0.15;
    this.drag = false; this.ptr = null; if (e.pointerType !== "mouse") this.hover = false;
  }
  cancel() { this.drag = false; this.ptr = null; this.hover = false; }
  key(e: KeyboardEvent) {
    if (e.key === "ArrowLeft") { this.s.vel += 4; e.preventDefault(); } else if (e.key === "ArrowRight") { this.s.vel -= 4; e.preventDefault(); }
    else if (e.key === "Enter" || e.key === " ") { this.tap(); e.preventDefault(); }
  }
  tap() { this.s.sqV -= 5.2; const on = this.s.actT > 0.5; this.expr = Math.random() < (on ? 0.7 : 0.4) ? "happy" : "oh"; this.exprUntil = this.clock + 0.95; if (this.onTap) this.onTap(this.expr); }
  celebrate() { this.s.sqV -= 6.5; this.s.vel -= 7; this.expr = "happy"; this.exprUntil = this.clock + 1.6; }
  resetPose() { Object.assign(this.s, { yaw: 0, vel: 0, tilt: 0, tiltV: 0, sq: 0, sqV: 0 }); }
  info(): FlameInfo { const s = this.s; return { mode: this.mode, fps: this.fps, dpr: Math.round(this.dpr * 100) / 100, yaw: Math.round(((-s.yaw * 180 / Math.PI) % 360 + 360) % 360), vel: (-s.vel).toFixed(1) }; }
  frame(now: number) {
    this.raf = requestAnimationFrame(this.frame); const dt = Math.min(0.05, Math.max(0, (now - (this.last || now)) / 1000)); this.last = now;
    if (this.paused || !this.visible || document.hidden || this.lost) return;
    this.step(dt); this.draw();
    this.frames++; this.acc += dt;
    if (this.acc >= 0.5) {
      this.fps = Math.round(this.frames / this.acc); this.frames = 0; this.acc = 0;
      if (this.mode === "webgl" && this.fps < 38 && this.maxDpr > 0.75) { if (++this.slow >= 2) { this.maxDpr = this.maxDpr > 1 ? 1 : 0.75; this.slow = 0; this.resize(); } } else this.slow = 0;
      if (this.onInfo) this.onInfo(this.info());
    }
  }
  step(dt: number) {
    const s = this.s, still = this.still(); this.clock += dt; s.t += dt * (still ? 0.3 : 1);
    /* rotasi: inertia saat cepat, lalu pegas teredam kembali menghadap depan */
    if (!this.drag) {
      if (Math.abs(s.vel) > 2.4) s.vel *= Math.exp(-1.8 * dt);
      else { const rest = Math.round(s.yaw / TAU) * TAU - s.look[0] * 0.35; s.vel += (-(s.yaw - rest) * 16 - s.vel * 5.2) * dt; }
      s.yaw += s.vel * dt;
    }
    const lt = this.hover ? this.lookT : (still ? [0, 0] : [Math.sin(s.t * 0.45) * 0.3, Math.sin(s.t * 0.31 + 1) * 0.18]);
    const kL = 1 - Math.exp(-(this.hover ? 10 : 2.5) * dt); s.look[0] += (lt[0] - s.look[0]) * kL; s.look[1] += (lt[1] - s.look[1]) * kL;
    const tT = -s.look[0] * 0.16 + Math.max(-0.28, Math.min(0.28, s.vel * 0.03));
    s.tiltV += ((tT - s.tilt) * 70 - s.tiltV * 11) * dt; s.tilt += s.tiltV * dt;
    s.sqV += (-s.sq * 170 - s.sqV * 8.5) * dt; s.sq += s.sqV * dt;
    s.act += (s.actT - s.act) * (1 - Math.exp(-3.2 * dt));
    let eye = 0.55 + 0.45 * s.act, smile = s.act * 0.75, happy = 0, oh = 0;
    if (this.clock < this.exprUntil) { if (this.expr === "happy") { happy = 1; smile = 1; } else { eye = 1.25; oh = 1; smile = 0; } }
    this.blinkIn -= dt; if (this.blinkIn <= 0) { this.blinkT = 0.16; this.blinkIn = 2.5 + Math.random() * 3.5; }
    if (this.blinkT > 0) { this.blinkT -= dt; eye *= 1 - Math.sin(Math.PI * Math.max(0, Math.min(1, 1 - this.blinkT / 0.16))) * 0.92; }
    const k = 1 - Math.exp(-16 * dt); s.eye += (eye - s.eye) * (1 - Math.exp(-28 * dt)); s.happy += (happy - s.happy) * k; s.smile += (smile - s.smile) * k; s.oh += (oh - s.oh) * k;
  }
  draw() {
    const s = this.s, still = this.still(); const sqY = 1 + s.sq + (still ? 0 : Math.sin(s.t * 2.2) * 0.012), sqX = 1 - s.sq * 0.5, def = (still ? 0.35 : 1) * (0.4 + 0.6 * s.act);
    if (this.mode === "webgl" && this.gl) {
      const gl = this.gl, U = this.U; gl.viewport(0, 0, this.c.width, this.c.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(U.uRes, this.c.width, this.c.height); gl.uniform1f(U.uTime, s.t); gl.uniform1f(U.uYaw, s.yaw); gl.uniform1f(U.uTilt, s.tilt); gl.uniform1f(U.uPitch, -s.look[1] * 0.2);
      gl.uniform1f(U.uAct, s.act); gl.uniform1f(U.uEye, s.eye); gl.uniform1f(U.uHappy, s.happy); gl.uniform1f(U.uSmile, s.smile); gl.uniform1f(U.uOh, s.oh); gl.uniform1f(U.uDeform, def);
      gl.uniform2f(U.uSq, sqX, sqY); gl.uniform2f(U.uLook, s.look[0], s.look[1]); gl.drawArrays(gl.TRIANGLES, 0, 3);
    } else if (this.ctx) this.draw2d(sqX, sqY, def);
  }
  /* Fallback Canvas 2D: rotasi semu (ujung samping dan wajah bergeser sesuai orientasi), squash, tilt, pandangan */
  draw2d(sqX: number, sqY: number, def: number) {
    const ctx = this.ctx!, W = this.c.width, H = this.c.height, s = this.s, C = FLAME_COLORS, a = s.act, t = s.t; ctx.clearRect(0, 0, W, H);
    const R = H * 0.2, cy = Math.cos(s.yaw), sy = Math.sin(s.yaw);
    const mixc = (h1: string, h2: string, k: number) => { const x = hex3(h1), y = hex3(h2); return "rgb(" + x.map((v, i) => Math.round((v + (y[i] - v) * k) * 255)).join(",") + ")"; };
    ctx.save(); ctx.translate(W / 2, H * 0.93); ctx.rotate(-s.tilt); ctx.scale(sqX, sqY);
    if (a > 0.02) { const g = ctx.createRadialGradient(0, -R * 1.5, R * 0.4, 0, -R * 1.5, R * 3); g.addColorStop(0, "rgba(255,110,45," + (0.32 * a) + ")"); g.addColorStop(1, "rgba(255,110,45,0)"); ctx.fillStyle = g; ctx.fillRect(-R * 4, -R * 5, R * 8, R * 6); }
    const gr = ctx.createLinearGradient(0, 0, 0, -R * 3.4);
    gr.addColorStop(0, mixc(C.neutral.light, C.active.core, a)); gr.addColorStop(0.45, mixc(C.neutral.light, C.active.mid, a)); gr.addColorStop(1, mixc(C.neutral.dark, C.active.edge, a));
    const sw = Math.sin(t * 1.9) * 0.2 * R * def;
    const tip = (bx: number, bw: number, tx: number, ty: number, shade: number) => {
      ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(bx - bw, -R * 0.8); ctx.quadraticCurveTo(bx - bw * 0.5, (ty - R) * 0.55, tx, ty); ctx.quadraticCurveTo(bx + bw * 0.5, (ty - R) * 0.55, bx + bw, -R * 0.8); ctx.closePath(); ctx.fill();
      if (shade) { ctx.fillStyle = "rgba(0,0,0," + shade + ")"; ctx.fill(); }
    };
    const sides = [{ x: -0.55, h: 2.4, w: 0.4, ph: 0 }, { x: 0.52, h: 2.1, w: 0.38, ph: 1.3 }].map(o => ({ ...o, px: o.x * R * cy, z: o.x * sy, ty: -R * o.h + Math.sin(t * 2.2 + o.ph) * 0.12 * R * def }));
    sides.filter(o => o.z < 0).forEach(o => tip(o.px * 0.8, R * o.w, o.px * 1.5 + sw * 0.5, o.ty, 0.12));
    tip(sw * 0.2, R * 0.72, sw + Math.sin(t * 1.1) * 0.08 * R * def, -R * 3.3, 0);
    ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(0, -R, R * (0.92 + 0.08 * Math.abs(cy)), R, 0, 0, TAU); ctx.fill();
    sides.filter(o => o.z >= 0).forEach(o => tip(o.px * 0.8, R * o.w, o.px * 1.5 + sw * 0.5, o.ty, 0));
    if (cy > 0.02) {
      ctx.globalAlpha = Math.min(1, cy * 2.5); const fx = -sy * R * 0.72 + s.look[0] * R * 0.12, fy = -R * 1.08 - s.look[1] * R * 0.08;
      ctx.fillStyle = C.face; ctx.strokeStyle = C.face; ctx.lineCap = "round"; ctx.lineWidth = R * 0.055;
      [-1, 1].forEach(sx => {
        const ex = fx + sx * R * 0.33 * cy;
        if (s.happy > 0.5) { ctx.beginPath(); ctx.arc(ex, fy + R * 0.08, R * 0.12, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }
        else {
          ctx.beginPath(); ctx.ellipse(ex, fy, R * 0.12 * Math.max(cy, 0.3), Math.max(R * 0.015, R * 0.18 * Math.min(s.eye, 1.3)), 0, 0, TAU); ctx.fill();
          if (s.eye > 0.45) { ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(ex + R * 0.04, fy - R * 0.06 * s.eye, R * 0.035, 0, TAU); ctx.fill(); ctx.fillStyle = C.face; }
        }
        if (a > 0.05) { ctx.save(); ctx.globalAlpha *= 0.35 * a; ctx.fillStyle = C.cheek; ctx.beginPath(); ctx.arc(fx + sx * R * 0.52 * cy, fy + R * 0.3, R * 0.12, 0, TAU); ctx.fill(); ctx.restore(); }
      });
      const my = fy + R * 0.36; ctx.beginPath();
      if (s.oh > 0.5) { ctx.ellipse(fx, my, R * 0.07, R * 0.09, 0, 0, TAU); ctx.fill(); }
      else if (s.smile > 0.35) { ctx.arc(fx, my - R * 0.12, R * 0.14, Math.PI * 0.25, Math.PI * 0.75); ctx.stroke(); }
      else { ctx.moveTo(fx - R * 0.08, my); ctx.lineTo(fx + R * 0.08, my); ctx.stroke(); }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
  destroy() {
    cancelAnimationFrame(this.raf); if (this.ro) this.ro.disconnect(); if (this.io) this.io.disconnect();
    if (this.gl) { const x = this.gl.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); } this.c.remove();
  }
}

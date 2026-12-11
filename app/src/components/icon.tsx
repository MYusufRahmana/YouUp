import type { CSSProperties } from "react";
/* Jalur ikon disalin dari prototipe.html (bagian 5, IC). lock dan arrow hanya dipakai halaman publik. */
const IC = {
  flame: "M12 3c1 3 4.5 4.6 4.5 9.2a4.5 4.5 0 0 1-9 0c0-2.2 1.1-3.4 2.2-4.4 0 1.6.9 2.6 1.8 2.8C11 8 11.3 5.3 12 3z",
  list: "M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01",
  cal: "M7 3v3M17 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z",
  chart: "M5 20v-8M11 20V5M17 20v-5M3 20h18",
  plus: "M12 5v14M5 12h14", check: "M5 12.5l4.5 4.5L19 7.5", x: "M6 6l12 12M18 6 6 18",
  left: "M15 18l-6-6 6-6", right: "M9 18l6-6-6-6",
  sliders: "M4 7h9M17 7h3M15 5v4M4 17h3M11 17h9M9 15v4",
  edit: "M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4",
  trash: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
  archive: "M3 5h18v4H3zM5 9v10h14V9M10 13h4",
  undo: "M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3",
  run: "M14.5 5.5a1.6 1.6 0 1 0 0-.01M8.5 21l2.6-5.2 3 2.4V21M5.5 11.5l3.2-3.4 4 .6 2.4 3.4 3.2 1M11.1 15.8l-.6-4.6",
  gym: "M6.5 6.5v11M17.5 6.5v11M3.5 9.5v5M20.5 9.5v5M6.5 12h11",
  swim: "M2 19c1.7 0 2.3-1.2 4-1.2s2.3 1.2 4 1.2 2.3-1.2 4-1.2 2.3 1.2 4 1.2 2.3-1.2 4-1.2M7.5 14.5l4-4.5-2.5-2.5L12.5 5M16.5 9a1.6 1.6 0 1 0 0-.01",
  padel: "M14.5 3.5a6 6 0 0 1 0 12 6 6 0 0 1 0-12zM10.3 13.7 4 20M14.5 7.5v4M12.5 9.5h4",
  pulse: "M3 12h4l2.5-7 5 14 2.5-7h4",
  moon: "M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z",
  skip: "M5 6l7 6-7 6zM13 6l7 6-7 6z", move: "M4 12h15M15 8l4 4-4 4",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20c1.4-3.3 4.2-5 7.5-5s6.1 1.7 7.5 5",
  image: "M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5M15.5 9a1 1 0 1 0 0-.01",
  cube: "M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12 4 7.5",
  play: "M8 5.5v13l10.5-6.5z", pause: "M8.5 5v14M15.5 5v14", down: "M6 9l6 6 6-6", aup: "M12 19V5M5.5 11.5 12 5l6.5 6.5", adown: "M12 5v14M5.5 12.5 12 19l6.5-6.5",
  timer: "M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l2.5 2M9.5 2.5h5",
  ok: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8.5 12.2l2.4 2.4 4.6-4.8",
  alert: "M12 3 2.5 20h19zM12 10v4M12 17h.01",
  target: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM12 12.5a.5.5 0 1 0 0-1 .5.5 0 0 0 0 1z",
  spark: "M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9zM18.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z",
  logout: "M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H4",
  lock: "M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 15v2",
  arrow: "M5 12h14m-6-6 6 6-6 6"
} as const;
export type IconName = keyof typeof IC;
export function Icon({ name, size = 20, style }: { name: IconName; size?: number; style?: CSSProperties }) {
  return <svg className="ic" width={size} height={size} style={style} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={IC[name]} /></svg>;
}

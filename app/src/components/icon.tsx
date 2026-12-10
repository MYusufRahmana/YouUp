import type { CSSProperties } from "react";
export type IconName = "flame" | "activity" | "play" | "calendar" | "profile" | "arrow" | "lock" | "check" | "run" | "gym" | "swim" | "padel" | "pulse" | "plus" | "x" | "edit" | "trash" | "alert";
const paths: Record<IconName, string> = {
  flame: "M13 2c2 6-3 6-1 11 2-1 3-3 3-5 7 6 4 13-3 13C3 21 4 12 8 9c0 4 1 6 3 7-3-7 2-8 2-14Z",
  activity: "M9 6h12M9 12h12M9 18h12M3 6h.01M3 12h.01M3 18h.01",
  play: "m9 5 11 7-11 7Z",
  calendar: "M4 5h16v16H4zM16 3v4M8 3v4M4 10h16",
  profile: "M20 21v-2a7 7 0 0 0-14 0v2M17 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  arrow: "M5 12h14m-6-6 6 6-6 6",
  lock: "M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 15v2",
  check: "m5 12 4 4L19 6",
  run: "M14 4.5a1.5 1.5 0 1 0 0-.01M10 21l2.5-5.5L15 17v4M7.5 12.5 9 9l4-1 2.5 3 3 1M12.5 15.5 11 11",
  gym: "M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12",
  swim: "M3 17c2 1.5 4 1.5 6 0s4-1.5 6 0 4 1.5 6 0M3 21c2 1.5 4 1.5 6 0s4-1.5 6 0 4 1.5 6 0M8 13l3-5 4 2 2-2M16 6a1.5 1.5 0 1 0 0-.01",
  padel: "M10 3a6 6 0 0 1 6 6c0 3.5-3 6-6 6s-6-2.5-6-6a6 6 0 0 1 6-6ZM8 14.5 4 20.5M19 18a1.5 1.5 0 1 0 0-.01",
  pulse: "M3 12h4l2-6 4 12 2-6h6",
  plus: "M12 5v14M5 12h14",
  x: "M6 6l12 12M18 6 6 18",
  edit: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6",
  alert: "M12 3 2 20h20ZM12 9v5M12 17h.01"
};
export function Icon({ name, size = 24, style }: { name: IconName; size?: number; style?: CSSProperties }) {
  return <svg width={size} height={size} style={style} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}

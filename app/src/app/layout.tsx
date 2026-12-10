import type { Metadata, Viewport } from "next";
import "@/styles/globals.css";
export const metadata: Metadata = { title: { default: "YouUp", template: "%s · YouUp" }, description: "Ruang latihan pribadi untuk lari, gym, dan kebiasaan harian.", robots: { index: false, follow: false } };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#fbf8f4" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="id"><body><a className="skip-link" href="#main">Langsung ke konten</a><div className="app-frame">{children}</div></body></html>;
}

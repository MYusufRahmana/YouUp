import type { Metadata, Viewport } from "next";
import { Inter, Sora } from "next/font/google";
import "@/styles/globals.css";
import "@/styles/prototype.css";

// Font sama dengan prototipe (Inter 400/500/600, Sora 600/700), di-host sendiri oleh next/font.
const inter = Inter({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--f-inter", display: "swap" });
const sora = Sora({ subsets: ["latin"], weight: ["600", "700"], variable: "--f-sora", display: "swap" });

export const metadata: Metadata = { title: { default: "YouUp", template: "%s · YouUp" }, description: "Ruang latihan pribadi untuk lari, gym, dan kebiasaan harian.", robots: { index: false, follow: false } };
export const viewport: Viewport = {
  width: "device-width", initialScale: 1, viewportFit: "cover",
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#FBF8F4" }, { media: "(prefers-color-scheme: dark)", color: "#171311" }]
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="id" className={`${inter.variable} ${sora.variable}`}><body><a className="skip-link" href="#main">Langsung ke konten</a>{children}</body></html>;
}

import type { NextConfig } from "next";
const config: NextConfig = {
  poweredByHeader: false,
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  // Cache router di memori browser pengguna (bukan cache HTTP/CDN): halaman tab yang baru dikunjungi dipakai ulang
  // selama 30 detik agar bolak-balik tab tidak menunggu Supabase. Setiap Server Action yang mengubah data memanggil
  // revalidatePath/router.refresh sehingga cache ini dibuang setelah penyimpanan.
  experimental: { staleTimes: { dynamic: 30 } },
  async headers() {
    return [{ source: "/:path*", headers: [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "same-origin" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      { key: "Cache-Control", value: "private, no-store, max-age=0" }
    ] }];
  }
};
export default config;

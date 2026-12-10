"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./icon";
const items: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "Hari Ini", icon: "flame" }, { href: "/aktivitas", label: "Aktivitas", icon: "activity" },
  { href: "/mulai", label: "Mulai", icon: "play" }, { href: "/program", label: "Program", icon: "calendar" },
  { href: "/profil", label: "Profil", icon: "profile" }
];
export function BottomNav() {
  const path = usePathname();
  return <nav className="bottom-nav" aria-label="Navigasi utama">{items.map(item => <Link key={item.href} href={item.href} className={`nav-item ${item.href === "/mulai" ? "start-item" : ""}`} aria-current={path === item.href ? "page" : undefined}><span className="nav-icon"><Icon name={item.icon}/></span><span>{item.label}</span></Link>)}</nav>;
}

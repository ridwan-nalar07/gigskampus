"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Briefcase,
  CheckCircle2,
  CornerDownLeft,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Plus,
  ReceiptText,
  Settings,
  Store,
  X
} from "lucide-react";

interface DashboardNavProps {
  userName: string;
  userRole?: string;
  unreadNotifications: number;
  unreadMessages?: number;
  pendingVerifications?: number;
}

export function DashboardNav({
  userName,
  userRole = "STUDENT",
  unreadNotifications,
  unreadMessages = 0,
  pendingVerifications = 0
}: DashboardNavProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const primaryItems = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/dashboard/orders", label: "Pesanan Saya", icon: ReceiptText },
    {
      href: "/dashboard/messages",
      label: "Pesan",
      icon: MessageSquare,
      badge: unreadMessages > 0 ? unreadMessages : undefined
    },
    { href: "/dashboard/gigs", label: "Jasa Saya", icon: Briefcase },
    { href: "/dashboard/gigs/new", label: "Tambah Jasa", icon: Plus },
    {
      href: "/dashboard/notifications",
      label: "Notifikasi",
      icon: Bell,
      badge: unreadNotifications > 0 ? unreadNotifications : undefined
    },
    {
      href: "/dashboard/verification",
      label: "Verifikasi",
      icon: CheckCircle2,
      badge:
        userRole === "ADMIN" && pendingVerifications > 0
          ? pendingVerifications
          : undefined
    },
    { href: "/dashboard/profile", label: "Pengaturan Profil", icon: Settings }
  ];

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  function isItemActive(href: string) {
    if (href === "/dashboard") return pathname === "/dashboard";
    if (href === "/dashboard/gigs") {
      return (
        pathname === "/dashboard/gigs" ||
        (pathname.startsWith("/dashboard/gigs/") &&
          pathname !== "/dashboard/gigs/new")
      );
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between overflow-y-auto bg-[#142b62] p-5 text-white lg:rounded-[24px] lg:shadow-soft">
      <div>
        <div className="flex items-center justify-between px-2 pt-1 pb-5">
          <Link
            href="/"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2.5"
            aria-label="GigsKampus Beranda"
          >
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/10 text-[#ffad45]">
              <GraduationCap size={22} strokeWidth={2.2} />
            </span>
            <span className="text-[19px] font-black tracking-[-0.8px] text-white">
              Gigs<span className="text-[#4c83ff]">Kampus</span>
            </span>
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Tutup menu"
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 lg:hidden"
          >
            <X size={20} />
          </button>
        </div>

        <div className="mb-4 rounded-xl bg-white/10 px-3 py-2.5">
          <p className="truncate text-xs font-extrabold text-white">{userName}</p>
          <p className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-blue-200">
            {userRole === "ADMIN" ? "Admin Simulasi" : "Mahasiswa"}
          </p>
        </div>

        <nav className="space-y-1" aria-label="Menu Utama Dashboard">
          {primaryItems.map((item) => {
            const Icon = item.icon;
            const active = isItemActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-[13px] font-semibold transition ${
                  active
                    ? "bg-[#2862dc] text-white shadow-sm"
                    : "text-blue-100/85 hover:bg-white/10 hover:text-white"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon size={16} strokeWidth={2} />
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span className="rounded-full bg-[#ff922e] px-2 py-0.5 text-[10px] font-extrabold text-white">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="mt-6 space-y-1 border-t border-white/15 pt-4">
        <Link
          href="/gigs"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13px] font-semibold text-blue-100/85 transition hover:bg-white/10 hover:text-white"
        >
          <Store size={16} />
          <span>Jelajah Jasa</span>
        </Link>

        <Link
          href="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13px] font-semibold text-blue-100/85 transition hover:bg-white/10 hover:text-white"
        >
          <CornerDownLeft size={16} />
          <span>Kembali ke Beranda</span>
        </Link>

        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-[13px] font-semibold text-red-200 transition hover:bg-red-500/20 hover:text-white disabled:opacity-60"
        >
          <LogOut size={16} />
          <span>{loggingOut ? "Keluar..." : `Logout (${userName.split(" ")[0]})`}</span>
        </button>
      </div>
    </div>
  );

  const totalBadge = unreadNotifications + unreadMessages;

  return (
    <>
      {/* Mobile Top Bar */}
      <div className="flex items-center justify-between rounded-2xl bg-[#142b62] px-4 py-3 text-white shadow-sm lg:hidden">
        <Link href="/" className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-white/10 text-[#ffad45]">
            <GraduationCap size={19} />
          </span>
          <span className="text-lg font-black tracking-tight">
            Gigs<span className="text-[#4c83ff]">Kampus</span>
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Buka menu dashboard"
          className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-xs font-bold text-white"
        >
          <Menu size={16} />
          <span>Menu</span>
          {totalBadge > 0 && (
            <span className="rounded-full bg-[#ff922e] px-1.5 py-0.5 text-[10px] font-extrabold">
              {totalBadge}
            </span>
          )}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-[265px] max-w-[82vw]">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden w-[240px] shrink-0 lg:block xl:w-[252px]">
        <div className="sticky top-5 h-[calc(100dvh-40px)] min-h-[580px]">
          {sidebarContent}
        </div>
      </aside>
    </>
  );
}

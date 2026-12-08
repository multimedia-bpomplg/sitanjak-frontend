"use client";

import React, { useCallback, useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Menu,
  ChevronsLeft,
  ChevronsRight,
  Bell,
  Sun,
  Moon,
  KeyRound,
  FileText,
  LogOut,
  ChevronDown,
  ChevronRight,
  Shield,
  ShieldCheck,
  UserCheck,
  ArrowRightLeft,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Info,
  ExternalLink,
} from "lucide-react";
import { useConfirm } from "@/components/ui/ConfirmProvider";
import { RoleType, ROLE_NAVIGATION_CONFIG } from "./dashboardNavConfig";
import {
  formatAdminUnitBadge,
  formatAdminUnitRoleName,
  formatAdminUnitShortName,
} from "@/lib/adminUnitHelper";

interface UserProfile {
  name: string;
  email: string;
  roles: string[];
  unitFormasi?: string;
  avatar?: string;
}

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: "info" | "success" | "warning" | "alert";
  linkUrl?: string;
  createdAt: string;
  isRead: boolean;
}

interface DashboardHeaderProps {
  role: RoleType;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onMobileOpen: () => void;
  user: UserProfile | null;
  onSignOut: () => void;
}

// Peta nama breadcrumb agar rapi dan mudah dibaca
const ROUTE_LABELS: Record<string, string> = {
  dashboard: "Dashboard",
  admin: "Admin",
  "admin-unit": "Admin Unit",
  superadmin: "Super Admin",
  mentor: "Mentor",
  peserta: "Peserta",
  ViewPendaftaran: "Data Pendaftaran",
  ViewPeserta: "Data Peserta",
  ViewLogbook: "Logbook Harian",
  ViewLaporanAkhir: "Laporan Akhir",
  ViewFeedback: "Feedback & Ulasan",
  ManajemenAkun: "Manajemen Akun",
  buatsuperadmin: "Akun Superadmin",
  buatadmin: "Tambah Akun Admin",
  buatadminunit: "Akun Admin Unit",
  buatmentor: "Tambah Akun Mentor",
  buatpeserta: "Tambah Akun Peserta",
  manajemenTampilan: "Tampilan & Sistem",
  BannerEdit: "Banner & Pengumuman",
  HeroEdit: "Gambar Hero Landing",
  ProfilEdit: "Profil & Visi Misi",
  FooterEdit: "Footer & Kontak",
  Maintenance: "Mode Maintenance",
  HariLibur: "Hari Libur Nasional",
  InformasiFungsi: "Informasi Fungsi",
  WhatappEdit: "Gateway WhatsApp",
  "ganti-password": "Ganti Password",
  "isi-logbook": "Isi Logbook",
  "laporan-akhir": "Laporan Akhir",
  feedback: "Feedback",
};

function isTodayWib(dateStr: string): boolean {
  try {
    const target = new Date(dateStr).toLocaleDateString("en-CA", {
      timeZone: "Asia/Jakarta",
    });
    const today = new Date().toLocaleDateString("en-CA", {
      timeZone: "Asia/Jakarta",
    });
    return target === today;
  } catch {
    return false;
  }
}

export default function DashboardHeader({
  role,
  collapsed,
  onToggleCollapse,
  onMobileOpen,
  user,
  onSignOut,
}: DashboardHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const confirm = useConfirm();
  const config = ROLE_NAVIGATION_CONFIG[role];

  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [isDark, setIsDark] = useState(false);
  const [dynamicGuideUrl, setDynamicGuideUrl] = useState<string | null>(null);

  const profileRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  // Fetch real-time notifications (hari ini saja)
  const fetchNotifications = useCallback(async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) return;

      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";
      const res = await fetch(`${apiUrl}/notifications`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (res.ok) {
        const result = await res.json();
        if (result?.data) {
          const list: NotificationItem[] = Array.isArray(result.data.notifications)
            ? result.data.notifications.filter((n: NotificationItem) =>
                isTodayWib(n.createdAt)
              )
            : [];
          setNotifications(list);
          setUnreadCount(list.filter((n) => !n.isRead).length);
        }
      }
    } catch {
      // Diamkan agar tidak mengganggu UI jika jaringan terputus
    }
  }, []);

  // Polling berkala setiap 20 detik
  useEffect(() => {
    const initialTimer = setTimeout(() => {
      void fetchNotifications();
    }, 0);
    const interval = setInterval(() => {
      void fetchNotifications();
    }, 20000);
    return () => {
      clearTimeout(initialTimer);
      clearInterval(interval);
    };
  }, [fetchNotifications]);

  const handleNotificationClick = async (notif: NotificationItem) => {
    try {
      if (!notif.isRead) {
        setNotifications((prev) =>
          prev.map((n) => (n.id === notif.id ? { ...n, isRead: true } : n))
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));

        const token = localStorage.getItem("token");
        if (token) {
          const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";
          fetch(`${apiUrl}/notifications/${notif.id}/read`, {
            method: "PATCH",
            headers: { Authorization: `Bearer ${token}` },
          });
        }
      }

      setNotificationOpen(false);

      if (notif.linkUrl) {
        const isSuperadminUser =
          role === "superadmin" || Boolean(user?.roles?.includes("superadmin"));
        const targetUrl =
          isSuperadminUser && notif.linkUrl.startsWith("/dashboard/admin")
            ? notif.linkUrl.replace(
                /^\/dashboard\/admin(?=\/|$)/,
                "/dashboard/superadmin",
              )
            : notif.linkUrl;
        router.push(targetUrl);
      }
    } catch (err) {
      console.error("Gagal memproses notifikasi:", err);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);

      const token = localStorage.getItem("token");
      if (token) {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";
        await fetch(`${apiUrl}/notifications/read-all`, {
          method: "PATCH",
          headers: { Authorization: `Bearer ${token}` },
        });
      }
    } catch (err) {
      console.error("Gagal tandai semua dibaca:", err);
    }
  };

  const formatTimeAgo = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      const now = new Date();
      const diffSec = Math.floor((now.getTime() - date.getTime()) / 1000);

      if (diffSec < 60) return "Baru saja";
      const diffMin = Math.floor(diffSec / 60);
      if (diffMin < 60) return `${diffMin}m lalu`;
      const diffHour = Math.floor(diffMin / 60);
      if (diffHour < 24) return `${diffHour}j lalu`;
      const diffDay = Math.floor(diffHour / 24);
      if (diffDay < 7) return `${diffDay}h lalu`;
      return date.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
    } catch {
      return "";
    }
  };

  // Sync tema dark mode
  useEffect(() => {
    const isDarkMode =
      document.documentElement.classList.contains("dark") ||
      localStorage.getItem("theme") === "dark";
    if (isDarkMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    const raf = requestAnimationFrame(() => setIsDark(isDarkMode));
    return () => cancelAnimationFrame(raf);
  }, []);

  const toggleTheme = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    if (nextDark) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("theme", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("theme", "light");
    }
  };

  // Fetch panduan dinamis untuk peserta, mentor & admin
  const loadDynamicGuide = useCallback(async () => {
    const guideRole = role === "admin_unit" ? "admin" : role;
    if (guideRole !== "peserta" && guideRole !== "mentor" && guideRole !== "admin") {
      setDynamicGuideUrl(null);
      return;
    }
    try {
      const token = localStorage.getItem("token");
      if (!token) return;
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";
      const res = await fetch(`${apiUrl}/panduan`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const json = await res.json().catch(() => null);
      const doc = json?.data?.[guideRole];
      setDynamicGuideUrl(doc?.fileUrl ? `${apiUrl}${doc.fileUrl}` : null);
    } catch {
      // Fallback ke guideUrl bawaan
    }
  }, [role]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadDynamicGuide();
    }, 0);
    const onUpdated = () => {
      void loadDynamicGuide();
    };
    window.addEventListener("panduan-updated", onUpdated);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("panduan-updated", onUpdated);
    };
  }, [loadDynamicGuide]);

  // Close dropdown saat klik di luar
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileDropdownOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotificationOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Generate breadcrumb items
  const pathSegments = pathname.split("/").filter(Boolean);
  const breadcrumbItems = pathSegments.map((segment, index) => {
    const url = "/" + pathSegments.slice(0, index + 1).join("/");
    const label = ROUTE_LABELS[segment] || segment;
    const isLast = index === pathSegments.length - 1;
    return { label, url, isLast };
  });

  // Initials dari nama user
  const getInitials = (name?: string) => {
    if (!name) return "U";
    return name
      .split(" ")
      .filter(Boolean)
      .map((w) => w[0].toUpperCase())
      .slice(0, 2)
      .join("");
  };

  const handleLogoutClick = () => {
    setProfileDropdownOpen(false);
    confirm({
      title: "Keluar dari Akun?",
      message:
        "Anda akan keluar dari sistem SI TANJAK dan perlu memasukkan kredensial kembali untuk login.",
      onConfirm: onSignOut,
    });
  };

  const userRoles = Array.isArray(user?.roles) ? user.roles : [];
  const hasSuperadminRole = userRoles.includes("superadmin");
  const displayRoleName =
    role === "admin_unit"
      ? formatAdminUnitRoleName(user?.unitFormasi)
      : config.roleName;
  const displayRoleBadge =
    role === "admin_unit"
      ? formatAdminUnitBadge(user?.unitFormasi)
      : config.roleBadge;
  const hasAdminUnitAccess =
    userRoles.includes("admin_unit") || userRoles.includes("admin_pengujian");

  const switchableRoleTargets = [
    ...(hasSuperadminRole
      ? [
          {
            role: "superadmin" as RoleType,
            label: "Halaman Superadmin",
            description: "Kontrol sistem, akun & seluruh data",
            href: "/dashboard/superadmin",
            icon: Shield,
          },
        ]
      : []),
    ...(userRoles.includes("admin")
      ? [
          {
            role: "admin" as RoleType,
            label: "Halaman Admin",
            description: "Kelola pendaftaran & peserta magang",
            href: "/dashboard/admin",
            icon: ShieldCheck,
          },
        ]
      : []),
    ...(hasAdminUnitAccess
      ? [
          {
            role: "admin_unit" as RoleType,
            label: `Halaman ${formatAdminUnitRoleName(user?.unitFormasi)}`,
            description: `Pantau peserta formasi ${formatAdminUnitShortName(user?.unitFormasi)}`,
            href: "/dashboard/admin-unit",
            icon: ShieldCheck,
          },
        ]
      : []),
    ...(userRoles.includes("mentor")
      ? [
          {
            role: "mentor" as RoleType,
            label: "Halaman Mentor",
            description: "Bimbingan, logbook & penilaian",
            href: "/dashboard/mentor",
            icon: UserCheck,
          },
        ]
      : []),
  ];

  return (
    <header className="sticky top-0 z-30 h-18 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 transition-colors duration-200">
      <div className="h-full px-4 lg:px-6 flex items-center justify-between gap-4">
        {/* ================= SISI KIRI: TOGGLE & BREADCRUMBS ================= */}
        <div className="flex items-center gap-3 min-w-0">
          {/* Tombol Toggle Sidebar Mobile */}
          <button
            type="button"
            onClick={onMobileOpen}
            aria-label="Buka menu"
            className="lg:hidden p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800"
          >
            <Menu size={20} />
          </button>

          {/* Tombol Toggle Collapse Desktop */}
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Kecilkan / besarkan sidebar"
            className="hidden lg:flex p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 transition-colors"
          >
            {collapsed ? <ChevronsRight size={19} /> : <ChevronsLeft size={19} />}
          </button>

          {/* Breadcrumbs */}
          <nav
            aria-label="Breadcrumb"
            className="hidden md:flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 truncate ml-2"
          >
            <Link
              href={config.homeUrl}
              className="font-medium hover:text-slate-900 dark:hover:text-slate-200 transition-colors"
            >
              Portal
            </Link>
            {breadcrumbItems.map((b, i) => (
              <React.Fragment key={i}>
                <ChevronRight size={14} className="text-slate-400 shrink-0" />
                {b.isLast ? (
                  <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {b.label}
                  </span>
                ) : (
                  <Link
                    href={b.url}
                    className="hover:text-slate-900 dark:hover:text-slate-200 truncate transition-colors"
                  >
                    {b.label}
                  </Link>
                )}
              </React.Fragment>
            ))}
          </nav>
        </div>

        {/* ================= SISI KANAN: ACTIONS & PROFILE ================= */}
        <div className="flex items-center gap-2.5">
          {/* Notification Button */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => {
                const nextOpen = !notificationOpen;
                setNotificationOpen(nextOpen);
                if (nextOpen) fetchNotifications();
              }}
              title="Notifikasi Hari Ini"
              className="
                relative p-2.5 rounded-xl
                text-slate-600 dark:text-slate-400
                hover:bg-slate-100 dark:hover:bg-slate-800
                hover:text-slate-900 dark:hover:text-white
                transition-colors
              "
            >
              <Bell size={19} />
              {/* Badge unread count */}
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white dark:ring-slate-900 animate-pulse">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </button>

            {/* Notification Popover */}
            {notificationOpen && (
              <>
                {/* Backdrop transparan untuk mobile */}
                <div
                  className="fixed inset-0 z-40 sm:hidden"
                  onClick={() => setNotificationOpen(false)}
                />

                <div
                  className="
                    fixed inset-x-4 top-[74px] sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-3
                    w-auto sm:w-96
                    bg-white dark:bg-slate-900
                    border border-slate-200 dark:border-slate-800
                    rounded-2xl shadow-xl p-4 z-50
                    animate-scaleIn
                  "
                >
                  {/* Header Popover */}
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-slate-900 dark:text-white">
                        Pemberitahuan
                      </span>
                      <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-sky-50 text-[#0284c7] dark:bg-sky-950/60 dark:text-sky-300">
                        Hari Ini
                      </span>
                      {unreadCount > 0 ? (
                        <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300">
                          {unreadCount} Baru
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 text-[10px] font-medium rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300">
                          Semua Terbaca
                        </span>
                      )}
                    </div>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="text-[11px] font-medium text-orange-600 dark:text-orange-400 hover:underline transition"
                      >
                        Tandai dibaca
                      </button>
                    )}
                  </div>

                  {/* List Notifikasi */}
                  <div className="py-2 space-y-2 max-h-80 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="py-8 text-center text-slate-400">
                        <Bell size={28} className="mx-auto text-slate-300 dark:text-slate-600 mb-2 opacity-50" />
                        <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                          Belum ada notifikasi hari ini
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Pemberitahuan aktivitas hari ini akan muncul di sini
                        </p>
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          onClick={() => handleNotificationClick(n)}
                          className={`
                            p-3 rounded-xl border flex gap-3 cursor-pointer transition-all duration-150
                            ${
                              !n.isRead
                                ? "bg-orange-50/70 dark:bg-orange-950/25 border-orange-200/80 dark:border-orange-800/40 hover:bg-orange-100/60 dark:hover:bg-orange-950/40"
                                : "bg-slate-50/60 dark:bg-slate-800/40 border-slate-100 dark:border-slate-800 hover:bg-slate-100/70 dark:hover:bg-slate-800/70 opacity-80 hover:opacity-100"
                            }
                          `}
                        >
                          {/* Icon Type */}
                          <div className="shrink-0 mt-0.5">
                            {n.type === "success" && (
                              <CheckCircle2 size={17} className="text-emerald-500" />
                            )}
                            {n.type === "warning" && (
                              <AlertTriangle size={17} className="text-amber-500" />
                            )}
                            {n.type === "alert" && (
                              <AlertCircle size={17} className="text-rose-500" />
                            )}
                            {n.type === "info" && (
                              <Info size={17} className="text-blue-500" />
                            )}
                          </div>

                          {/* Content */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                                {n.title}
                              </p>
                              <span className="text-[10px] text-slate-400 shrink-0">
                                {formatTimeAgo(n.createdAt)}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 line-clamp-2">
                              {n.message}
                            </p>
                          </div>

                          {/* Dot Unread */}
                          {!n.isRead && (
                            <div className="shrink-0 flex items-center">
                              <span className="w-2 h-2 rounded-full bg-orange-500" />
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Theme Switcher */}
          <button
            type="button"
            onClick={toggleTheme}
            title={isDark ? "Ganti ke Mode Terang" : "Ganti ke Mode Gelap"}
            className="
              p-2.5 rounded-xl
              text-slate-600 dark:text-slate-400
              hover:bg-slate-100 dark:hover:bg-slate-800
              hover:text-slate-900 dark:hover:text-white
              transition-colors
            "
          >
            {isDark ? (
              <Sun size={19} className="text-amber-400" />
            ) : (
              <Moon size={19} className="text-slate-600" />
            )}
          </button>

          {/* Divider */}
          <div className="h-6 w-px bg-slate-200 dark:bg-slate-800 mx-1" />

          {/* ================= USER PROFILE CAPSULE ================= */}
          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
              className="
                flex items-center gap-2.5 p-1.5 pr-3 rounded-2xl
                hover:bg-slate-100/80 dark:hover:bg-slate-800/70
                border border-transparent hover:border-slate-200 dark:hover:border-slate-700/60
                transition-all duration-150
              "
            >
              {/* Avatar Image or Initials */}
              <div
                className="
                  w-9 h-9 rounded-xl
                  flex items-center justify-center font-bold text-xs
                  bg-gradient-to-br from-sky-500 to-blue-600
                  text-white shadow-xs
                "
              >
                {getInitials(user?.name)}
              </div>

              {/* User text info */}
              <div className="hidden sm:flex flex-col text-left">
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 max-w-[130px] truncate leading-tight">
                  {user?.name || "Pengguna"}
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                  {displayRoleName}
                </span>
              </div>

              <ChevronDown
                size={14}
                className={`text-slate-400 transition-transform duration-200 ${
                  profileDropdownOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {/* Profile Dropdown Menu */}
            {profileDropdownOpen && (
              <>
                {/* Backdrop transparan untuk mobile */}
                <div
                  className="fixed inset-0 z-40 sm:hidden"
                  onClick={() => setProfileDropdownOpen(false)}
                />

                <div
                  className="
                    absolute right-0 mt-3 w-72 max-w-[calc(100vw-2rem)]
                    bg-white dark:bg-slate-900
                    border border-slate-200 dark:border-slate-800
                    rounded-2xl shadow-xl p-2 z-50
                    animate-scaleIn
                  "
                >
                {/* Header Profile Card */}
                <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl mb-2">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 text-white flex items-center justify-center font-bold text-sm shadow-xs">
                      {getInitials(user?.name)}
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {user?.name || "Nama Pengguna"}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {user?.email || "email@instansi.id"}
                      </span>
                      <div className="mt-1 flex flex-wrap gap-1">
                        <span
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold border ${config.badgeClass}`}
                        >
                          <Shield size={10} />
                          {displayRoleBadge}
                        </span>
                        {switchableRoleTargets.length > 1 && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-sky-50 text-[#0284c7] border border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800">
                            {switchableRoleTargets.length} Peran
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Role Switcher (jika 1 akun memiliki >1 peran internal) */}
                {switchableRoleTargets.length > 1 && (
                  <>
                    <div className="px-2 py-1.5 mb-1">
                      <div className="flex items-center gap-1.5 px-1 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        <ArrowRightLeft size={11} />
                        <span>Buka Halaman Peran</span>
                      </div>
                      <div className="space-y-1">
                        {switchableRoleTargets.map((target) => {
                          const isCurrent = target.role === role;
                          const TargetIcon = target.icon;
                          return (
                            <button
                              key={target.role}
                              type="button"
                              disabled={isCurrent}
                              onClick={() => {
                                setProfileDropdownOpen(false);
                                if (!isCurrent) {
                                  router.push(target.href);
                                }
                              }}
                              className={`
                                w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-left transition-colors
                                ${
                                  isCurrent
                                    ? "bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800/80 text-[#0284c7] dark:text-sky-300 cursor-default"
                                    : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                }
                              `}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <TargetIcon
                                  size={15}
                                  className={
                                    isCurrent
                                      ? "text-[#0284c7] dark:text-sky-400 shrink-0"
                                      : "text-slate-400 shrink-0"
                                  }
                                />
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold truncate">
                                    {target.label}
                                  </p>
                                  <p className="text-[10px] text-slate-400 truncate">
                                    {target.description}
                                  </p>
                                </div>
                              </div>
                              {isCurrent ? (
                                <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-[#0284c7] text-white shrink-0">
                                  Aktif
                                </span>
                              ) : (
                                <ChevronRight
                                  size={14}
                                  className="text-slate-400 shrink-0"
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div className="my-1.5 border-t border-slate-100 dark:border-slate-800" />
                  </>
                )}

                {/* Actions */}
                <div className="space-y-1">
                  <Link
                    href={`/dashboard/${role === "admin_unit" ? "admin-unit" : role}/ganti-password`}
                    onClick={() => setProfileDropdownOpen(false)}
                    className="
                      flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium
                      text-slate-700 dark:text-slate-300
                      hover:bg-slate-100 dark:hover:bg-slate-800
                      hover:text-slate-900 dark:hover:text-white
                      transition-colors
                    "
                  >
                    <KeyRound size={16} className="text-slate-400" />
                    <span>Ganti Kata Sandi</span>
                  </Link>

                  <a
                    href={dynamicGuideUrl || config.guideUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setProfileDropdownOpen(false)}
                    className="
                      flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium
                      text-slate-700 dark:text-slate-300
                      hover:bg-slate-100 dark:hover:bg-slate-800
                      hover:text-slate-900 dark:hover:text-white
                      transition-colors
                    "
                  >
                    <div className="flex items-center gap-2.5">
                      <FileText size={16} className="text-slate-400" />
                      <span>Buku Panduan</span>
                    </div>
                    <ExternalLink size={13} className="text-slate-400" />
                  </a>
                </div>

                <div className="my-1.5 border-t border-slate-100 dark:border-slate-800" />

                {/* Logout Button */}
                <button
                  type="button"
                  onClick={handleLogoutClick}
                  className="
                    w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium
                    text-rose-600 dark:text-rose-400
                    hover:bg-rose-50 dark:hover:bg-rose-950/40
                    transition-colors
                  "
                >
                  <LogOut size={16} />
                  <span>Keluar dari Akun</span>
                </button>
              </div>
            </>
          )}
          </div>
        </div>
      </div>
    </header>
  );
}


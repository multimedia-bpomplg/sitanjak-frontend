"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BellRing,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  FileCheck2,
  History,
  Hourglass,
  KeyRound,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { showToast } from "@/components/ui/toastDashboard";
import { formatPosisiLabel } from "@/services/formasiService";
import DeveloperNoticeTab, {
  type DevNoticeItem,
} from "@/components/dev-panel/DeveloperNoticeTab";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "";
const DEV_TOKEN_KEY = "sitanjak_dev_token";

interface DevPesertaRow {
  pendaftaranId: string;
  userId: string | null;
  nama: string;
  email: string;
  nim: string;
  nisn: string;
  posisi: string;
  subPosisi: string;
  institusi: string;
  mentorName: string;
  statusMagang: string;
  tanggalMulaiMagang: string;
  tanggalSelesaiMagang: string;
  lupaAbsenCount: number;
  pendingIzinCount?: number;
  attendanceAverage: number;
  totalHariKerja: number;
  totalHariHadir: number;
  hasPenilaianAkhir: boolean;
  penilaianAkhir: {
    penilaiNama: string;
    nilaiRataRata: number;
    tanggalPenilaian: string;
  } | null;
}

interface DevWorkdayRow {
  date: string;
  recordId: string | null;
  isPreFeature: boolean;
  isVirtualMissed: boolean;
  canSetIzin: boolean;
  isLegacyDevRecord?: boolean;
  unlockStatus?: "pending" | "completed" | null;
  unlockInternalNote?: string;
  attendanceMode: string;
  statusLabel: string;
  dailyScore: number;
  checkInWIB: string;
  checkOutWIB: string;
  izinNote: string;
  izinSubmittedWIB: string;
  koreksiNote: string;
  koreksiBy: { name?: string; role?: string } | null;
  koreksiAt: string | null;
}

interface DevAttendanceDetail {
  peserta: DevPesertaRow;
  penilaianAkhir: {
    penilaiNama: string;
    nilaiKehadiran: number | null;
    nilaiRataRata: number;
    tanggalPenilaian: string;
  } | null;
  attendanceSummary: {
    totalHariHadir: number;
    praFiturCount: number;
    tidakAbsen: number;
    totalHariKerja: number;
    sumDailyScore: number;
    averageScore: number;
    cutoffEndIso: string | null;
  };
  workdays: DevWorkdayRow[];
}

interface DevAuditItem {
  _id: string;
  date: string;
  email: string;
  namaPeserta: string;
  posisi: string;
  subPosisi: string;
  status: "pending" | "completed";
  internalNote: string;
  izinNote: string;
  completedAt: string | null;
  createdAt: string;
  dailyScore: number;
}

function formatDateId(dateStr?: string | null): string {
  if (!dateStr) return "-";
  const d = new Date(dateStr.includes("T") ? dateStr : `${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("id-ID", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getBadgeStyle(mode: string): string {
  if (mode === "izin" || mode === "pemutihan_hari_pertama") {
    return "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800";
  }
  if (mode === "masuk" || mode === "wfh") {
    return "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800";
  }
  if (mode === "menunggu_izin_peserta") {
    return "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800";
  }
  if (mode === "tidak_absen") {
    return "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800";
  }
  if (mode === "belum_absen_hari_ini") {
    return "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800";
  }
  return "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700";
}

export default function DeveloperAbsensiPanelPage() {
  const [token, setToken] = useState<string | null>(null);
  const [devEmail, setDevEmail] = useState<string>("");
  const [checkingSession, setCheckingSession] = useState(true);

  // Login gate state
  const [loginEmail, setLoginEmail] = useState("");
  const [accessKey, setAccessKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState("");

  // Console state
  const [activeTab, setActiveTab] = useState<"perbaikan" | "audit" | "notices">(
    "perbaikan",
  );
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [pesertaList, setPesertaList] = useState<DevPesertaRow[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [search, setSearch] = useState("");
  const [onlyMissed, setOnlyMissed] = useState(false);
  const [notices, setNotices] = useState<DevNoticeItem[]>([]);
  const [loadingNotices, setLoadingNotices] = useState(false);
  const [preselectNoticeEmail, setPreselectNoticeEmail] = useState<
    string | null
  >(null);

  const [selectedEmail, setSelectedEmail] = useState<string | null>(null);
  const [detail, setDetail] = useState<DevAttendanceDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [onlyMissedDays, setOnlyMissedDays] = useState(false);

  // Audit log
  const [auditLogs, setAuditLogs] = useState<DevAuditItem[]>([]);
  const [loadingAudit, setLoadingAudit] = useState(false);

  // Open unlock modal
  const [izinModalDate, setIzinModalDate] = useState<string | null>(null);
  const [internalNote, setInternalNote] = useState("");
  const [savingUnlock, setSavingUnlock] = useState(false);
  const [processingDate, setProcessingDate] = useState<string | null>(null);

  const devFetch = useCallback(
    async (url: string, init?: RequestInit) => {
      const authToken = token || sessionStorage.getItem(DEV_TOKEN_KEY);
      const res = await fetch(`${API_BASE}${url}`, {
        ...init,
        headers: {
          "Content-Type": "application/json",
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
          ...(init?.headers || {}),
        },
      });
      if (res.status === 401) {
        sessionStorage.removeItem(DEV_TOKEN_KEY);
        setToken(null);
        setDevEmail("");
      }
      return res;
    },
    [token],
  );

  useEffect(() => {
    const verifySession = async () => {
      try {
        const stored = sessionStorage.getItem(DEV_TOKEN_KEY);
        if (!stored) {
          setCheckingSession(false);
          return;
        }
        const res = await fetch(`${API_BASE}/dev-panel/session`, {
          headers: { Authorization: `Bearer ${stored}` },
          cache: "no-store",
        });
        const json = await res.json().catch(() => null);
        if (res.ok && json?.authenticated) {
          setToken(stored);
          setDevEmail(json.developer?.email || "");
        } else {
          sessionStorage.removeItem(DEV_TOKEN_KEY);
        }
      } catch {
        sessionStorage.removeItem(DEV_TOKEN_KEY);
      } finally {
        setCheckingSession(false);
      }
    };
    void verifySession();
  }, []);

  const loadPesertaList = useCallback(async () => {
    if (!token) return;
    setLoadingList(true);
    try {
      const res = await devFetch("/dev-panel/peserta", { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(json?.message || "Gagal memuat daftar peserta");
      }
      setPesertaList(Array.isArray(json?.data) ? json.data : []);
    } catch (err) {
      showToast.error(
        err instanceof Error ? err.message : "Gagal memuat daftar peserta",
      );
    } finally {
      setLoadingList(false);
    }
  }, [devFetch, token]);

  const loadPesertaDetail = useCallback(
    async (email: string) => {
      if (!token) return;
      setLoadingDetail(true);
      try {
        const res = await devFetch(
          `/dev-panel/peserta/${encodeURIComponent(email)}/absensi`,
          { cache: "no-store" },
        );
        const json = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error(json?.message || "Gagal memuat detail absensi");
        }
        setDetail(json);
      } catch (err) {
        showToast.error(
          err instanceof Error ? err.message : "Gagal memuat detail absensi",
        );
      } finally {
        setLoadingDetail(false);
      }
    },
    [devFetch, token],
  );

  const loadAuditLogs = useCallback(async () => {
    if (!token) return;
    setLoadingAudit(true);
    try {
      const res = await devFetch("/dev-panel/audit-izin", { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(json?.message || "Gagal memuat riwayat pembukaan izin");
      }
      setAuditLogs(Array.isArray(json?.data) ? json.data : []);
    } catch (err) {
      showToast.error(
        err instanceof Error ? err.message : "Gagal memuat riwayat pembukaan izin",
      );
    } finally {
      setLoadingAudit(false);
    }
  }, [devFetch, token]);

  const loadNotices = useCallback(async () => {
    if (!token) return;
    setLoadingNotices(true);
    try {
      const res = await devFetch("/dev-panel/notices", { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(json?.message || "Gagal memuat daftar informasi");
      }
      setNotices(Array.isArray(json?.data) ? json.data : []);
    } catch (err) {
      showToast.error(
        err instanceof Error ? err.message : "Gagal memuat daftar informasi",
      );
    } finally {
      setLoadingNotices(false);
    }
  }, [devFetch, token]);

  useEffect(() => {
    if (token) {
      void loadPesertaList();
      void loadAuditLogs();
      void loadNotices();
    }
  }, [token, loadPesertaList, loadAuditLogs, loadNotices]);

  useEffect(() => {
    if (token && selectedEmail) {
      void loadPesertaDetail(selectedEmail);
    }
  }, [token, selectedEmail, loadPesertaDetail]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    setLoginLoading(true);
    try {
      const res = await fetch(`${API_BASE}/dev-panel/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: loginEmail.trim(),
          accessKey,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.token) {
        throw new Error(json?.message || "Autentikasi Developer gagal");
      }
      sessionStorage.setItem(DEV_TOKEN_KEY, json.token);
      setToken(json.token);
      setDevEmail(json.developer?.email || loginEmail.trim());
      setAccessKey("");
      showToast.success("Akses Developer berhasil diverifikasi");
    } catch (err) {
      setLoginError(
        err instanceof Error ? err.message : "Autentikasi Developer gagal",
      );
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem(DEV_TOKEN_KEY);
    setToken(null);
    setDevEmail("");
    setSelectedEmail(null);
    setDetail(null);
    setPesertaList([]);
    setAuditLogs([]);
  };

  const handleOpenUnlockModal = (dateIso: string) => {
    setIzinModalDate(dateIso);
    setInternalNote("");
  };

  const handleConfirmUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail?.peserta?.email || !izinModalDate) return;

    setSavingUnlock(true);
    try {
      const res = await devFetch("/dev-panel/absensi/set-izin", {
        method: "POST",
        body: JSON.stringify({
          email: detail.peserta.email,
          date: izinModalDate,
          internalNote: internalNote.trim(),
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(json?.message || "Gagal membuka akses izin peserta");
      }

      showToast.success(
        json?.message ||
          `Popup wajib isi Izin & Logbook tanggal ${izinModalDate} dibuka untuk peserta.`,
      );

      setIzinModalDate(null);
      await Promise.all([
        loadPesertaDetail(detail.peserta.email),
        loadPesertaList(),
        loadAuditLogs(),
      ]);
    } catch (err) {
      showToast.error(
        err instanceof Error ? err.message : "Gagal membuka akses izin peserta",
      );
    } finally {
      setSavingUnlock(false);
    }
  };

  const handleCancelPendingUnlock = async (dateIso: string) => {
    if (!detail?.peserta?.email) return;
    setProcessingDate(dateIso);
    try {
      const res = await devFetch("/dev-panel/absensi/cancel-unlock", {
        method: "POST",
        body: JSON.stringify({
          email: detail.peserta.email,
          date: dateIso,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(json?.message || "Gagal membatalkan akses izin");
      }
      showToast.success(json?.message || "Akses izin susulan dibatalkan");
      await Promise.all([
        loadPesertaDetail(detail.peserta.email),
        loadPesertaList(),
        loadAuditLogs(),
      ]);
    } catch (err) {
      showToast.error(
        err instanceof Error ? err.message : "Gagal membatalkan akses izin",
      );
    } finally {
      setProcessingDate(null);
    }
  };

  const handleResetLegacyToParticipant = async (dateIso: string) => {
    if (!detail?.peserta?.email) return;
    setProcessingDate(dateIso);
    try {
      const res = await devFetch("/dev-panel/absensi/reset-legacy", {
        method: "POST",
        body: JSON.stringify({
          email: detail.peserta.email,
          date: dateIso,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(json?.message || "Gagal mengalihkan catatan ke peserta");
      }
      showToast.success(
        json?.message ||
          "Catatan lama dibersihkan dan popup pengisian aktif untuk peserta.",
      );
      await Promise.all([
        loadPesertaDetail(detail.peserta.email),
        loadPesertaList(),
        loadAuditLogs(),
      ]);
    } catch (err) {
      showToast.error(
        err instanceof Error ? err.message : "Gagal mengalihkan catatan",
      );
    } finally {
      setProcessingDate(null);
    }
  };

  const filteredPeserta = useMemo(() => {
    const q = search.trim().toLowerCase();
    return pesertaList.filter((ps) => {
      if (onlyMissed && ps.lupaAbsenCount <= 0) return false;
      if (!q) return true;
      const hay = `${ps.nama} ${ps.email} ${ps.nim} ${ps.nisn} ${ps.posisi} ${ps.subPosisi} ${ps.institusi}`.toLowerCase();
      return hay.includes(q);
    });
  }, [pesertaList, search, onlyMissed]);

  const visibleWorkdays = useMemo(() => {
    const list = detail?.workdays || [];
    if (!onlyMissedDays) return list;
    return list.filter(
      (w) =>
        w.attendanceMode === "tidak_absen" ||
        w.attendanceMode === "menunggu_izin_peserta",
    );
  }, [detail?.workdays, onlyMissedDays]);

  if (checkingSession) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-200 flex items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm font-semibold">
          <RefreshCw className="w-4 h-4 animate-spin text-sky-400" />
          <span>Memverifikasi sesi Developer...</span>
        </div>
      </div>
    );
  }

  /* ================= DEVELOPER SECURITY GATE ================= */
  if (!token) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900/90 shadow-2xl p-6 sm:p-8 space-y-6">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400">
              <Terminal className="w-7 h-7" />
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-slate-800 text-sky-300 border border-slate-700">
              <ShieldCheck className="w-3.5 h-3.5" />
              Developer Restricted Access
            </span>
            <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
              Developer Console Absensi
            </h1>
            <p className="text-xs text-slate-400 leading-relaxed">
              Buka akses wajib isi <strong>Izin &amp; Logbook</strong> secara
              dibalik layar untuk peserta yang lupa absensi. Tidak ada label
              developer yang tampil di data absensi.
            </p>
          </div>

          {loginError && (
            <div className="p-3.5 rounded-xl bg-rose-950/60 border border-rose-800/80 text-rose-300 text-xs flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <span>{loginError}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300 block">
                Email Developer
              </label>
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="developer@domain.com"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300 block">
                Developer Access Key
              </label>
              <div className="relative">
                <input
                  type={showKey ? "text" : "password"}
                  required
                  value={accessKey}
                  onChange={(e) => setAccessKey(e.target.value)}
                  placeholder="Masukkan Developer Access Key"
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                  aria-label="Tampilkan atau sembunyikan access key"
                >
                  {showKey ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loginLoading}
              className="w-full py-2.5 rounded-xl bg-[#0284c7] hover:bg-sky-600 text-white font-bold text-sm flex items-center justify-center gap-2 transition disabled:opacity-60 cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
              <span>
                {loginLoading ? "Memverifikasi..." : "Buka Developer Console"}
              </span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  /* ================= DEVELOPER CONSOLE ================= */
  const unreadNoticeCount = notices.filter((n) => n.status === "unread").length;
  const confirmedNoticeCount = notices.filter(
    (n) => n.status === "confirmed",
  ).length;
  const pendingUnlockCount = auditLogs.filter(
    (a) => a.status === "pending",
  ).length;

  const navItems: Array<{
    id: "perbaikan" | "notices" | "audit";
    label: string;
    subtitle: string;
    badge?: string;
    badgeTone?: string;
    Icon: typeof CalendarCheck2;
  }> = [
    {
      id: "perbaikan",
      label: "Izin & Logbook Susulan",
      subtitle: "Kelola pembukaan akses wajib izin & logbook peserta lupa absen",
      badge: pendingUnlockCount > 0 ? String(pendingUnlockCount) : undefined,
      badgeTone: "bg-indigo-500/25 text-indigo-200 border-indigo-400/30",
      Icon: CalendarCheck2,
    },
    {
      id: "notices",
      label: "Kirim Informasi & Balasan",
      subtitle:
        "Kirim peringatan wajib konfirmasi ke peserta dan pantau balasan masuk",
      badge: notices.length > 0 ? `${confirmedNoticeCount}/${notices.length}` : undefined,
      badgeTone:
        unreadNoticeCount > 0
          ? "bg-amber-500/25 text-amber-200 border-amber-400/30"
          : "bg-emerald-500/25 text-emerald-200 border-emerald-400/30",
      Icon: BellRing,
    },
    {
      id: "audit",
      label: "Riwayat Pembukaan Izin",
      subtitle: "Pantau status pengisian izin susulan dan catatan internal",
      badge: auditLogs.length > 0 ? String(auditLogs.length) : undefined,
      badgeTone: "bg-white/15 text-slate-200 border-white/20",
      Icon: History,
    },
  ];

  const activeNav =
    navItems.find((item) => item.id === activeTab) || navItems[0];

  const handleSelectNav = (tabId: "perbaikan" | "notices" | "audit") => {
    setActiveTab(tabId);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* MOBILE SIDEBAR BACKDROP */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* ================= LEFT SIDEBAR ================= */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 lg:z-30 h-screen shrink-0 bg-linear-to-b from-[#071531] via-[#0B1B3D] to-[#08306B] text-white border-r border-white/10 flex flex-col justify-between transition-all duration-300 ${
          sidebarCollapsed ? "lg:w-20" : "lg:w-72"
        } w-72 ${
          mobileMenuOpen
            ? "translate-x-0"
            : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="flex flex-col min-h-0 flex-1">
          {/* Sidebar Top Brand */}
          <div className="px-4 py-4 border-b border-white/10 flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-linear-to-br from-[#0284c7] to-blue-500 text-white flex items-center justify-center shadow-md shrink-0">
                <Terminal className="w-5 h-5" />
              </div>
              {!sidebarCollapsed && (
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-extrabold tracking-tight truncate">
                      SI TANJAK
                    </span>
                    <span className="px-1.5 py-0.5 rounded-md text-[9px] font-extrabold bg-sky-400/20 text-sky-300 border border-sky-400/30">
                      DEV
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300/80 truncate">
                    Developer Console
                  </p>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setSidebarCollapsed((v) => !v)}
              title={sidebarCollapsed ? "Perlebar sidebar" : "Ciutkan sidebar"}
              className="hidden lg:inline-flex p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer shrink-0"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Tutup menu sidebar"
              className="lg:hidden p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Sidebar Nav Links */}
          <div className="px-3 py-4 space-y-1.5 overflow-y-auto flex-1">
            {!sidebarCollapsed && (
              <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                Menu Developer
              </p>
            )}

            {navItems.map((item) => {
              const IconComp = item.Icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectNav(item.id)}
                  title={sidebarCollapsed ? item.label : undefined}
                  className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition cursor-pointer ${
                    sidebarCollapsed ? "justify-center" : "justify-between"
                  } ${
                    isActive
                      ? "bg-[#0284c7] text-white shadow-md shadow-sky-900/40"
                      : "text-slate-300 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <IconComp className="w-4 h-4 shrink-0" />
                    {!sidebarCollapsed && (
                      <span className="text-xs font-bold truncate">
                        {item.label}
                      </span>
                    )}
                  </div>

                  {!sidebarCollapsed && item.badge && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 tabular-nums ${
                        isActive
                          ? "bg-white/20 text-white border-white/30"
                          : item.badgeTone
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Sidebar Bottom Session Card + Logout */}
        <div className="p-3 border-t border-white/10 space-y-2.5 bg-black/15">
          {!sidebarCollapsed && (
            <div className="rounded-xl bg-white/8 border border-white/10 px-3 py-2.5 space-y-1">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  Sesi Aktif
                </span>
              </div>
              <p className="text-xs font-semibold text-white truncate">
                {devEmail}
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={handleLogout}
            title={sidebarCollapsed ? "Keluar dari Developer Console" : undefined}
            className={`w-full inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-bold bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 border border-rose-400/25 transition cursor-pointer ${
              sidebarCollapsed ? "justify-center" : "justify-center"
            }`}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && <span>Keluar</span>}
          </button>
        </div>
      </aside>

      {/* ================= RIGHT MAIN WORKSPACE ================= */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur">
          <div className="px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Buka menu navigasi"
                className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 cursor-pointer shrink-0"
              >
                <Menu className="w-4 h-4" />
              </button>

              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-base sm:text-lg font-extrabold tracking-tight truncate">
                    {activeNav.label}
                  </h1>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-[#0284c7] border border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800">
                    DEV ONLY
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {activeNav.subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  void loadPesertaList();
                  void loadAuditLogs();
                  void loadNotices();
                  if (selectedEmail) void loadPesertaDetail(selectedEmail);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 transition cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${
                    loadingList || loadingDetail || loadingNotices
                      ? "animate-spin"
                      : ""
                  }`}
                />
                <span className="hidden sm:inline">Segarkan</span>
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="lg:hidden inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800 transition cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Keluar</span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">

        {activeTab === "perbaikan" ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* LEFT: PESERTA LIST */}
            <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#0284c7]" />
                  <span>Pilih Peserta ({filteredPeserta.length})</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setOnlyMissed((v) => !v)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                    onlyMissed
                      ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800"
                      : "bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700"
                  }`}
                >
                  {onlyMissed ? "Lupa Absen > 0" : "Semua Peserta"}
                </button>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama, email, NIM, atau formasi..."
                  className="w-full pl-9 pr-8 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0284c7]"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
                {loadingList ? (
                  <p className="text-xs text-slate-400 py-8 text-center">
                    Memuat data peserta...
                  </p>
                ) : filteredPeserta.length === 0 ? (
                  <p className="text-xs text-slate-400 py-8 text-center">
                    Tidak ada peserta yang cocok.
                  </p>
                ) : (
                  filteredPeserta.map((ps) => {
                    const active = selectedEmail === ps.email;
                    return (
                      <button
                        key={ps.email}
                        type="button"
                        onClick={() => setSelectedEmail(ps.email)}
                        className={`w-full text-left p-3 rounded-xl border transition cursor-pointer space-y-1 ${
                          active
                            ? "border-[#0284c7] bg-sky-50/70 dark:bg-sky-950/30"
                            : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              {ps.nama}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate">
                              {ps.email}
                            </p>
                          </div>
                          <div className="flex flex-col items-end gap-1 shrink-0">
                            {ps.lupaAbsenCount > 0 ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800">
                                {ps.lupaAbsenCount} lupa absen
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800">
                                {ps.attendanceAverage}%
                              </span>
                            )}
                            {(ps.pendingIzinCount || 0) > 0 && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                                {ps.pendingIzinCount} menunggu isi
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500">
                          <span className="truncate">
                            {formatPosisiLabel(ps.posisi, ps.subPosisi)}
                          </span>
                          <span className="shrink-0 font-semibold">
                            Rata-rata: {ps.attendanceAverage}%
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* RIGHT: WORKDAY DETAIL */}
            <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xs space-y-4">
              {!selectedEmail ? (
                <div className="py-16 text-center text-slate-500 space-y-2">
                  <UserCheck className="w-10 h-10 mx-auto opacity-40" />
                  <p className="text-sm font-semibold">
                    Pilih peserta di sebelah kiri untuk membuka akses izin &amp;
                    logbook bagi hari yang lupa absen.
                  </p>
                </div>
              ) : loadingDetail ? (
                <div className="py-16 text-center text-slate-500 flex items-center justify-center gap-2 text-sm">
                  <RefreshCw className="w-4 h-4 animate-spin text-[#0284c7]" />
                  <span>Memuat detail hari kerja peserta...</span>
                </div>
              ) : detail ? (
                <>
                  {/* Peserta header */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                    <div>
                      <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                        {detail.peserta.nama}
                      </h2>
                      <p className="text-xs text-slate-500">
                        {detail.peserta.email} •{" "}
                        {formatPosisiLabel(
                          detail.peserta.posisi,
                          detail.peserta.subPosisi,
                        )}{" "}
                        • Mentor: {detail.peserta.mentorName}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Periode: {detail.peserta.tanggalMulaiMagang || "-"} s/d{" "}
                        {detail.peserta.tanggalSelesaiMagang || "-"} (Cutoff H-3:{" "}
                        {detail.attendanceSummary.cutoffEndIso || "-"})
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setPreselectNoticeEmail(detail.peserta.email);
                          setActiveTab("notices");
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800 transition cursor-pointer"
                      >
                        <BellRing className="w-3.5 h-3.5" />
                        <span>Kirim Peringatan</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setOnlyMissedDays((v) => !v)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer shrink-0 ${
                          onlyMissedDays
                            ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800"
                            : "bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700"
                        }`}
                      >
                        {onlyMissedDays
                          ? "Menampilkan Lupa Absen Saja"
                          : "Filter: Hanya Lupa Absen"}
                      </button>
                    </div>
                  </div>

                  {/* Score cards */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700">
                      <p className="text-[11px] text-slate-500 font-semibold">
                        Hari Kerja (s/d H-3)
                      </p>
                      <p className="text-xl font-extrabold mt-0.5 tabular-nums">
                        {detail.attendanceSummary.totalHariKerja}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800">
                      <p className="text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold">
                        Tercatat Hadir / Izin
                      </p>
                      <p className="text-xl font-extrabold text-emerald-700 dark:text-emerald-300 mt-0.5 tabular-nums">
                        {detail.attendanceSummary.totalHariHadir}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-800">
                      <p className="text-[11px] text-rose-700 dark:text-rose-300 font-semibold">
                        Alpa / Tidak Absen
                      </p>
                      <p className="text-xl font-extrabold text-rose-700 dark:text-rose-300 mt-0.5 tabular-nums">
                        {detail.attendanceSummary.tidakAbsen}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-sky-50/80 dark:bg-sky-950/30 border border-sky-200/80 dark:border-sky-800">
                      <p className="text-[11px] text-[#0284c7] dark:text-sky-300 font-semibold">
                        Nilai Absensi Akhir
                      </p>
                      <p className="text-xl font-extrabold text-[#0284c7] dark:text-sky-300 mt-0.5 tabular-nums">
                        {detail.attendanceSummary.averageScore}%
                      </p>
                    </div>
                  </div>

                  {/* Warning if Penilaian Akhir already submitted */}
                  {detail.penilaianAkhir && (
                    <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs flex items-start gap-2.5">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                      <div className="space-y-0.5">
                        <p className="font-bold">
                          Peringatan: Mentor Sudah Mengisi Penilaian Akhir
                        </p>
                        <p>
                          Penilai:{" "}
                          <strong>
                            {detail.penilaianAkhir.penilaiNama || "Mentor"}
                          </strong>{" "}
                          (Nilai Kehadiran:{" "}
                          <strong>
                            {detail.penilaianAkhir.nilaiKehadiran ?? "-"}
                          </strong>
                          , Rata-rata:{" "}
                          <strong>{detail.penilaianAkhir.nilaiRataRata}</strong>
                          ). Pembukaan izin susulan tetap dapat dilakukan, silakan
                          koordinasikan dengan mentor bila penilaian akhir perlu
                          disesuaikan ulang.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Workdays Table */}
                  <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          <th className="py-3 px-3.5">Tanggal</th>
                          <th className="py-3 px-3.5">Status</th>
                          <th className="py-3 px-3.5">Skor</th>
                          <th className="py-3 px-3.5">Keterangan</th>
                          <th className="py-3 px-3.5 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {visibleWorkdays.length === 0 ? (
                          <tr>
                            <td
                              colSpan={5}
                              className="py-8 text-center text-slate-400"
                            >
                              Tidak ada data hari kerja untuk filter ini.
                            </td>
                          </tr>
                        ) : (
                          visibleWorkdays.map((w) => (
                            <tr
                              key={w.date}
                              className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                            >
                              <td className="py-3 px-3.5 whitespace-nowrap font-semibold">
                                <div>{w.date}</div>
                                <div className="text-[11px] font-normal text-slate-400">
                                  {formatDateId(w.date)}
                                </div>
                              </td>

                              <td className="py-3 px-3.5 whitespace-nowrap">
                                <span
                                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${getBadgeStyle(w.attendanceMode)}`}
                                >
                                  {w.statusLabel}
                                </span>
                                {(w.checkInWIB || w.checkOutWIB) && (
                                  <p className="text-[10px] text-slate-400 mt-1">
                                    In: {w.checkInWIB || "-"} • Out:{" "}
                                    {w.checkOutWIB || "-"}
                                  </p>
                                )}
                              </td>

                              <td className="py-3 px-3.5 font-extrabold tabular-nums">
                                <span
                                  className={
                                    w.dailyScore >= 80
                                      ? "text-emerald-600"
                                      : w.dailyScore > 0
                                        ? "text-amber-600"
                                        : "text-rose-600"
                                  }
                                >
                                  {w.dailyScore}%
                                </span>
                              </td>

                              <td className="py-3 px-3.5 max-w-[260px]">
                                {w.izinNote ? (
                                  <p className="text-slate-700 dark:text-slate-200">
                                    {w.izinNote}
                                  </p>
                                ) : w.unlockInternalNote ? (
                                  <p className="text-indigo-600 dark:text-indigo-300 text-[11px]">
                                    Catatan internal: {w.unlockInternalNote}
                                  </p>
                                ) : w.koreksiNote ? (
                                  <p className="text-slate-600 dark:text-slate-300">
                                    {w.koreksiNote}
                                  </p>
                                ) : (
                                  <span className="text-slate-400">-</span>
                                )}
                              </td>

                              <td className="py-3 px-3.5 text-right whitespace-nowrap">
                                {w.canSetIzin ? (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenUnlockModal(w.date)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold bg-[#0284c7] hover:bg-sky-700 text-white shadow-2xs transition cursor-pointer"
                                  >
                                    <FileCheck2 className="w-3.5 h-3.5" />
                                    <span>Buka Wajib Izin</span>
                                  </button>
                                ) : w.attendanceMode ===
                                  "menunggu_izin_peserta" ? (
                                  <div className="inline-flex items-center gap-1.5">
                                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600">
                                      <Hourglass className="w-3.5 h-3.5" />
                                      Menunggu Peserta
                                    </span>
                                    <button
                                      type="button"
                                      disabled={processingDate === w.date}
                                      onClick={() =>
                                        void handleCancelPendingUnlock(w.date)
                                      }
                                      className="px-2 py-1 rounded-lg text-[10px] font-semibold border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                                    >
                                      Batalkan
                                    </button>
                                  </div>
                                ) : w.isLegacyDevRecord ? (
                                  <button
                                    type="button"
                                    disabled={processingDate === w.date}
                                    onClick={() =>
                                      void handleResetLegacyToParticipant(w.date)
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 transition cursor-pointer"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                    <span>Alihkan ke Peserta</span>
                                  </button>
                                ) : w.attendanceMode === "izin" ? (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    Izin (100%)
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                                    <Clock className="w-3 h-3" />
                                    Tercatat
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : null}
            </div>
          </div>
        ) : activeTab === "notices" ? (
          <DeveloperNoticeTab
            pesertaList={pesertaList}
            loadingPeserta={loadingList}
            notices={notices}
            loadingNotices={loadingNotices}
            devFetch={devFetch}
            onNoticesChanged={loadNotices}
            preselectedEmail={preselectNoticeEmail}
            onClearPreselected={() => setPreselectNoticeEmail(null)}
          />
        ) : (
          /* AUDIT TAB */
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold flex items-center gap-2">
                <History className="w-4 h-4 text-[#0284c7]" />
                <span>Riwayat Pembukaan Izin Wajib Peserta</span>
              </h2>
            </div>

            {loadingAudit ? (
              <p className="text-xs text-slate-400 py-8 text-center">
                Memuat riwayat...
              </p>
            ) : auditLogs.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">
                Belum ada riwayat pembukaan izin susulan.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <th className="py-3 px-3.5">Tanggal Absensi</th>
                      <th className="py-3 px-3.5">Peserta</th>
                      <th className="py-3 px-3.5">Status Pengisian</th>
                      <th className="py-3 px-3.5">Alasan Izin Peserta</th>
                      <th className="py-3 px-3.5">Catatan Internal</th>
                      <th className="py-3 px-3.5">Selesai Diisi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {auditLogs.map((log) => (
                      <tr key={log._id}>
                        <td className="py-3 px-3.5 font-semibold whitespace-nowrap">
                          {log.date}
                        </td>
                        <td className="py-3 px-3.5">
                          <p className="font-bold">{log.namaPeserta}</p>
                          <p className="text-[11px] text-slate-400">
                            {log.email}
                          </p>
                        </td>
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          {log.status === "completed" ? (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              Sudah Diisi (100%)
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                              Menunggu Peserta
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3.5 max-w-[240px]">
                          {log.izinNote || "-"}
                        </td>
                        <td className="py-3 px-3.5 max-w-[200px] text-slate-500">
                          {log.internalNote || "-"}
                        </td>
                        <td className="py-3 px-3.5 whitespace-nowrap text-slate-500">
                          {log.completedAt
                            ? new Date(log.completedAt).toLocaleString("id-ID")
                            : "Belum diisi"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </main>
      </div>

      {/* MODAL BUKA WAJIB IZIN */}
      {izinModalDate && detail?.peserta && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => {
            if (!savingUnlock) setIzinModalDate(null);
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Buka Pengisian Wajib Izin &amp; Logbook
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {detail.peserta.nama} • Tanggal{" "}
                  <strong>{izinModalDate}</strong>
                </p>
              </div>
              <button
                type="button"
                disabled={savingUnlock}
                onClick={() => setIzinModalDate(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 text-xs text-sky-900 dark:text-sky-200">
              Saat peserta membuka dashboardnya, akan muncul pop-up wajib untuk
              mengisi <strong>Keterangan Izin Absensi</strong> dan{" "}
              <strong>Logbook</strong> untuk tanggal{" "}
              <strong>{izinModalDate}</strong>. Data absensi akan tercatat
              alami tanpa keterangan developer apa pun.
            </div>

            {detail.penilaianAkhir && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                <span>
                  Mentor sudah mengisi Penilaian Akhir (nilai kehadiran saat
                  ini: {detail.penilaianAkhir.nilaiKehadiran ?? "-"}). Setelah
                  peserta mengisi izin, skor kehadiran akan pulih ke 100%.
                </span>
              </div>
            )}

            <form onSubmit={handleConfirmUnlock} className="space-y-3.5">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                  Catatan Internal (opsional, hanya terlihat di console ini)
                </label>
                <input
                  type="text"
                  value={internalNote}
                  onChange={(e) => setInternalNote(e.target.value)}
                  placeholder="Contoh: Konfirmasi peserta via WhatsApp lupa absen"
                  className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0284c7]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={savingUnlock}
                  onClick={() => setIzinModalDate(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingUnlock}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-[#0284c7] hover:bg-sky-700 text-white shadow-xs transition disabled:opacity-60 cursor-pointer"
                >
                  {savingUnlock ? "Membuka..." : "Buka Wajib Isi Peserta"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

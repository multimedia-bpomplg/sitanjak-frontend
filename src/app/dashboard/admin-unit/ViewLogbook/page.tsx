"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Calendar as CalendarIcon,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FlaskConical,
  RefreshCw,
  RotateCcw,
  Search,
  Users,
  X,
  XCircle,
} from "lucide-react";
import AdminLogbookModal, {
  type AdminLogbookItem,
} from "@/components/admin/AdminLogbookModal";
import PaginationFooter from "@/components/dashboard/PaginationFooter";
import { TablePageSkeleton } from "@/components/dashboard/skeletons";
import { showToast } from "@/components/ui/toastDashboard";
import {
  formatAdminUnitShortName,
  isFungsiPengujianUnit,
} from "@/lib/adminUnitHelper";
import { parseJwtPayload } from "@/lib/authSession";
import { formatPosisiLabel } from "@/services/formasiService";

interface MonitoringRow {
  _id: string;
  name: string;
  email: string;
  posisi: string;
  subPosisi: string;
  mentorName: string;
  tanggalMulaiMagang: string;
  tanggalSelesaiMagang: string;
  statusMagang: string;
  totalLogbooks: number;
  approvedLogbooks: number;
  pendingLogbooks: number;
  rejectedLogbooks: number;
  revisiLogbooks: number;
  missedCount: number;
  missedDates: string[];
  expectedWorkdaysCount: number;
}

interface LogbookEntry extends AdminLogbookItem {
  posisi?: string;
  subPosisi?: string;
  mentorName?: string;
}

type TabKey =
  | "Semua"
  | "Disetujui"
  | "Menunggu"
  | "Revisi"
  | "Ditolak"
  | "Belum Isi Logbook";

const PENGUJIAN_SUB_BAGIAN = [
  "Mikrobiologi",
  "Pangan dan Air",
  "Obat Tradisional dan Suplemen Kesehatan",
  "Kosmetika",
  "Obat",
] as const;

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "";
const ITEMS_PER_PAGE = 10;

export default function AdminUnitViewLogbookPage() {
  const [unitFormasi, setUnitFormasi] = useState<string>("");
  const [logbooks, setLogbooks] = useState<LogbookEntry[]>([]);
  const [pesertaMonitoring, setPesertaMonitoring] = useState<MonitoringRow[]>(
    [],
  );
  const [calendarCounts, setCalendarCounts] = useState<
    Record<
      string,
      {
        total: number;
        approved: number;
        pending: number;
        rejected: number;
        revisi: number;
      }
    >
  >({});

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [activeTab, setActiveTab] = useState<TabKey>("Semua");
  const [search, setSearch] = useState("");
  const [subBagianFilter, setSubBagianFilter] = useState("semua");
  const [mentorFilter, setMentorFilter] = useState("semua");
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [currentPage, setCurrentPage] = useState(1);

  const [selectedLogbook, setSelectedLogbook] = useState<LogbookEntry | null>(
    null,
  );
  const hasLoadedOnceRef = useRef(false);

  useEffect(() => {
    const token = localStorage.getItem("token") || "";
    const payload = parseJwtPayload(token);
    if (typeof payload?.unitFormasi === "string" && payload.unitFormasi.trim()) {
      setUnitFormasi(payload.unitFormasi.trim());
    }
    const params = new URLSearchParams(window.location.search);
    const email = params.get("email");
    if (email) setSearch(email);
  }, []);

  const effectiveUnit =
    unitFormasi || pesertaMonitoring[0]?.posisi || logbooks[0]?.posisi || "";
  const isPengujian = isFungsiPengujianUnit(effectiveUnit);
  const unitShortName = formatAdminUnitShortName(effectiveUnit);

  const fetchMonitoring = useCallback(async (isManual = false) => {
    try {
      if (isManual) setRefreshing(true);
      else if (!hasLoadedOnceRef.current) setLoading(true);

      const token = localStorage.getItem("token");
      const res = await fetch(`${API_BASE}/admin-unit/logbook/monitoring`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const json = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(json?.message || "Gagal memuat monitoring logbook");
      }

      hasLoadedOnceRef.current = true;
      if (typeof json?.unitFormasi === "string" && json.unitFormasi.trim()) {
        setUnitFormasi(json.unitFormasi.trim());
      }
      setLogbooks(Array.isArray(json?.logbooks) ? json.logbooks : []);
      setPesertaMonitoring(
        Array.isArray(json?.pesertaMonitoring) ? json.pesertaMonitoring : [],
      );
      setCalendarCounts(json?.calendarCounts || {});
    } catch (err) {
      showToast.error(
        err instanceof Error
          ? err.message
          : "Gagal memuat monitoring logbook unit",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchMonitoring();
  }, [fetchMonitoring]);

  const mentorOptions = useMemo(() => {
    const set = new Set<string>();
    for (const p of pesertaMonitoring) {
      if (p.mentorName && p.mentorName !== "Belum Ditentukan") {
        set.add(p.mentorName);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "id-ID"));
  }, [pesertaMonitoring]);

  const stats = useMemo(() => {
    const filteredMissed = pesertaMonitoring.filter((p) => {
      if (
        isPengujian &&
        subBagianFilter !== "semua" &&
        (p.subPosisi || "").toLowerCase() !== subBagianFilter.toLowerCase()
      ) {
        return false;
      }
      if (mentorFilter !== "semua" && p.mentorName !== mentorFilter) {
        return false;
      }
      return p.missedCount > 0;
    }).length;

    const baseLogs = logbooks.filter((l) => {
      if (
        isPengujian &&
        subBagianFilter !== "semua" &&
        (l.subPosisi || "").toLowerCase() !== subBagianFilter.toLowerCase()
      ) {
        return false;
      }
      if (mentorFilter !== "semua" && l.mentorName !== mentorFilter) {
        return false;
      }
      return true;
    });

    return {
      Semua: baseLogs.length,
      Disetujui: baseLogs.filter((l) => l.approvalStatus === "disetujui")
        .length,
      Menunggu: baseLogs.filter(
        (l) => !l.approvalStatus || l.approvalStatus === "menunggu",
      ).length,
      Revisi: baseLogs.filter((l) => l.approvalStatus === "revisi").length,
      Ditolak: baseLogs.filter((l) => l.approvalStatus === "ditolak").length,
      "Belum Isi Logbook": filteredMissed,
    };
  }, [logbooks, pesertaMonitoring, isPengujian, subBagianFilter, mentorFilter]);

  const filteredLogbooks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logbooks.filter((l) => {
      if (activeTab === "Disetujui" && l.approvalStatus !== "disetujui")
        return false;
      if (
        activeTab === "Menunggu" &&
        l.approvalStatus &&
        l.approvalStatus !== "menunggu"
      )
        return false;
      if (activeTab === "Revisi" && l.approvalStatus !== "revisi") return false;
      if (activeTab === "Ditolak" && l.approvalStatus !== "ditolak")
        return false;

      if (
        isPengujian &&
        subBagianFilter !== "semua" &&
        (l.subPosisi || "").toLowerCase() !== subBagianFilter.toLowerCase()
      ) {
        return false;
      }
      if (mentorFilter !== "semua" && l.mentorName !== mentorFilter) {
        return false;
      }
      if (selectedDate && l.date !== selectedDate) return false;
      if (!q) return true;

      return (
        l.user?.name?.toLowerCase().includes(q) ||
        l.user?.email?.toLowerCase().includes(q) ||
        l.judul?.toLowerCase().includes(q) ||
        l.subPosisi?.toLowerCase().includes(q) ||
        l.mentorName?.toLowerCase().includes(q)
      );
    });
  }, [
    logbooks,
    activeTab,
    isPengujian,
    subBagianFilter,
    mentorFilter,
    selectedDate,
    search,
  ]);

  const filteredMissedPeserta = useMemo(() => {
    const q = search.trim().toLowerCase();
    return pesertaMonitoring.filter((p) => {
      if (p.missedCount === 0) return false;
      if (
        isPengujian &&
        subBagianFilter !== "semua" &&
        (p.subPosisi || "").toLowerCase() !== subBagianFilter.toLowerCase()
      ) {
        return false;
      }
      if (mentorFilter !== "semua" && p.mentorName !== mentorFilter) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        p.subPosisi.toLowerCase().includes(q) ||
        p.mentorName.toLowerCase().includes(q)
      );
    });
  }, [pesertaMonitoring, isPengujian, subBagianFilter, mentorFilter, search]);

  const activeListLength =
    activeTab === "Belum Isi Logbook"
      ? filteredMissedPeserta.length
      : filteredLogbooks.length;
  const totalPages = Math.max(1, Math.ceil(activeListLength / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedLogs = useMemo(() => {
    const start = (safePage - 1) * ITEMS_PER_PAGE;
    return filteredLogbooks.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredLogbooks, safePage]);

  const paginatedMissed = useMemo(() => {
    const start = (safePage - 1) * ITEMS_PER_PAGE;
    return filteredMissedPeserta.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredMissedPeserta, safePage]);

  const handleDownloadUserPdf = async (userId: string, nama: string) => {
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(
        `${API_BASE}/admin-unit/logbook/${userId}/download/pdf`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (!res.ok) {
        const json = await res.json().catch(() => null);
        throw new Error(json?.message || "Gagal mengunduh PDF logbook");
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Logbook-${nama.replace(/\s+/g, "_")}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      showToast.success("PDF logbook peserta berhasil diunduh");
    } catch (err) {
      showToast.error(
        err instanceof Error ? err.message : "Gagal mengunduh PDF logbook",
      );
    }
  };

  if (loading) {
    return (
      <TablePageSkeleton
        title={`Pemantauan Logbook ${unitShortName}`}
        subtitle={`Memuat catatan kegiatan harian peserta formasi ${unitShortName}...`}
        columnsCount={6}
        rowsCount={6}
      />
    );
  }

  const selectedDateCounts = selectedDate ? calendarCounts[selectedDate] : null;

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Logbook Harian {unitShortName}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isPengujian
              ? "Pemantauan pengisian dan status persetujuan logbook peserta pada 5 sub-bagian laboratorium."
              : `Pemantauan pengisian dan status persetujuan logbook peserta formasi ${unitShortName}.`}
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
            <CalendarIcon className="w-3.5 h-3.5 text-[#0284c7]" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => {
                setSelectedDate(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Filter tanggal logbook"
              className="text-xs font-semibold bg-transparent text-slate-700 dark:text-slate-200 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => void fetchMonitoring(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 transition cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
            />
            Segarkan
          </button>
        </div>
      </div>

      {selectedDateCounts && (
        <div className="rounded-xl border border-sky-200 bg-sky-50/70 dark:bg-sky-950/30 dark:border-sky-900 px-4 py-2.5 text-xs text-slate-700 dark:text-slate-200 flex flex-wrap items-center gap-3">
          <span className="font-bold">Ringkasan {selectedDate}:</span>
          <span>Total: {selectedDateCounts.total}</span>
          <span className="text-emerald-600 font-semibold">
            Disetujui: {selectedDateCounts.approved}
          </span>
          <span className="text-[#0284c7] font-semibold">
            Menunggu: {selectedDateCounts.pending}
          </span>
          <span className="text-amber-600 font-semibold">
            Revisi: {selectedDateCounts.revisi}
          </span>
          <span className="text-rose-600 font-semibold">
            Ditolak: {selectedDateCounts.rejected}
          </span>
        </div>
      )}

      {/* TABS */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            "Semua",
            "Disetujui",
            "Menunggu",
            "Revisi",
            "Ditolak",
            "Belum Isi Logbook",
          ] as TabKey[]
        ).map((tab) => {
          const active = activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => {
                setActiveTab(tab);
                setCurrentPage(1);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                active
                  ? "bg-[#0284c7] text-white shadow-xs"
                  : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50"
              }`}
            >
              {tab === "Belum Isi Logbook" && (
                <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
              )}
              {tab} ({stats[tab]})
            </button>
          );
        })}
      </div>

      {/* FILTER BAR */}
      <div
        className={`rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs grid grid-cols-1 sm:grid-cols-2 ${
          isPengujian ? "lg:grid-cols-4" : "lg:grid-cols-3"
        } gap-3`}
      >
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Cari peserta, email, judul logbook, atau mentor..."
            className="w-full pl-9 pr-8 py-2 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {isPengujian && (
          <div className="relative">
            <FlaskConical className="w-3.5 h-3.5 text-teal-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={subBagianFilter}
              onChange={(e) => {
                setSubBagianFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full pl-8 pr-3 py-2 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]"
            >
              <option value="semua">Semua 5 Sub-Bagian</option>
              {PENGUJIAN_SUB_BAGIAN.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="flex gap-2">
          <select
            value={mentorFilter}
            onChange={(e) => {
              setMentorFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="flex-1 px-3 py-2 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]"
          >
            <option value="semua">Semua Mentor</option>
            {mentorOptions.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          {(selectedDate ||
            (isPengujian && subBagianFilter !== "semua") ||
            mentorFilter !== "semua" ||
            search) && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setSubBagianFilter("semua");
                setMentorFilter("semua");
                setSelectedDate("");
                setCurrentPage(1);
              }}
              title="Reset Filter"
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* TABLE */}
      <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs overflow-hidden">
        {activeTab === "Belum Isi Logbook" ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-4">Peserta</th>
                  <th className="py-3.5 px-4">
                    {isPengujian ? "Sub-Bagian" : "Formasi"}
                  </th>
                  <th className="py-3.5 px-4">Mentor</th>
                  <th className="py-3.5 px-4">Total Hari Terlewat</th>
                  <th className="py-3.5 px-4">Terisi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs sm:text-sm">
                {paginatedMissed.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-500">
                      <CheckCircle2 className="w-8 h-8 mx-auto mb-2 text-emerald-500 opacity-50" />
                      Semua peserta {unitShortName} telah mengisi logbook tepat
                      waktu.
                    </td>
                  </tr>
                ) : (
                  paginatedMissed.map((row) => (
                    <tr
                      key={row._id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-slate-900 dark:text-white">
                          {row.name}
                        </p>
                        <p className="text-[11px] text-slate-500">{row.email}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        {isPengujian ? (
                          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-teal-50 text-teal-700 border border-teal-200">
                            {row.subPosisi || "-"}
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-sky-50 text-[#0284c7] border border-sky-200">
                            {formatPosisiLabel(row.posisi || effectiveUnit) ||
                              unitShortName}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300">
                        {row.mentorName}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
                          {row.missedCount} hari belum isi
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {row.totalLogbooks} / {row.expectedWorkdaysCount} hari
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-4">Tanggal</th>
                  <th className="py-3.5 px-4">Peserta</th>
                  <th className="py-3.5 px-4">
                    {isPengujian ? "Sub-Bagian" : "Formasi"}
                  </th>
                  <th className="py-3.5 px-4">Kegiatan</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs sm:text-sm">
                {paginatedLogs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-500">
                      <BookOpen className="w-8 h-8 mx-auto mb-2 opacity-40" />
                      Belum ada data logbook sesuai filter.
                    </td>
                  </tr>
                ) : (
                  paginatedLogs.map((l) => (
                    <tr
                      key={l._id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <td className="py-3.5 px-4 text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {l.date}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-slate-900 dark:text-white">
                          {l.user?.name || "Peserta"}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {l.mentorName || "-"}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        {isPengujian ? (
                          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-teal-50 text-teal-700 border border-teal-200">
                            {l.subPosisi || "-"}
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-sky-50 text-[#0284c7] border border-sky-200">
                            {formatPosisiLabel(l.posisi || effectiveUnit) ||
                              unitShortName}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 max-w-[260px]">
                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                          {l.judul || "-"}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        {l.approvalStatus === "disetujui" ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3" />
                            Disetujui
                          </span>
                        ) : l.approvalStatus === "ditolak" ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                            <XCircle className="w-3 h-3" />
                            Ditolak
                          </span>
                        ) : l.approvalStatus === "revisi" ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                            <AlertTriangle className="w-3 h-3" />
                            Revisi
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-50 text-[#0284c7] border border-sky-200">
                            <Clock className="w-3 h-3" />
                            Menunggu
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {l.user?._id && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleDownloadUserPdf(
                                  l.user!._id,
                                  l.user?.name || "peserta",
                                )
                              }
                              title="Unduh PDF Logbook Peserta"
                              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 hover:bg-slate-100 cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedLogbook(l)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-[#0284c7] hover:bg-sky-700 text-white cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Detail
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        <PaginationFooter
          totalItems={activeListLength}
          currentPage={safePage}
          itemsPerPage={ITEMS_PER_PAGE}
          onPageChange={setCurrentPage}
          itemLabel={
            activeTab === "Belum Isi Logbook" ? "peserta" : "entri logbook"
          }
        />
      </div>

      {selectedLogbook && (
        <AdminLogbookModal
          logbook={selectedLogbook}
          onClose={() => setSelectedLogbook(null)}
        />
      )}
    </div>
  );
}

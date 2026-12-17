"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Award,
  BookOpen,
  Briefcase,
  Calendar,
  CalendarDays,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  Eye,
  GraduationCap,
  History,
  Lock,
  PlusCircle,
  RefreshCw,
  RotateCcw,
  ScanFace,
  Search,
  Trophy,
  TrendingUp,
  UserCheck,
  Users,
} from "lucide-react";
import MentorPenilaianAkhirModal, {
  PesertaPenilaianItem,
} from "@/components/Laporan/MentorPenilaianAkhirModal";
import {
  matchesProgramAndFormasiFilter,
  type ProgramFilter,
} from "@/components/Laporan/LaporanAkhirFilterControls";
import {
  buildFormasiOptions,
  getLogbookMentorFilterKey,
} from "@/components/logbook/LogbookFilterToolbar";
import ModernDatePickerPopover from "@/components/pendaftaran/ModernDatePickerPopover";
import PaginationFooter from "@/components/dashboard/PaginationFooter";
import { TablePageSkeleton } from "@/components/dashboard/skeletons";
import { showToast } from "@/components/ui/toastDashboard";
import {
  BULAN_OPTIONS,
  collectAvailableYears,
  getJwtUserSummary,
  matchesPeriodeFilter,
} from "@/lib/pesertaFilter";
import { isPkpaPeserta } from "@/lib/pesertaKategori";
import {
  buildPenilaianFilterSummary,
  downloadPenilaianAkhirPdf,
} from "@/lib/penilaianAkhirPdf";
import { fetchFormasi, type IFormasi } from "@/services/formasiService";

const ITEMS_PER_PAGE = 10;

type ManageRole = "mentor" | "admin" | "admin_unit" | "admin_pengujian" | "superadmin";
type FilterTab = "semua" | "belum_dinilai" | "sudah_dinilai";
type NilaiFilterMode = "all" | "perfect_100" | "sort_desc";

type SummaryStats = {
  totalPeserta: number;
  sudahDinilai: number;
  belumDinilai: number;
  rataRataNilai: number | null;
};

type Props = {
  role: ManageRole;
};

function getInitials(name = "P"): string {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "P"
  );
}

function formatDateShort(dateStr?: string | null): string {
  if (!dateStr) return "-";
  const d = new Date(dateStr.includes("T") ? dateStr : `${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function toWibYmdIso(dateStr?: string | null): string {
  if (!dateStr) return "";
  const trimmed = dateStr.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
}

function formatDateLongIndo(dateStr?: string | null): string {
  if (!dateStr) return "-";
  const d = new Date(dateStr.includes("T") ? dateStr : `${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function getPredikatBadgeStyle(predikat?: string): string {
  switch (predikat) {
    case "Sangat Baik":
      return "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800";
    case "Baik":
      return "bg-blue-50 text-[#1D64F2] border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800";
    case "Cukup":
      return "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800";
    case "Kurang":
      return "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800";
    default:
      return "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700";
  }
}

export default function KelolaPenilaianAkhirView({ role }: Props) {
  const isAdminScope =
    role === "admin" ||
    role === "admin_unit" ||
    role === "admin_pengujian" ||
    role === "superadmin";

  const [items, setItems] = useState<PesertaPenilaianItem[]>([]);
  const [formasiTitles, setFormasiTitles] = useState<string[]>([]);
  const [summary, setSummary] = useState<SummaryStats>({
    totalPeserta: 0,
    sudahDinilai: 0,
    belumDinilai: 0,
    rataRataNilai: null,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<FilterTab>("semua");
  const [mentorFilter, setMentorFilter] = useState<string>("all");
  const [formasiFilter, setFormasiFilter] = useState<string>("semua");
  const [jurusanFilter, setJurusanFilter] = useState<string>("semua");
  const [programFilter, setProgramFilter] = useState<ProgramFilter>("semua");
  const [nilaiFilter, setNilaiFilter] = useState<NilaiFilterMode>("all");
  const [yearFilter, setYearFilter] = useState<string>("");
  const [monthFilter, setMonthFilter] = useState<string>("");
  const [dateFilter, setDateFilter] = useState<string>("");
  const [includePreV2, setIncludePreV2] = useState<boolean>(false);
  const [preV2Count, setPreV2Count] = useState<number>(0);
  const [page, setPage] = useState(1);

  const [selectedPeserta, setSelectedPeserta] =
    useState<PesertaPenilaianItem | null>(null);

  const fetchData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const token = localStorage.getItem("token") ?? "";
      const [res, formasi] = await Promise.all([
        fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/penilaian-akhir/mentor/list?scope=${encodeURIComponent(role)}&includePreV2=${includePreV2 ? "1" : "0"}`,
          {
            headers: { Authorization: `Bearer ${token}` },
          },
        ),
        fetchFormasi().catch(() => [] as IFormasi[]),
      ]);

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(
          errJson?.message || "Gagal memuat daftar penilaian akhir peserta",
        );
      }

      const json = await res.json();
      setItems(Array.isArray(json?.items) ? json.items : []);
      setPreV2Count(Number(json?.preV2Count ?? 0));
      setFormasiTitles(
        Array.isArray(formasi) ? formasi.map((f) => f.title).filter(Boolean) : [],
      );
      if (json?.summary) {
        setSummary(json.summary);
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Gagal memuat data dari server";
      setError(msg);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [role, includePreV2]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    setPage(1);
  }, [
    searchQuery,
    activeFilter,
    mentorFilter,
    formasiFilter,
    jurusanFilter,
    programFilter,
    nilaiFilter,
    yearFilter,
    monthFilter,
    dateFilter,
    includePreV2,
  ]);

  const mentorOptions = useMemo(() => {
    const map = new Map<string, string>();
    let hasUnassigned = false;
    for (const i of items) {
      const key = getLogbookMentorFilterKey(i.mentorName);
      if (key === "tanpa_mentor") {
        hasUnassigned = true;
        continue;
      }
      if (!map.has(key) && i.mentorName) {
        map.set(key, i.mentorName.trim());
      }
    }
    const opts = Array.from(map.entries())
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label, "id-ID"));
    if (hasUnassigned) {
      opts.push({ value: "tanpa_mentor", label: "Belum Ditetapkan" });
    }
    return opts;
  }, [items]);

  const formasiOptions = useMemo(
    () => buildFormasiOptions(items, formasiTitles),
    [items, formasiTitles],
  );

  const jurusanOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const i of items) {
      const j = i.jurusan?.trim();
      if (!j || j === "-") continue;
      const key = j.toLowerCase();
      if (!map.has(key)) map.set(key, j);
    }
    return Array.from(map.entries())
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label, "id-ID"));
  }, [items]);

  const availableYears = useMemo(() => {
    const years = new Set<string>(
      collectAvailableYears(items).map((y) => String(y)),
    );
    for (const i of items) {
      const penIso = toWibYmdIso(i.penilaianAkhir?.tanggalPenilaian);
      if (penIso) years.add(penIso.slice(0, 4));
    }
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [items]);

  const highlightedDates = useMemo(() => {
    const dates = new Set<string>();
    for (const i of items) {
      const penIso = toWibYmdIso(i.penilaianAkhir?.tanggalPenilaian);
      const startIso = toWibYmdIso(i.tanggalMulaiMagang);
      const endIso = toWibYmdIso(i.tanggalSelesaiMagang);
      if (penIso) dates.add(penIso);
      if (startIso) dates.add(startIso);
      if (endIso) dates.add(endIso);
    }
    return Array.from(dates);
  }, [items]);

  const hasAttributeFilters =
    (isAdminScope && mentorFilter !== "all") ||
    formasiFilter !== "semua" ||
    jurusanFilter !== "semua" ||
    programFilter !== "semua" ||
    nilaiFilter === "perfect_100" ||
    Boolean(yearFilter) ||
    Boolean(monthFilter) ||
    Boolean(dateFilter);

  const scopedItems = useMemo(() => {
    const list = items.filter((i) => {
      if (isAdminScope && mentorFilter !== "all") {
        if (getLogbookMentorFilterKey(i.mentorName) !== mentorFilter) {
          return false;
        }
      }

      if (!matchesProgramAndFormasiFilter(i, formasiFilter, programFilter)) {
        return false;
      }

      if (jurusanFilter !== "semua") {
        const jKey = (i.jurusan || "").trim().toLowerCase();
        if (jKey !== jurusanFilter) return false;
      }

      const penIso = toWibYmdIso(i.penilaianAkhir?.tanggalPenilaian);
      const startIso = toWibYmdIso(i.tanggalMulaiMagang);
      const endIso = toWibYmdIso(i.tanggalSelesaiMagang);

      if (dateFilter) {
        const matchedExactDate =
          penIso === dateFilter ||
          startIso === dateFilter ||
          endIso === dateFilter;
        if (!matchedExactDate) return false;
      } else if (yearFilter || monthFilter) {
        const matchesPenYm =
          Boolean(penIso) &&
          (!yearFilter || penIso.slice(0, 4) === yearFilter) &&
          (!monthFilter || penIso.slice(5, 7) === monthFilter);

        const matchesMagangPeriode = matchesPeriodeFilter(
          i,
          monthFilter ? Number(monthFilter) : "semua",
          yearFilter ? Number(yearFilter) : "semua",
        );

        if (!matchesPenYm && !matchesMagangPeriode) return false;
      }

      if (nilaiFilter === "perfect_100") {
        const avg = Number(i.penilaianAkhir?.nilaiRataRata);
        if (!i.penilaianAkhir || Number.isNaN(avg) || avg < 100) {
          return false;
        }
      }

      return true;
    });

    if (nilaiFilter === "sort_desc") {
      return [...list].sort((a, b) => {
        const scoreA = a.penilaianAkhir
          ? Number(a.penilaianAkhir.nilaiRataRata ?? -1)
          : -1;
        const scoreB = b.penilaianAkhir
          ? Number(b.penilaianAkhir.nilaiRataRata ?? -1)
          : -1;
        return scoreB - scoreA;
      });
    }

    return list;
  }, [
    items,
    isAdminScope,
    mentorFilter,
    formasiFilter,
    jurusanFilter,
    programFilter,
    nilaiFilter,
    yearFilter,
    monthFilter,
    dateFilter,
    includePreV2,
  ]);

  const scopedSummary = useMemo(() => {
    if (!hasAttributeFilters) return summary;
    const dinilai = scopedItems.filter((i) => Boolean(i.penilaianAkhir));
    const avg =
      dinilai.length > 0
        ? Number(
            (
              dinilai.reduce(
                (acc, i) => acc + (Number(i.penilaianAkhir?.nilaiRataRata) || 0),
                0,
              ) / dinilai.length
            ).toFixed(2),
          )
        : null;
    return {
      totalPeserta: scopedItems.length,
      sudahDinilai: dinilai.length,
      belumDinilai: scopedItems.length - dinilai.length,
      rataRataNilai: avg,
    };
  }, [scopedItems, summary, hasAttributeFilters]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedItems.filter((item) => {
      if (activeFilter === "belum_dinilai" && item.penilaianAkhir) return false;
      if (activeFilter === "sudah_dinilai" && !item.penilaianAkhir) return false;

      if (q) {
        const haystack =
          `${item.nama} ${item.email} ${item.posisi} ${item.jurusan || ""} ${item.asal?.nama || ""} ${item.mentorName || ""}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [scopedItems, activeFilter, searchQuery]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredItems.length / ITEMS_PER_PAGE),
  );
  const safePage = Math.min(page, totalPages);
  const paginatedItems = useMemo(() => {
    const start = (safePage - 1) * ITEMS_PER_PAGE;
    return filteredItems.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredItems, safePage]);

  const mentorRatingStats = useMemo(() => {
    if (isAdminScope) {
      return {
        lockedTooEarly: [] as PesertaPenilaianItem[],
        readyToRate: [] as PesertaPenilaianItem[],
        earliestOpenIso: null as string | null,
        earliestDays: 0,
      };
    }
    const lockedTooEarly = items.filter(
      (i) => !i.penilaianAkhir && i.ratingSchedule?.reason === "too_early",
    );
    const readyToRate = items.filter(
      (i) =>
        !i.penilaianAkhir &&
        Boolean(i.userId) &&
        (!i.ratingSchedule || i.ratingSchedule.canRate),
    );
    const sortedByOpen = [...lockedTooEarly]
      .filter((i) => Boolean(i.ratingSchedule?.openDateIso))
      .sort((a, b) =>
        (a.ratingSchedule?.openDateIso || "").localeCompare(
          b.ratingSchedule?.openDateIso || "",
        ),
      );
    const earliest = sortedByOpen[0]?.ratingSchedule;
    return {
      lockedTooEarly,
      readyToRate,
      earliestOpenIso: earliest?.openDateIso || null,
      earliestDays: earliest?.daysUntilOpen ?? 0,
    };
  }, [items, isAdminScope]);

  const handleExportPdf = async () => {
    if (filteredItems.length === 0) {
      showToast.error("Tidak ada data untuk diunduh");
      return;
    }

    try {
      setExporting(true);
      const user = getJwtUserSummary();
      const filterSummary = buildPenilaianFilterSummary({
        activeFilter,
        mentorFilter,
        mentorOptions,
        formasiFilter,
        formasiOptions,
        jurusanFilter,
        jurusanOptions,
        programFilter,
        nilaiFilter,
        yearFilter,
        monthFilter,
        dateFilter,
        searchQuery,
      });

      const dateStamp = new Date().toLocaleDateString("en-CA", {
        timeZone: "Asia/Jakarta",
      });
      await downloadPenilaianAkhirPdf(filteredItems, {
        role,
        printedByName: user.name,
        printedByDetail: user.email,
        filterSummary,
        summary: scopedSummary,
        fileName: `Laporan-Penilaian-Akhir-Magang-${role}-${dateStamp}.pdf`,
      });
      showToast.success("Laporan Penilaian Akhir (PDF) berhasil diunduh");
    } catch (err) {
      console.error("Gagal unduh PDF penilaian:", err);
      showToast.error("Gagal membuat file PDF penilaian akhir");
    } finally {
      setExporting(false);
    }
  };

  if (loading) {
    return (
      <TablePageSkeleton
        title="Penilaian Akhir Magang"
        subtitle={
          isAdminScope
            ? "Memuat status & nilai akhir seluruh peserta magang..."
            : "Memuat daftar peserta bimbingan..."
        }
        columnsCount={6}
        rowsCount={6}
      />
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 p-8 text-center space-y-3">
        <AlertCircle className="w-9 h-9 text-rose-500 mx-auto" />
        <p className="text-sm font-bold text-rose-800 dark:text-rose-200">
          {error}
        </p>
        <button
          type="button"
          onClick={() => fetchData()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Coba Lagi</span>
        </button>
      </div>
    );
  }

  const filterTabs: Array<{ id: FilterTab; label: string; count: number }> = [
    { id: "semua", label: "Semua", count: scopedSummary.totalPeserta },
    {
      id: "belum_dinilai",
      label: "Belum Dinilai",
      count: scopedSummary.belumDinilai,
    },
    {
      id: "sudah_dinilai",
      label: "Sudah Dinilai",
      count: scopedSummary.sudahDinilai,
    },
  ];

  const persentaseDinilai =
    scopedSummary.totalPeserta > 0
      ? Math.round(
          (scopedSummary.sudahDinilai / scopedSummary.totalPeserta) * 100,
        )
      : 0;

  return (
    <div className="space-y-6">
      {/* ================= HEADER ================= */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Penilaian Akhir Magang
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isAdminScope
              ? "Pantau peserta yang sudah maupun belum dinilai oleh Mentor serta lihat rincian nilai akhir peserta magang."
              : "Isi dan kelola nilai kedisiplinan, sikap kerja, kemampuan, kesan, dan saran peserta bimbingan Anda."}
          </p>
        </div>

        <div className="flex flex-nowrap items-center gap-2 shrink-0 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => fetchData()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap transition"
          >
            <RefreshCw className="w-3.5 h-3.5 shrink-0" />
            <span>Refresh</span>
          </button>

          {isAdminScope && (
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={exporting || filteredItems.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-transparent text-xs font-semibold bg-[#0284c7] hover:bg-sky-700 disabled:opacity-50 text-white whitespace-nowrap shadow-2xs transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>{exporting ? "Menyiapkan PDF..." : "Unduh PDF"}</span>
            </button>
          )}
        </div>
      </div>

      {/* ================= BANNER JADWAL PENGISIAN H-3 (KHUSUS MENTOR) ================= */}
      {!isAdminScope && mentorRatingStats.lockedTooEarly.length > 0 && (
        <div className="rounded-2xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/90 dark:bg-amber-950/40 p-4 sm:p-5 flex items-start gap-3.5 shadow-2xs">
          <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5" />
          </div>
          <div className="space-y-1 min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-amber-950 dark:text-amber-100">
              {mentorRatingStats.readyToRate.length === 0
                ? "Belum Waktunya Pengisian Penilaian Akhir"
                : "Sebagian Peserta Belum Memasuki Jadwal Pengisian Nilai"}
            </h2>
            <p className="text-xs sm:text-sm text-amber-900/90 dark:text-amber-200/90 leading-relaxed">
              {mentorRatingStats.readyToRate.length === 0 ? (
                <>
                  Pengisian Penilaian Akhir Magang hanya dibuka mulai{" "}
                  <b>H-3 sebelum tanggal selesai magang</b>. Saat ini terdapat{" "}
                  <b>{mentorRatingStats.lockedTooEarly.length} peserta</b> yang
                  belum memasuki masa penilaian
                  {mentorRatingStats.earliestOpenIso
                    ? ` (pengisian terdekat dibuka mulai ${formatDateLongIndo(
                        mentorRatingStats.earliestOpenIso,
                      )}${
                        mentorRatingStats.earliestDays > 0
                          ? ` • ${mentorRatingStats.earliestDays} hari lagi`
                          : ""
                      })`
                    : ""}
                  .
                </>
              ) : (
                <>
                  <b>{mentorRatingStats.readyToRate.length} peserta</b> sudah
                  memasuki H-3 selesai magang dan siap dinilai, sedangkan{" "}
                  <b>{mentorRatingStats.lockedTooEarly.length} peserta</b>{" "}
                  lainnya belum waktunya pengisian
                  {mentorRatingStats.earliestOpenIso
                    ? ` (terdekat dibuka mulai ${formatDateLongIndo(
                        mentorRatingStats.earliestOpenIso,
                      )})`
                    : ""}
                  .
                </>
              )}
            </p>
          </div>
        </div>
      )}

      {/* ================= STATISTIC CARDS ================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-sky-500/30 bg-linear-to-br from-[#0284c7] via-sky-600 to-blue-700 dark:from-[#0369a1] dark:to-blue-800 p-5 text-white shadow-xs">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-sky-100">
                Progress Penilaian
              </p>
              <div className="flex items-baseline gap-1.5 mt-1.5">
                <span className="text-3xl font-extrabold">
                  {scopedSummary.sudahDinilai}
                </span>
                <span className="text-xs text-sky-100">
                  / {scopedSummary.totalPeserta} peserta
                </span>
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
              <Award className="w-5 h-5 text-white" />
            </div>
          </div>
          <p className="mt-3 pt-2.5 border-t border-white/20 text-xs text-sky-100/90">
            {persentaseDinilai}% peserta {isAdminScope ? "magang" : "bimbingan"}{" "}
            sudah dinilai
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 shadow-2xs">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Belum Dinilai
              </p>
              <p className="text-3xl font-extrabold text-amber-600 dark:text-amber-400 mt-1.5">
                {scopedSummary.belumDinilai}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <p className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
            Menunggu pengisian nilai akhir
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 shadow-2xs">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Sudah Dinilai
              </p>
              <p className="text-3xl font-extrabold text-emerald-700 dark:text-emerald-300 mt-1.5">
                {scopedSummary.sudahDinilai}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
          <p className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
            Nilai &amp; PDF peserta telah tersedia
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 shadow-2xs">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Rata-Rata Nilai
              </p>
              <p className="text-3xl font-extrabold text-slate-900 dark:text-white mt-1.5 tabular-nums">
                {scopedSummary.rataRataNilai !== null
                  ? scopedSummary.rataRataNilai
                  : "-"}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400 flex items-center justify-center shrink-0">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <p className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
            Dari seluruh peserta yang telah dinilai
          </p>
        </div>
      </div>

      {/* ================= FILTER & SEARCH ================= */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 p-3.5 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {filterTabs.map((tab) => {
              const active = activeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveFilter(tab.id)}
                  className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                    active
                      ? "bg-[#0284c7] text-white border-[#0284c7] shadow-2xs"
                      : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                isAdminScope
                  ? "Cari nama, mentor, posisi, jurusan..."
                  : "Cari nama, posisi, jurusan, kampus..."
              }
              className="w-full h-9 pl-10 pr-8 py-1.5 rounded-xl text-xs sm:text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0284c7]/40 focus:border-[#0284c7] transition"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {/* Row 2: Filter Formasi, Jurusan, Mentor, PKPA/Reguler, Nilai Tertinggi (100%) */}
        <div className="pt-2.5 border-t border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {/* Filter Formasi */}
            <div className="h-9 inline-flex items-center gap-1.5 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <Briefcase className="w-3.5 h-3.5 text-[#0284c7] shrink-0" />
              <select
                value={formasiFilter}
                onChange={(e) => setFormasiFilter(e.target.value)}
                aria-label="Filter Formasi"
                className="bg-transparent pr-1 focus:outline-none cursor-pointer max-w-[180px] truncate"
              >
                <option value="semua" className="dark:bg-slate-900">
                  Semua Formasi
                </option>
                {formasiOptions.map((f) => (
                  <option
                    key={f.value}
                    value={f.value}
                    className="dark:bg-slate-900"
                  >
                    {f.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Filter Jurusan */}
            <div className="h-9 inline-flex items-center gap-1.5 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <BookOpen className="w-3.5 h-3.5 text-[#0284c7] shrink-0" />
              <select
                value={jurusanFilter}
                onChange={(e) => setJurusanFilter(e.target.value)}
                aria-label="Filter Jurusan"
                className="bg-transparent pr-1 focus:outline-none cursor-pointer max-w-[180px] truncate"
              >
                <option value="semua" className="dark:bg-slate-900">
                  Semua Jurusan
                </option>
                {jurusanOptions.map((j) => (
                  <option
                    key={j.value}
                    value={j.value}
                    className="dark:bg-slate-900"
                  >
                    {j.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Filter Mentor (Khusus Admin & Superadmin) */}
            {isAdminScope && (
              <div className="h-9 inline-flex items-center gap-1.5 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <UserCheck className="w-3.5 h-3.5 text-[#0284c7] shrink-0" />
                <select
                  value={mentorFilter}
                  onChange={(e) => setMentorFilter(e.target.value)}
                  aria-label="Filter Mentor Pembimbing"
                  className="bg-transparent pr-1 focus:outline-none cursor-pointer max-w-[170px] truncate"
                >
                  <option value="all" className="dark:bg-slate-900">
                    Semua Mentor
                  </option>
                  {mentorOptions.map((m) => (
                    <option
                      key={m.value}
                      value={m.value}
                      className="dark:bg-slate-900"
                    >
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Filter PKPA / Reguler */}
            <div className="h-9 inline-flex items-center gap-1.5 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <GraduationCap className="w-3.5 h-3.5 text-[#0284c7] shrink-0" />
              <select
                value={programFilter}
                onChange={(e) =>
                  setProgramFilter(e.target.value as ProgramFilter)
                }
                aria-label="Filter Program PKPA atau Reguler"
                className="bg-transparent pr-1 focus:outline-none cursor-pointer"
              >
                <option value="semua" className="dark:bg-slate-900">
                  Semua Program (PKPA/Reguler)
                </option>
                <option value="pkpa" className="dark:bg-slate-900">
                  Khusus PKPA
                </option>
                <option value="reguler" className="dark:bg-slate-900">
                  Magang Reguler
                </option>
              </select>
            </div>

            {/* Filter Nilai Tertinggi (100%) & Urut Nilai */}
            <div
              className={`h-9 inline-flex items-center gap-1.5 px-3 rounded-xl border text-xs font-semibold transition ${
                nilaiFilter !== "all"
                  ? "bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200"
                  : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
              }`}
            >
              <Trophy className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <select
                value={nilaiFilter}
                onChange={(e) =>
                  setNilaiFilter(e.target.value as NilaiFilterMode)
                }
                aria-label="Filter atau urutkan nilai"
                className="bg-transparent pr-1 focus:outline-none cursor-pointer"
              >
                <option value="all" className="dark:bg-slate-900">
                  Semua Nilai (Terbaru)
                </option>
                <option value="perfect_100" className="dark:bg-slate-900">
                  Nilai Tertinggi (100%)
                </option>
                <option value="sort_desc" className="dark:bg-slate-900">
                  Urutkan: Nilai Tertinggi
                </option>
              </select>
            </div>

            {/* Per Tahun */}
            <div className="h-9 inline-flex items-center gap-1.5 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <Calendar className="w-3.5 h-3.5 text-[#0284c7] shrink-0" />
              <select
                aria-label="Filter penilaian per tahun"
                value={yearFilter}
                onChange={(e) => {
                  const nextYear = e.target.value;
                  setYearFilter(nextYear);
                  if (dateFilter && nextYear && dateFilter.slice(0, 4) !== nextYear) {
                    setDateFilter("");
                  }
                }}
                className="bg-transparent pr-1 focus:outline-none cursor-pointer"
              >
                <option value="" className="dark:bg-slate-900">
                  Semua Tahun
                </option>
                {availableYears.map((yr) => (
                  <option key={yr} value={yr} className="dark:bg-slate-900">
                    Tahun {yr}
                  </option>
                ))}
              </select>
            </div>

            {/* Per Bulan */}
            <div className="h-9 inline-flex items-center gap-1.5 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <CalendarDays className="w-3.5 h-3.5 text-[#0284c7] shrink-0" />
              <select
                aria-label="Filter penilaian per bulan"
                value={monthFilter}
                onChange={(e) => {
                  const nextMonth = e.target.value;
                  setMonthFilter(nextMonth);
                  if (dateFilter && nextMonth && dateFilter.slice(5, 7) !== nextMonth) {
                    setDateFilter("");
                  }
                }}
                className="bg-transparent pr-1 focus:outline-none cursor-pointer"
              >
                <option value="" className="dark:bg-slate-900">
                  Semua Bulan
                </option>
                {BULAN_OPTIONS.map((m) => {
                  const val = String(m.value).padStart(2, "0");
                  return (
                    <option key={val} value={val} className="dark:bg-slate-900">
                      {m.label}
                    </option>
                  );
                })}
              </select>
            </div>

            {/* Per Tanggal (Kalender Popover) */}
            <ModernDatePickerPopover
              value={dateFilter}
              defaultYear={yearFilter}
              defaultMonth={monthFilter}
              highlightedDates={highlightedDates}
              placeholder="Pilih Tanggal"
              ariaLabel="Filter penilaian per tanggal"
              onChange={(nextDate) => {
                setDateFilter(nextDate);
                if (nextDate) {
                  setYearFilter(nextDate.slice(0, 4));
                  setMonthFilter(nextDate.slice(5, 7));
                }
              }}
            />

            {(preV2Count > 0 || includePreV2) && (
              <button
                type="button"
                onClick={() => setIncludePreV2((prev) => !prev)}
                aria-pressed={includePreV2}
                title="Tampilkan atau sembunyikan peserta yang sudah selesai magang sebelum rilis Sitanjak v2"
                className={`h-9 inline-flex items-center gap-1.5 px-3 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                  includePreV2
                    ? "bg-violet-50 dark:bg-violet-950/50 border-violet-300 dark:border-violet-700 text-violet-700 dark:text-violet-300"
                    : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                <History className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {includePreV2
                    ? `Pra-v2 Ditampilkan (${preV2Count})`
                    : `Tampilkan Pra-v2 (${preV2Count})`}
                </span>
              </button>
            )}
          </div>

          {(activeFilter !== "semua" ||
            searchQuery.trim() !== "" ||
            mentorFilter !== "all" ||
            formasiFilter !== "semua" ||
            jurusanFilter !== "semua" ||
            programFilter !== "semua" ||
            nilaiFilter !== "all" ||
            Boolean(yearFilter) ||
            Boolean(monthFilter) ||
            Boolean(dateFilter) ||
            includePreV2) && (
            <button
              type="button"
              onClick={() => {
                setActiveFilter("semua");
                setSearchQuery("");
                setMentorFilter("all");
                setFormasiFilter("semua");
                setJurusanFilter("semua");
                setProgramFilter("semua");
                setNilaiFilter("all");
                setYearFilter("");
                setMonthFilter("");
                setDateFilter("");
                setIncludePreV2(false);
              }}
              className="h-9 inline-flex items-center gap-1.5 px-3 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer ml-auto"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#0284c7]" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* ================= TABLE ================= */}
      {filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 py-14 px-4 text-center space-y-2">
          <Users className="w-9 h-9 text-slate-400 mx-auto" />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
            {items.length === 0
              ? "Belum ada data peserta"
              : "Data tidak ditemukan"}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {items.length === 0
              ? isAdminScope
                ? "Peserta magang yang disetujui akan tampil di sini."
                : "Peserta bimbingan akan tampil di sini setelah ditugaskan kepada Anda."
              : "Coba ubah filter status, mentor, atau kata kunci pencarian."}
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-3.5 px-3.5 text-center w-12">No</th>
                  <th className="py-3.5 px-3.5 text-left">Peserta</th>
                  <th className="py-3.5 px-3.5 text-left">
                    {isAdminScope ? "Unit Kerja & Mentor" : "Unit Kerja"}
                  </th>
                  <th className="py-3.5 px-3.5 text-left whitespace-nowrap">
                    Periode Magang
                  </th>
                  <th className="py-3.5 px-3.5 text-center whitespace-nowrap">
                    Ref. Absensi
                  </th>
                  <th className="py-3.5 px-3.5 text-center whitespace-nowrap">
                    Nilai Rata-Rata
                  </th>
                  <th className="py-3.5 px-3.5 text-center whitespace-nowrap">
                    Aksi
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {paginatedItems.map((p, i) => {
                  const rowNumber = (safePage - 1) * ITEMS_PER_PAGE + i + 1;
                  const pen = p.penilaianAkhir;
                  const canRate = Boolean(p.userId);
                  const isScheduleOpen =
                    !p.ratingSchedule || p.ratingSchedule.canRate;
                  const canOpenModal = isAdminScope
                    ? Boolean(pen)
                    : canRate && (Boolean(pen) || isScheduleOpen);

                  return (
                    <tr
                      key={p.userId || `${p.email}-${i}`}
                      onClick={() => canOpenModal && setSelectedPeserta(p)}
                      className={`transition ${
                        canOpenModal
                          ? "hover:bg-sky-50/50 dark:hover:bg-sky-950/20 cursor-pointer"
                          : "opacity-85"
                      }`}
                    >
                      <td className="py-3.5 px-3.5 text-center font-medium text-slate-500 dark:text-slate-400">
                        {rowNumber}
                      </td>

                      <td className="py-3.5 px-3.5 text-left">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-sky-100 text-[#0284c7] dark:bg-sky-950 dark:text-sky-300 flex items-center justify-center text-xs font-bold shrink-0">
                            {getInitials(p.nama)}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <p className="font-semibold text-slate-900 dark:text-white truncate max-w-[200px]">
                                {p.nama}
                              </p>
                              {isPkpaPeserta(p) && (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-violet-50 text-violet-700 border border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800 shrink-0">
                                  PKPA
                                </span>
                              )}
                              {p.isPreV2 && (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700 shrink-0">
                                  Pra-v2
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[230px]">
                              {p.asal?.nama || p.email}
                            </p>
                            {p.jurusan && p.jurusan !== "-" && (
                              <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate max-w-[230px]">
                                {p.jurusan}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-3.5 text-left">
                        <p className="font-medium text-slate-800 dark:text-slate-200 truncate max-w-[210px]">
                          {p.posisi}
                        </p>
                        {isAdminScope && (
                          <p className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 truncate max-w-[210px]">
                            <UserCheck className="w-3 h-3 text-[#0284c7] shrink-0" />
                            <span className="truncate">
                              {p.mentorName && p.mentorName !== "-"
                                ? p.mentorName
                                : "Belum ada mentor"}
                            </span>
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 px-3.5 text-left text-xs whitespace-nowrap">
                        {p.tanggalMulaiMagang || p.tanggalSelesaiMagang ? (
                          <div className="inline-flex items-start gap-1.5 font-medium text-slate-700 dark:text-slate-200 leading-snug">
                            <Calendar className="w-3.5 h-3.5 text-[#0284c7] shrink-0 mt-0.5" />
                            <div>
                              <p>{formatDateShort(p.tanggalMulaiMagang)} –</p>
                              <p>{formatDateShort(p.tanggalSelesaiMagang)}</p>
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>

                      <td className="py-3.5 px-3.5 text-center whitespace-nowrap">
                        {p.absensiRef &&
                        ((p.absensiRef.totalHariKerja ?? 0) > 0 ||
                          p.absensiRef.totalHari > 0) ? (
                          <div className="inline-flex flex-col items-center">
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                              <ScanFace className="w-3.5 h-3.5 text-emerald-600" />
                              {p.absensiRef.averageScore ?? 0}%
                            </span>
                            <span className="text-[11px] text-slate-500">
                              {p.absensiRef.totalHari}/
                              {p.absensiRef.totalHariKerja ??
                                p.absensiRef.totalHari}{" "}
                              hari (s/d H-3)
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">-</span>
                        )}
                      </td>

                      <td className="py-3.5 px-3.5 text-center whitespace-nowrap">
                        {pen ? (
                          <div className="inline-flex flex-col items-center gap-1">
                            <span className="text-sm font-extrabold text-slate-900 dark:text-white tabular-nums">
                              {pen.nilaiRataRata}
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${getPredikatBadgeStyle(
                                pen.keteranganRataRata,
                              )}`}
                            >
                              {pen.keteranganRataRata}
                            </span>
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800">
                            <Clock className="w-3 h-3 shrink-0" />
                            Belum Dinilai
                          </span>
                        )}
                      </td>

                      <td
                        className="py-3.5 px-3.5 text-center whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {isAdminScope ? (
                          pen ? (
                            <button
                              type="button"
                              onClick={() => setSelectedPeserta(p)}
                              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-sky-50 text-[#0284c7] border border-sky-200 hover:bg-[#0284c7] hover:text-white dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800 transition"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Lihat Nilai</span>
                            </button>
                          ) : (
                            <span className="inline-flex items-center px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                              Menunggu Mentor
                            </span>
                          )
                        ) : canRate ? (
                          pen || isScheduleOpen ? (
                            <button
                              type="button"
                              onClick={() => setSelectedPeserta(p)}
                              className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                                pen
                                  ? "bg-sky-50 text-[#0284c7] border border-sky-200 hover:bg-[#0284c7] hover:text-white dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800"
                                  : "bg-[#0284c7] hover:bg-sky-700 text-white shadow-2xs"
                              }`}
                            >
                              {pen ? (
                                <>
                                  <Edit3 className="w-3.5 h-3.5" />
                                  <span>Edit Nilai</span>
                                </>
                              ) : (
                                <>
                                  <PlusCircle className="w-3.5 h-3.5" />
                                  <span>Isi Nilai</span>
                                </>
                              )}
                            </button>
                          ) : (
                            <span
                              title={
                                p.ratingSchedule?.openDateIso
                                  ? `Penilaian dibuka mulai H-3 (${formatDateLongIndo(p.ratingSchedule.openDateIso)})`
                                  : "Belum waktunya pengisian penilaian"
                              }
                              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/70"
                            >
                              <Lock className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {p.ratingSchedule?.reason === "inactive"
                                  ? "Tidak Magang"
                                  : p.ratingSchedule?.openDateIso
                                    ? `Dibuka ${formatDateShort(p.ratingSchedule.openDateIso)}`
                                    : "Belum Waktunya"}
                              </span>
                            </span>
                          )
                        ) : (
                          <span className="inline-flex items-center px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-400">
                            Akun Belum Aktif
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <PaginationFooter
            currentPage={safePage}
            totalItems={filteredItems.length}
            itemsPerPage={ITEMS_PER_PAGE}
            itemLabel="peserta"
            onPageChange={setPage}
          />
        </div>
      )}

      {/* ================= MODAL INPUT / EDIT / LIHAT PENILAIAN ================= */}
      {selectedPeserta && (
        <MentorPenilaianAkhirModal
          peserta={selectedPeserta}
          readOnly={isAdminScope}
          onClose={() => setSelectedPeserta(null)}
          onSaved={() => fetchData(true)}
        />
      )}
    </div>
  );
}

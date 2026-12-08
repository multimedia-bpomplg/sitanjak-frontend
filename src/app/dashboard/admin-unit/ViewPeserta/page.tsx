"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Award,
  Building2,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileCheck2,
  FileSpreadsheet,
  FlaskConical,
  RefreshCw,
  RotateCcw,
  Search,
  Users,
  X,
} from "lucide-react";
import AdminPesertaModal, {
  PesertaDisetujuiItem,
} from "@/components/admin/AdminPesertaModal";
import PaginationFooter from "@/components/dashboard/PaginationFooter";
import { TablePageSkeleton } from "@/components/dashboard/skeletons";
import { showToast } from "@/components/ui/toastDashboard";
import {
  formatAdminUnitRoleName,
  formatAdminUnitShortName,
  isFungsiPengujianUnit,
} from "@/lib/adminUnitHelper";
import { parseJwtPayload } from "@/lib/authSession";
import {
  buildPesertaFilterSummary,
  BULAN_OPTIONS,
  collectAvailableYears,
  FilterBulan,
  FilterTahun,
  getJwtUserSummary,
  getMentorFilterKey,
  matchesPeriodeFilter,
} from "@/lib/pesertaFilter";
import { isPkpaPeserta } from "@/lib/pesertaKategori";
import { downloadPesertaExcelMatrix } from "@/lib/pesertaExcel";
import { downloadPesertaLengkapPdf } from "@/lib/pesertaPdf";
import { formatPosisiLabel } from "@/services/formasiService";

type SuratSelesaiItem = {
  email: string;
  file?: string;
  tanggalKirim?: string;
};

type FilterTab =
  | "Semua"
  | "Sedang Magang"
  | "Akan Selesai (H-10)"
  | "Belum Waktu Magang"
  | "Selesai"
  | "Tanpa Mentor";

const PENGUJIAN_SUB_BAGIAN = [
  "Mikrobiologi",
  "Pangan dan Air",
  "Obat Tradisional dan Suplemen Kesehatan",
  "Kosmetika",
  "Obat",
] as const;

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "";
const ITEMS_PER_PAGE = 10;

function getTodayWibIso(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
}

function toWibIsoDate(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
}

function diffCalendarDaysIso(targetIso: string, baseIso: string): number | null {
  const [ty, tm, td] = targetIso.split("-").map(Number);
  const [by, bm, bd] = baseIso.split("-").map(Number);
  if (!ty || !tm || !td || !by || !bm || !bd) return null;
  const targetUtc = Date.UTC(ty, tm - 1, td);
  const baseUtc = Date.UTC(by, bm - 1, bd);
  return Math.round((targetUtc - baseUtc) / (1000 * 60 * 60 * 24));
}

function getEffectiveStatusMagang(p: PesertaDisetujuiItem): string {
  if (p.statusMagang === "Selesai Magang") return "Selesai";
  if (p.statusMagang === "Tidak Magang") return "Tidak Magang";
  const startIso = toWibIsoDate(p.tanggalMulaiMagang);
  const endIso = toWibIsoDate(p.tanggalSelesaiMagang);
  if (startIso && endIso) {
    const todayIso = getTodayWibIso();
    if (todayIso < startIso) return "Belum Waktu Magang";
    if (todayIso <= endIso) return "Sedang Magang";
    return "Selesai";
  }
  return p.statusMagang || "Menunggu";
}

function getSisaHariAkanSelesai(p: PesertaDisetujuiItem): number | null {
  if (getEffectiveStatusMagang(p) !== "Sedang Magang") return null;
  const endIso = toWibIsoDate(p.tanggalSelesaiMagang);
  if (!endIso) return null;
  const sisaHari = diffCalendarDaysIso(endIso, getTodayWibIso());
  if (sisaHari === null || sisaHari < 0 || sisaHari > 10) return null;
  return sisaHari;
}

function getStatusBadgeClass(status: string) {
  switch (status) {
    case "Sedang Magang":
      return "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800";
    case "Belum Waktu Magang":
      return "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800";
    case "Selesai":
      return "bg-sky-50 text-[#0284c7] border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800";
    default:
      return "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700";
  }
}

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

export default function AdminUnitViewPesertaPage() {
  const router = useRouter();

  const [unitFormasi, setUnitFormasi] = useState<string>("");
  const [data, setData] = useState<PesertaDisetujuiItem[]>([]);
  const [suratSelesaiMap, setSuratSelesaiMap] = useState<
    Record<string, SuratSelesaiItem>
  >({});
  const [sertifikatMap, setSertifikatMap] = useState<
    Record<string, SuratSelesaiItem>
  >({});

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);

  const [search, setSearch] = useState("");
  const [filterTab, setFilterTab] = useState<FilterTab>("Semua");
  const [filterSubBagian, setFilterSubBagian] = useState("semua");
  const [filterMentor, setFilterMentor] = useState("semua");
  const [filterBulan, setFilterBulan] = useState<FilterBulan>("semua");
  const [filterTahun, setFilterTahun] = useState<FilterTahun>("semua");
  const [currentPage, setCurrentPage] = useState(1);

  const [selectedPeserta, setSelectedPeserta] =
    useState<PesertaDisetujuiItem | null>(null);
  const [subBagianTarget, setSubBagianTarget] =
    useState<PesertaDisetujuiItem | null>(null);
  const [selectedSubBagian, setSelectedSubBagian] = useState<string>("");
  const [savingSubBagian, setSavingSubBagian] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("token") || "";
    const payload = parseJwtPayload(token);
    if (typeof payload?.unitFormasi === "string" && payload.unitFormasi.trim()) {
      setUnitFormasi(payload.unitFormasi.trim());
    }
  }, []);

  const effectiveUnit = unitFormasi || data[0]?.posisi || "";
  const isPengujian = isFungsiPengujianUnit(effectiveUnit);
  const unitShortName = formatAdminUnitShortName(effectiveUnit);
  const unitRoleLabel = formatAdminUnitRoleName(effectiveUnit);

  const openSubBagianModal = (item: PesertaDisetujuiItem) => {
    setSubBagianTarget(item);
    setSelectedSubBagian(item.subPosisi || "");
  };

  const handleSaveSubBagian = async () => {
    if (!subBagianTarget || !isPengujian) return;
    if (!selectedSubBagian) {
      showToast.error("Pilih sub-bagian pengujian terlebih dahulu");
      return;
    }

    const toastId = showToast.loading("Menyimpan penempatan sub-bagian...");
    try {
      setSavingSubBagian(true);
      const token = localStorage.getItem("token");
      const res = await fetch(
        `${API_BASE}/admin-unit/pendaftaran/${subBagianTarget.pendaftaranId}/sub-posisi`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            email: subBagianTarget.email,
            subPosisi: selectedSubBagian,
          }),
        },
      );

      const json = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(json?.message || "Gagal menentukan sub-bagian");
      }

      setData((prev) =>
        prev.map((p) =>
          p.pendaftaranId === subBagianTarget.pendaftaranId &&
          p.email.trim().toLowerCase() ===
            subBagianTarget.email.trim().toLowerCase()
            ? { ...p, subPosisi: selectedSubBagian }
            : p,
        ),
      );
      showToast.updateSuccess(
        toastId,
        json?.message || "Sub-bagian peserta berhasil ditetapkan",
      );
      setSubBagianTarget(null);
    } catch (err) {
      showToast.updateError(
        toastId,
        err instanceof Error ? err.message : "Gagal menentukan sub-bagian",
      );
    } finally {
      setSavingSubBagian(false);
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sub = params.get("subPosisi");
    const tab = params.get("tab");
    const mentor = params.get("mentor");
    if (sub) setFilterSubBagian(sub);
    if (mentor) setFilterMentor(mentor);
    if (
      tab &&
      [
        "Semua",
        "Sedang Magang",
        "Akan Selesai (H-10)",
        "Belum Waktu Magang",
        "Selesai",
        "Tanpa Mentor",
      ].includes(tab)
    ) {
      setFilterTab(tab as FilterTab);
    }
  }, []);

  const fetchPeserta = useCallback(async (isManual = false) => {
    try {
      if (isManual) setRefreshing(true);
      else setLoading(true);

      const token = localStorage.getItem("token");
      const headers = { Authorization: `Bearer ${token}` };

      const [resPeserta, resSurat, resSertifikat] = await Promise.all([
        fetch(`${API_BASE}/admin-unit/peserta/disetujui`, { headers }),
        fetch(`${API_BASE}/admin-unit/surat-selesai/all`, {
          headers,
        }).catch(() => null),
        fetch(`${API_BASE}/admin-unit/sertifikat/all`, { headers }).catch(
          () => null,
        ),
      ]);

      if (!resPeserta.ok) {
        throw new Error("Gagal mengambil data peserta unit");
      }

      const jsonPeserta = await resPeserta.json();
      setData(Array.isArray(jsonPeserta) ? jsonPeserta : []);

      if (resSurat && resSurat.ok) {
        const jsonSurat = await resSurat.json();
        const map: Record<string, SuratSelesaiItem> = {};
        if (Array.isArray(jsonSurat)) {
          for (const item of jsonSurat) {
            if (item?.email) {
              map[String(item.email).trim().toLowerCase()] = item;
            }
          }
        }
        setSuratSelesaiMap(map);
      }

      if (resSertifikat && resSertifikat.ok) {
        const jsonSertifikat = await resSertifikat.json();
        const map: Record<string, SuratSelesaiItem> = {};
        if (Array.isArray(jsonSertifikat)) {
          for (const item of jsonSertifikat) {
            if (item?.email) {
              map[String(item.email).trim().toLowerCase()] = item;
            }
          }
        }
        setSertifikatMap(map);
      }
    } catch {
      showToast.error("Gagal memuat data peserta unit");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchPeserta();
  }, [fetchPeserta]);

  const stats = useMemo(() => {
    let sedangMagang = 0;
    let akanSelesai = 0;
    let belumMulai = 0;
    let selesai = 0;
    let tanpaMentor = 0;

    for (const p of data) {
      const effectiveStatus = getEffectiveStatusMagang(p);
      if (effectiveStatus === "Sedang Magang") sedangMagang += 1;
      else if (effectiveStatus === "Belum Waktu Magang") belumMulai += 1;
      else if (effectiveStatus === "Selesai") selesai += 1;
      if (getSisaHariAkanSelesai(p) !== null) akanSelesai += 1;
      if (!p.mentor) tanpaMentor += 1;
    }

    return {
      Semua: data.length,
      "Sedang Magang": sedangMagang,
      "Akan Selesai (H-10)": akanSelesai,
      "Belum Waktu Magang": belumMulai,
      Selesai: selesai,
      "Tanpa Mentor": tanpaMentor,
    };
  }, [data]);

  const subBagianOptions = useMemo(() => {
    const set = new Set<string>(PENGUJIAN_SUB_BAGIAN);
    for (const p of data) {
      if (p.subPosisi?.trim()) set.add(p.subPosisi.trim());
    }
    return Array.from(set);
  }, [data]);

  const mentorOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of data) {
      if (!p.mentor?.name) continue;
      const key = getMentorFilterKey(p.mentor);
      if (key && !map.has(key)) map.set(key, p.mentor.name);
    }
    return Array.from(map.entries())
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label, "id-ID"));
  }, [data]);

  const availableYears = useMemo(() => collectAvailableYears(data), [data]);

  const filteredData = useMemo(() => {
    const q = search.trim().toLowerCase();

    return data.filter((p) => {
      const effectiveStatus = getEffectiveStatusMagang(p);

      if (filterTab === "Tanpa Mentor" && p.mentor) return false;
      if (
        filterTab === "Akan Selesai (H-10)" &&
        getSisaHariAkanSelesai(p) === null
      ) {
        return false;
      }
      if (
        filterTab !== "Semua" &&
        filterTab !== "Tanpa Mentor" &&
        filterTab !== "Akan Selesai (H-10)" &&
        effectiveStatus !== filterTab
      ) {
        return false;
      }

      if (isPengujian && filterSubBagian !== "semua") {
        const sub = (p.subPosisi || "").trim().toLowerCase();
        if (filterSubBagian === "Belum Ditentukan") {
          if (sub) return false;
        } else if (sub !== filterSubBagian.trim().toLowerCase()) {
          return false;
        }
      }

      if (filterMentor === "tanpa_mentor" && p.mentor) return false;
      if (
        filterMentor !== "semua" &&
        filterMentor !== "tanpa_mentor" &&
        getMentorFilterKey(p.mentor) !== filterMentor
      ) {
        return false;
      }

      if (!matchesPeriodeFilter(p, filterBulan, filterTahun)) {
        return false;
      }

      if (!q) return true;

      return (
        p.nama?.toLowerCase().includes(q) ||
        p.email?.toLowerCase().includes(q) ||
        p.nim?.toLowerCase().includes(q) ||
        p.nisn?.toLowerCase().includes(q) ||
        p.wa?.toLowerCase().includes(q) ||
        p.subPosisi?.toLowerCase().includes(q) ||
        p.jurusan?.toLowerCase().includes(q) ||
        p.mentor?.name?.toLowerCase().includes(q)
      );
    });
  }, [
    data,
    search,
    filterTab,
    isPengujian,
    filterSubBagian,
    filterMentor,
    filterBulan,
    filterTahun,
  ]);

  const hasActiveFilters =
    Boolean(search.trim()) ||
    filterTab !== "Semua" ||
    (isPengujian && filterSubBagian !== "semua") ||
    filterMentor !== "semua" ||
    filterBulan !== "semua" ||
    filterTahun !== "semua";

  const handleResetFilters = () => {
    setSearch("");
    setFilterTab("Semua");
    setFilterSubBagian("semua");
    setFilterMentor("semua");
    setFilterBulan("semua");
    setFilterTahun("semua");
    setCurrentPage(1);
  };

  const totalPages = Math.max(
    1,
    Math.ceil(filteredData.length / ITEMS_PER_PAGE),
  );
  const safePage = Math.min(currentPage, totalPages);

  const paginatedData = useMemo(() => {
    const start = (safePage - 1) * ITEMS_PER_PAGE;
    return filteredData.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredData, safePage]);

  const handleViewLogbook = (email: string) => {
    router.push(
      `/dashboard/admin-unit/ViewLogbook?email=${encodeURIComponent(email)}`,
    );
  };

  const handleViewLaporanAkhir = (email: string) => {
    router.push(
      `/dashboard/admin-unit/ViewLaporanAkhir?email=${encodeURIComponent(email)}`,
    );
  };

  const handleDownloadPdf = async () => {
    if (filteredData.length === 0) {
      showToast.error("Tidak ada data peserta untuk diunduh");
      return;
    }

    try {
      setExportingPdf(true);
      const user = getJwtUserSummary();
      const filterSummary = buildPesertaFilterSummary({
        filterTab,
        filterMentor,
        mentorOptions,
        filterFormasi:
          isPengujian && filterSubBagian !== "semua" ? filterSubBagian : "semua",
        formasiOptions: isPengujian
          ? subBagianOptions.map((s) => ({
              value: s,
              label: `Pengujian — ${s}`,
            }))
          : [],
        filterBulan,
        filterTahun,
        search,
      });

      const fileSlug = unitShortName.replace(/\s+/g, "-");
      await downloadPesertaLengkapPdf(
        filteredData.map((p) => ({
          ...p,
          statusMagang: getEffectiveStatusMagang(p),
        })),
        {
          title: `DATA PESERTA MAGANG — ${unitShortName.toUpperCase()}`,
          subtitle: "Balai Besar Pengawas Obat dan Makanan di Palembang",
          roleLabel: unitRoleLabel,
          printedByName: user.name || unitRoleLabel,
          printedByDetail: user.email,
          filterSummary,
          fileName: `Data-Peserta-${fileSlug}-${new Date().toISOString().slice(0, 10)}.pdf`,
        },
      );
      showToast.success(`PDF data peserta ${unitShortName} berhasil diunduh`);
    } catch {
      showToast.error("Gagal membuat file PDF data peserta");
    } finally {
      setExportingPdf(false);
    }
  };

  const handleDownloadExcel = async () => {
    if (filteredData.length === 0) {
      showToast.error("Tidak ada data peserta untuk diunduh");
      return;
    }

    try {
      setExportingExcel(true);
      const filterSummary = buildPesertaFilterSummary({
        filterTab,
        filterMentor,
        mentorOptions,
        filterFormasi:
          isPengujian && filterSubBagian !== "semua" ? filterSubBagian : "semua",
        formasiOptions: isPengujian
          ? subBagianOptions.map((s) => ({
              value: s,
              label: `Pengujian — ${s}`,
            }))
          : [],
        filterBulan,
        filterTahun,
        search,
      });

      const fileSlug = unitShortName.replace(/\s+/g, "-");
      await downloadPesertaExcelMatrix(
        filteredData.map((p) => ({
          ...p,
          statusMagang: getEffectiveStatusMagang(p),
        })),
        {
          roleLabel: unitRoleLabel,
          filterSummary,
          fileName: `Matrik-Peserta-${fileSlug}-${new Date().toISOString().slice(0, 10)}.xlsx`,
        },
      );
      showToast.success(
        `File Excel data peserta ${unitShortName} berhasil diunduh`,
      );
    } catch {
      showToast.error("Gagal membuat file Excel data peserta");
    } finally {
      setExportingExcel(false);
    }
  };

  if (loading) {
    return (
      <TablePageSkeleton
        title={`Data Peserta ${unitShortName}`}
        subtitle={`Memuat daftar peserta magang khusus formasi ${unitShortName}...`}
        columnsCount={7}
        rowsCount={6}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* ================= HEADER ================= */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Data Peserta {unitShortName}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isPengujian
              ? "Pantau peserta di 5 sub-bagian laboratorium dan sesuaikan mentor pembimbing jika diperlukan."
              : `Pantau peserta magang formasi ${unitShortName} dan sesuaikan mentor pembimbing jika diperlukan.`}
          </p>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0 self-start lg:self-auto">
          <button
            type="button"
            onClick={() => void handleDownloadExcel()}
            disabled={exportingExcel || filteredData.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition disabled:opacity-50 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            {exportingExcel ? "Menyiapkan..." : "Excel"}
          </button>

          <button
            type="button"
            onClick={() => void handleDownloadPdf()}
            disabled={exportingPdf || filteredData.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-[#0284c7] hover:bg-sky-700 text-white shadow-xs transition disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            {exportingPdf ? "Menyiapkan..." : "PDF"}
          </button>

          <button
            type="button"
            onClick={() => void fetchPeserta(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
            />
            Segarkan
          </button>
        </div>
      </div>

      {/* ================= STATUS TABS ================= */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            "Semua",
            "Sedang Magang",
            "Akan Selesai (H-10)",
            "Belum Waktu Magang",
            "Selesai",
            "Tanpa Mentor",
          ] as FilterTab[]
        ).map((tab) => {
          const active = filterTab === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => {
                setFilterTab(tab);
                setCurrentPage(1);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                active
                  ? "bg-[#0284c7] text-white shadow-xs"
                  : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
              }`}
            >
              {tab === "Akan Selesai (H-10)" && (
                <CalendarClock className="w-3.5 h-3.5" />
              )}
              <span>
                {tab} ({stats[tab]})
              </span>
            </button>
          );
        })}
      </div>

      {/* ================= FILTERS BAR ================= */}
      <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs space-y-3">
        <div
          className={`grid grid-cols-1 sm:grid-cols-2 ${
            isPengujian ? "lg:grid-cols-5" : "lg:grid-cols-4"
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
              placeholder={
                isPengujian
                  ? "Cari nama, NIM/NISN, email, sub-bagian, atau mentor..."
                  : "Cari nama, NIM/NISN, email, jurusan, atau mentor..."
              }
              className="w-full pl-9 pr-8 py-2 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]"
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

          {isPengujian && (
            <div className="relative">
              <FlaskConical className="w-3.5 h-3.5 text-teal-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={filterSubBagian}
                onChange={(e) => {
                  setFilterSubBagian(e.target.value);
                  setCurrentPage(1);
                }}
                aria-label="Filter sub-bagian pengujian"
                className="w-full pl-8 pr-3 py-2 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]"
              >
                <option value="semua">Semua 5 Sub-Bagian</option>
                {subBagianOptions.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
                <option value="Belum Ditentukan">Belum Ditentukan</option>
              </select>
            </div>
          )}

          <select
            value={filterMentor}
            onChange={(e) => {
              setFilterMentor(e.target.value);
              setCurrentPage(1);
            }}
            aria-label="Filter mentor"
            className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]"
          >
            <option value="semua">Semua Mentor</option>
            <option value="tanpa_mentor">Belum Ada Mentor</option>
            {mentorOptions.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <select
              value={filterBulan}
              onChange={(e) => {
                setFilterBulan(e.target.value as FilterBulan);
                setCurrentPage(1);
              }}
              aria-label="Filter bulan"
              className="flex-1 px-2.5 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]"
            >
              <option value="semua">Semua Bulan</option>
              {BULAN_OPTIONS.map((b) => (
                <option key={b.value} value={b.value}>
                  {b.label}
                </option>
              ))}
            </select>

            <select
              value={filterTahun}
              onChange={(e) => {
                setFilterTahun(e.target.value as FilterTahun);
                setCurrentPage(1);
              }}
              aria-label="Filter tahun"
              className="w-24 px-2.5 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]"
            >
              <option value="semua">Tahun</option>
              {availableYears.map((yr) => (
                <option key={yr} value={String(yr)}>
                  {yr}
                </option>
              ))}
            </select>
          </div>
        </div>

        {hasActiveFilters && (
          <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
            <span className="text-slate-500">
              Menampilkan <strong>{filteredData.length}</strong> dari{" "}
              {data.length} peserta {unitShortName}
            </span>
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1 text-[#0284c7] font-semibold hover:underline cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Reset Filter
            </button>
          </div>
        )}
      </div>

      {/* ================= TABLE ================= */}
      <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-3.5 whitespace-nowrap">Peserta</th>
                <th className="py-3.5 px-3.5 whitespace-nowrap">
                  {isPengujian ? "Sub-Bagian" : "Formasi"}
                </th>
                <th className="py-3.5 px-3.5 whitespace-nowrap">Asal &amp; Jurusan</th>
                <th className="py-3.5 px-3.5 whitespace-nowrap">Periode Magang</th>
                <th className="py-3.5 px-3.5 whitespace-nowrap">Mentor</th>
                <th className="py-3.5 px-3.5 whitespace-nowrap">Status &amp; Dokumen</th>
                <th className="py-3.5 px-3.5 text-right whitespace-nowrap">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs sm:text-sm">
              {paginatedData.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-12 text-center text-slate-500 dark:text-slate-400"
                  >
                    <Users className="w-8 h-8 mx-auto mb-2 opacity-40" />
                    Tidak ada peserta {unitShortName} yang sesuai dengan filter.
                  </td>
                </tr>
              ) : (
                paginatedData.map((item) => {
                  const status = getEffectiveStatusMagang(item);
                  const emailKey = item.email.trim().toLowerCase();
                  const hasSurat = Boolean(suratSelesaiMap[emailKey]);
                  const hasSertif = Boolean(sertifikatMap[emailKey]);
                  const sisaHari = getSisaHariAkanSelesai(item);

                  return (
                    <tr
                      key={`${item.pendaftaranId}-${item.email}`}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition align-middle"
                    >
                      <td className="py-3.5 px-3.5">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-[#0284c7] font-bold text-xs flex items-center justify-center shrink-0">
                            {getInitials(item.nama)}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="font-bold text-slate-900 dark:text-white truncate max-w-[165px]">
                                {item.nama}
                              </p>
                              {isPkpaPeserta(item) && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200 dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-800 shrink-0">
                                  PKPA
                                </span>
                              )}
                            </div>
                            {(item.nim || item.nisn) && (
                              <p className="text-[11px] font-medium text-slate-500 truncate max-w-[190px]">
                                {item.nim || item.nisn}
                              </p>
                            )}
                            <p className="text-[11px] text-slate-400 truncate max-w-[190px]">
                              {item.email}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-3.5">
                        {isPengujian ? (
                          <>
                            {item.subPosisi ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-teal-50 text-teal-700 border border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800 whitespace-nowrap">
                                <FlaskConical className="w-3.5 h-3.5 shrink-0" />
                                <span>{item.subPosisi}</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800 whitespace-nowrap">
                                <Clock className="w-3.5 h-3.5 shrink-0" />
                                <span>Belum Ditentukan</span>
                              </span>
                            )}
                            <p className="text-[11px] text-slate-400 mt-1 whitespace-nowrap">
                              {item.subPosisi
                                ? "Fungsi Pengujian"
                                : "Perlu penempatan lab"}
                            </p>
                          </>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-sky-50 text-[#0284c7] border border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800 whitespace-nowrap">
                            <Building2 className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {formatPosisiLabel(item.posisi) || unitShortName}
                            </span>
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-3.5">
                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[165px]">
                          {item.asal?.nama || "-"}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate max-w-[165px]">
                          {item.jurusan || "-"}
                        </p>
                      </td>

                      <td className="py-3.5 px-3.5 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        <div className="inline-flex items-start gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                          <div className="leading-snug">
                            <p className="font-medium text-slate-700 dark:text-slate-200">
                              {item.tanggalMulaiMagang || "-"}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              s/d {item.tanggalSelesaiMagang || "-"}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-3.5">
                        {item.mentor ? (
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[140px]">
                              {item.mentor.name}
                            </p>
                            {item.mentor.email && (
                              <p className="text-[11px] text-slate-400 truncate max-w-[140px]">
                                {item.mentor.email}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 whitespace-nowrap">
                            <Clock className="w-3 h-3 shrink-0" />
                            Belum ditetapkan
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-3.5 space-y-1.5 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${getStatusBadgeClass(status)}`}
                          >
                            {status}
                          </span>
                          {sisaHari !== null && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-600 border border-rose-200 whitespace-nowrap">
                              {sisaHari === 0 ? "Hari ini" : `H-${sisaHari}`}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2.5 text-[10px]">
                          <span
                            className={
                              hasSurat
                                ? "text-emerald-600 font-semibold inline-flex items-center gap-0.5"
                                : "text-slate-400 inline-flex items-center gap-0.5"
                            }
                          >
                            <FileCheck2 className="w-3 h-3" />
                            Surat
                          </span>
                          <span
                            className={
                              hasSertif
                                ? "text-emerald-600 font-semibold inline-flex items-center gap-0.5"
                                : "text-slate-400 inline-flex items-center gap-0.5"
                            }
                          >
                            <Award className="w-3 h-3" />
                            Sertifikat
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex flex-col items-end gap-1.5 w-[136px]">
                          {isPengujian && (
                            <button
                              type="button"
                              onClick={() => openSubBagianModal(item)}
                              className={`w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold shadow-2xs transition cursor-pointer whitespace-nowrap ${
                                !item.subPosisi
                                  ? "bg-teal-600 hover:bg-teal-700 text-white"
                                  : "border border-teal-200 dark:border-teal-800 bg-teal-50/80 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-900/60"
                              }`}
                            >
                              <FlaskConical className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {item.subPosisi
                                  ? "Ubah Bagian"
                                  : "Tentukan Bagian"}
                              </span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setSelectedPeserta(item)}
                            className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[#0284c7] hover:bg-sky-700 text-white shadow-2xs transition cursor-pointer whitespace-nowrap"
                          >
                            <Eye className="w-3.5 h-3.5 shrink-0" />
                            <span>Detail / Mentor</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <PaginationFooter
          totalItems={filteredData.length}
          currentPage={safePage}
          itemsPerPage={ITEMS_PER_PAGE}
          onPageChange={setCurrentPage}
          itemLabel="peserta"
        />
      </div>

      {selectedPeserta && (
        <AdminPesertaModal
          peserta={selectedPeserta}
          roleScope="admin_unit"
          onClose={() => setSelectedPeserta(null)}
          onViewLogbook={handleViewLogbook}
          onViewLaporanAkhir={handleViewLaporanAkhir}
          onSuratSelesaiSuccess={() => {
            void fetchPeserta(true);
          }}
        />
      )}

      {/* ================= MODAL TENTUKAN / UBAH SUB-BAGIAN (KHUSUS PENGUJIAN) ================= */}
      {isPengujian && subBagianTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
          onClick={() => !savingSubBagian && setSubBagianTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
                  <FlaskConical className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {subBagianTarget.subPosisi
                      ? "Ubah Sub-Bagian Pengujian"
                      : "Tentukan Sub-Bagian Pengujian"}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {subBagianTarget.nama} •{" "}
                    {subBagianTarget.jurusan || subBagianTarget.email}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={savingSubBagian}
                onClick={() => setSubBagianTarget(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Pilih Penempatan Sub-Bagian Laboratorium:
              </p>
              <div className="space-y-2">
                {PENGUJIAN_SUB_BAGIAN.map((sub) => {
                  const chosen = selectedSubBagian === sub;
                  return (
                    <button
                      key={sub}
                      type="button"
                      onClick={() => setSelectedSubBagian(sub)}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-left text-xs sm:text-sm font-semibold transition cursor-pointer ${
                        chosen
                          ? "border-teal-500 bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-200 ring-1 ring-teal-500"
                          : "border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 text-slate-700 dark:text-slate-200 hover:border-teal-300"
                      }`}
                    >
                      <span>{sub}</span>
                      {chosen && (
                        <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                disabled={savingSubBagian}
                onClick={() => setSubBagianTarget(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={savingSubBagian || !selectedSubBagian}
                onClick={() => void handleSaveSubBagian()}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-50 transition cursor-pointer"
              >
                {savingSubBagian ? "Menyimpan..." : "Simpan Penempatan"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Briefcase,
  Calendar,
  CheckCircle2,
  Eye,
  GraduationCap,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UserCheck,
  Users,
  X,
  XCircle,
} from "lucide-react";
import CreatePesertaDirectModal from "@/components/ManajemenAkun/CreatePesertaDirectModal";
import PaginationFooter from "@/components/dashboard/PaginationFooter";
import { TablePageSkeleton } from "@/components/dashboard/skeletons";
import { showToast } from "@/components/ui/toastDashboard";
import { isPkpaPeserta } from "@/lib/pesertaKategori";
import { normalizeFormasiKey } from "@/lib/formasiMentor";
import { fetchFormasi, formatPosisiLabel } from "@/services/formasiService";

/* ================= TYPES ================= */

type PesertaAkun = {
  _id: string;
  name: string;
  email: string;
  wa?: string;
  nim?: string;
  nisn?: string;
  jenjangPendidikan?: string;
  status: "Aktif" | "Nonaktif";
  periode: string;
  tanggalMulaiMagang?: string;
  tanggalSelesaiMagang?: string;
  asal?: { jenis?: string; nama?: string } | null;
  jurusan?: string;
  posisi?: string;
  subPosisi?: string;
  mentorName?: string;
  statusMagang?: string;
};

type FilterTab = "Semua" | "Aktif" | "Nonaktif";

/* ================= CONSTANTS & HELPERS ================= */

const DEFAULT_FORMASI_OPTIONS = [
  "Fungsi Penindakan",
  "Fungsi Pengujian",
  "Fungsi Pemeriksaan (Inspeksi dan sertifikasi)",
  "Fungsi Informasi dan Komunikasi",
  "Bagian Tata Usaha",
];

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "";
const ITEMS_PER_PAGE = 10;

function formatDateShortId(dateStr?: string | null): string {
  if (!dateStr) return "";
  const trimmed = dateStr.trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  const dt = m
    ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
    : new Date(trimmed);
  if (Number.isNaN(dt.getTime())) return trimmed;
  return dt.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatPeriodeRange(
  mulai?: string,
  selesai?: string,
  fallbackPeriode?: string,
): string {
  const s = formatDateShortId(mulai);
  const e = formatDateShortId(selesai);
  if (s && e) return `${s} – ${e}`;
  if (s) return s;
  if (e) return e;
  return fallbackPeriode || "-";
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

/* ================= PAGE ================= */

export default function BuatAkunPesertaSuperadminPage() {
  const router = useRouter();

  const [data, setData] = useState<PesertaAkun[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [search, setSearch] = useState("");
  const [filterTab, setFilterTab] = useState<FilterTab>("Semua");
  const [filterFormasi, setFilterFormasi] = useState("semua");
  const [formasiApiTitles, setFormasiApiTitles] = useState<string[]>(
    DEFAULT_FORMASI_OPTIONS,
  );
  const [currentPage, setCurrentPage] = useState(1);

  /* ---------- Create Modal State ---------- */
  const [openCreate, setOpenCreate] = useState(false);
  const [returnToUrl, setReturnToUrl] = useState<string | null>(null);
  const [prefill, setPrefill] = useState({ name: "", email: "" });

  /* ---------- Detail, Confirm Status Toggle & Delete ---------- */
  const [selected, setSelected] = useState<PesertaAkun | null>(null);
  const [confirmToggle, setConfirmToggle] = useState<{
    peserta: PesertaAkun;
    targetStatus: "Aktif" | "Nonaktif";
  } | null>(null);
  const [toggling, setToggling] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<PesertaAkun | null>(null);
  const [deleting, setDeleting] = useState(false);

  /* ================= FETCH ================= */

  const fetchPeserta = useCallback(async (isManual = false) => {
    try {
      if (isManual) setRefreshing(true);
      else setLoading(true);

      const res = await fetch(`${API_BASE}/superadmin/peserta`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      });

      const result = await res.json();
      if (!res.ok) {
        throw new Error(result?.message || "Gagal memuat data akun peserta");
      }

      const mapped: PesertaAkun[] = (Array.isArray(result) ? result : []).map(
        (item: {
          _id: string;
          name: string;
          email: string;
          wa?: string;
          nim?: string;
          nisn?: string;
          jenjangPendidikan?: string;
          status?: "Aktif" | "Nonaktif";
          periode?: string;
          tanggalMulaiMagang?: string;
          tanggalSelesaiMagang?: string;
          asal?: { jenis?: string; nama?: string } | null;
          jurusan?: string;
          posisi?: string;
          subPosisi?: string;
          mentorName?: string;
          statusMagang?: string;
          createdAt?: string;
        }) => ({
          _id: item._id,
          name: item.name,
          email: item.email,
          wa: item.wa || "",
          nim: item.nim || "",
          nisn: item.nisn || "",
          jenjangPendidikan: item.jenjangPendidikan || "",
          status: item.status === "Nonaktif" ? "Nonaktif" : "Aktif",
          periode:
            item.periode ||
            (item.createdAt
              ? new Date(item.createdAt).getFullYear().toString()
              : "-"),
          tanggalMulaiMagang: item.tanggalMulaiMagang || "",
          tanggalSelesaiMagang: item.tanggalSelesaiMagang || "",
          asal: item.asal || null,
          jurusan: item.jurusan || "-",
          posisi: item.posisi || "",
          subPosisi: item.subPosisi || "",
          mentorName: item.mentorName || "",
          statusMagang: item.statusMagang || "-",
        }),
      );

      setData(mapped);
    } catch (err) {
      showToast.error(
        err instanceof Error ? err.message : "Gagal memuat data peserta",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchPeserta();
    fetchFormasi()
      .then((list) => {
        if (Array.isArray(list) && list.length > 0) {
          const titles = list.map((f) => f.title).filter(Boolean);
          setFormasiApiTitles(
            Array.from(new Set([...DEFAULT_FORMASI_OPTIONS, ...titles])),
          );
        }
      })
      .catch(() => {});
  }, [fetchPeserta]);

  /* ================= QUERY PREFILL (SAFE) ================= */

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const email = params.get("email");
    const name = params.get("name");
    const returnTo = params.get("returnTo");

    if (returnTo) setReturnToUrl(returnTo);

    if (email && name) {
      setPrefill({ name, email });
      setOpenCreate(true);
    }
  }, []);

  /* ================= ESCAPE KEY HANDLER ================= */

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (confirmDelete && !deleting) setConfirmDelete(null);
      else if (confirmToggle && !toggling) setConfirmToggle(null);
      else if (openCreate) setOpenCreate(false);
      else if (selected) setSelected(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmDelete, deleting, confirmToggle, toggling, openCreate, selected]);

  /* ================= STATS & FILTERING ================= */

  const stats = useMemo(() => {
    const aktif = data.filter((p) => p.status === "Aktif").length;
    const nonaktif = data.filter((p) => p.status === "Nonaktif").length;

    return {
      Semua: data.length,
      Aktif: aktif,
      Nonaktif: nonaktif,
    };
  }, [data]);

  const formasiOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const title of formasiApiTitles) {
      const key = normalizeFormasiKey(title);
      if (key && !map.has(key)) map.set(key, title.trim());
    }
    for (const item of data) {
      const pos = item.posisi?.trim();
      if (!pos) continue;
      const key = normalizeFormasiKey(pos);
      if (key && !map.has(key)) map.set(key, pos);
    }
    return Array.from(map.entries()).map(([value, label]) => ({
      value,
      label,
    }));
  }, [formasiApiTitles, data]);

  const filteredData = useMemo(() => {
    const q = search.trim().toLowerCase();

    return data.filter((item) => {
      if (filterTab !== "Semua" && item.status !== filterTab) return false;
      if (filterFormasi === "tanpa_formasi") {
        if (item.posisi && item.posisi.trim() !== "") return false;
      } else if (
        filterFormasi !== "semua" &&
        normalizeFormasiKey(item.posisi) !== filterFormasi
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.email.toLowerCase().includes(q) ||
        (item.nim && item.nim.toLowerCase().includes(q)) ||
        (item.nisn && item.nisn.toLowerCase().includes(q)) ||
        (item.jurusan && item.jurusan.toLowerCase().includes(q)) ||
        (item.posisi && item.posisi.toLowerCase().includes(q))
      );
    });
  }, [data, search, filterTab, filterFormasi]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredData.length / ITEMS_PER_PAGE),
  );
  const safePage = Math.min(currentPage, totalPages);

  const paginatedData = useMemo(() => {
    const start = (safePage - 1) * ITEMS_PER_PAGE;
    return filteredData.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredData, safePage]);

  /* ================= ACTIONS ================= */

  const handleOpenCreate = () => {
    setPrefill({ name: "", email: "" });
    setOpenCreate(true);
  };

  const handleCreatedSuccess = async () => {
    if (returnToUrl) {
      router.push(returnToUrl);
    } else {
      await fetchPeserta(true);
    }
  };

  const executeDeletePeserta = async () => {
    if (!confirmDelete) return;
    const target = confirmDelete;
    const toastId = showToast.loading("Menghapus akun & data peserta...");
    try {
      setDeleting(true);
      const res = await fetch(`${API_BASE}/superadmin/peserta/${target._id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(result?.message || "Gagal menghapus akun peserta");
      }

      setData((prev) => prev.filter((p) => p._id !== target._id));
      if (selected?._id === target._id) setSelected(null);
      setConfirmDelete(null);
      showToast.updateSuccess(
        toastId,
        result?.message || "Akun peserta berhasil dihapus",
      );
    } catch (err) {
      showToast.updateError(
        toastId,
        err instanceof Error ? err.message : "Gagal menghapus akun peserta",
      );
    } finally {
      setDeleting(false);
    }
  };

  const executeToggleStatus = async () => {
    if (!confirmToggle) return;
    const { peserta, targetStatus } = confirmToggle;
    const actionSegment = targetStatus === "Nonaktif" ? "nonaktif" : "aktif";
    const toastId = showToast.loading(
      targetStatus === "Nonaktif"
        ? "Menonaktifkan akun peserta..."
        : "Mengaktifkan akun peserta...",
    );

    try {
      setToggling(true);
      const res = await fetch(
        `${API_BASE}/superadmin/peserta/${peserta._id}/${actionSegment}`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
        },
      );

      const result = await res.json();
      if (!res.ok) {
        throw new Error(
          result?.message || "Gagal memperbarui status akun peserta",
        );
      }

      setData((prev) =>
        prev.map((p) =>
          p._id === peserta._id ? { ...p, status: targetStatus } : p,
        ),
      );
      setSelected((prev) =>
        prev && prev._id === peserta._id
          ? { ...prev, status: targetStatus }
          : prev,
      );

      showToast.updateSuccess(
        toastId,
        targetStatus === "Nonaktif"
          ? "Akun peserta berhasil dinonaktifkan"
          : "Akun peserta berhasil diaktifkan",
      );
      setConfirmToggle(null);
      setSelected(null);
    } catch (err) {
      showToast.updateError(
        toastId,
        err instanceof Error ? err.message : "Terjadi kesalahan server",
      );
    } finally {
      setToggling(false);
    }
  };

  /* ================= RENDER ================= */

  if (loading) {
    return (
      <TablePageSkeleton
        title="Manajemen Akun Peserta"
        subtitle="Memuat daftar akun peserta magang..."
        columnsCount={6}
        rowsCount={7}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* ================= PAGE HEADER ================= */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Manajemen Akun Peserta
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Kelola akun login peserta magang, buat akun manual, dan atur status
            akses
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => fetchPeserta(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition disabled:opacity-50"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
            />
            Segarkan
          </button>

          <button
            type="button"
            onClick={handleOpenCreate}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-white bg-linear-to-r from-[#0284c7] to-blue-700 hover:from-[#0369a1] hover:to-blue-800 shadow-sm transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Buat Akun Peserta
          </button>
        </div>
      </div>

      {/* ================= KPI CARDS ================= */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex items-center justify-between shadow-2xs">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Total Akun
            </p>
            <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-1 tabular-nums">
              {stats.Semua}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Seluruh akun peserta terdaftar
            </p>
          </div>
          <div className="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-[#0284c7] dark:text-sky-400">
            <Users className="w-6 h-6" />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex items-center justify-between shadow-2xs">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Akun Aktif
            </p>
            <p className="text-2xl sm:text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
              {stats.Aktif}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Dapat mengakses dashboard peserta
            </p>
          </div>
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
            <UserCheck className="w-6 h-6" />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex items-center justify-between shadow-2xs">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Akun Nonaktif
            </p>
            <p className="text-2xl sm:text-3xl font-extrabold text-rose-600 dark:text-rose-400 mt-1 tabular-nums">
              {stats.Nonaktif}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Akses login dinonaktifkan
            </p>
          </div>
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400">
            <XCircle className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* ================= FILTER TABS & SEARCH ================= */}
      <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4 shadow-2xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {(["Semua", "Aktif", "Nonaktif"] as FilterTab[]).map((tab) => {
              const active = filterTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setFilterTab(tab);
                    setCurrentPage(1);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                    active
                      ? "bg-[#0284c7] text-white shadow-2xs"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700"
                  }`}
                >
                  <span>{tab}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400"
                    }`}
                  >
                    {stats[tab]}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full lg:w-auto">
            <div className="relative w-full sm:w-64">
              <Briefcase className="w-4 h-4 text-[#0284c7] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={filterFormasi}
                onChange={(e) => {
                  setFilterFormasi(e.target.value);
                  setCurrentPage(1);
                }}
                aria-label="Filter peserta berdasarkan formasi"
                className="w-full pl-9 pr-3 py-2 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]/40 focus:border-[#0284c7] cursor-pointer"
              >
                <option value="semua">Semua Formasi</option>
                {formasiOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
                <option value="tanpa_formasi">Belum Ada Formasi</option>
              </select>
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Cari nama, email, atau jurusan..."
                className="w-full pl-10 pr-4 py-2 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0284c7]/40 focus:border-[#0284c7]"
              />
            </div>
          </div>
        </div>
      </div>

      {/* ================= TABLE ================= */}
      <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3.5 px-4 text-center w-12">No</th>
                <th className="py-3.5 px-4">Peserta</th>
                <th className="py-3.5 px-4">Email</th>
                <th className="py-3.5 px-4 text-center whitespace-nowrap">
                  Periode Magang
                </th>
                <th className="py-3.5 px-4 text-center whitespace-nowrap">
                  Status Akun
                </th>
                <th className="py-3.5 px-4 text-center whitespace-nowrap">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {paginatedData.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-14 text-center">
                    <div className="flex flex-col items-center gap-2 text-slate-400">
                      <Users className="w-10 h-10 opacity-40" />
                      <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                        Belum ada akun peserta yang sesuai
                      </p>
                      <p className="text-xs">
                        Ubah filter/pencarian atau buat akun peserta baru
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedData.map((item, idx) => (
                  <tr
                    key={item._id}
                    className="hover:bg-sky-50/40 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3.5 px-4 text-center text-xs font-semibold text-slate-400 tabular-nums">
                      {(safePage - 1) * ITEMS_PER_PAGE + idx + 1}
                    </td>

                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        onClick={() => setSelected(item)}
                        className="flex items-center gap-3 text-left group cursor-pointer"
                      >
                        <div className="w-9 h-9 rounded-full bg-linear-to-br from-[#0284c7] to-blue-700 text-white text-xs font-bold flex items-center justify-center shrink-0 shadow-2xs group-hover:scale-105 transition">
                          {getInitials(item.name)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="font-semibold text-slate-800 dark:text-slate-100 group-hover:text-[#0284c7] dark:group-hover:text-sky-400 truncate max-w-52 transition">
                              {item.name}
                            </p>
                            {isPkpaPeserta(item) && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-violet-50 text-violet-700 border border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800 shrink-0">
                                PKPA
                              </span>
                            )}
                          </div>
                          {(item.nim || item.nisn) && (
                            <p className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400 truncate mt-0.5">
                              {item.jenjangPendidikan === "SMA/SMK" ||
                              (!item.nim && item.nisn)
                                ? "NISN"
                                : "NIM"}
                              : {item.nim || item.nisn}
                            </p>
                          )}
                          <div className="mt-0.5 space-y-0.5">
                            {item.jurusan && item.jurusan !== "-" ? (
                              <p className="text-[11px] text-slate-400 flex items-center gap-1.5 max-w-60">
                                <GraduationCap className="w-3 h-3 shrink-0" />
                                <span className="truncate">{item.jurusan}</span>
                              </p>
                            ) : (
                              <p className="text-[11px] text-slate-400">
                                Klik untuk detail
                              </p>
                            )}
                            {item.posisi && (
                              <p className="text-[11px] font-medium text-teal-600 dark:text-teal-400 flex items-center gap-1.5 max-w-64">
                                <Briefcase className="w-3 h-3 shrink-0" />
                                <span className="truncate">
                                  {formatPosisiLabel(item.posisi, item.subPosisi)}
                                </span>
                              </p>
                            )}
                          </div>
                        </div>
                      </button>
                    </td>

                    <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300">
                      {item.email}
                    </td>

                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap bg-sky-50 text-[#0284c7] border border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800">
                        <Calendar className="w-3 h-3 shrink-0" />
                        {formatPeriodeRange(
                          item.tanggalMulaiMagang,
                          item.tanggalSelesaiMagang,
                          item.periode,
                        )}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${
                          item.status === "Aktif"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800"
                            : "bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            item.status === "Aktif"
                              ? "bg-emerald-500"
                              : "bg-rose-500"
                          }`}
                        />
                        {item.status}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <div className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelected(item)}
                          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-semibold bg-sky-50 hover:bg-sky-100 text-[#0284c7] border border-sky-200 dark:bg-sky-950/50 dark:hover:bg-sky-900/60 dark:text-sky-300 dark:border-sky-800 transition cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Detail
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(item)}
                          title="Hapus akun & data peserta"
                          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 dark:bg-rose-950/50 dark:hover:bg-rose-900/60 dark:text-rose-300 dark:border-rose-800 transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Hapus
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <PaginationFooter
          currentPage={safePage}
          totalItems={filteredData.length}
          itemsPerPage={ITEMS_PER_PAGE}
          onPageChange={setCurrentPage}
          itemLabel="akun peserta"
        />
      </div>

      {/* ================= MODAL DAFTAR & BUAT AKUN PESERTA LANGSUNG ================= */}
      <CreatePesertaDirectModal
        open={openCreate}
        apiEndpoint={`${API_BASE}/superadmin/buat-peserta`}
        mentorApiEndpoint={`${API_BASE}/superadmin/mentor`}
        initialName={prefill.name}
        initialEmail={prefill.email}
        onClose={() => setOpenCreate(false)}
        onSuccess={handleCreatedSuccess}
      />

      {/* ================= MODAL DETAIL PESERTA ================= */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          onClick={() => setSelected(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-linear-to-r from-[#0284c7] via-sky-600 to-blue-700 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center font-bold text-sm">
                  {getInitials(selected.name)}
                </div>
                <div>
                  <h2 className="text-base font-extrabold">{selected.name}</h2>
                  <p className="text-xs text-sky-100">{selected.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-1.5 rounded-lg hover:bg-white/15 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-3">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Periode Magang
                </p>
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 mt-1">
                  {formatPeriodeRange(
                    selected.tanggalMulaiMagang,
                    selected.tanggalSelesaiMagang,
                    selected.periode,
                  )}
                </p>
              </div>

              {(selected.asal?.nama || selected.posisi) && (
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 space-y-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Instansi &amp; Penempatan
                  </p>
                  {selected.asal?.nama && (
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                      {selected.asal.nama}
                      {selected.asal.jenis ? ` (${selected.asal.jenis})` : ""}
                    </p>
                  )}
                  {selected.posisi && (
                    <p className="text-xs font-medium text-[#0284c7] dark:text-sky-400">
                      {formatPosisiLabel(selected.posisi, selected.subPosisi)}
                    </p>
                  )}
                </div>
              )}

              {selected.mentorName && (
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Mentor Pembimbing
                  </p>
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 mt-1">
                    {selected.mentorName}
                  </p>
                </div>
              )}

              {(selected.nim || selected.nisn) && (
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {selected.jenjangPendidikan === "SMA/SMK" ||
                    (!selected.nim && selected.nisn)
                      ? "NISN"
                      : "NIM"}
                  </p>
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 mt-1">
                    {selected.nim || selected.nisn}
                  </p>
                </div>
              )}
              {selected.jurusan && selected.jurusan !== "-" && (
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Jurusan / Program Studi
                  </p>
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 mt-1">
                    {selected.jurusan}
                  </p>
                </div>
              )}

              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Status Akun
                  </p>
                  <p
                    className={`text-sm font-bold mt-1 ${
                      selected.status === "Aktif"
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    {selected.status}
                  </p>
                </div>
                <span
                  className={`w-3 h-3 rounded-full ${
                    selected.status === "Aktif"
                      ? "bg-emerald-500"
                      : "bg-rose-500"
                  }`}
                />
              </div>
            </div>

            <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center gap-2.5">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 transition"
              >
                Tutup
              </button>

              {selected.status === "Aktif" ? (
                <button
                  type="button"
                  onClick={() =>
                    setConfirmToggle({
                      peserta: selected,
                      targetStatus: "Nonaktif",
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 transition cursor-pointer"
                >
                  <XCircle className="w-4 h-4" />
                  Nonaktifkan Akun
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    setConfirmToggle({
                      peserta: selected,
                      targetStatus: "Aktif",
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Aktifkan Akun
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================= CONFIRM DELETE PESERTA ================= */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs"
          onClick={() => !deleting && setConfirmDelete(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl shrink-0 bg-rose-100 dark:bg-rose-950/60 text-rose-600">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Hapus Akun &amp; Data Peserta?
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  Anda yakin ingin menghapus akun{" "}
                  <strong className="text-slate-800 dark:text-slate-200">
                    {confirmDelete.name}
                  </strong>{" "}
                  ({confirmDelete.email})? Akun login, data pendaftaran terkait,
                  serta riwayat absensi, logbook, dan berkas peserta akan
                  dihapus permanen.
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 transition disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={executeDeletePeserta}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 transition cursor-pointer disabled:opacity-50"
              >
                {deleting ? "Menghapus..." : "Ya, Hapus Permanen"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= CONFIRM STATUS TOGGLE ================= */}
      {confirmToggle && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs"
          onClick={() => !toggling && setConfirmToggle(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div
                className={`p-2.5 rounded-xl shrink-0 ${
                  confirmToggle.targetStatus === "Nonaktif"
                    ? "bg-rose-100 dark:bg-rose-950/60 text-rose-600"
                    : "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600"
                }`}
              >
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  {confirmToggle.targetStatus === "Nonaktif"
                    ? "Nonaktifkan Akun Peserta?"
                    : "Aktifkan Akun Peserta?"}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Anda yakin ingin{" "}
                  {confirmToggle.targetStatus === "Nonaktif"
                    ? "menonaktifkan"
                    : "mengaktifkan kembali"}{" "}
                  akun <strong>{confirmToggle.peserta.name}</strong> (
                  {confirmToggle.peserta.email})?
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={toggling}
                onClick={() => setConfirmToggle(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 transition disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={toggling}
                onClick={executeToggleStatus}
                className={`px-4 py-2 rounded-xl text-xs font-bold text-white transition cursor-pointer disabled:opacity-50 ${
                  confirmToggle.targetStatus === "Nonaktif"
                    ? "bg-rose-600 hover:bg-rose-700"
                    : "bg-emerald-600 hover:bg-emerald-700"
                }`}
              >
                {toggling
                  ? "Memproses..."
                  : confirmToggle.targetStatus === "Nonaktif"
                    ? "Ya, Nonaktifkan"
                    : "Ya, Aktifkan"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

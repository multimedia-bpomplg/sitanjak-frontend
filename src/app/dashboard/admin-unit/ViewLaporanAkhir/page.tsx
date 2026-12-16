"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  FlaskConical,
  RefreshCw,
  RotateCcw,
  Search,
  X,
  XCircle,
} from "lucide-react";
import AdminLaporanAkhirModal, {
  type AdminLaporanAkhirItem,
} from "@/components/admin/AdminLaporanAkhirModal";
import PaginationFooter from "@/components/dashboard/PaginationFooter";
import { TablePageSkeleton } from "@/components/dashboard/skeletons";
import { showToast } from "@/components/ui/toastDashboard";
import {
  formatAdminUnitShortName,
  isFungsiPengujianUnit,
} from "@/lib/adminUnitHelper";
import { parseJwtPayload } from "@/lib/authSession";
import { formatPosisiLabel } from "@/services/formasiService";

type FilterTab = "Semua" | "Disetujui" | "Menunggu" | "Revisi" | "Ditolak";

const PENGUJIAN_SUB_BAGIAN = [
  "Mikrobiologi",
  "Pangan dan Air",
  "Obat Tradisional dan Suplemen Kesehatan",
  "Kosmetika",
  "Obat",
] as const;

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "";
const ITEMS_PER_PAGE = 10;

function formatPeriodeDate(dateStr?: string | null): string {
  if (!dateStr) return "-";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function AdminUnitViewLaporanAkhirPage() {
  const [unitFormasi, setUnitFormasi] = useState<string>("");
  const [data, setData] = useState<AdminLaporanAkhirItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [activeTab, setActiveTab] = useState<FilterTab>("Semua");
  const [search, setSearch] = useState("");
  const [subBagianFilter, setSubBagianFilter] = useState("semua");
  const [mentorFilter, setMentorFilter] = useState("semua");
  const [currentPage, setCurrentPage] = useState(1);

  const [selectedLaporan, setSelectedLaporan] =
    useState<AdminLaporanAkhirItem | null>(null);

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

  const effectiveUnit = unitFormasi || data[0]?.posisi || "";
  const isPengujian = isFungsiPengujianUnit(effectiveUnit);
  const unitShortName = formatAdminUnitShortName(effectiveUnit);

  const fetchLaporan = useCallback(async (isManual = false) => {
    try {
      if (isManual) setRefreshing(true);
      else setLoading(true);

      const token = localStorage.getItem("token");
      const res = await fetch(`${API_BASE}/admin-unit/laporan-akhir`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const json = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(json?.message || "Gagal mengambil data laporan akhir");
      }

      setData(Array.isArray(json) ? json : []);
    } catch (err) {
      showToast.error(
        err instanceof Error
          ? err.message
          : "Gagal memuat laporan akhir unit",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchLaporan();
  }, [fetchLaporan]);

  const mentorOptions = useMemo(() => {
    const set = new Set<string>();
    for (const item of data) {
      const mName = item.mentor?.name || item.approvedByMentor?.name;
      if (mName) set.add(mName);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "id-ID"));
  }, [data]);

  const stats = useMemo(() => {
    const base = data.filter((item) => {
      if (
        isPengujian &&
        subBagianFilter !== "semua" &&
        (item.subPosisi || "").toLowerCase() !== subBagianFilter.toLowerCase()
      ) {
        return false;
      }
      const mName = item.mentor?.name || item.approvedByMentor?.name || "";
      if (mentorFilter !== "semua" && mName !== mentorFilter) return false;
      return true;
    });

    return {
      Semua: base.length,
      Disetujui: base.filter((i) => i.status === "Disetujui").length,
      Menunggu: base.filter((i) => !i.status || i.status === "Menunggu").length,
      Revisi: base.filter((i) => i.status === "Revisi").length,
      Ditolak: base.filter((i) => i.status === "Ditolak").length,
    };
  }, [data, isPengujian, subBagianFilter, mentorFilter]);

  const filteredData = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.filter((item) => {
      if (activeTab !== "Semua") {
        const st = item.status || "Menunggu";
        if (st !== activeTab) return false;
      }
      if (
        isPengujian &&
        subBagianFilter !== "semua" &&
        (item.subPosisi || "").toLowerCase() !== subBagianFilter.toLowerCase()
      ) {
        return false;
      }
      const mName = item.mentor?.name || item.approvedByMentor?.name || "";
      if (mentorFilter !== "semua" && mName !== mentorFilter) return false;
      if (!q) return true;
      return (
        item.user?.name?.toLowerCase().includes(q) ||
        item.user?.email?.toLowerCase().includes(q) ||
        item.judul?.toLowerCase().includes(q) ||
        item.subPosisi?.toLowerCase().includes(q) ||
        mName.toLowerCase().includes(q)
      );
    });
  }, [data, activeTab, isPengujian, subBagianFilter, mentorFilter, search]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredData.length / ITEMS_PER_PAGE),
  );
  const safePage = Math.min(currentPage, totalPages);

  const paginatedData = useMemo(() => {
    const start = (safePage - 1) * ITEMS_PER_PAGE;
    return filteredData.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredData, safePage]);

  if (loading) {
    return (
      <TablePageSkeleton
        title={`Pemantauan Laporan Akhir ${unitShortName}`}
        subtitle={`Memuat dokumen laporan akhir peserta formasi ${unitShortName}...`}
        columnsCount={6}
        rowsCount={6}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Laporan Akhir {unitShortName}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isPengujian
              ? "Pemantauan pengumpulan dan status persetujuan laporan akhir peserta di 5 sub-bagian laboratorium."
              : `Pemantauan pengumpulan dan status persetujuan laporan akhir peserta formasi ${unitShortName}.`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void fetchLaporan(true)}
          disabled={refreshing}
          className="inline-flex items-center gap-2 self-start sm:self-auto px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 cursor-pointer"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
          />
          Segarkan
        </button>
      </div>

      {/* TABS */}
      <div className="flex flex-wrap gap-2">
        {(
          ["Semua", "Disetujui", "Menunggu", "Revisi", "Ditolak"] as FilterTab[]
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
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                active
                  ? "bg-[#0284c7] text-white shadow-xs"
                  : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50"
              }`}
            >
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
            placeholder="Cari nama, email, judul laporan, atau mentor..."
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

          {((isPengujian && subBagianFilter !== "semua") ||
            mentorFilter !== "semua" ||
            search) && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setSubBagianFilter("semua");
                setMentorFilter("semua");
                setCurrentPage(1);
              }}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 cursor-pointer"
              title="Reset Filter"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* TABLE */}
      <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-4">Peserta</th>
                <th className="py-3.5 px-4">
                  {isPengujian ? "Sub-Bagian" : "Formasi"}
                </th>
                <th className="py-3.5 px-4 whitespace-nowrap">
                  Periode Magang
                </th>
                <th className="py-3.5 px-4">Judul / File</th>
                <th className="py-3.5 px-4">Mentor</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Status</th>
                <th className="py-3.5 px-4 text-right whitespace-nowrap">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs sm:text-sm">
              {paginatedData.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    <FileText className="w-8 h-8 mx-auto mb-2 opacity-40" />
                    Belum ada laporan akhir peserta {unitShortName}.
                  </td>
                </tr>
              ) : (
                paginatedData.map((item) => (
                  <tr
                    key={item._id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                  >
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-slate-900 dark:text-white">
                        {item.user?.name || "Peserta"}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {item.user?.email || "-"}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      {isPengujian ? (
                        <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-teal-50 text-teal-700 border border-teal-200">
                          {item.subPosisi || "-"}
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-sky-50 text-[#0284c7] border border-sky-200">
                          {formatPosisiLabel(item.posisi || effectiveUnit) ||
                            unitShortName}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                      {item.tanggalMulaiMagang ||
                      item.tanggalSelesaiMagang ? (
                        <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200">
                          <Calendar className="w-3.5 h-3.5 text-[#0284c7] shrink-0" />
                          {formatPeriodeDate(item.tanggalMulaiMagang)} –{" "}
                          {formatPeriodeDate(item.tanggalSelesaiMagang)}
                        </span>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 max-w-[260px]">
                      <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                        {item.judul || item.fileName || "Laporan Akhir"}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300">
                      {item.mentor?.name ||
                        item.approvedByMentor?.name ||
                        "Belum ditetapkan"}
                    </td>
                    <td className="py-3.5 px-4">
                      {item.status === "Disetujui" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3" />
                          Disetujui
                        </span>
                      ) : item.status === "Ditolak" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                          <XCircle className="w-3 h-3" />
                          Ditolak
                        </span>
                      ) : item.status === "Revisi" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                          <Clock className="w-3 h-3" />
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
                      <button
                        type="button"
                        onClick={() => setSelectedLaporan(item)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-[#0284c7] hover:bg-sky-700 text-white cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Detail / PDF
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <PaginationFooter
          totalItems={filteredData.length}
          currentPage={safePage}
          itemsPerPage={ITEMS_PER_PAGE}
          onPageChange={setCurrentPage}
          itemLabel="laporan"
        />
      </div>

      {selectedLaporan && (
        <AdminLaporanAkhirModal
          laporan={selectedLaporan}
          roleScope="admin_unit"
          onClose={() => setSelectedLaporan(null)}
        />
      )}
    </div>
  );
}

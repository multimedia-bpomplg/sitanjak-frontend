"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Eye,
  FlaskConical,
  MessageSquareHeart,
  RefreshCw,
  RotateCcw,
  Search,
  Star,
  Users,
  X,
} from "lucide-react";
import AdminFeedbackModal, {
  type AdminFeedbackItem,
} from "@/components/admin/AdminFeedbackModal";
import PaginationFooter from "@/components/dashboard/PaginationFooter";
import { TablePageSkeleton } from "@/components/dashboard/skeletons";
import { showToast } from "@/components/ui/toastDashboard";
import {
  formatAdminUnitShortName,
  isFungsiPengujianUnit,
} from "@/lib/adminUnitHelper";
import { parseJwtPayload } from "@/lib/authSession";
import { formatPosisiLabel } from "@/services/formasiService";

interface FeedbackPesertaSummary {
  _id: string;
  name: string;
  email: string;
  posisi?: string;
  subPosisi?: string;
  mentor?: { _id?: string; name?: string; email?: string } | null;
  totalFeedback: number;
  sentToMentor: number;
  notSentToMentor: number;
  responded: number;
  unresponded: number;
  feedbackMonths: string[];
  lastFeedbackDate: string | null;
}

interface FeedbackStats {
  total: number;
  responded: number;
  unresponded: number;
}

interface EnrichedFeedback extends AdminFeedbackItem {
  posisi?: string;
  subPosisi?: string;
}

const PENGUJIAN_SUB_BAGIAN = [
  "Mikrobiologi",
  "Pangan dan Air",
  "Obat Tradisional dan Suplemen Kesehatan",
  "Kosmetika",
  "Obat",
] as const;

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "";
const ITEMS_PER_PAGE = 10;

export default function AdminUnitViewFeedbackPage() {
  const [unitFormasi, setUnitFormasi] = useState<string>("");
  const [summaries, setSummaries] = useState<FeedbackPesertaSummary[]>([]);
  const [allFeedbacks, setAllFeedbacks] = useState<EnrichedFeedback[]>([]);
  const [stats, setStats] = useState<FeedbackStats>({
    total: 0,
    responded: 0,
    unresponded: 0,
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [search, setSearch] = useState("");
  const [subBagianFilter, setSubBagianFilter] = useState("semua");
  const [mentorFilter, setMentorFilter] = useState("semua");
  const [currentPage, setCurrentPage] = useState(1);

  const [selectedPeserta, setSelectedPeserta] =
    useState<FeedbackPesertaSummary | null>(null);

  useEffect(() => {
    const token = localStorage.getItem("token") || "";
    const payload = parseJwtPayload(token);
    if (typeof payload?.unitFormasi === "string" && payload.unitFormasi.trim()) {
      setUnitFormasi(payload.unitFormasi.trim());
    }
  }, []);

  const effectiveUnit = unitFormasi || summaries[0]?.posisi || "";
  const isPengujian = isFungsiPengujianUnit(effectiveUnit);
  const unitShortName = formatAdminUnitShortName(effectiveUnit);

  const fetchData = useCallback(async (isManual = false) => {
    try {
      if (isManual) setRefreshing(true);
      else setLoading(true);

      const token = localStorage.getItem("token");
      const headers = { Authorization: `Bearer ${token}` };

      const [resSum, resStats, resAll] = await Promise.all([
        fetch(`${API_BASE}/admin-unit/feedback/peserta-summary`, {
          headers,
        }),
        fetch(`${API_BASE}/admin-unit/feedback/statistics`, { headers }),
        fetch(`${API_BASE}/admin-unit/feedback`, { headers }),
      ]);

      if (!resSum.ok || !resAll.ok) {
        throw new Error("Gagal mengambil data feedback unit");
      }

      const [jsonSum, jsonStats, jsonAll] = await Promise.all([
        resSum.json(),
        resStats.ok ? resStats.json() : Promise.resolve({}),
        resAll.json(),
      ]);

      setSummaries(Array.isArray(jsonSum) ? jsonSum : []);
      setAllFeedbacks(Array.isArray(jsonAll) ? jsonAll : []);
      setStats({
        total: Number(jsonStats?.total || 0),
        responded: Number(jsonStats?.responded || 0),
        unresponded: Number(jsonStats?.unresponded || 0),
      });
    } catch (err) {
      showToast.error(
        err instanceof Error ? err.message : "Gagal memuat feedback unit",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const mentorOptions = useMemo(() => {
    const set = new Set<string>();
    for (const s of summaries) {
      if (s.mentor?.name) set.add(s.mentor.name);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "id-ID"));
  }, [summaries]);

  const filteredData = useMemo(() => {
    const q = search.trim().toLowerCase();
    return summaries.filter((s) => {
      if (
        isPengujian &&
        subBagianFilter !== "semua" &&
        (s.subPosisi || "").toLowerCase() !== subBagianFilter.toLowerCase()
      ) {
        return false;
      }
      if (mentorFilter !== "semua" && (s.mentor?.name || "") !== mentorFilter) {
        return false;
      }
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        (s.subPosisi || "").toLowerCase().includes(q) ||
        (s.mentor?.name || "").toLowerCase().includes(q)
      );
    });
  }, [summaries, isPengujian, subBagianFilter, mentorFilter, search]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredData.length / ITEMS_PER_PAGE),
  );
  const safePage = Math.min(currentPage, totalPages);

  const paginatedData = useMemo(() => {
    const start = (safePage - 1) * ITEMS_PER_PAGE;
    return filteredData.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredData, safePage]);

  const selectedFeedbacks = useMemo(() => {
    if (!selectedPeserta) return [];
    const emailLower = selectedPeserta.email.trim().toLowerCase();
    return allFeedbacks.filter(
      (f) =>
        f.user?._id === selectedPeserta._id ||
        (f.user?.email || "").trim().toLowerCase() === emailLower,
    );
  }, [selectedPeserta, allFeedbacks]);

  if (loading) {
    return (
      <TablePageSkeleton
        title={`Pemantauan Feedback ${unitShortName}`}
        subtitle={`Memuat ulasan dan feedback peserta formasi ${unitShortName}...`}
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
            Feedback &amp; Ulasan {unitShortName}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isPengujian
              ? "Pemantauan ulasan kepuasan peserta dan respon mentor pada 5 sub-bagian pengujian."
              : `Pemantauan ulasan kepuasan peserta dan respon mentor formasi ${unitShortName}.`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void fetchData(true)}
          disabled={refreshing}
          className="inline-flex items-center gap-2 self-start sm:self-auto px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 cursor-pointer"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
          />
          Segarkan
        </button>
      </div>

      {/* KPI */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Total Feedback
            </p>
            <p className="text-3xl font-extrabold text-slate-900 dark:text-white mt-1 tabular-nums">
              {stats.total}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-sky-50 text-[#0284c7]">
            <MessageSquareHeart className="w-6 h-6" />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Sudah Direspon Mentor
            </p>
            <p className="text-3xl font-extrabold text-emerald-600 mt-1 tabular-nums">
              {stats.responded}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="w-6 h-6" />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Belum Direspon Mentor
            </p>
            <p className="text-3xl font-extrabold text-amber-600 mt-1 tabular-nums">
              {stats.unresponded}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-amber-50 text-amber-600">
            <Clock className="w-6 h-6" />
          </div>
        </div>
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
            placeholder={
              isPengujian
                ? "Cari peserta, email, sub-bagian, atau mentor..."
                : "Cari peserta, email, atau mentor..."
            }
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
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 hover:bg-slate-50 cursor-pointer"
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
                <th className="py-3.5 px-4">Mentor</th>
                <th className="py-3.5 px-4">Jumlah Bulan</th>
                <th className="py-3.5 px-4">Status Respon</th>
                <th className="py-3.5 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs sm:text-sm">
              {paginatedData.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    <Users className="w-8 h-8 mx-auto mb-2 opacity-40" />
                    Belum ada data feedback peserta {unitShortName}.
                  </td>
                </tr>
              ) : (
                paginatedData.map((row) => (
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
                      {row.mentor?.name || "Belum ditetapkan"}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-semibold text-slate-700 dark:text-slate-200">
                      <span className="inline-flex items-center gap-1">
                        <Star className="w-3.5 h-3.5 text-amber-500" />
                        {row.totalFeedback} ulasan
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                      <div className="inline-flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full whitespace-nowrap bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                          {row.responded} direspon
                        </span>
                        {row.unresponded > 0 && (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full whitespace-nowrap bg-amber-50 text-amber-700 border border-amber-200 font-semibold">
                            {row.unresponded} menunggu
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedPeserta(row)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-[#0284c7] hover:bg-sky-700 text-white cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Detail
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
          itemLabel="peserta"
        />
      </div>

      {selectedPeserta && (
        <AdminFeedbackModal
          pesertaName={selectedPeserta.name}
          pesertaEmail={selectedPeserta.email}
          feedbacks={selectedFeedbacks}
          onClose={() => setSelectedPeserta(null)}
        />
      )}
    </div>
  );
}

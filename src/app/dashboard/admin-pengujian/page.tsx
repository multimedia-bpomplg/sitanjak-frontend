"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BookOpenCheck,
  CalendarClock,
  CheckCircle2,
  FlaskConical,
  MessageSquareHeart,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  UserCheck,
  Users,
} from "lucide-react";
import { AdminDashboardSkeleton } from "@/components/dashboard/skeletons";
import SubBagianBarChart, {
  type SubBagianChartItem,
} from "@/components/admin-pengujian/SubBagianBarChart";
import { showToast } from "@/components/ui/toastDashboard";
import {
  BULAN_OPTIONS,
  collectAvailableYears,
  FilterBulan,
  FilterTahun,
  matchesPeriodeFilter,
} from "@/lib/pesertaFilter";

interface MentorStat {
  _id: string;
  name: string;
  email: string;
  status: string;
  total: number;
  aktif: number;
  belumMulai: number;
  selesai: number;
}

interface SubBagianStat {
  title: string;
  total: number;
  aktif: number;
  belumMulai: number;
  selesai: number;
  tanpaMentor: number;
}

interface PesertaAkanSelesaiItem {
  pendaftaranId: string;
  nama: string;
  email: string;
  posisi: string;
  subPosisi: string;
  asal: { jenis?: string; nama?: string } | null;
  tanggalMulaiMagang: string;
  tanggalSelesaiMagang: string;
  sisaHari: number;
  mentor: { name?: string; email?: string; posisiMentor?: string } | null;
  hasSuratSelesai: boolean;
  hasSertifikat: boolean;
}

interface ChartPesertaItem {
  subPosisi: string;
  effectiveStatus: "Sedang Magang" | "Belum Mulai" | "Selesai Magang";
  tanggalMulaiMagang: string;
  tanggalSelesaiMagang: string;
  hasMentor: boolean;
}

interface PengujianDashboardResponse {
  admin: { name?: string; email?: string } | null;
  summary: {
    totalPesertaDisetujui: number;
    pesertaSedangMagang: number;
    pesertaBelumMulai: number;
    pesertaSelesai: number;
    pesertaTanpaMentor: number;
    pesertaAkanSelesaiH10: number;
    totalAkunPeserta: number;
    akunPesertaAktif: number;
    totalMentor: number;
    mentorAktif: number;
    totalLogbook: number;
    logbookMenunggu: number;
    totalLaporanAkhir: number;
    laporanAkhirMenunggu: number;
    totalFeedback: number;
    feedbackBelumDirespon: number;
  };
  subBagianStats: SubBagianStat[];
  chartPeserta?: ChartPesertaItem[];
  mentorStats?: MentorStat[];
  pesertaAkanSelesai: PesertaAkanSelesaiItem[];
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "";

const SHORT_MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

function formatShortDate(dateStr?: string): string {
  if (!dateStr) return "-";
  const d = new Date(dateStr.includes("T") ? dateStr : `${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function AdminPengujianDashboardPage() {
  const [data, setData] = useState<PengujianDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [chartTahun, setChartTahun] = useState<FilterTahun>("semua");
  const [chartBulan, setChartBulan] = useState<FilterBulan>("semua");
  const [chartSubBagian, setChartSubBagian] = useState<string>("semua");

  const loadDashboard = useCallback(async (isManual = false) => {
    try {
      if (isManual) setRefreshing(true);
      else setLoading(true);

      const token = localStorage.getItem("token");
      const res = await fetch(`${API_BASE}/admin-pengujian/dashboard-summary`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });

      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.summary) {
        throw new Error(
          json?.message || "Gagal memuat ringkasan dashboard pengujian",
        );
      }
      setData(json);
    } catch (err) {
      showToast.error(
        err instanceof Error
          ? err.message
          : "Gagal memuat ringkasan dashboard pengujian",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const summary = data?.summary;
  const subBagianStats = useMemo(
    () => data?.subBagianStats || [],
    [data?.subBagianStats],
  );
  const chartPeserta = useMemo(
    () => data?.chartPeserta || [],
    [data?.chartPeserta],
  );
  const mentorStats = data?.mentorStats || [];
  const pesertaAkanSelesai = data?.pesertaAkanSelesai || [];

  const availableChartYears = useMemo(
    () => collectAvailableYears(chartPeserta),
    [chartPeserta],
  );

  const subBagianOptions = useMemo(
    () => subBagianStats.map((s) => s.title),
    [subBagianStats],
  );

  const isMonthlySubBagianMode = chartSubBagian !== "semua";

  const chartPresentation = useMemo<{
    items: SubBagianChartItem[];
    summaryTotal?: number;
    summaryAktif?: number;
  }>(() => {
    const accumulate = (target: SubBagianChartItem, item: ChartPesertaItem) => {
      target.total += 1;
      if (item.effectiveStatus === "Sedang Magang") target.aktif += 1;
      else if (item.effectiveStatus === "Belum Mulai") target.belumMulai += 1;
      else target.selesai += 1;
      if (!item.hasMentor) target.tanpaMentor += 1;
    };

    if (isMonthlySubBagianMode) {
      const subPeserta = chartPeserta.filter(
        (item) => item.subPosisi === chartSubBagian,
      );
      const monthsToRender =
        chartBulan === "semua"
          ? BULAN_OPTIONS
          : BULAN_OPTIONS.filter((b) => b.value === chartBulan);

      const monthlyItems: SubBagianChartItem[] = monthsToRender.map((b) => {
        const row: SubBagianChartItem = {
          title:
            chartTahun !== "semua" ? `${b.label} ${chartTahun}` : b.label,
          axisLabel:
            monthsToRender.length > 1
              ? SHORT_MONTH_LABELS[b.value - 1]
              : b.label,
          targetSubPosisi: chartSubBagian,
          total: 0,
          aktif: 0,
          belumMulai: 0,
          selesai: 0,
          tanpaMentor: 0,
        };

        for (const item of subPeserta) {
          if (matchesPeriodeFilter(item, b.value, chartTahun)) {
            accumulate(row, item);
          }
        }
        return row;
      });

      const uniqueFiltered = subPeserta.filter((item) =>
        matchesPeriodeFilter(item, chartBulan, chartTahun),
      );
      return {
        items: monthlyItems,
        summaryTotal: uniqueFiltered.length,
        summaryAktif: uniqueFiltered.filter(
          (item) => item.effectiveStatus === "Sedang Magang",
        ).length,
      };
    }

    const hasPeriodeFilter =
      chartTahun !== "semua" || chartBulan !== "semua";

    if (!hasPeriodeFilter || !data?.chartPeserta) {
      return { items: subBagianStats };
    }

    const map = new Map<string, SubBagianChartItem>();
    for (const s of subBagianStats) {
      map.set(s.title, {
        title: s.title,
        total: 0,
        aktif: 0,
        belumMulai: 0,
        selesai: 0,
        tanpaMentor: 0,
      });
    }

    for (const item of chartPeserta) {
      if (!matchesPeriodeFilter(item, chartBulan, chartTahun)) continue;

      if (!map.has(item.subPosisi)) {
        map.set(item.subPosisi, {
          title: item.subPosisi,
          total: 0,
          aktif: 0,
          belumMulai: 0,
          selesai: 0,
          tanpaMentor: 0,
        });
      }

      accumulate(map.get(item.subPosisi)!, item);
    }

    return { items: Array.from(map.values()) };
  }, [
    chartBulan,
    chartPeserta,
    chartSubBagian,
    chartTahun,
    data?.chartPeserta,
    isMonthlySubBagianMode,
    subBagianStats,
  ]);

  const hasChartFilter =
    chartTahun !== "semua" ||
    chartBulan !== "semua" ||
    chartSubBagian !== "semua";

  const chartScopeLabel = useMemo(() => {
    const parts: string[] = [
      chartSubBagian === "semua" ? "5 Sub-Bagian Laboratorium" : chartSubBagian,
    ];
    if (chartBulan !== "semua") {
      const monthName = BULAN_OPTIONS.find((b) => b.value === chartBulan)?.label;
      if (monthName) parts.push(monthName);
    }
    if (chartTahun !== "semua") {
      parts.push(String(chartTahun));
    }
    return parts.join(" • ");
  }, [chartBulan, chartSubBagian, chartTahun]);

  const handleResetChartFilter = () => {
    setChartTahun("semua");
    setChartBulan("semua");
    setChartSubBagian("semua");
  };

  if (loading) {
    return <AdminDashboardSkeleton />;
  }

  return (
    <div className="space-y-6">
      {/* ================= HERO HEADER ================= */}
      <div className="rounded-3xl bg-linear-to-r from-[#0284c7] via-sky-600 to-teal-600 p-6 sm:p-7 text-white shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-bold tracking-wide">
            <FlaskConical className="w-3.5 h-3.5" />
            <span>ADMIN FORMASI FUNGSI PENGUJIAN</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Selamat Datang, {data?.admin?.name || "Admin Pengujian"}
          </h1>
          <p className="text-xs sm:text-sm text-sky-100 max-w-2xl">
            Pantau peserta magang di seluruh 5 sub-bagian laboratorium{" "}
            <strong>Fungsi Pengujian</strong> serta sesuaikan penempatan
            mentor pembimbing secara langsung.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadDashboard(true)}
          disabled={refreshing}
          className="inline-flex items-center gap-2 self-start md:self-auto px-4 py-2.5 rounded-xl text-xs font-bold bg-white text-[#0284c7] hover:bg-sky-50 shadow-xs transition disabled:opacity-60 cursor-pointer shrink-0"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
          />
          Segarkan Data
        </button>
      </div>

      {/* ================= KPI GRID ================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          href="/dashboard/admin-pengujian/ViewPeserta"
          className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex items-center justify-between shadow-2xs hover:border-sky-300 dark:hover:border-sky-700 transition"
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Peserta Pengujian
            </p>
            <p className="text-3xl font-extrabold text-slate-900 dark:text-white mt-1 tabular-nums">
              {summary?.totalPesertaDisetujui ?? 0}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              {summary?.pesertaSedangMagang ?? 0} aktif •{" "}
              {summary?.pesertaBelumMulai ?? 0} belum mulai •{" "}
              {summary?.pesertaSelesai ?? 0} selesai
            </p>
          </div>
          <div className="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-[#0284c7]">
            <Users className="w-6 h-6" />
          </div>
        </Link>

        <Link
          href="/dashboard/admin-pengujian/ViewPeserta?tab=Tanpa+Mentor"
          className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex items-center justify-between shadow-2xs hover:border-amber-300 dark:hover:border-amber-700 transition"
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Belum Ada Mentor
            </p>
            <p className="text-3xl font-extrabold text-amber-600 dark:text-amber-400 mt-1 tabular-nums">
              {summary?.pesertaTanpaMentor ?? 0}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              {summary?.mentorAktif ?? 0} dari {summary?.totalMentor ?? 0}{" "}
              mentor Pengujian aktif
            </p>
          </div>
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600">
            <UserCheck className="w-6 h-6" />
          </div>
        </Link>

        <Link
          href="/dashboard/admin-pengujian/ViewLogbook"
          className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex items-center justify-between shadow-2xs hover:border-emerald-300 dark:hover:border-emerald-700 transition"
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Logbook &amp; Laporan
            </p>
            <p className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
              {summary?.totalLogbook ?? 0}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              {summary?.logbookMenunggu ?? 0} logbook menunggu •{" "}
              {summary?.laporanAkhirMenunggu ?? 0} laporan menunggu
            </p>
          </div>
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600">
            <BookOpenCheck className="w-6 h-6" />
          </div>
        </Link>

        <Link
          href="/dashboard/admin-pengujian/ViewFeedback"
          className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex items-center justify-between shadow-2xs hover:border-indigo-300 dark:hover:border-indigo-700 transition"
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Feedback Peserta
            </p>
            <p className="text-3xl font-extrabold text-indigo-600 dark:text-indigo-400 mt-1 tabular-nums">
              {summary?.totalFeedback ?? 0}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              {summary?.feedbackBelumDirespon ?? 0} belum direspon mentor
            </p>
          </div>
          <div className="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600">
            <MessageSquareHeart className="w-6 h-6" />
          </div>
        </Link>
      </div>

      {/* ================= FILTER GRAFIK SUB-BAGIAN ================= */}
      <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200 shrink-0">
          <SlidersHorizontal className="w-4 h-4 text-[#0284c7]" />
          <span>Filter Grafik Sub-Bagian</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 lg:flex lg:items-center gap-2.5 flex-1 lg:justify-end">
          <select
            value={chartTahun}
            onChange={(e) => {
              const val = e.target.value;
              setChartTahun(val === "semua" ? "semua" : Number(val));
            }}
            aria-label="Filter tahun grafik"
            className="px-3 py-2 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7] lg:w-36"
          >
            <option value="semua">Semua Tahun</option>
            {availableChartYears.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>

          <select
            value={chartBulan}
            onChange={(e) => {
              const val = e.target.value;
              setChartBulan(val === "semua" ? "semua" : Number(val));
            }}
            aria-label="Filter bulan grafik"
            className="px-3 py-2 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7] lg:w-40"
          >
            <option value="semua">Semua Bulan</option>
            {BULAN_OPTIONS.map((b) => (
              <option key={b.value} value={b.value}>
                {b.label}
              </option>
            ))}
          </select>

          <select
            value={chartSubBagian}
            onChange={(e) => setChartSubBagian(e.target.value)}
            aria-label="Filter sub-bagian grafik"
            className="px-3 py-2 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7] lg:w-64"
          >
            <option value="semua">Semua Sub-Bagian</option>
            {subBagianOptions.map((sub) => (
              <option key={sub} value={sub}>
                {sub}
              </option>
            ))}
          </select>

          {hasChartFilter && (
            <button
              type="button"
              onClick={handleResetChartFilter}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#0284c7] bg-sky-50 hover:bg-sky-100 border border-sky-200 dark:bg-sky-950/40 dark:border-sky-800 dark:text-sky-300 transition cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* ================= GRAFIK BATANG 5 SUB-BAGIAN ================= */}
      <SubBagianBarChart
        items={chartPresentation.items}
        heading={
          isMonthlySubBagianMode
            ? `Grafik Peserta per Bulan — ${chartSubBagian}`
            : "Grafik Peserta per Sub-Bagian Pengujian"
        }
        scopeLabel={chartScopeLabel}
        summaryTotal={chartPresentation.summaryTotal}
        summaryAktif={chartPresentation.summaryAktif}
      />

      {/* ================= REKAP 5 SUB-BAGIAN PENGUJIAN ================= */}
      <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <FlaskConical className="w-5 h-5 text-teal-600" />
              Distribusi 5 Sub-Bagian Fungsi Pengujian
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Klik salah satu sub-bagian untuk memantau dan menyesuaikan mentor
              peserta pada unit laboratorium tersebut.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {subBagianStats.map((sub) => (
            <Link
              key={sub.title}
              href={`/dashboard/admin-pengujian/ViewPeserta?subPosisi=${encodeURIComponent(sub.title)}`}
              className="group rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 hover:bg-white dark:hover:bg-slate-800 hover:border-teal-300 dark:hover:border-teal-700 p-4 transition shadow-2xs"
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-teal-700 dark:group-hover:text-teal-300 transition">
                  {sub.title}
                </h3>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-teal-50 text-teal-700 border border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800 tabular-nums shrink-0">
                  {sub.total} Peserta
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5 mt-3.5 pt-3.5 border-t border-slate-200/80 dark:border-slate-700/70">
                <div className="rounded-xl bg-white/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-700/60 px-2.5 py-2 text-center">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Aktif
                  </p>
                  <p className="text-xl font-extrabold text-sky-600 dark:text-sky-400 tabular-nums mt-0.5">
                    {sub.aktif}
                  </p>
                </div>
                <div className="rounded-xl bg-white/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-700/60 px-2.5 py-2 text-center">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Belum Magang
                  </p>
                  <p className="text-xl font-extrabold text-amber-600 dark:text-amber-400 tabular-nums mt-0.5">
                    {sub.belumMulai}
                  </p>
                </div>
                <div className="rounded-xl bg-white/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-700/60 px-2.5 py-2 text-center">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Selesai
                  </p>
                  <p className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                    {sub.selesai}
                  </p>
                </div>
              </div>

              {sub.tanpaMentor > 0 && (
                <p className="mt-2 text-[11px] font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />
                  {sub.tanpaMentor} peserta belum memiliki mentor
                </p>
              )}
            </Link>
          ))}
        </div>
      </div>

      {/* ================= PESERTA AKAN SELESAI H-10 + AKSES CEPAT ================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-rose-500" />
              Peserta Akan Selesai (H-10)
            </h2>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-600 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800">
              {pesertaAkanSelesai.length}
            </span>
          </div>

          {pesertaAkanSelesai.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              <CheckCircle2 className="w-7 h-7 mx-auto mb-2 text-emerald-500 opacity-70" />
              Tidak ada peserta Fungsi Pengujian yang mendekati selesai dalam 10
              hari ke depan.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {pesertaAkanSelesai.map((item) => (
                <div
                  key={`${item.pendaftaranId}-${item.email}`}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {item.nama}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {item.subPosisi || "Fungsi Pengujian"} • Mentor:{" "}
                      {item.mentor?.name || "Belum ditentukan"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[11px] text-slate-500">
                      {formatShortDate(item.tanggalSelesaiMagang)}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-600 border border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800">
                      {item.sisaHari === 0 ? "Hari ini" : `H-${item.sisaHari}`}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Daftar Mentor & Total Peserta Bimbingan */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-[#0284c7]" />
              Mentor Pengujian &amp; Bimbingan
            </h2>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-sky-50 text-[#0284c7] border border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800 tabular-nums">
              {mentorStats.length} Mentor
            </span>
          </div>

          {mentorStats.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              <Users className="w-7 h-7 mx-auto mb-2 opacity-40" />
              Belum ada mentor yang terdaftar di formasi Fungsi Pengujian.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {mentorStats.map((m) => (
                <Link
                  key={m._id}
                  href={`/dashboard/admin-pengujian/ViewPeserta?mentor=${encodeURIComponent(m._id)}`}
                  className="flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 hover:bg-sky-50/70 dark:hover:bg-sky-950/30 hover:border-sky-200 dark:hover:border-sky-800 transition"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {m.name}
                      </p>
                      {m.status === "Nonaktif" && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-rose-50 text-rose-600 border border-rose-200">
                          Nonaktif
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {m.aktif} aktif • {m.belumMulai} belum mulai • {m.selesai}{" "}
                      selesai
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-xs font-extrabold bg-teal-50 text-teal-700 border border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800 tabular-nums shrink-0">
                    {m.total} Peserta
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

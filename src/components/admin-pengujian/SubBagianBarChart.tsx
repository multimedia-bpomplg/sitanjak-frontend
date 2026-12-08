"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Chart as ChartJS,
  type ChartData,
  type ChartEvent,
  type ChartOptions,
  type Plugin,
  type ScriptableContext,
  registerables,
} from "chart.js";
import { Bar } from "react-chartjs-2";

ChartJS.register(...registerables);

const barValueLabelsPlugin: Plugin<"bar"> = {
  id: "subBagianBarValueLabels",
  afterDatasetsDraw(chart) {
    const { ctx } = chart;
    const meta = chart.getDatasetMeta(0);
    if (!meta?.data) return;

    const isDark =
      typeof document !== "undefined" &&
      document.documentElement.classList.contains("dark");

    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";

    meta.data.forEach((element, index) => {
      const val = chart.data.datasets[0]?.data?.[index];
      if (typeof val !== "number") return;
      const pos = element.tooltipPosition(true);
      if (pos.x == null) return;

      if (val > 0) {
        ctx.font = "700 12px Inter, ui-sans-serif, system-ui, sans-serif";
        ctx.fillStyle = isDark ? "#93c5fd" : "#1e3a8a";
      } else {
        ctx.font = "600 11px Inter, ui-sans-serif, system-ui, sans-serif";
        ctx.fillStyle = isDark ? "#64748b" : "#94a3b8";
      }

      ctx.fillText(String(val), pos.x, element.y - 6);
    });

    ctx.restore();
  },
};

export interface SubBagianChartItem {
  title: string;
  axisLabel?: string | string[];
  targetSubPosisi?: string;
  total: number;
  aktif: number;
  belumMulai: number;
  selesai: number;
  tanpaMentor: number;
}

interface SubBagianBarChartProps {
  items: SubBagianChartItem[];
  heading?: string;
  scopeLabel?: string;
  summaryTotal?: number;
  summaryAktif?: number;
  className?: string;
  chartHeightClassName?: string;
}

function formatAxisLabel(title: string): string | string[] {
  if (title === "Obat Tradisional dan Suplemen Kesehatan") {
    return ["Obat Tradisional &", "Suplemen Kesehatan"];
  }
  if (title === "Pangan dan Air") {
    return "Pangan & Air";
  }
  return title;
}

export default function SubBagianBarChart({
  items,
  heading,
  scopeLabel,
  summaryTotal,
  summaryAktif,
  className,
  chartHeightClassName,
}: SubBagianBarChartProps) {
  const router = useRouter();

  const totalSemua = useMemo(
    () =>
      typeof summaryTotal === "number"
        ? summaryTotal
        : items.reduce((acc, item) => acc + (item.total || 0), 0),
    [items, summaryTotal],
  );
  const totalAktif = useMemo(
    () =>
      typeof summaryAktif === "number"
        ? summaryAktif
        : items.reduce((acc, item) => acc + (item.aktif || 0), 0),
    [items, summaryAktif],
  );

  const maxTotal = useMemo(
    () => Math.max(0, ...items.map((item) => item.total || 0)),
    [items],
  );

  const chartData: ChartData<"bar", number[], string | string[]> = useMemo(
    () => ({
      labels: items.map(
        (item) => item.axisLabel ?? formatAxisLabel(item.title),
      ),
      datasets: [
        {
          label: "Total Peserta",
          data: items.map((item) => item.total || 0),
          backgroundColor: (context: ScriptableContext<"bar">) => {
            const isDark =
              typeof document !== "undefined" &&
              document.documentElement.classList.contains("dark");
            const { ctx, chartArea } = context.chart;
            if (!chartArea) {
              return isDark
                ? "rgba(59, 130, 246, 0.55)"
                : "rgba(37, 99, 235, 0.55)";
            }

            const meta = context.chart.getDatasetMeta(context.datasetIndex);
            const barEl = meta?.data?.[context.dataIndex] as
              | { y?: number; base?: number }
              | undefined;

            const topY =
              typeof barEl?.y === "number" && Number.isFinite(barEl.y)
                ? barEl.y
                : chartArea.top;
            const bottomY =
              typeof barEl?.base === "number" && Number.isFinite(barEl.base)
                ? barEl.base
                : chartArea.bottom;

            if (Math.abs(bottomY - topY) < 1) {
              return isDark
                ? "rgba(59, 130, 246, 0.2)"
                : "rgba(37, 99, 235, 0.16)";
            }

            const gradient = ctx.createLinearGradient(0, topY, 0, bottomY);
            if (isDark) {
              gradient.addColorStop(0, "rgba(59, 130, 246, 0.88)");
              gradient.addColorStop(0.55, "rgba(37, 99, 235, 0.36)");
              gradient.addColorStop(1, "rgba(30, 58, 138, 0.08)");
            } else {
              gradient.addColorStop(0, "rgba(37, 99, 235, 0.85)");
              gradient.addColorStop(0.55, "rgba(59, 130, 246, 0.34)");
              gradient.addColorStop(1, "rgba(219, 234, 254, 0.12)");
            }
            return gradient;
          },
          hoverBackgroundColor: "rgba(29, 78, 216, 0.82)",
          borderColor: "#2563eb",
          hoverBorderColor: "#1d4ed8",
          borderWidth: 1.6,
          borderRadius: 10,
          borderSkipped: false,
          maxBarThickness: 68,
          barPercentage: 0.58,
          categoryPercentage: 0.7,
        },
      ],
    }),
    [items],
  );

  const chartOptions: ChartOptions<"bar"> = useMemo(() => {
    const isDark =
      typeof document !== "undefined" &&
      document.documentElement.classList.contains("dark");

    return {
      responsive: true,
      maintainAspectRatio: false,
      interaction: {
        mode: "index",
        intersect: false,
      },
      layout: {
        padding: { top: 26, left: 10, right: 10, bottom: 2 },
      },
      animation: {
        duration: 450,
      },
      onHover: (event: ChartEvent, elements) => {
        const target = event.native?.target as HTMLElement | null;
        if (target) {
          target.style.cursor = elements.length > 0 ? "pointer" : "default";
        }
      },
      onClick: (_event, elements) => {
        if (!elements || elements.length === 0) return;
        const idx = elements[0].index;
        const picked = items[idx];
        if (!picked) return;
        const subTarget = picked.targetSubPosisi ?? picked.title;
        if (subTarget === "__none__") {
          router.push("/dashboard/admin-unit/ViewPeserta");
          return;
        }
        router.push(
          `/dashboard/admin-unit/ViewPeserta?subPosisi=${encodeURIComponent(subTarget)}`,
        );
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: isDark
            ? "rgba(15, 23, 42, 0.96)"
            : "rgba(255, 255, 255, 0.98)",
          titleColor: isDark ? "#f8fafc" : "#0f172a",
          bodyColor: isDark ? "#cbd5e1" : "#475569",
          borderColor: isDark
            ? "rgba(51, 65, 85, 0.9)"
            : "rgba(226, 232, 240, 1)",
          borderWidth: 1,
          cornerRadius: 12,
          padding: 12,
          caretSize: 6,
          displayColors: false,
          titleFont: {
            size: 13,
            weight: "bold",
          },
          bodyFont: {
            size: 11.5,
          },
          callbacks: {
            title: (tooltipItems) => {
              const idx = tooltipItems?.[0]?.dataIndex ?? -1;
              const row = items[idx];
              if (!row) return "";
              return `${row.total} Peserta`;
            },
            afterTitle: (tooltipItems) => {
              const idx = tooltipItems?.[0]?.dataIndex ?? -1;
              const row = items[idx];
              return row ? row.title : "";
            },
            label: (ctx) => {
              const row = items[ctx.dataIndex];
              if (!row) return `Total: ${ctx.parsed.y}`;
              return [
                `Aktif: ${row.aktif} • Belum mulai: ${row.belumMulai}`,
                `Selesai: ${row.selesai} • Tanpa mentor: ${row.tanpaMentor}`,
              ];
            },
          },
        },
      },
      scales: {
        x: {
          grid: {
            display: false,
          },
          border: {
            display: false,
          },
          ticks: {
            color: isDark ? "#94a3b8" : "#64748b",
            font: {
              size: 11,
              weight: 600,
            },
            padding: 8,
          },
        },
        y: {
          beginAtZero: true,
          suggestedMax: Math.max(4, maxTotal + 1),
          grid: {
            color: isDark
              ? "rgba(148, 163, 184, 0.1)"
              : "rgba(148, 163, 184, 0.16)",
          },
          border: {
            display: false,
            dash: [4, 4],
          },
          ticks: {
            precision: 0,
            stepSize: maxTotal <= 6 ? 1 : undefined,
            color: isDark ? "#94a3b8" : "#64748b",
            font: {
              size: 11,
              weight: 500,
            },
            padding: 10,
            callback: (value) => `${value}`,
          },
        },
      },
    };
  }, [items, maxTotal, router]);

  return (
    <div
      className={
        className ||
        "rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-2xs space-y-4"
      }
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white tracking-tight">
            {heading || "Grafik Peserta per Sub-Bagian Pengujian"}
          </h2>
          <p className="text-xs text-slate-400 dark:text-slate-400 mt-0.5">
            {scopeLabel || "5 Sub-Bagian Laboratorium"} • Total {totalSemua}{" "}
            peserta ({totalAktif} sedang aktif)
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs font-semibold text-slate-600 dark:text-slate-300 shrink-0">
          <div className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#2563eb] inline-block" />
            <span>Total Peserta</span>
          </div>
        </div>
      </div>

      <div className={chartHeightClassName || "h-64 sm:h-72 w-full"}>
        <Bar
          data={chartData}
          options={chartOptions}
          plugins={[barValueLabelsPlugin]}
        />
      </div>
    </div>
  );
}

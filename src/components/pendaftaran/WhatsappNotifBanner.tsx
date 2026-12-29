"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  MessageCircle,
  RefreshCw,
  Send,
  WifiOff,
} from "lucide-react";
import { showToast } from "@/components/ui/toastDashboard";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "";

export type WaGatewayStatus =
  | "connected"
  | "qr"
  | "disconnected"
  | "unknown";

export interface WaNotifPesertaLike {
  nama?: string;
  wa?: string;
  statusMagang?: string;
  waNotifStatus?: "pending" | "sent" | "failed" | string;
  waNotifError?: string;
}

export interface WaNotifPendaftaranLike {
  _id: string;
  status: string;
  peserta: WaNotifPesertaLike[];
}

export function getWaNotifSummary(
  status: string,
  pesertaList: WaNotifPesertaLike[] = [],
) {
  if (status !== "Disetujui") {
    return {
      sentCount: 0,
      failedCount: 0,
      pendingCount: 0,
      needsResendCount: 0,
    };
  }

  let sentCount = 0;
  let failedCount = 0;
  let pendingCount = 0;

  for (const p of pesertaList) {
    if (p.statusMagang === "Tidak Magang") continue;
    if (p.waNotifStatus === "sent") sentCount += 1;
    else if (p.waNotifStatus === "failed") failedCount += 1;
    else if (p.waNotifStatus === "pending") pendingCount += 1;
  }

  return {
    sentCount,
    failedCount,
    pendingCount,
    needsResendCount: failedCount + pendingCount,
  };
}

/**
 * Shared hook to track WhatsApp Gateway status, aggregate pending/failed WA notifications,
 * and trigger single or bulk resends once WhatsApp reconnects.
 */
export function useWhatsappResendManager<T extends WaNotifPendaftaranLike>({
  data,
  selected,
  setSelected,
  setData,
  loadData,
}: {
  data: T[];
  selected: T | null;
  setSelected: React.Dispatch<React.SetStateAction<T | null>>;
  setData: React.Dispatch<React.SetStateAction<T[]>>;
  loadData: (isManual?: boolean) => Promise<void>;
}) {
  const [waGatewayStatus, setWaGatewayStatus] =
    useState<WaGatewayStatus>("unknown");
  const [checkingWaStatus, setCheckingWaStatus] = useState(false);
  const [resendingWaId, setResendingWaId] = useState<string | null>(null);
  const [resendingBulkWa, setResendingBulkWa] = useState(false);

  const pendingSummary = useMemo(() => {
    let failedCount = 0;
    let pendingCount = 0;

    for (const item of data) {
      const s = getWaNotifSummary(item.status, item.peserta);
      failedCount += s.failedCount;
      pendingCount += s.pendingCount;
    }

    return {
      failedCount,
      pendingCount,
      needsResendCount: failedCount + pendingCount,
    };
  }, [data]);

  const checkWaGatewayStatus = useCallback(async (silent = false) => {
    try {
      if (!silent) setCheckingWaStatus(true);
      const token = localStorage.getItem("token");
      if (!token) return "unknown" as WaGatewayStatus;

      const res = await fetch(`${API_BASE}/whatsapp/qr`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return "unknown" as WaGatewayStatus;

      const json = await res.json();
      const rawStatus = String(json?.status || "disconnected").toLowerCase();
      const nextStatus: WaGatewayStatus =
        rawStatus === "connected"
          ? "connected"
          : rawStatus === "qr"
            ? "qr"
            : "disconnected";

      setWaGatewayStatus(nextStatus);

      if (!silent) {
        if (nextStatus === "connected") {
          showToast.success(
            "WhatsApp Gateway sudah tersambung. Tombol Kirim Ulang WA siap digunakan.",
          );
        } else {
          showToast.warning(
            "WhatsApp Gateway masih belum tersambung. Hubungkan QR WhatsApp terlebih dahulu.",
          );
        }
      }

      return nextStatus;
    } catch {
      return "unknown" as WaGatewayStatus;
    } finally {
      if (!silent) setCheckingWaStatus(false);
    }
  }, []);

  useEffect(() => {
    void checkWaGatewayStatus(true);
  }, [checkWaGatewayStatus]);

  // Auto-check reconnection on focus or every 15s while there are unsent WA notifications
  useEffect(() => {
    if (pendingSummary.needsResendCount === 0) return;

    const handleFocus = () => {
      void checkWaGatewayStatus(true);
    };
    window.addEventListener("focus", handleFocus);

    const intervalId =
      waGatewayStatus !== "connected"
        ? setInterval(() => {
            void checkWaGatewayStatus(true);
          }, 15000)
        : null;

    return () => {
      window.removeEventListener("focus", handleFocus);
      if (intervalId) clearInterval(intervalId);
    };
  }, [
    pendingSummary.needsResendCount,
    waGatewayStatus,
    checkWaGatewayStatus,
  ]);

  const handleResendWaOne = useCallback(
    async (pendaftaranId: string) => {
      try {
        setResendingWaId(pendaftaranId);
        const token = localStorage.getItem("token");
        const res = await fetch(
          `${API_BASE}/admin/pendaftaran/${pendaftaranId}/resend-whatsapp`,
          {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
          },
        );
        const json = await res.json();

        if (!res.ok) {
          void checkWaGatewayStatus(true);
          throw new Error(
            json?.message || "Gagal mengirim ulang notifikasi WhatsApp",
          );
        }

        const updatedDoc: T | undefined = json?.data;
        if (updatedDoc) {
          setData((prev) =>
            prev.map((d) => (d._id === updatedDoc._id ? updatedDoc : d)),
          );
          if (selected?._id === updatedDoc._id) {
            setSelected(updatedDoc);
          }
        }

        if ((json?.failedCount || 0) > 0) {
          showToast.warning(
            json?.message || "Sebagian notifikasi WhatsApp masih gagal dikirim.",
          );
        } else {
          showToast.success(
            json?.message || "Notifikasi WhatsApp berhasil dikirim ulang.",
          );
        }
      } catch (err) {
        showToast.error(
          err instanceof Error
            ? err.message
            : "Gagal mengirim ulang notifikasi WhatsApp",
        );
      } finally {
        setResendingWaId(null);
      }
    },
    [checkWaGatewayStatus, selected, setData, setSelected],
  );

  const handleResendWaBulk = useCallback(async () => {
    try {
      setResendingBulkWa(true);
      const token = localStorage.getItem("token");
      const res = await fetch(
        `${API_BASE}/admin/pendaftaran/resend-whatsapp-bulk`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      const json = await res.json();

      if (!res.ok) {
        void checkWaGatewayStatus(true);
        throw new Error(
          json?.message || "Gagal mengirim ulang notifikasi WhatsApp tertunda",
        );
      }

      if ((json?.failedCount || 0) > 0) {
        showToast.warning(
          json?.message || "Sebagian notifikasi WhatsApp masih gagal dikirim.",
        );
      } else {
        showToast.success(
          json?.message || "Semua notifikasi WhatsApp tertunda berhasil dikirim.",
        );
      }

      await loadData(true);
    } catch (err) {
      showToast.error(
        err instanceof Error
          ? err.message
          : "Gagal mengirim ulang notifikasi WhatsApp tertunda",
      );
    } finally {
      setResendingBulkWa(false);
    }
  }, [checkWaGatewayStatus, loadData]);

  return {
    waGatewayStatus,
    checkingWaStatus,
    resendingWaId,
    resendingBulkWa,
    pendingSummary,
    checkWaGatewayStatus,
    handleResendWaOne,
    handleResendWaBulk,
  };
}

interface WhatsappPendingBannerProps {
  waStatus: WaGatewayStatus;
  failedCount: number;
  pendingCount: number;
  checkingStatus: boolean;
  resendingBulk: boolean;
  onCheckStatus: () => void;
  onResendBulk: () => void;
}

export function WhatsappPendingBanner({
  waStatus,
  failedCount,
  pendingCount,
  checkingStatus,
  resendingBulk,
  onCheckStatus,
  onResendBulk,
}: WhatsappPendingBannerProps) {
  const totalWait = failedCount + pendingCount;
  if (totalWait === 0) return null;

  const isConnected = waStatus === "connected";

  return (
    <div
      className={`rounded-2xl border p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-colors ${
        isConnected
          ? "bg-emerald-50/90 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/80"
          : "bg-amber-50/90 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/80"
      }`}
    >
      <div className="flex items-start gap-3.5">
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
            isConnected
              ? "bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300"
              : "bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300"
          }`}
        >
          {isConnected ? (
            <MessageCircle className="w-5 h-5" />
          ) : (
            <WifiOff className="w-5 h-5" />
          )}
        </div>

        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3
              className={`text-sm font-bold ${
                isConnected
                  ? "text-emerald-900 dark:text-emerald-100"
                  : "text-amber-900 dark:text-amber-100"
              }`}
            >
              {isConnected
                ? `WhatsApp Gateway Tersambung (${totalWait} Notifikasi WA Siap Dikirim Ulang)`
                : `WhatsApp Gateway Terputus (${totalWait} Notifikasi WA Tertunda)`}
            </h3>

            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${
                isConnected
                  ? "bg-emerald-200/70 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200"
                  : "bg-amber-200/70 text-amber-800 dark:bg-amber-900 dark:text-amber-200"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isConnected ? "bg-emerald-600" : "bg-amber-600 animate-pulse"
                }`}
              />
              {isConnected ? "WA Connected" : "WA Disconnected"}
            </span>
          </div>

          <p
            className={`text-xs leading-relaxed ${
              isConnected
                ? "text-emerald-800/90 dark:text-emerald-200/90"
                : "text-amber-800/90 dark:text-amber-200/90"
            }`}
          >
            {isConnected
              ? "Koneksi WhatsApp server sudah aktif kembali. Klik tombol Kirim Ulang Semua WA untuk mengirimkan notifikasi diterima beserta file panduan PDF ke peserta yang sebelumnya tertunda."
              : "Persetujuan & email akun tetap berhasil terkirim, tetapi notifikasi WhatsApp peserta tertunda karena WhatsApp Gateway belum tersambung. Setelah QR WhatsApp tersambung kembali, tombol Kirim Ulang WA akan aktif."}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onCheckStatus}
          disabled={checkingStatus || resendingBulk}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-300/80 dark:border-slate-700 bg-white/90 dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-white transition disabled:opacity-60"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${checkingStatus ? "animate-spin" : ""}`}
          />
          Cek Koneksi WA
        </button>

        {isConnected && (
          <button
            type="button"
            onClick={onResendBulk}
            disabled={resendingBulk}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition disabled:opacity-60"
          >
            {resendingBulk ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Send className="w-3.5 h-3.5" />
            )}
            {resendingBulk
              ? "Mengirim Ulang WA..."
              : `Kirim Ulang Semua WA (${totalWait})`}
          </button>
        )}
      </div>
    </div>
  );
}

interface WhatsappDetailStatusProps {
  status: string;
  pesertaList: WaNotifPesertaLike[];
  waStatus: WaGatewayStatus;
  resending: boolean;
  onResendOne: () => void;
}

export function WhatsappDetailStatus({
  status,
  pesertaList,
  waStatus,
  resending,
  onResendOne,
}: WhatsappDetailStatusProps) {
  if (status !== "Disetujui") return null;

  const summary = getWaNotifSummary(status, pesertaList);
  const hasAnyTracked =
    summary.sentCount + summary.failedCount + summary.pendingCount > 0;

  if (!hasAnyTracked) return null;

  const failedErrors = pesertaList
    .filter(
      (p) =>
        p.statusMagang !== "Tidak Magang" &&
        p.waNotifStatus === "failed" &&
        p.waNotifError,
    )
    .map((p) => `${p.nama || "Peserta"}: ${p.waNotifError}`);

  const isConnected = waStatus === "connected";

  return (
    <div className="mt-3 pt-3 border-t border-emerald-200/70 dark:border-emerald-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {summary.sentCount > 0 && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              WA Terkirim: {summary.sentCount} peserta
            </span>
          )}
          {summary.failedCount > 0 && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 font-semibold">
              <AlertTriangle className="w-3.5 h-3.5" />
              WA Belum Terkirim: {summary.failedCount} peserta
            </span>
          )}
          {summary.pendingCount > 0 && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sky-100 dark:bg-sky-900/60 text-sky-800 dark:text-sky-200 font-semibold">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              WA Dalam Antrean: {summary.pendingCount} peserta
            </span>
          )}
        </div>

        {failedErrors.length > 0 && (
          <p className="text-[11px] text-amber-800 dark:text-amber-300">
            Kendala: {failedErrors[0]}
            {failedErrors.length > 1
              ? ` (+${failedErrors.length - 1} lainnya)`
              : ""}
          </p>
        )}
      </div>

      {summary.needsResendCount > 0 && (
        <button
          type="button"
          onClick={onResendOne}
          disabled={!isConnected || resending}
          title={
            isConnected
              ? "Kirim ulang notifikasi WA + panduan PDF"
              : "Hubungkan WhatsApp Gateway terlebih dahulu"
          }
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
        >
          {resending ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Send className="w-3.5 h-3.5" />
          )}
          {resending
            ? "Mengirim Ulang..."
            : isConnected
              ? `Kirim Ulang WA (${summary.needsResendCount})`
              : "WA Gateway Terputus"}
        </button>
      )}
    </div>
  );
}

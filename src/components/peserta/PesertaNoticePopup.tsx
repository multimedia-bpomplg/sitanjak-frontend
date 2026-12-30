"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import {
  AlertTriangle,
  BellRing,
  Info,
  Send,
  ShieldAlert,
} from "lucide-react";
import { showToast } from "@/components/ui/toastDashboard";

interface PendingNoticeItem {
  _id: string;
  title: string;
  message: string;
  priority: "info" | "warning" | "urgent";
  status: "unread" | "confirmed";
  createdAt: string;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "";

const QUICK_REPLIES = [
  "Baik, terima kasih.",
  "Baik, terima kasih. Saya akan segera absen pulang hari ini.",
  "Siap, informasi sudah diterima dan akan segera saya tindak lanjuti.",
];

function formatNoticeDateTimeWib(iso?: string): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return (
    d.toLocaleString("id-ID", {
      timeZone: "Asia/Jakarta",
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }) + " WIB"
  );
}

export default function PesertaNoticePopup() {
  const pathname = usePathname();
  const [pendingList, setPendingList] = useState<PendingNoticeItem[]>([]);
  const [replyText, setReplyText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadPending = useCallback(async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) return;

      const res = await fetch(`${API_BASE}/peserta/notices/pending`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = await res.json().catch(() => null);
      setPendingList(Array.isArray(json?.data) ? json.data : []);
    } catch {
      // silent fail
    }
  }, []);

  useEffect(() => {
    void loadPending();
  }, [loadPending, pathname]);

  useEffect(() => {
    const handleFocus = () => {
      void loadPending();
    };
    window.addEventListener("focus", handleFocus);
    const intervalId = setInterval(() => {
      void loadPending();
    }, 30000);

    return () => {
      window.removeEventListener("focus", handleFocus);
      clearInterval(intervalId);
    };
  }, [loadPending]);

  const current = pendingList[0] || null;
  if (!current) return null;

  const trimmedReply = replyText.trim();
  const canSubmit = trimmedReply.length >= 3 && !submitting;

  const headerTheme =
    current.priority === "urgent"
      ? {
          bg: "bg-linear-to-r from-rose-600 via-red-600 to-rose-700",
          Icon: ShieldAlert,
        }
      : current.priority === "info"
        ? {
            bg: "bg-linear-to-r from-[#1D64F2] via-blue-600 to-sky-600",
            Icon: Info,
          }
        : {
            bg: "bg-linear-to-r from-amber-500 via-orange-500 to-amber-600",
            Icon: AlertTriangle,
          };

  const HeaderIcon = headerTheme.Icon;

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (trimmedReply.length < 3) {
      showToast.error(
        "Harap ketik keterangan balasan minimal 3 karakter sebelum menutup pemberitahuan ini.",
      );
      return;
    }

    const toastId = showToast.loading("Mengirim konfirmasi balasan...");
    try {
      setSubmitting(true);
      const token = localStorage.getItem("token");
      const res = await fetch(
        `${API_BASE}/peserta/notices/${current._id}/confirm`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ replyText: trimmedReply }),
        },
      );

      const json = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(json?.message || "Gagal mengirim konfirmasi balasan");
      }

      showToast.updateSuccess(
        toastId,
        "Konfirmasi berhasil dikirim. Terima kasih!",
      );

      setPendingList((prev) => prev.filter((item) => item._id !== current._id));
      setReplyText("");
    } catch (err) {
      showToast.updateError(
        toastId,
        err instanceof Error
          ? err.message
          : "Gagal mengirim konfirmasi balasan",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-90 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="peserta-notice-title"
    >
      <div className="w-full max-w-lg rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className={`${headerTheme.bg} px-5 sm:px-6 py-4 text-white`}>
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0 mt-0.5">
                <HeaderIcon className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-white/25 text-white">
                    <BellRing className="w-3 h-3" />
                    Pengingat Sistem • Dari Developer
                  </span>
                </div>
                <h2
                  id="peserta-notice-title"
                  className="text-sm sm:text-base font-extrabold tracking-tight leading-snug"
                >
                  {current.title}
                </h2>
                <p className="text-[11px] text-white/85">
                  Dikirim: {formatNoticeDateTimeWib(current.createdAt)}
                </p>
              </div>
            </div>

            {pendingList.length > 1 && (
              <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-white/20 shrink-0">
                1 dari {pendingList.length} pesan
              </span>
            )}
          </div>
        </div>

        {/* Body */}
        <form
          onSubmit={handleConfirm}
          className="p-5 sm:p-6 space-y-4 max-h-[82vh] overflow-y-auto"
        >
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-4 text-xs sm:text-sm text-slate-800 dark:text-slate-100 leading-relaxed whitespace-pre-line">
            {current.message}
          </div>

          <div className="space-y-2">
            <label
              htmlFor="peserta-notice-reply"
              className="block text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              Tulis Keterangan / Konfirmasi Balasan Anda{" "}
              <span className="text-rose-500">*</span>
            </label>

            <div className="flex flex-wrap gap-1.5">
              {QUICK_REPLIES.map((quick) => (
                <button
                  key={quick}
                  type="button"
                  onClick={() => setReplyText(quick)}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-sky-50 hover:bg-sky-100 text-[#0284c7] border border-sky-200 dark:bg-sky-950/50 dark:hover:bg-sky-900/50 dark:text-sky-300 dark:border-sky-800 transition cursor-pointer text-left"
                >
                  + {quick}
                </button>
              ))}
            </div>

            <textarea
              id="peserta-notice-reply"
              rows={3}
              required
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="Ketik balasan konfirmasi, misal: Baik, terima kasih. Saya akan segera melakukan absen pulang..."
              className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]"
            />

            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Pemberitahuan ini wajib dibalas dan dikonfirmasi agar tidak muncul
              kembali.
            </p>
          </div>

          <button
            type="submit"
            disabled={!canSubmit}
            className="w-full py-3 rounded-xl bg-[#0284c7] hover:bg-sky-700 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition disabled:opacity-50 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>
              {submitting ? "Mengirim Konfirmasi..." : "Konfirmasi & Kirim Balasan"}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  MessageSquare,
  Phone,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import { FormPageSkeleton } from "@/components/dashboard/skeletons";
import { showToast } from "@/components/ui/toastDashboard";

interface FloatingWhatsappData {
  isConfigured: boolean;
  isEnabled: boolean;
  phoneNumber: string | null;
  displayName: string;
  defaultMessage: string;
  updatedBy?: {
    name?: string;
    email?: string;
  } | null;
  updatedAt?: string | null;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "";
const DEFAULT_DISPLAY_NAME = "Admin Magang";
const DEFAULT_MESSAGE =
  "Halo, saya ingin bertanya tentang pendaftaran magang.";

function toLocalPhone(num?: string | null): string {
  if (!num) return "";
  return num.startsWith("62") ? `0${num.slice(2)}` : num;
}

function normalizeClientPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return null;
  const normalized = digits.startsWith("0") ? `62${digits.slice(1)}` : digits;
  if (!/^628\d{7,12}$/.test(normalized)) return null;
  return normalized;
}

function formatReadableLocal(num?: string | null): string {
  const local = toLocalPhone(num);
  if (!local) return "-";
  const match = local.match(/^(\d{4})(\d{4})(\d{2,6})$/);
  return match ? `${match[1]}-${match[2]}-${match[3]}` : local;
}

function formatDateTime(dateStr?: string | null): string {
  if (!dateStr) return "-";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function KelolaWhatsappFloatView() {
  const [data, setData] = useState<FloatingWhatsappData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [phoneInput, setPhoneInput] = useState("");
  const [displayNameInput, setDisplayNameInput] =
    useState(DEFAULT_DISPLAY_NAME);
  const [defaultMessageInput, setDefaultMessageInput] =
    useState(DEFAULT_MESSAGE);

  const [saving, setSaving] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const syncFormFromData = useCallback((item: FloatingWhatsappData) => {
    setPhoneInput(toLocalPhone(item.phoneNumber));
    setDisplayNameInput(item.displayName || DEFAULT_DISPLAY_NAME);
    setDefaultMessageInput(item.defaultMessage || DEFAULT_MESSAGE);
  }, []);

  const loadData = useCallback(
    async (isManual = false) => {
      try {
        if (isManual) setRefreshing(true);
        else setLoading(true);

        const res = await fetch(`${API_BASE}/whatsapp/floating`);
        const json = await res.json().catch(() => null);

        if (!res.ok || !json?.success || !json?.data) {
          throw new Error(
            json?.message || "Gagal memuat pengaturan WhatsApp bantuan",
          );
        }

        setData(json.data);
        syncFormFromData(json.data);
      } catch (err) {
        showToast.error(
          err instanceof Error
            ? err.message
            : "Gagal memuat pengaturan WhatsApp bantuan",
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [syncFormFromData],
  );

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && showDeleteModal && !deleting) {
        setShowDeleteModal(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showDeleteModal, deleting]);

  const normalizedPreviewPhone = useMemo(
    () => normalizeClientPhone(phoneInput),
    [phoneInput],
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!phoneInput.trim()) {
      showToast.error("Nomor WhatsApp wajib diisi");
      return;
    }

    if (!normalizedPreviewPhone) {
      showToast.error(
        "Format nomor tidak valid. Gunakan nomor Indonesia diawali 08 atau 628 (10–14 digit).",
      );
      return;
    }

    const cleanName = displayNameInput.trim() || DEFAULT_DISPLAY_NAME;
    const cleanMessage = defaultMessageInput.trim() || DEFAULT_MESSAGE;

    if (cleanName.length > 60) {
      showToast.error("Judul popup maksimal 60 karakter");
      return;
    }
    if (cleanMessage.length > 500) {
      showToast.error("Pesan awal maksimal 500 karakter");
      return;
    }

    const toastId = showToast.loading("Menyimpan nomor WhatsApp bantuan...");
    try {
      setSaving(true);
      const token = localStorage.getItem("token");
      const res = await fetch(`${API_BASE}/whatsapp/floating`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          phoneNumber: phoneInput,
          displayName: cleanName,
          defaultMessage: cleanMessage,
          isEnabled: true,
        }),
      });

      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || "Gagal menyimpan nomor WhatsApp");
      }

      setData(json.data);
      syncFormFromData(json.data);
      window.dispatchEvent(new Event("whatsapp-float-updated"));
      showToast.updateSuccess(
        toastId,
        "Nomor WhatsApp bantuan berhasil disimpan & aktif di halaman utama",
      );
    } catch (err) {
      showToast.updateError(
        toastId,
        err instanceof Error ? err.message : "Gagal menyimpan nomor WhatsApp",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleVisibility = async () => {
    if (!data?.phoneNumber) return;

    const nextState = !data.isEnabled;
    const toastId = showToast.loading(
      nextState
        ? "Menampilkan tombol WhatsApp di halaman utama..."
        : "Menyembunyikan tombol WhatsApp dari halaman utama...",
    );
    try {
      setToggling(true);
      const token = localStorage.getItem("token");
      const res = await fetch(`${API_BASE}/whatsapp/floating/toggle`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ isEnabled: nextState }),
      });

      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || "Gagal mengubah status tampilan");
      }

      setData(json.data);
      syncFormFromData(json.data);
      window.dispatchEvent(new Event("whatsapp-float-updated"));
      showToast.updateSuccess(
        toastId,
        json.message || "Status tombol WhatsApp diperbarui",
      );
    } catch (err) {
      showToast.updateError(
        toastId,
        err instanceof Error ? err.message : "Gagal mengubah status tampilan",
      );
    } finally {
      setToggling(false);
    }
  };

  const handleDeleteConfirm = async () => {
    const toastId = showToast.loading("Menghapus nomor WhatsApp bantuan...");
    try {
      setDeleting(true);
      const token = localStorage.getItem("token");
      const res = await fetch(`${API_BASE}/whatsapp/floating`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || "Gagal menghapus nomor WhatsApp");
      }

      setData(json.data);
      syncFormFromData(json.data);
      setShowDeleteModal(false);
      window.dispatchEvent(new Event("whatsapp-float-updated"));
      showToast.updateSuccess(
        toastId,
        "Nomor dihapus. Tombol WhatsApp pojok kanan bawah tidak lagi tampil.",
      );
    } catch (err) {
      showToast.updateError(
        toastId,
        err instanceof Error ? err.message : "Gagal menghapus nomor WhatsApp",
      );
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <FormPageSkeleton
        title="WhatsApp Bantuan"
        subtitle="Memuat pengaturan tombol WhatsApp pojok kanan bawah..."
      />
    );
  }

  const hasSavedPhone = Boolean(data?.phoneNumber);
  const isVisibleOnSite = Boolean(data?.isEnabled && data?.phoneNumber);

  return (
    <div className="space-y-6">
      {/* ================= PAGE HEADER ================= */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            WhatsApp Bantuan (Floating)
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Kelola tombol chat WhatsApp hijau di pojok kanan bawah halaman utama
            tanpa mengganggu koneksi Gateway Bot & notifikasi grup.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadData(true)}
          disabled={refreshing}
          className="inline-flex items-center gap-2 self-start sm:self-auto px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
          />
          Segarkan
        </button>
      </div>

      {/* ================= STATUS BANNER ================= */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex items-center justify-between shadow-2xs">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Status di Website
            </p>
            <div className="mt-1.5 flex items-center gap-2">
              {isVisibleOnSite ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Tampil di Halaman Utama
                </span>
              ) : hasSavedPhone ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800">
                  <EyeOff className="w-3.5 h-3.5" />
                  Disembunyikan Sementara
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-600 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
                  <Trash2 className="w-3.5 h-3.5" />
                  Dihapus / Tidak Aktif
                </span>
              )}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
            <FaWhatsapp className="w-6 h-6" />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex items-center justify-between shadow-2xs">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Nomor Tersimpan
            </p>
            <p className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white mt-1 tabular-nums truncate">
              {hasSavedPhone ? formatReadableLocal(data?.phoneNumber) : "Tidak ada nomor"}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5 truncate">
              {hasSavedPhone
                ? `Format WA link: +${data?.phoneNumber}`
                : "Tombol WhatsApp tidak tampil di website"}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-[#0284c7] dark:text-sky-400">
            <Phone className="w-6 h-6" />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex items-center justify-between shadow-2xs">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Terakhir Diperbarui
            </p>
            <p className="text-sm font-bold text-slate-800 dark:text-slate-100 mt-1 truncate">
              {data?.updatedBy?.name ||
                (data?.isConfigured ? "Admin / Superadmin" : "Default Sistem")}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5 truncate">
              {data?.updatedAt ? formatDateTime(data.updatedAt) : "Belum pernah diubah"}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
            <UserCheck className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* ================= INFO PEMISAHAN GATEWAY ================= */}
      <div className="rounded-2xl border border-sky-200/80 dark:border-sky-900/60 bg-sky-50/70 dark:bg-sky-950/30 p-4 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-[#0284c7] dark:text-sky-400 shrink-0 mt-0.5" />
        <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          Pengaturan di halaman ini <strong>terpisah</strong> dari{" "}
          <strong>Gateway WhatsApp (Bot QR &amp; Grup Notifikasi)</strong>.
          Mengganti atau menghapus nomor di sini tidak akan memutus koneksi QR
          bot maupun menghentikan notifikasi pendaftaran ke grup.
        </p>
      </div>

      {/* ================= MAIN GRID: FORM + LIVE PREVIEW ================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Form Card */}
        <form
          onSubmit={handleSave}
          className="lg:col-span-7 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-2xs space-y-5"
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                Konfigurasi Nomor &amp; Pesan
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Isi nomor WhatsApp layanan informasi magang yang akan dihubungi
                pengunjung website.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {/* Nomor WhatsApp */}
            <div>
              <label
                htmlFor="wa-float-phone"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Nomor WhatsApp <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-3.5 flex items-center text-slate-400">
                  <Phone className="w-4 h-4" />
                </span>
                <input
                  id="wa-float-phone"
                  type="tel"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="Contoh: 081234567890"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl text-sm border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0284c7]"
                />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                Mendukung format lokal <code>08...</code> atau internasional{" "}
                <code>628...</code> / <code>+628...</code> (10–14 digit).
                {phoneInput.trim() && (
                  <span className="ml-1.5 font-medium">
                    {normalizedPreviewPhone ? (
                      <span className="text-emerald-600 dark:text-emerald-400">
                        ✓ Akan diarahkan ke wa.me/{normalizedPreviewPhone}
                      </span>
                    ) : (
                      <span className="text-red-500">
                        ✗ Format nomor belum valid
                      </span>
                    )}
                  </span>
                )}
              </p>
            </div>

            {/* Nama Tampilan Popup */}
            <div>
              <label
                htmlFor="wa-float-name"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Judul Popup Chat
              </label>
              <input
                id="wa-float-name"
                type="text"
                maxLength={60}
                value={displayNameInput}
                onChange={(e) => setDisplayNameInput(e.target.value)}
                placeholder="Admin Magang"
                className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0284c7]"
              />
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Judul yang tampil di bagian atas popup saat bubble diklik.
              </p>
            </div>

            {/* Pesan Awal Default */}
            <div>
              <label
                htmlFor="wa-float-message"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Pesan Awal Default
              </label>
              <div className="relative">
                <span className="absolute top-3 left-3.5 text-slate-400">
                  <MessageSquare className="w-4 h-4" />
                </span>
                <textarea
                  id="wa-float-message"
                  rows={3}
                  maxLength={500}
                  value={defaultMessageInput}
                  onChange={(e) => setDefaultMessageInput(e.target.value)}
                  placeholder="Halo, saya ingin bertanya tentang pendaftaran magang."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl text-sm border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0284c7] resize-none"
                />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Teks otomatis yang muncul di kolom chat pengunjung sebelum
                mereka menekan kirim.
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {hasSavedPhone && (
                <button
                  type="button"
                  onClick={() => void handleToggleVisibility()}
                  disabled={toggling || saving || deleting}
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition disabled:opacity-50 cursor-pointer"
                >
                  {toggling ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : isVisibleOnSite ? (
                    <EyeOff className="w-3.5 h-3.5 text-amber-600" />
                  ) : (
                    <Eye className="w-3.5 h-3.5 text-emerald-600" />
                  )}
                  {isVisibleOnSite
                    ? "Sembunyikan Sementara"
                    : "Tampilkan di Website"}
                </button>
              )}

              {hasSavedPhone && (
                <button
                  type="button"
                  onClick={() => setShowDeleteModal(true)}
                  disabled={deleting || saving || toggling}
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold border border-red-200 dark:border-red-900/60 bg-red-50/80 dark:bg-red-950/40 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-950/70 transition disabled:opacity-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus Nomor
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={saving || deleting || toggling}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-white bg-linear-to-r from-[#0284c7] to-blue-700 hover:from-[#0369a1] hover:to-blue-800 shadow-sm transition disabled:opacity-50 cursor-pointer"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              {hasSavedPhone ? "Simpan / Ganti Nomor" : "Aktifkan & Simpan"}
            </button>
          </div>
        </form>

        {/* Live Preview Card */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Pratinjau Pojok Kanan Bawah
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Tampilan tombol di halaman utama website.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 p-4 min-h-[290px] flex flex-col justify-end items-end relative overflow-hidden">
            {!isVisibleOnSite && !normalizedPreviewPhone ? (
              <div className="w-full h-full flex flex-col items-center justify-center text-center py-10 px-4">
                <div className="w-12 h-12 rounded-2xl bg-slate-200/80 dark:bg-slate-800 flex items-center justify-center text-slate-500 mb-3">
                  <EyeOff className="w-6 h-6" />
                </div>
                <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                  Tombol WhatsApp Tidak Ditampilkan
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs">
                  Nomor saat ini dihapus/kosong. Pengunjung tidak akan melihat
                  tombol hijau di pojok kanan bawah halaman utama.
                </p>
              </div>
            ) : (
              <>
                {!isVisibleOnSite && (
                  <div className="absolute top-3 left-3 right-3 rounded-xl bg-amber-50 dark:bg-amber-950/70 border border-amber-200 dark:border-amber-800 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-300 font-medium">
                    {hasSavedPhone
                      ? "Saat ini sedang disembunyikan di website. Klik 'Simpan' atau 'Tampilkan di Website' untuk memunculkannya kembali."
                      : "Pratinjau input baru. Klik 'Aktifkan & Simpan' untuk mempublikasikannya."}
                  </div>
                )}

                {/* Mini Popup Preview */}
                <div className="w-full max-w-[280px] bg-white dark:bg-slate-900 rounded-2xl shadow-lg border border-slate-200 dark:border-slate-700 p-3.5 mb-3">
                  <div className="flex items-center gap-2.5 mb-2.5">
                    <div className="w-8 h-8 rounded-full bg-green-500 flex items-center justify-center text-white shrink-0">
                      <FaWhatsapp className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-800 dark:text-white truncate">
                        {displayNameInput.trim() || DEFAULT_DISPLAY_NAME}
                      </p>
                      <p className="text-[11px] text-slate-500 tabular-nums truncate">
                        {normalizedPreviewPhone
                          ? toLocalPhone(normalizedPreviewPhone)
                          : toLocalPhone(data?.phoneNumber) || "-"}
                      </p>
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-xs text-slate-600 dark:text-slate-300 mb-2.5 line-clamp-3">
                    {defaultMessageInput.trim() || DEFAULT_MESSAGE}
                  </div>
                  <div className="w-full flex items-center justify-center gap-1.5 bg-green-500 text-white py-2 rounded-xl text-xs font-semibold">
                    <FaWhatsapp className="w-3.5 h-3.5" />
                    Kirim ke WhatsApp
                  </div>
                </div>

                {/* Floating Circle Preview */}
                <div className="w-13 h-13 rounded-full bg-green-500 text-white flex items-center justify-center shadow-lg">
                  <FaWhatsapp className="w-7 h-7" />
                </div>
              </>
            )}
          </div>

          {normalizedPreviewPhone && (
            <a
              href={`https://wa.me/${normalizedPreviewPhone}?text=${encodeURIComponent(
                defaultMessageInput.trim() || DEFAULT_MESSAGE,
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/70 transition"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Tes Buka Link WhatsApp
            </a>
          )}
        </div>
      </div>

      {/* ================= DELETE CONFIRMATION MODAL ================= */}
      {showDeleteModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
          onClick={() => !deleting && setShowDeleteModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Hapus Nomor WhatsApp Bantuan?
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Tindakan ini akan menyembunyikan tombol WhatsApp di pojok
                    kanan bawah halaman utama.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !deleting && setShowDeleteModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-3 text-xs text-slate-600 dark:text-slate-300 space-y-1">
              <p>
                Nomor yang akan dihapus:{" "}
                <strong className="text-slate-900 dark:text-white">
                  {formatReadableLocal(data?.phoneNumber)}
                </strong>
              </p>
              <p className="text-slate-500 dark:text-slate-400">
                Koneksi QR Gateway Bot &amp; notifikasi grup tetap berjalan
                normal. Anda dapat menambahkan nomor baru kapan saja.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                disabled={deleting}
                className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => void handleDeleteConfirm()}
                disabled={deleting}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white transition disabled:opacity-50 cursor-pointer"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Ya, Hapus Nomor
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

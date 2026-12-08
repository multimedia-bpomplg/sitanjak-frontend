"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertCircle,
  CalendarCheck2,
  CheckCircle2,
  ImagePlus,
  Paperclip,
  Send,
  UploadCloud,
  X,
} from "lucide-react";
import { showToast } from "@/components/ui/toastDashboard";

interface PendingIzinItem {
  _id: string;
  date: string;
  hasLogbook: boolean;
  hasAbsensiIzin: boolean;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "";
const MIN_IZIN_NOTE = 5;
const MIN_LOGBOOK_TEXT = 50;
const MAX_FILES = 3;
const MAX_FILE_SIZE = 2 * 1024 * 1024;
const MAX_PDF_SIZE = 5 * 1024 * 1024;

function formatLongDateId(iso: string): string {
  const parts = iso.split("-").map(Number);
  if (parts.length !== 3) return iso;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default function MandatoryIzinPopup() {
  const pathname = usePathname();
  const router = useRouter();

  const [pendingList, setPendingList] = useState<PendingIzinItem[]>([]);
  const [izinNote, setIzinNote] = useState("");
  const [logbookKeterangan, setLogbookKeterangan] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [agree, setAgree] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);

  const loadPending = useCallback(async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) return;

      const res = await fetch(`${API_BASE}/absensi/izin-susulan/pending`, {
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

  const current = pendingList[0] || null;

  const filePreviews = useMemo(
    () => files.map((file) => URL.createObjectURL(file)),
    [files],
  );

  useEffect(() => {
    return () => {
      filePreviews.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [filePreviews]);

  const resetFormFields = () => {
    setIzinNote("");
    setLogbookKeterangan("");
    setFiles([]);
    setPdfFile(null);
    setAgree(false);
  };

  if (!current) return null;

  const isIzinValid = izinNote.trim().length >= MIN_IZIN_NOTE;
  const isLogbookValid =
    current.hasLogbook || logbookKeterangan.trim().length >= MIN_LOGBOOK_TEXT;
  const canSubmit = !submitting && agree && isIzinValid && isLogbookValid;

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    if (selected.length === 0) return;

    if (selected.length > MAX_FILES) {
      showToast.error(`Maksimal ${MAX_FILES} foto`);
      e.target.value = "";
      return;
    }

    for (const file of selected) {
      if (!file.type.startsWith("image/")) {
        showToast.error("Hanya file gambar yang diperbolehkan");
        e.target.value = "";
        return;
      }
      if (file.size > MAX_FILE_SIZE) {
        showToast.error("Ukuran maksimal 2 MB per foto");
        e.target.value = "";
        return;
      }
    }

    setFiles(selected);
  };

  const handlePdfChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;

    if (selected.type !== "application/pdf") {
      showToast.error("Dokumen pendukung harus berformat PDF");
      e.target.value = "";
      return;
    }
    if (selected.size > MAX_PDF_SIZE) {
      showToast.error("Ukuran maksimal PDF adalah 5 MB");
      e.target.value = "";
      return;
    }

    setPdfFile(selected);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    setSubmitting(true);
    const toastId = showToast.loading("Menyimpan keterangan izin & logbook...");

    try {
      const token = localStorage.getItem("token");
      const formData = new FormData();
      formData.append("date", current.date);
      formData.append("izinNote", izinNote.trim());
      if (!current.hasLogbook) {
        formData.append("logbookKeterangan", logbookKeterangan.trim());
      }
      files.forEach((f) => formData.append("files", f));
      if (pdfFile) {
        formData.append("pdfFile", pdfFile);
      }

      const res = await fetch(`${API_BASE}/absensi/izin-susulan`, {
        method: "POST",
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: formData,
      });

      const json = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(json?.message || "Gagal menyimpan data izin");
      }

      showToast.updateSuccess(
        toastId,
        `Keterangan izin & logbook tanggal ${current.date} berhasil disimpan`,
      );

      const remaining = pendingList.slice(1);
      setPendingList(remaining);
      resetFormFields();

      window.dispatchEvent(new Event("absensi-updated"));
      window.dispatchEvent(new Event("logbook-updated"));
      router.refresh();
    } catch (err) {
      showToast.updateError(
        toastId,
        err instanceof Error ? err.message : "Gagal menyimpan data izin",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-100 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mandatory-izin-title"
    >
      <div className="w-full max-w-xl rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="bg-linear-to-r from-[#1D64F2] via-blue-600 to-sky-600 px-5 sm:px-6 py-4 text-white">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <CalendarCheck2 className="w-5 h-5" />
              </div>
              <div>
                <h2
                  id="mandatory-izin-title"
                  className="text-sm sm:text-base font-extrabold tracking-tight"
                >
                  Pengisian Wajib Izin &amp; Logbook
                </h2>
                <p className="text-[11px] sm:text-xs text-blue-100">
                  Tanggal: <strong>{formatLongDateId(current.date)}</strong>
                </p>
              </div>
            </div>

            {pendingList.length > 1 && (
              <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-white/20 shrink-0">
                1 dari {pendingList.length} tanggal
              </span>
            )}
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-5 sm:p-6 space-y-4 max-h-[82vh] overflow-y-auto"
        >
          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3.5 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Anda belum mencatat absensi pada tanggal{" "}
              <strong>{current.date}</strong>. Silakan lengkapi keterangan izin
              kehadiran {current.hasLogbook ? "" : "beserta logbook harian "}di
              bawah ini agar rekap kehadiran dan logbook Anda tetap tercatat.
            </p>
          </div>

          {/* Keterangan Izin Absensi */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-bold text-slate-800 dark:text-slate-200">
                Keterangan Izin Absensi <span className="text-rose-500">*</span>
              </label>
              <span
                className={`text-[11px] font-semibold ${
                  isIzinValid ? "text-emerald-600" : "text-slate-400"
                }`}
              >
                {izinNote.trim().length}/{MIN_IZIN_NOTE} karakter min.
              </span>
            </div>
            <textarea
              rows={2}
              required
              value={izinNote}
              onChange={(e) => setIzinNote(e.target.value)}
              placeholder="Tuliskan alasan izin/berhalangan hadir pada tanggal tersebut..."
              className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1D64F2]"
            />
          </div>

          {/* Logbook Ketidakhadiran */}
          {current.hasLogbook ? (
            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2 font-semibold">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Logbook untuk tanggal ini sudah terisi.</span>
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Keterangan Logbook (Izin / Berhalangan){" "}
                    <span className="text-rose-500">*</span>
                  </label>
                  <span
                    className={`text-[11px] font-semibold ${
                      isLogbookValid ? "text-emerald-600" : "text-amber-600"
                    }`}
                  >
                    {logbookKeterangan.trim().length}/{MIN_LOGBOOK_TEXT}{" "}
                    karakter min.
                  </span>
                </div>
                <textarea
                  rows={4}
                  required
                  value={logbookKeterangan}
                  onChange={(e) => setLogbookKeterangan(e.target.value)}
                  placeholder="Jelaskan secara lengkap alasan izin atau sakit Anda untuk catatan logbook harian kepada mentor..."
                  className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1D64F2]"
                />
              </div>

              {/* Optional Foto & PDF */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="inline-flex items-center gap-1.5">
                      <ImagePlus className="w-3.5 h-3.5 text-[#1D64F2]" />
                      Foto Bukti
                    </span>
                    <span className="text-[10px] font-normal text-slate-400">
                      Opsional
                    </span>
                  </div>
                  <input
                    ref={photoInputRef}
                    type="file"
                    multiple
                    accept="image/*"
                    onChange={handlePhotoChange}
                    className="hidden"
                  />
                  {filePreviews.length > 0 && (
                    <div className="grid grid-cols-3 gap-1.5">
                      {filePreviews.map((url, idx) => (
                        <div
                          key={url}
                          className="relative h-12 rounded-lg overflow-hidden border border-slate-200"
                        >
                          <img
                            src={url}
                            alt={`Bukti ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setFiles(files.filter((_, i) => i !== idx))
                            }
                            className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-rose-600 text-white flex items-center justify-center"
                          >
                            <X className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className="w-full py-1.5 px-2.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-600 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:border-[#1D64F2] hover:text-[#1D64F2] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <UploadCloud className="w-3.5 h-3.5" />
                    <span>{files.length > 0 ? "Ganti Foto" : "Pilih Foto"}</span>
                  </button>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="inline-flex items-center gap-1.5">
                      <Paperclip className="w-3.5 h-3.5 text-[#1D64F2]" />
                      Surat / PDF
                    </span>
                    <span className="text-[10px] font-normal text-slate-400">
                      Opsional
                    </span>
                  </div>
                  <input
                    ref={pdfInputRef}
                    type="file"
                    accept="application/pdf"
                    onChange={handlePdfChange}
                    className="hidden"
                  />
                  {pdfFile && (
                    <div className="flex items-center justify-between gap-1.5 text-[11px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1">
                      <span className="truncate">{pdfFile.name}</span>
                      <button
                        type="button"
                        onClick={() => setPdfFile(null)}
                        className="text-rose-500 shrink-0"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => pdfInputRef.current?.click()}
                    className="w-full py-1.5 px-2.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-600 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:border-[#1D64F2] hover:text-[#1D64F2] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Paperclip className="w-3.5 h-3.5" />
                    <span>{pdfFile ? "Ganti PDF" : "Pilih File PDF"}</span>
                  </button>
                </div>
              </div>
            </>
          )}

          {/* Agreement */}
          <label className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={agree}
              onChange={(e) => setAgree(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-[#1D64F2] focus:ring-[#1D64F2]"
            />
            <span>
              Saya menyatakan keterangan izin kehadiran dan logbook yang saya
              isikan di atas adalah benar dan dapat dipertanggungjawabkan.
            </span>
          </label>

          <button
            type="submit"
            disabled={!canSubmit}
            className="w-full py-3 rounded-xl bg-[#1D64F2] hover:bg-blue-700 text-white font-bold text-xs sm:text-sm shadow-sm flex items-center justify-center gap-2 transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>
              {submitting
                ? "Menyimpan..."
                : "Simpan Absensi Izin & Logbook"}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}

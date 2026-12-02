"use client";

import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  GraduationCap,
  IdCard,
  X,
} from "lucide-react";
import { showToast } from "@/components/ui/toastDashboard";

interface LengkapiProfilModalProps {
  open: boolean;
  nama: string;
  asalJenis?: string;
  asalNama?: string;
  initialNim?: string;
  initialNisn?: string;
  initialJenjang?: "Mahasiswa" | "SMA/SMK" | "";
  allowClose?: boolean;
  onClose?: () => void;
  onSuccess: (result: {
    nim: string;
    nisn: string;
    jenjangPendidikan: "Mahasiswa" | "SMA/SMK";
  }) => void;
}

export function LengkapiProfilModal({
  open,
  nama,
  asalJenis,
  asalNama,
  initialNim = "",
  initialNisn = "",
  initialJenjang = "",
  allowClose = false,
  onClose,
  onSuccess,
}: LengkapiProfilModalProps) {
  const lockedJenjang: "Mahasiswa" | "SMA/SMK" | null =
    asalJenis === "Universitas"
      ? "Mahasiswa"
      : asalJenis === "SMK"
        ? "SMA/SMK"
        : null;

  const [jenjang, setJenjang] = useState<"Mahasiswa" | "SMA/SMK" | "">(
    lockedJenjang || initialJenjang || "",
  );
  const [nim, setNim] = useState(initialNim);
  const [nisn, setNisn] = useState(initialNisn);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setJenjang(lockedJenjang || initialJenjang || "");
    setNim(initialNim || "");
    setNisn(initialNisn || "");
    setErrorMsg(null);
  }, [open, lockedJenjang, initialJenjang, initialNim, initialNisn]);

  if (!open) return null;

  const effectiveJenjang = lockedJenjang || jenjang;
  const isMahasiswa = effectiveJenjang === "Mahasiswa";
  const isSmk = effectiveJenjang === "SMA/SMK";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!effectiveJenjang) {
      setErrorMsg("Silakan pilih jenjang pendidikan Anda terlebih dahulu.");
      return;
    }

    const cleanNim = nim.trim();
    const cleanNisn = nisn.trim();

    if (effectiveJenjang === "Mahasiswa") {
      if (!/^[A-Za-z0-9._/-]{5,30}$/.test(cleanNim)) {
        setErrorMsg(
          "NIM wajib diisi (5–30 karakter huruf/angka, tanpa spasi).",
        );
        return;
      }
    } else {
      if (!/^\d{10}$/.test(cleanNisn)) {
        setErrorMsg("NISN wajib diisi berupa 10 digit angka.");
        return;
      }
    }

    try {
      setSaving(true);
      const token = localStorage.getItem("token");
      if (!token) {
        throw new Error("Sesi login tidak ditemukan. Silakan login kembali.");
      }

      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/peserta/lengkapi-profil`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            jenjangPendidikan: effectiveJenjang,
            nim: effectiveJenjang === "Mahasiswa" ? cleanNim : "",
            nisn: effectiveJenjang === "SMA/SMK" ? cleanNisn : "",
          }),
        },
      );

      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.message || "Gagal menyimpan data profil.");
      }

      showToast.success(
        effectiveJenjang === "Mahasiswa"
          ? "NIM berhasil disimpan ke profil Anda."
          : "NISN berhasil disimpan ke profil Anda.",
      );
      onSuccess({
        nim: json?.nim ?? (effectiveJenjang === "Mahasiswa" ? cleanNim : ""),
        nisn: json?.nisn ?? (effectiveJenjang === "SMA/SMK" ? cleanNisn : ""),
        jenjangPendidikan: effectiveJenjang,
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Gagal menyimpan data profil.";
      setErrorMsg(msg);
      showToast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lengkapi-profil-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-4"
      onClick={() => {
        if (allowClose && !saving) onClose?.();
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200"
      >
        {/* Header */}
        <div className="px-5 pt-5 pb-4 flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 bg-linear-to-r from-sky-50/80 via-white to-blue-50/50 dark:from-slate-900 dark:via-slate-900 dark:to-slate-900">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#1D64F2] text-white flex items-center justify-center shadow-xs shrink-0">
              <IdCard className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3
                id="lengkapi-profil-title"
                className="text-base font-extrabold text-slate-900 dark:text-white leading-snug"
              >
                Lengkapi Profil Peserta
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {allowClose
                  ? "Perbarui identitas akademik Anda."
                  : "Wajib dilengkapi sebelum melanjutkan ke beranda."}
              </p>
            </div>
          </div>

          {allowClose && (
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              aria-label="Tutup"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition shrink-0 disabled:opacity-50"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Info singkat peserta */}
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 p-3.5 space-y-1">
            <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
              {nama || "Peserta Magang"}
            </p>
            {asalNama && (
              <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 truncate">
                <Building2 className="w-3.5 h-3.5 text-[#1D64F2] shrink-0" />
                <span className="truncate">
                  {asalJenis ? `${asalJenis} • ` : ""}
                  {asalNama}
                </span>
              </p>
            )}
          </div>

          {/* Pilihan jenjang jika asalJenis bukan Universitas / SMK */}
          {!lockedJenjang && (
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                Status Pendidikan <span className="text-rose-500">*</span>
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(["Mahasiswa", "SMA/SMK"] as const).map((opt) => {
                  const active = jenjang === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => {
                        setJenjang(opt);
                        setErrorMsg(null);
                      }}
                      className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                        active
                          ? "border-[#1D64F2] bg-blue-50/70 dark:bg-blue-950/50 text-[#1D64F2] dark:text-blue-300"
                          : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <GraduationCap className="w-4 h-4" />
                      <span>{opt === "SMA/SMK" ? "Siswa SMA/SMK" : opt}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Input NIM / NISN */}
          {isMahasiswa && (
            <div className="space-y-1.5">
              <label
                htmlFor="input-nim"
                className="block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                NIM (Nomor Induk Mahasiswa){" "}
                <span className="text-rose-500">*</span>
              </label>
              <input
                id="input-nim"
                type="text"
                autoFocus
                value={nim}
                onChange={(e) => {
                  setNim(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="Contoh: 09031282227045"
                maxLength={30}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D64F2]/40 focus:border-[#1D64F2]"
              />
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Masukkan NIM aktif perguruan tinggi Anda (5–30 karakter, tanpa
                spasi).
              </p>
            </div>
          )}

          {isSmk && (
            <div className="space-y-1.5">
              <label
                htmlFor="input-nisn"
                className="block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                NISN (Nomor Induk Siswa Nasional){" "}
                <span className="text-rose-500">*</span>
              </label>
              <input
                id="input-nisn"
                type="text"
                inputMode="numeric"
                autoFocus
                value={nisn}
                onChange={(e) => {
                  const digitsOnly = e.target.value.replace(/\D/g, "").slice(0, 10);
                  setNisn(digitsOnly);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="Masukkan 10 digit angka NISN"
                maxLength={10}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D64F2]/40 focus:border-[#1D64F2]"
              />
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                NISN terdiri dari 10 digit angka sesuai data sekolah (SMA/SMK).
              </p>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={saving || !effectiveJenjang}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#1D64F2] hover:bg-blue-700 text-white text-sm font-bold shadow-xs transition disabled:opacity-60 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {saving ? "Menyimpan..." : "Simpan & Lanjutkan"}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}

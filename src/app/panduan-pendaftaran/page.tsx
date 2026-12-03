"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Navbar from "@/components/layouts/Navbar";
import Footer from "@/components/layouts/footer";
import { plusJakarta } from "@/lib/font";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Download,
  ExternalLink,
  FileText,
  FolderUp,
  SearchCheck,
  Video,
} from "lucide-react";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "";
const DEFAULT_PANDUAN_PENDAFTARAN =
  "https://docs.google.com/document/d/1d43jgfTZYD1oT6ePshn8NyMfkXxPQ7aGAePx3qDJ-9I/edit?usp=sharing";

type ActiveTab = "pdf" | "video";

interface PublicPanduanData {
  title?: string;
  fileName?: string;
  originalName?: string;
  fileSize?: number;
  fileUrl?: string;
  videoType?: "url" | "upload" | null;
  videoUrl?: string;
  videoTitle?: string;
  videoOriginalName?: string;
  videoFileSize?: number;
  updatedAt?: string;
}

function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function resolvePdfPreviewUrl(rawUrl: string): string {
  if (rawUrl.includes("docs.google.com/document/d/")) {
    const m = /docs\.google\.com\/document\/d\/([^/]+)/.exec(rawUrl);
    if (m?.[1]) {
      return `https://docs.google.com/document/d/${m[1]}/preview`;
    }
  }
  return rawUrl;
}

function resolveVideoDisplay(
  videoType?: "url" | "upload" | null,
  rawVideoUrl?: string,
): {
  kind: "native" | "embed" | "none";
  src: string;
  externalUrl: string;
} {
  const url = (rawVideoUrl || "").trim();
  if (!url) {
    return { kind: "none", src: "", externalUrl: "" };
  }

  if (videoType === "upload" || url.startsWith("/uploads/")) {
    const fullUrl = url.startsWith("http") ? url : `${API_BASE}${url}`;
    return { kind: "native", src: fullUrl, externalUrl: fullUrl };
  }

  // YouTube (watch, youtu.be, shorts, embed)
  const ytWatch = /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/|youtube\.com\/embed\/)([A-Za-z0-9_-]{6,})/i.exec(
    url,
  );
  if (ytWatch?.[1]) {
    return {
      kind: "embed",
      src: `https://www.youtube.com/embed/${ytWatch[1]}?rel=0`,
      externalUrl: url,
    };
  }

  // Google Drive file link
  const gdriveFile = /drive\.google\.com\/(?:file\/d\/|open\?id=)([A-Za-z0-9_-]+)/i.exec(
    url,
  );
  if (gdriveFile?.[1]) {
    return {
      kind: "embed",
      src: `https://drive.google.com/file/d/${gdriveFile[1]}/preview`,
      externalUrl: url,
    };
  }

  // Direct MP4/WebM/MOV URL
  if (/\.(mp4|webm|mov)(\?.*)?$/i.test(url)) {
    return { kind: "native", src: url, externalUrl: url };
  }

  // Generic external video URL (embed fallback)
  return { kind: "embed", src: url, externalUrl: url };
}

const REGISTRATION_STEPS = [
  {
    step: "01",
    title: "Siapkan Berkas Surat Pengantar",
    desc: "Siapkan surat pengantar resmi dari kampus/sekolah dalam format PDF (maksimal 5 MB) beserta data diri setiap peserta.",
    icon: FolderUp,
  },
  {
    step: "02",
    title: "Cek Kuota & Pilih Formasi",
    desc: "Pilih formasi dan bagian/laboratorium (termasuk sub-bagian Fungsi Pengujian) sesuai bulan pelaksanaan yang masih tersedia.",
    icon: SearchCheck,
  },
  {
    step: "03",
    title: "Isi Formulir Pendaftaran",
    desc: "Lengkapi data pendaftaran sendiri maupun berkelompok, lalu kirimkan berkas melalui halaman Daftar Magang.",
    icon: ClipboardCheck,
  },
  {
    step: "04",
    title: "Pantau Status & Akun Login",
    desc: "Cek perkembangan verifikasi melalui menu Riwayat atau email. Bila disetujui, kredensial login dikirim otomatis ke email.",
    icon: CheckCircle2,
  },
];

export default function PanduanPendaftaranPage() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("pdf");
  const [loading, setLoading] = useState(true);
  const [panduan, setPanduan] = useState<PublicPanduanData | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("mode") === "video") {
        setActiveTab("video");
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    const loadPanduan = async () => {
      try {
        setLoading(true);
        if (!API_BASE) return;
        const res = await fetch(`${API_BASE}/panduan/public`);
        if (!res.ok) return;
        const json = await res.json().catch(() => null);
        if (active && json?.data?.pendaftaran) {
          setPanduan(json.data.pendaftaran);
        }
      } catch {
        // Fallback ke URL default jika gagal memuat
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadPanduan();
    const onUpdated = () => void loadPanduan();
    window.addEventListener("panduan-updated", onUpdated);
    return () => {
      active = false;
      window.removeEventListener("panduan-updated", onUpdated);
    };
  }, []);

  const hasUploadedPdf = Boolean(panduan?.fileUrl);
  const pdfRawUrl = hasUploadedPdf
    ? `${API_BASE}${panduan?.fileUrl}`
    : DEFAULT_PANDUAN_PENDAFTARAN;
  const pdfPreviewUrl = useMemo(
    () => resolvePdfPreviewUrl(pdfRawUrl),
    [pdfRawUrl],
  );

  const videoInfo = useMemo(
    () => resolveVideoDisplay(panduan?.videoType, panduan?.videoUrl),
    [panduan?.videoType, panduan?.videoUrl],
  );
  const hasVideo = videoInfo.kind !== "none";

  return (
    <div
      className={`${plusJakarta.className} min-h-screen flex flex-col bg-[#F8FAFC] text-[#0B1B3D]`}
    >
      <Navbar />

      <main className="flex-1 pt-28 sm:pt-32 pb-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          {/* ================= HERO HEADER ================= */}
          <div className="rounded-3xl bg-linear-to-br from-[#071531] via-[#0B1B3D] to-[#08306B] text-white p-6 sm:p-8 lg:p-10 shadow-xl relative overflow-hidden">
            <div className="pointer-events-none absolute -top-20 -right-16 w-72 h-72 rounded-full bg-[#0088FF]/25 blur-3xl" />
            <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
              <div className="space-y-3 max-w-2xl">
                <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-bold text-[#7DD3FC]">
                  <BookOpen className="w-3.5 h-3.5" />
                  Pusat Panduan Resmi SITANJAK
                </span>
                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight leading-tight">
                  Panduan Pendaftaran Magang, PKL &amp; PKPA
                </h1>
                <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
                  Pelajari alur pendaftaran magang di Balai Besar POM di
                  Palembang melalui dokumen panduan PDF maupun video tutorial
                  sebelum mengajukan permohonan.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <Link
                  href="/pendaftaran"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#0088FF] hover:bg-[#0073E6] text-white text-sm font-bold shadow-lg shadow-[#0088FF]/30 transition"
                >
                  <span>Daftar Sekarang</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/pendaftaran/riwayat"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-sm font-bold transition"
                >
                  <span>Cek Status Pendaftaran</span>
                </Link>
              </div>
            </div>
          </div>

          {/* ================= MODE SWITCHER (PDF / VIDEO) ================= */}
          <div className="rounded-3xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/70">
              <div className="grid grid-cols-2 sm:inline-flex gap-2 p-1 rounded-2xl bg-slate-200/70">
                <button
                  type="button"
                  onClick={() => setActiveTab("pdf")}
                  className={`inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
                    activeTab === "pdf"
                      ? "bg-white text-[#0088FF] shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <FileText className="w-4 h-4 shrink-0" />
                  <span>Lihat Panduan PDF</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("video")}
                  className={`inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
                    activeTab === "video"
                      ? "bg-white text-indigo-600 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Video className="w-4 h-4 shrink-0" />
                  <span>Lihat Video Tutorial</span>
                </button>
              </div>

              {activeTab === "pdf" ? (
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={pdfRawUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border border-slate-200 bg-white text-slate-700 hover:border-[#0088FF] hover:text-[#0088FF] transition"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Buka Tab Baru</span>
                  </a>
                  {hasUploadedPdf && (
                    <a
                      href={pdfRawUrl}
                      download={panduan?.originalName || "Panduan-Pendaftaran-SITANJAK.pdf"}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#0088FF] hover:bg-[#0073E6] text-white shadow-xs transition"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Unduh PDF</span>
                    </a>
                  )}
                </div>
              ) : (
                hasVideo && (
                  <a
                    href={videoInfo.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border border-slate-200 bg-white text-slate-700 hover:border-indigo-500 hover:text-indigo-600 transition self-start sm:self-auto"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Buka Video di Tab Baru</span>
                  </a>
                )
              )}
            </div>

            <div className="p-4 sm:p-6">
              {loading ? (
                <div className="h-[460px] rounded-2xl bg-slate-100 animate-pulse flex items-center justify-center text-sm font-medium text-slate-500">
                  Memuat materi panduan pendaftaran...
                </div>
              ) : activeTab === "pdf" ? (
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
                    <div>
                      <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                        {panduan?.title || "Buku Panduan Pendaftaran Magang"}
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {hasUploadedPdf
                          ? `${panduan?.originalName || "Dokumen PDF"}${panduan?.fileSize ? ` • ${formatFileSize(panduan.fileSize)}` : ""}`
                          : "Dokumen Panduan Resmi Pendaftaran Magang BPOM Palembang"}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
                    <iframe
                      src={pdfPreviewUrl}
                      title={panduan?.title || "Panduan Pendaftaran Magang PDF"}
                      className="w-full h-[540px] sm:h-[680px] border-0"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {hasVideo ? (
                    <>
                      <div className="px-1">
                        <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                          {panduan?.videoTitle ||
                            "Video Tutorial Pendaftaran Magang"}
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {panduan?.videoType === "upload"
                            ? `${panduan?.videoOriginalName || "Video MP4"}${panduan?.videoFileSize ? ` • ${formatFileSize(panduan.videoFileSize)}` : ""}`
                            : "Tonton langkah demi langkah pengisian formulir pendaftaran"}
                        </p>
                      </div>

                      <div className="aspect-video w-full rounded-2xl overflow-hidden border border-slate-200 bg-black shadow-sm">
                        {videoInfo.kind === "native" ? (
                          <video
                            controls
                            preload="metadata"
                            className="w-full h-full object-contain"
                            src={videoInfo.src}
                          >
                            Browser Anda tidak mendukung pemutaran video HTML5.
                          </video>
                        ) : (
                          <iframe
                            src={videoInfo.src}
                            title={
                              panduan?.videoTitle ||
                              "Video Tutorial Pendaftaran"
                            }
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                            className="w-full h-full border-0"
                          />
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 py-16 px-4 text-center space-y-3">
                      <div className="w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
                        <Video className="w-7 h-7" />
                      </div>
                      <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                        Video Tutorial Belum Tersedia
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
                        Admin belum menambahkan video tutorial pendaftaran saat
                        ini. Silakan gunakan tab <strong>Panduan PDF</strong>{" "}
                        untuk membaca petunjuk lengkap pendaftaran.
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveTab("pdf")}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0088FF] hover:bg-[#0073E6] text-white text-xs sm:text-sm font-bold transition cursor-pointer"
                      >
                        <FileText className="w-4 h-4" />
                        <span>Lihat Panduan PDF</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* ================= RINGKASAN ALUR SINGKAT ================= */}
          <div className="space-y-4">
            <h2 className="text-lg sm:text-xl font-extrabold text-[#0B1B3D]">
              Ringkasan Alur Pendaftaran
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {REGISTRATION_STEPS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.step}
                    className="rounded-2xl bg-white border border-slate-200/80 p-5 shadow-2xs space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div className="w-10 h-10 rounded-xl bg-[#EBF5FF] text-[#0088FF] flex items-center justify-center">
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="text-xs font-extrabold text-[#0088FF] bg-[#F0F7FF] border border-[#D6EEFF] px-2.5 py-0.5 rounded-full">
                        Langkah {item.step}
                      </span>
                    </div>
                    <h3 className="text-sm font-extrabold text-[#0B1B3D]">
                      {item.title}
                    </h3>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Clock,
  Info,
  MessageSquareReply,
  Search,
  Send,
  ShieldAlert,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { showToast } from "@/components/ui/toastDashboard";
import { formatPosisiLabel } from "@/services/formasiService";

export type NoticePriority = "info" | "warning" | "urgent";

export interface DevNoticePesertaOption {
  nama: string;
  email: string;
  nim: string;
  nisn: string;
  posisi: string;
  subPosisi: string;
  statusMagang: string;
  lupaAbsenCount: number;
}

export interface DevNoticeItem {
  _id: string;
  targetEmail: string;
  targetNama: string;
  targetPosisi: string;
  title: string;
  message: string;
  priority: NoticePriority;
  status: "unread" | "confirmed";
  replyText: string;
  confirmedAt: string | null;
  createdAt: string;
}

const NOTICE_TEMPLATES: Array<{
  label: string;
  title: string;
  priority: NoticePriority;
  message: string;
}> = [
  {
    label: "Pengingat Absen Pulang",
    title: "Pengingat Wajib Absen Pulang (Check-Out)",
    priority: "warning",
    message:
      "Halo, tercatat Anda lupa melakukan absen pulang (Check-Out) dalam beberapa hari terakhir. Harap segera melakukan absen pulang hari ini sebelum jam selesai dan pastikan Check-In serta Check-Out diisi lengkap setiap hari kerja agar nilai kehadiran Anda tidak menurun.",
  },
  {
    label: "Peringatan Keras Absensi",
    title: "Peringatan Penting Kedisiplinan Absensi",
    priority: "urgent",
    message:
      "Mohon perhatian! Beberapa hari kehadiran Anda belum tercatat Check-In atau Check-Out secara lengkap. Silakan segera lakukan absensi harian sesuai jam kerja yang berlaku atau hubungi mentor/admin bila ada kendala teknis.",
  },
  {
    label: "Informasi Umum",
    title: "Informasi Sistem SI TANJAK",
    priority: "info",
    message:
      "Halo, harap perhatikan informasi berikut terkait pelaksanaan magang dan pengisian absensi/logbook Anda di SI TANJAK.",
  },
];

function formatDateTimeWib(iso?: string | null): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return (
    d.toLocaleString("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }) + " WIB"
  );
}

export default function DeveloperNoticeTab({
  pesertaList,
  loadingPeserta,
  notices,
  loadingNotices,
  devFetch,
  onNoticesChanged,
  preselectedEmail,
  onClearPreselected,
}: {
  pesertaList: DevNoticePesertaOption[];
  loadingPeserta: boolean;
  notices: DevNoticeItem[];
  loadingNotices: boolean;
  devFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onNoticesChanged: () => Promise<void> | void;
  preselectedEmail?: string | null;
  onClearPreselected?: () => void;
}) {
  const [selectedEmails, setSelectedEmails] = useState<string[]>([]);
  const [pesertaSearch, setPesertaSearch] = useState("");
  const [onlyActiveOrMissed, setOnlyActiveOrMissed] = useState<
    "all" | "active" | "missed"
  >("all");

  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [priority, setPriority] = useState<NoticePriority>("warning");
  const [sending, setSending] = useState(false);

  const [historyFilter, setHistoryFilter] = useState<
    "all" | "unread" | "confirmed"
  >("all");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (!preselectedEmail) return;
    const norm = preselectedEmail.trim().toLowerCase();
    setSelectedEmails((prev) => (prev.includes(norm) ? prev : [...prev, norm]));
    onClearPreselected?.();
  }, [preselectedEmail, onClearPreselected]);

  const filteredPeserta = useMemo(() => {
    const q = pesertaSearch.trim().toLowerCase();
    return pesertaList.filter((p) => {
      if (onlyActiveOrMissed === "active" && p.statusMagang !== "Sedang Magang") {
        return false;
      }
      if (onlyActiveOrMissed === "missed" && p.lupaAbsenCount <= 0) {
        return false;
      }
      if (!q) return true;
      return (
        p.nama.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        p.nim.toLowerCase().includes(q) ||
        p.nisn.toLowerCase().includes(q) ||
        p.posisi.toLowerCase().includes(q)
      );
    });
  }, [pesertaList, pesertaSearch, onlyActiveOrMissed]);

  const selectedPesertaObjects = useMemo(() => {
    const map = new Map(
      pesertaList.map((p) => [p.email.trim().toLowerCase(), p]),
    );
    return selectedEmails.map(
      (em) =>
        map.get(em) || {
          nama: em,
          email: em,
          nim: "",
          nisn: "",
          posisi: "-",
          subPosisi: "",
          statusMagang: "",
          lupaAbsenCount: 0,
        },
    );
  }, [pesertaList, selectedEmails]);

  const filteredNotices = useMemo(() => {
    return notices.filter((n) => {
      if (historyFilter !== "all" && n.status !== historyFilter) return false;
      return true;
    });
  }, [notices, historyFilter]);

  const toggleSelectEmail = (email: string) => {
    const norm = email.trim().toLowerCase();
    setSelectedEmails((prev) =>
      prev.includes(norm) ? prev.filter((e) => e !== norm) : [...prev, norm],
    );
  };

  const selectAllVisible = () => {
    const visible = filteredPeserta.map((p) => p.email.trim().toLowerCase());
    setSelectedEmails((prev) => Array.from(new Set([...prev, ...visible])));
  };

  const applyTemplate = (tpl: (typeof NOTICE_TEMPLATES)[number]) => {
    setTitle(tpl.title);
    setPriority(tpl.priority);
    setMessage(tpl.message);
  };

  const handleSendNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedEmails.length === 0) {
      showToast.error("Pilih minimal 1 peserta penerima di panel sebelah kiri.");
      return;
    }
    if (title.trim().length < 3) {
      showToast.error("Judul informasi minimal 3 karakter.");
      return;
    }
    if (message.trim().length < 5) {
      showToast.error("Isi pesan informasi minimal 5 karakter.");
      return;
    }

    setSending(true);
    try {
      const res = await devFetch("/dev-panel/notices", {
        method: "POST",
        body: JSON.stringify({
          targetEmails: selectedEmails,
          title: title.trim(),
          message: message.trim(),
          priority,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(json?.message || "Gagal mengirim informasi");
      }

      showToast.success(
        json?.message ||
          `Informasi berhasil dikirim ke ${selectedEmails.length} peserta.`,
      );
      setTitle("");
      setMessage("");
      setSelectedEmails([]);
      await onNoticesChanged();
    } catch (err) {
      showToast.error(
        err instanceof Error ? err.message : "Gagal mengirim informasi",
      );
    } finally {
      setSending(false);
    }
  };

  const handleDeleteNotice = async (id: string) => {
    setDeletingId(id);
    try {
      const res = await devFetch(`/dev-panel/notices/${id}`, {
        method: "DELETE",
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(json?.message || "Gagal menghapus informasi");
      }
      showToast.success("Informasi berhasil dihapus.");
      await onNoticesChanged();
    } catch (err) {
      showToast.error(
        err instanceof Error ? err.message : "Gagal menghapus informasi",
      );
    } finally {
      setDeletingId(null);
    }
  };

  const unreadCount = notices.filter((n) => n.status === "unread").length;
  const confirmedCount = notices.filter((n) => n.status === "confirmed").length;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* LEFT: PILIH PESERTA PENERIMA */}
      <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <Users className="w-4 h-4 text-[#0284c7]" />
            <span>Pilih Penerima ({selectedEmails.length})</span>
          </h2>
          <div className="flex items-center gap-1.5">
            {filteredPeserta.length > 0 && (
              <button
                type="button"
                onClick={selectAllVisible}
                className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-sky-50 text-[#0284c7] border border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800 hover:bg-sky-100 cursor-pointer"
              >
                Pilih Tampil
              </button>
            )}
            {selectedEmails.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedEmails([])}
                className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 hover:bg-slate-200 cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            { key: "all", label: "Semua" },
            { key: "active", label: "Sedang Magang" },
            { key: "missed", label: "Lupa Absen > 0" },
          ].map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() =>
                setOnlyActiveOrMissed(f.key as "all" | "active" | "missed")
              }
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                onlyActiveOrMissed === f.key
                  ? "bg-[#0284c7] text-white border-[#0284c7]"
                  : "bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={pesertaSearch}
            onChange={(e) => setPesertaSearch(e.target.value)}
            placeholder="Cari nama, email, NIM, formasi..."
            className="w-full pl-9 pr-8 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0284c7]"
          />
          {pesertaSearch && (
            <button
              type="button"
              onClick={() => setPesertaSearch("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="space-y-1.5 max-h-[560px] overflow-y-auto pr-1">
          {loadingPeserta ? (
            <p className="text-xs text-slate-400 py-8 text-center">
              Memuat daftar peserta...
            </p>
          ) : filteredPeserta.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">
              Tidak ada peserta yang cocok.
            </p>
          ) : (
            filteredPeserta.map((ps) => {
              const norm = ps.email.trim().toLowerCase();
              const checked = selectedEmails.includes(norm);
              return (
                <label
                  key={ps.email}
                  className={`flex items-start gap-2.5 p-2.5 rounded-xl border transition cursor-pointer ${
                    checked
                      ? "bg-sky-50 border-[#0284c7] dark:bg-sky-950/40 dark:border-sky-600"
                      : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleSelectEmail(ps.email)}
                    className="mt-0.5 w-4 h-4 accent-[#0284c7] rounded cursor-pointer shrink-0"
                  />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {ps.nama}
                      </p>
                      {ps.lupaAbsenCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200 shrink-0">
                          {ps.lupaAbsenCount} alpa
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 truncate">
                      {ps.email}
                    </p>
                    <p className="text-[10px] text-slate-400 truncate">
                      {formatPosisiLabel(ps.posisi, ps.subPosisi)} •{" "}
                      {ps.statusMagang}
                    </p>
                  </div>
                </label>
              );
            })
          )}
        </div>
      </div>

      {/* RIGHT: FORM KIRIM & RIWAYAT BALASAN */}
      <div className="lg:col-span-8 space-y-5">
        {/* Form Kirim Informasi */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <BellRing className="w-4 h-4 text-[#0284c7]" />
                <span>Kirim Informasi / Peringatan ke Peserta</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Akan tampil sebagai pop-up wajib balas dengan label{" "}
                <strong>Pengingat Sistem • Dari Developer</strong> di dashboard
                peserta terpilih.
              </p>
            </div>
          </div>

          {/* Selected recipient chips */}
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Penerima Terpilih ({selectedPesertaObjects.length}):
            </p>
            {selectedPesertaObjects.length === 0 ? (
              <p className="text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl px-3 py-2">
                Centang satu atau lebih peserta di panel sebelah kiri terlebih
                dahulu.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {selectedPesertaObjects.map((p) => (
                  <span
                    key={p.email}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-sky-50 text-[#0284c7] border border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800"
                  >
                    <span>{p.nama}</span>
                    <button
                      type="button"
                      onClick={() => toggleSelectEmail(p.email)}
                      aria-label={`Hapus ${p.nama}`}
                      className="hover:text-rose-600 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Quick Templates */}
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Template Pesan Cepat:
            </p>
            <div className="flex flex-wrap gap-2">
              {NOTICE_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.label}
                  type="button"
                  onClick={() => applyTemplate(tpl)}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-sky-50 hover:border-sky-200 hover:text-[#0284c7] dark:hover:bg-sky-950/40 transition cursor-pointer"
                >
                  + {tpl.label}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSendNotice} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                  Judul Informasi / Peringatan{" "}
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Pengingat Wajib Absen Pulang (Check-Out)"
                  className="w-full px-3.5 py-2 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0284c7]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                  Tingkat Pesan
                </label>
                <select
                  value={priority}
                  onChange={(e) =>
                    setPriority(e.target.value as NoticePriority)
                  }
                  className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0284c7]"
                >
                  <option value="warning">Peringatan (Kuning)</option>
                  <option value="urgent">Mendesak (Merah)</option>
                  <option value="info">Informasi (Biru)</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                Isi Pesan ke Peserta <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Tuliskan pesan informasi atau peringatan yang jelas untuk peserta magang..."
                className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0284c7]"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={sending || selectedEmails.length === 0}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-[#0284c7] hover:bg-sky-700 text-white shadow-xs transition disabled:opacity-60 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>
                  {sending
                    ? "Mengirim..."
                    : `Kirim ke ${selectedEmails.length} Peserta`}
                </span>
              </button>
            </div>
          </form>
        </div>

        {/* Riwayat & Balasan Konfirmasi Peserta */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <MessageSquareReply className="w-4 h-4 text-[#0284c7]" />
                <span>Riwayat Informasi &amp; Balasan Peserta ({notices.length})</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Pantau apakah peserta sudah membaca dan mengirim balasan
                konfirmasi.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                { key: "all", label: `Semua (${notices.length})` },
                { key: "unread", label: `Menunggu (${unreadCount})` },
                { key: "confirmed", label: `Sudah Dibalas (${confirmedCount})` },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() =>
                    setHistoryFilter(t.key as "all" | "unread" | "confirmed")
                  }
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                    historyFilter === t.key
                      ? "bg-[#0284c7] text-white border-[#0284c7]"
                      : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {loadingNotices ? (
            <p className="text-xs text-slate-400 py-8 text-center">
              Memuat riwayat informasi...
            </p>
          ) : filteredNotices.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">
              Belum ada informasi/peringatan yang dikirim.
            </p>
          ) : (
            <div className="space-y-3">
              {filteredNotices.map((item) => {
                const priorityBadge =
                  item.priority === "urgent"
                    ? {
                        cls: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800",
                        label: "Mendesak",
                        Icon: ShieldAlert,
                      }
                    : item.priority === "info"
                      ? {
                          cls: "bg-sky-50 text-[#0284c7] border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800",
                          label: "Info",
                          Icon: Info,
                        }
                      : {
                          cls: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800",
                          label: "Peringatan",
                          Icon: AlertTriangle,
                        };
                const PriorityIcon = priorityBadge.Icon;

                return (
                  <div
                    key={item._id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5 bg-slate-50/50 dark:bg-slate-800/30"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm text-slate-900 dark:text-white">
                            {item.targetNama}
                          </span>
                          <span className="text-xs text-slate-400">
                            ({item.targetEmail})
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${priorityBadge.cls}`}
                          >
                            <PriorityIcon className="w-3 h-3" />
                            {priorityBadge.label}
                          </span>
                          {item.status === "confirmed" ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800">
                              <CheckCircle2 className="w-3 h-3" />
                              Sudah Dibalas
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800">
                              <Clock className="w-3 h-3" />
                              Menunggu Balasan
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500">
                          {item.targetPosisi} • Dikirim:{" "}
                          {formatDateTimeWib(item.createdAt)}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={deletingId === item._id}
                        onClick={() => void handleDeleteNotice(item._id)}
                        title="Hapus informasi ini"
                        className="self-start inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Hapus</span>
                      </button>
                    </div>

                    <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 p-3 space-y-1">
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line leading-relaxed">
                        {item.message}
                      </p>
                    </div>

                    {item.status === "confirmed" && (
                      <div className="rounded-lg bg-emerald-50/90 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 p-3 space-y-1">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-bold text-emerald-800 dark:text-emerald-300">
                            Balasan Konfirmasi Peserta:
                          </span>
                          <span className="text-emerald-700/80 dark:text-emerald-400/80">
                            {formatDateTimeWib(item.confirmedAt)}
                          </span>
                        </div>
                        <p className="text-xs font-medium text-emerald-950 dark:text-emerald-100 whitespace-pre-line">
                          &ldquo;{item.replyText}&rdquo;
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

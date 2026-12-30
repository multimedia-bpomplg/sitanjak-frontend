"use client";

import { useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  Edit3,
  FileText,
  GraduationCap,
  Mail,
  Phone,
  Save,
  ShieldCheck,
  Trash2,
  User,
  UserCheck,
  X,
} from "lucide-react";
import SuratSelesaiUpload from "./SuratSelesaiUpload";
import SertifikatUpload from "./SertifikatUpload";
import { showToast } from "@/components/ui/toastDashboard";
import { canMentorGuidePeserta } from "@/lib/formasiMentor";
import { isPkpaJurusan, isPkpaPeserta } from "@/lib/pesertaKategori";
import {
  fetchFormasi,
  formatPosisiLabel,
  IFormasi,
} from "@/services/formasiService";

type MentorOption = {
  _id: string;
  name: string;
  email?: string;
  posisiMentor?: string;
  isMentorPkpa?: boolean;
  status?: string;
};

export type SuperadminPesertaItem = {
  pendaftaranId: string;
  pesertaId?: string;
  indexPeserta?: number;
  nama: string;
  email: string;
  wa: string;
  nim?: string;
  nisn?: string;
  posisi: string;
  subPosisi?: string;
  jurusan?: string;
  asal?: {
    jenis?: string;
    nama?: string;
  } | null;
  jenisKelamin?: string;
  tempatLahir?: string;
  tanggalLahir?: string;
  provinsi?: string;
  kota?: string;
  kecamatan?: string;
  kelurahan?: string;
  alamatLengkap?: string;
  kategoriMagang?: "PKPA" | "Reguler";
  kategori?: string;
  mentor?: {
    _id?: string;
    name: string;
    email?: string;
    posisiMentor?: string;
    isMentorPkpa?: boolean;
  } | null;
  statusMagang?: string;
  isTerdaftar?: boolean;
  statusAkun?: string;
  tanggalMulaiMagang: string;
  tanggalSelesaiMagang: string;
  createdAt?: string;
};

type Props = {
  peserta: SuperadminPesertaItem;
  onClose: () => void;
  onViewLogbook: (email: string) => void;
  onViewLaporanAkhir: (email: string) => void;
  onSuratSelesaiSuccess?: () => void;
  onRequestDelete?: (peserta: SuperadminPesertaItem) => void;
};

type TabKey = "profil" | "logbook" | "laporan" | "suratSelesai" | "sertifikat";

export default function SuperadminPesertaModal({
  peserta,
  onClose,
  onViewLogbook,
  onViewLaporanAkhir,
  onSuratSelesaiSuccess,
  onRequestDelete,
}: Props) {
  const [activeTab, setActiveTab] = useState<TabKey>("profil");
  const [displayPeserta, setDisplayPeserta] =
    useState<SuperadminPesertaItem>(peserta);
  const [mentors, setMentors] = useState<MentorOption[]>([]);
  const [formasiList, setFormasiList] = useState<IFormasi[]>([]);
  const [jenisList, setJenisList] = useState<
    Array<{
      kode: string;
      label: string;
      requireJurusan: boolean;
      jenjangDefault: string;
    }>
  >([
    {
      kode: "Universitas",
      label: "Universitas",
      requireJurusan: true,
      jenjangDefault: "Mahasiswa",
    },
    {
      kode: "SMK",
      label: "SMK",
      requireJurusan: true,
      jenjangDefault: "SMA/SMK",
    },
    {
      kode: "Instansi",
      label: "Instansi",
      requireJurusan: false,
      jenjangDefault: "",
    },
  ]);
  const [currentMentor, setCurrentMentor] = useState(peserta?.mentor || null);
  const [editingMentor, setEditingMentor] = useState(false);
  const [selectedMentorId, setSelectedMentorId] = useState(
    peserta?.mentor?._id || "",
  );
  const [savingMentor, setSavingMentor] = useState(false);

  const [editingProfil, setEditingProfil] = useState(false);
  const [savingProfil, setSavingProfil] = useState(false);
  const [editForm, setEditForm] = useState({
    nama: peserta?.nama || "",
    email: peserta?.email || "",
    wa: peserta?.wa || "",
    asalJenis: peserta?.asal?.jenis || "Universitas",
    asalNama: peserta?.asal?.nama || "",
    jurusan: peserta?.jurusan || "",
    kategoriMagang: isPkpaPeserta(peserta) ? "PKPA" : "Reguler",
    nim: peserta?.nim || "",
    nisn: peserta?.nisn || "",
    posisi: peserta?.posisi || "",
    subPosisi: peserta?.subPosisi || "",
  });

  const API_BASE = process.env.NEXT_PUBLIC_API_URL || "";

  useEffect(() => {
    setDisplayPeserta(peserta);
    setCurrentMentor(peserta?.mentor || null);
    setSelectedMentorId(peserta?.mentor?._id || "");
    setEditingProfil(false);
    setEditForm({
      nama: peserta?.nama || "",
      email: peserta?.email || "",
      wa: peserta?.wa || "",
      asalJenis: peserta?.asal?.jenis || "Universitas",
      asalNama: peserta?.asal?.nama || "",
      jurusan: peserta?.jurusan || "",
      kategoriMagang: isPkpaPeserta(peserta) ? "PKPA" : "Reguler",
      nim: peserta?.nim || "",
      nisn: peserta?.nisn || "",
      posisi: peserta?.posisi || "",
      subPosisi: peserta?.subPosisi || "",
    });
  }, [peserta]);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token || !API_BASE) return;
    fetch(`${API_BASE}/superadmin/mentor`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : []))
      .then((list) => {
        if (Array.isArray(list)) setMentors(list);
      })
      .catch(() => {});

    fetchFormasi()
      .then((list) => {
        if (Array.isArray(list)) setFormasiList(list);
      })
      .catch(() => {});

    fetch(`${API_BASE}/instansi`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (Array.isArray(json?.jenisList) && json.jenisList.length > 0) {
          setJenisList(json.jenisList);
        }
      })
      .catch(() => {});
  }, [API_BASE]);

  const isSiswaJenjang = (kode: string) => {
    const clean = kode.trim().toLowerCase();
    const matched = jenisList.find((j) => j.kode.trim().toLowerCase() === clean);
    if (matched?.jenjangDefault) {
      return matched.jenjangDefault === "SMA/SMK";
    }
    return clean === "smk" || clean === "sma" || clean === "sma/smk";
  };

  const editIsSiswa = isSiswaJenjang(editForm.asalJenis);

  const matchingMentors = useMemo(
    () =>
      mentors.filter(
        (m) =>
          m.status?.toLowerCase() !== "nonaktif" &&
          canMentorGuidePeserta(displayPeserta, m),
      ),
    [mentors, displayPeserta],
  );

  const selectedFormasiObj = useMemo(
    () =>
      formasiList.find(
        (f) =>
          f.title.trim().toLowerCase() ===
          editForm.posisi.trim().toLowerCase(),
      ),
    [formasiList, editForm.posisi],
  );

  const openEditProfil = () => {
    setEditingMentor(false);
    setEditForm({
      nama: displayPeserta?.nama || "",
      email: displayPeserta?.email || "",
      wa: displayPeserta?.wa || "",
      asalJenis: displayPeserta?.asal?.jenis || "Universitas",
      asalNama: displayPeserta?.asal?.nama || "",
      jurusan: displayPeserta?.jurusan || "",
      kategoriMagang: isPkpaPeserta(displayPeserta) ? "PKPA" : "Reguler",
      nim: displayPeserta?.nim || "",
      nisn: displayPeserta?.nisn || "",
      posisi: displayPeserta?.posisi || "",
      subPosisi: displayPeserta?.subPosisi || "",
    });
    setEditingProfil(true);
  };

  const handleSaveProfil = async () => {
    if (!displayPeserta?.pendaftaranId) {
      showToast.error("ID pendaftaran peserta tidak ditemukan.");
      return;
    }
    if (
      !editForm.nama.trim() ||
      !editForm.email.trim() ||
      !editForm.wa.trim() ||
      !editForm.asalNama.trim() ||
      !editForm.jurusan.trim() ||
      !editForm.posisi.trim()
    ) {
      showToast.error(
        "Nama, email, WhatsApp, asal instansi, jurusan, dan formasi wajib diisi.",
      );
      return;
    }

    const hasSubBagian =
      Array.isArray(selectedFormasiObj?.subBagian) &&
      selectedFormasiObj!.subBagian.length > 0;
    const isPosisiChanged =
      editForm.posisi.trim().toLowerCase() !==
      (displayPeserta?.posisi || "").trim().toLowerCase();
    if (
      hasSubBagian &&
      (isPosisiChanged || Boolean(displayPeserta?.subPosisi)) &&
      !editForm.subPosisi.trim()
    ) {
      showToast.error(
        `Bagian / laboratorium untuk "${selectedFormasiObj!.title}" wajib dipilih.`,
      );
      return;
    }

    try {
      setSavingProfil(true);
      const token = localStorage.getItem("token");
      const targetKey = encodeURIComponent(
        displayPeserta.pesertaId ||
          displayPeserta.email ||
          String(displayPeserta.indexPeserta ?? 0),
      );
      const query = new URLSearchParams({
        targetEmail: displayPeserta.email || "",
        indexPeserta:
          displayPeserta.indexPeserta !== undefined
            ? String(displayPeserta.indexPeserta)
            : "",
      });
      const res = await fetch(
        `${API_BASE}/superadmin/pendaftaran/${displayPeserta.pendaftaranId}/peserta/${targetKey}?${query.toString()}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            nama: editForm.nama.trim(),
            email: editForm.email.trim().toLowerCase(),
            wa: editForm.wa.trim(),
            asal: {
              jenis: editForm.asalJenis,
              nama: editForm.asalNama.trim(),
            },
            jurusan: editForm.jurusan.trim(),
            kategoriMagang: editForm.kategoriMagang,
            nim: editIsSiswa ? "" : editForm.nim.trim(),
            nisn: editIsSiswa ? editForm.nisn.trim() : "",
            posisi: editForm.posisi.trim(),
            subPosisi: hasSubBagian ? editForm.subPosisi.trim() : "",
          }),
        },
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.message || "Gagal memperbarui data peserta");
      }

      const updated: SuperadminPesertaItem | undefined = json?.data;
      if (updated) {
        setDisplayPeserta(updated);
        setCurrentMentor(updated.mentor || null);
        setSelectedMentorId(updated.mentor?._id || "");
      }
      setEditingProfil(false);
      showToast.success(json?.message || "Data peserta berhasil diperbarui");
      onSuratSelesaiSuccess?.();
    } catch (err) {
      showToast.error(
        err instanceof Error ? err.message : "Gagal memperbarui data peserta",
      );
    } finally {
      setSavingProfil(false);
    }
  };

  const handleSaveMentor = async () => {
    if (!selectedMentorId) {
      showToast.error("Pilih mentor terlebih dahulu");
      return;
    }
    try {
      setSavingMentor(true);
      const token = localStorage.getItem("token");
      const res = await fetch(
        `${API_BASE}/admin/pendaftaran/${displayPeserta.pendaftaranId}/mentor-peserta`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            email: displayPeserta.email,
            mentorId: selectedMentorId,
          }),
        },
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.message || "Gagal menetapkan mentor");
      }
      const chosen = matchingMentors.find((m) => m._id === selectedMentorId);
      if (chosen) {
        setCurrentMentor({
          _id: chosen._id,
          name: chosen.name,
          email: chosen.email,
          posisiMentor: chosen.posisiMentor,
        });
      }
      setEditingMentor(false);
      showToast.success("Mentor peserta berhasil ditetapkan");
      onSuratSelesaiSuccess?.();
    } catch (err) {
      showToast.error(
        err instanceof Error ? err.message : "Gagal menetapkan mentor",
      );
    } finally {
      setSavingMentor(false);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const initials =
    displayPeserta?.nama
      ?.split(" ")
      .filter(Boolean)
      .map((p) => p[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "P";

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget && !savingProfil) onClose();
      }}
    >
      <div className="w-full max-w-3xl max-h-[90vh] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-linear-to-r from-[#0284c7] to-blue-700 px-6 py-5 text-white flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center text-base font-extrabold shrink-0">
              {initials}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg sm:text-xl font-bold truncate">
                  {displayPeserta?.nama}
                </h2>
                {isPkpaPeserta(displayPeserta) && (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white/20 border border-white/30 text-white shrink-0">
                    PKPA
                  </span>
                )}
              </div>
              <p className="text-xs text-sky-100 truncate">
                {displayPeserta?.email} •{" "}
                {formatPosisiLabel(
                  displayPeserta?.posisi,
                  displayPeserta?.subPosisi,
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail peserta"
            className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white transition shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Bar */}
        <div className="px-5 py-3 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap gap-1.5 shrink-0">
          {(
            [
              { key: "profil", label: "Profil Peserta" },
              { key: "logbook", label: "Logbook" },
              { key: "laporan", label: "Laporan Akhir" },
              { key: "suratSelesai", label: "Surat Selesai Magang" },
              { key: "sertifikat", label: "Sertifikat Magang" },
            ] as Array<{ key: TabKey; label: string }>
          ).map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
                  active
                    ? "bg-[#0284c7] text-white shadow-xs"
                    : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="p-5 sm:p-6 overflow-y-auto">
          {activeTab === "profil" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {editingProfil
                      ? "Edit Data Utama Peserta"
                      : "Informasi Utama Peserta"}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {editingProfil
                      ? "Perubahan data akan otomatis tersinkron ke akun peserta terkait."
                      : "Perubahan tanggal mulai magang dilakukan melalui menu Pendaftaran."}
                  </p>
                </div>

                {!editingProfil && (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={openEditProfil}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white shadow-xs transition"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Edit Data
                    </button>
                    {onRequestDelete && (
                      <button
                        type="button"
                        onClick={() => onRequestDelete(displayPeserta)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 dark:bg-rose-950/50 dark:hover:bg-rose-900/60 dark:text-rose-300 dark:border-rose-800 transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Hapus Peserta
                      </button>
                    )}
                  </div>
                )}
              </div>

              {editingProfil ? (
                <div className="rounded-2xl border border-sky-200 dark:border-sky-800/70 bg-sky-50/40 dark:bg-sky-950/20 p-4 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <EditInput
                      label="Nama Lengkap"
                      value={editForm.nama}
                      onChange={(val) =>
                        setEditForm((prev) => ({ ...prev, nama: val }))
                      }
                    />
                    <EditInput
                      label="Email"
                      type="email"
                      value={editForm.email}
                      onChange={(val) =>
                        setEditForm((prev) => ({ ...prev, email: val }))
                      }
                    />
                    <EditInput
                      label="WhatsApp"
                      value={editForm.wa}
                      onChange={(val) =>
                        setEditForm((prev) => ({ ...prev, wa: val }))
                      }
                    />
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Jenis Asal Instansi
                      </label>
                      <select
                        value={editForm.asalJenis}
                        onChange={(e) =>
                          setEditForm((prev) => ({
                            ...prev,
                            asalJenis: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]/40 focus:border-[#0284c7]"
                      >
                        {jenisList.map((j) => (
                          <option key={j.kode} value={j.kode}>
                            {j.label || j.kode}
                          </option>
                        ))}
                        {editForm.asalJenis &&
                          !jenisList.some(
                            (j) =>
                              j.kode.toLowerCase() ===
                              editForm.asalJenis.toLowerCase(),
                          ) && (
                            <option value={editForm.asalJenis}>
                              {editForm.asalJenis}
                            </option>
                          )}
                      </select>
                    </div>
                    <EditInput
                      label={
                        editForm.asalJenis === "SMK"
                          ? "Asal Sekolah (SMK)"
                          : editForm.asalJenis === "Universitas"
                            ? "Asal Universitas"
                            : `Nama ${editForm.asalJenis || "Instansi"}`
                      }
                      value={editForm.asalNama}
                      onChange={(val) =>
                        setEditForm((prev) => ({ ...prev, asalNama: val }))
                      }
                    />
                    <EditInput
                      label="Jurusan"
                      value={editForm.jurusan}
                      onChange={(val) =>
                        setEditForm((prev) => ({
                          ...prev,
                          jurusan: val,
                          kategoriMagang: isPkpaJurusan(val)
                            ? "PKPA"
                            : "Reguler",
                        }))
                      }
                    />
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Kategori Program
                      </label>
                      <select
                        value={editForm.kategoriMagang}
                        onChange={(e) =>
                          setEditForm((prev) => ({
                            ...prev,
                            kategoriMagang: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]/40 focus:border-[#0284c7]"
                      >
                        <option value="Reguler">Reguler</option>
                        <option value="PKPA">PKPA (Profesi Apoteker)</option>
                      </select>
                    </div>
                    <EditInput
                      label={editIsSiswa ? "NISN" : "NIM"}
                      value={editIsSiswa ? editForm.nisn : editForm.nim}
                      onChange={(val) =>
                        setEditForm((prev) =>
                          isSiswaJenjang(prev.asalJenis)
                            ? { ...prev, nisn: val }
                            : { ...prev, nim: val },
                        )
                      }
                    />
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Posisi / Formasi
                      </label>
                      {formasiList.length > 0 ? (
                        <select
                          value={editForm.posisi}
                          onChange={(e) => {
                            const val = e.target.value;
                            setEditForm((prev) => ({
                              ...prev,
                              posisi: val,
                              subPosisi:
                                val.trim().toLowerCase() ===
                                prev.posisi.trim().toLowerCase()
                                  ? prev.subPosisi
                                  : "",
                            }));
                          }}
                          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]/40 focus:border-[#0284c7]"
                        >
                          <option value="">-- Pilih Formasi --</option>
                          {formasiList.map((f) => (
                            <option key={f._id} value={f.title}>
                              {f.title}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          value={editForm.posisi}
                          onChange={(e) =>
                            setEditForm((prev) => ({
                              ...prev,
                              posisi: e.target.value,
                            }))
                          }
                          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]/40 focus:border-[#0284c7]"
                        />
                      )}
                    </div>

                    {selectedFormasiObj?.subBagian &&
                      selectedFormasiObj.subBagian.length > 0 && (
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                            Bagian / Sub-Posisi ({selectedFormasiObj.title})
                          </label>
                          <select
                            value={editForm.subPosisi}
                            onChange={(e) =>
                              setEditForm((prev) => ({
                                ...prev,
                                subPosisi: e.target.value,
                              }))
                            }
                            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]/40 focus:border-[#0284c7]"
                          >
                            <option value="">-- Pilih Bagian --</option>
                            {selectedFormasiObj.subBagian.map((sub) => (
                              <option key={sub.kode} value={sub.title}>
                                {sub.title}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                  </div>

                  {currentMentor &&
                    editForm.posisi.trim().toLowerCase() !==
                      (displayPeserta?.posisi || "").trim().toLowerCase() && (
                      <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl px-3 py-2">
                        Catatan: Jika formasi diubah ke unit lain, mentor
                        pembimbing saat ini ({currentMentor.name}) akan direset
                        agar dapat dipilih ulang sesuai formasi baru.
                      </p>
                    )}

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      disabled={savingProfil}
                      onClick={() => setEditingProfil(false)}
                      className="px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 transition disabled:opacity-60"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      disabled={savingProfil}
                      onClick={handleSaveProfil}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#0284c7] hover:bg-sky-700 text-white shadow-xs transition disabled:opacity-60"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {savingProfil ? "Menyimpan..." : "Simpan Perubahan"}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <InfoCard
                    icon={<User className="w-4 h-4" />}
                    label="Nama Lengkap"
                    value={displayPeserta?.nama}
                  />
                  <InfoCard
                    icon={<Mail className="w-4 h-4" />}
                    label="Email"
                    value={displayPeserta?.email}
                  />
                  <InfoCard
                    icon={<Phone className="w-4 h-4" />}
                    label="WhatsApp"
                    value={displayPeserta?.wa}
                  />
                  <InfoCard
                    icon={<Briefcase className="w-4 h-4" />}
                    label="Posisi / Formasi"
                    value={formatPosisiLabel(
                      displayPeserta?.posisi,
                      displayPeserta?.subPosisi,
                    )}
                  />
                  <InfoCard
                    icon={<Building2 className="w-4 h-4" />}
                    label={
                      displayPeserta?.asal?.jenis === "SMK"
                        ? "Asal Sekolah (SMK)"
                        : displayPeserta?.asal?.jenis === "Universitas"
                          ? "Asal Universitas"
                          : "Instansi / Asal Sekolah"
                    }
                    value={displayPeserta?.asal?.nama || "-"}
                  />
                  <InfoCard
                    icon={<GraduationCap className="w-4 h-4" />}
                    label="Jurusan"
                    value={
                      isPkpaPeserta(displayPeserta)
                        ? `${displayPeserta?.jurusan || "-"} (PKPA)`
                        : displayPeserta?.jurusan || "-"
                    }
                  />
                  <InfoCard
                    icon={<UserCheck className="w-4 h-4" />}
                    label={
                      displayPeserta?.asal?.jenis === "SMK" ||
                      (!displayPeserta?.nim && displayPeserta?.nisn)
                        ? "NISN"
                        : "NIM"
                    }
                    value={displayPeserta?.nim || displayPeserta?.nisn || "-"}
                  />
                  <InfoCard
                    icon={<ShieldCheck className="w-4 h-4" />}
                    label="Status Akun"
                    value={
                      displayPeserta?.isTerdaftar
                        ? displayPeserta.statusAkun === "Nonaktif"
                          ? "Sudah Memiliki Akun (Nonaktif)"
                          : "Sudah Memiliki Akun (Aktif)"
                        : "Belum Ada Akun"
                    }
                  />
                  <div className="sm:col-span-2">
                    <InfoCard
                      icon={<Calendar className="w-4 h-4" />}
                      label="Periode Magang (Ubah awal mulai di menu Pendaftaran)"
                      value={`${displayPeserta?.tanggalMulaiMagang || "-"} s/d ${displayPeserta?.tanggalSelesaiMagang || "-"}`}
                    />
                  </div>
                </div>
              )}

              <div className="p-4 rounded-2xl border border-sky-200 dark:border-sky-800/70 bg-sky-50/70 dark:bg-sky-950/30 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-[#0284c7] text-white flex items-center justify-center shrink-0">
                      <UserCheck className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-[#0284c7] dark:text-sky-300">
                        Mentor Pembimbing
                      </p>
                      {currentMentor ? (
                        <>
                          <p className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                            {currentMentor.name}
                          </p>
                          {currentMentor.email && (
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {currentMentor.email}
                            </p>
                          )}
                        </>
                      ) : (
                        <p className="text-sm font-semibold text-amber-600 dark:text-amber-400 mt-0.5">
                          Belum ditetapkan
                        </p>
                      )}
                    </div>
                  </div>

                  {!editingMentor && (
                    <button
                      type="button"
                      onClick={() => {
                        const isMatch =
                          currentMentor?._id &&
                          matchingMentors.some(
                            (m) => m._id === currentMentor._id,
                          );
                        setSelectedMentorId(isMatch ? currentMentor!._id! : "");
                        setEditingMentor(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#0284c7] hover:bg-sky-700 text-white shadow-xs transition shrink-0"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      {currentMentor ? "Ubah Mentor" : "Tetapkan Mentor"}
                    </button>
                  )}
                </div>

                {editingMentor && (
                  <div className="pt-2 border-t border-sky-200/70 dark:border-sky-800/60 space-y-2.5">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Pilih Mentor (Formasi: {displayPeserta?.posisi || "-"})
                    </label>
                    <select
                      value={selectedMentorId}
                      onChange={(e) => setSelectedMentorId(e.target.value)}
                      disabled={matchingMentors.length === 0}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]/40 focus:border-[#0284c7] disabled:opacity-60"
                    >
                      <option value="">
                        {matchingMentors.length === 0
                          ? isPkpaPeserta(displayPeserta)
                            ? "-- Belum ada Mentor PKPA --"
                            : "-- Tidak ada mentor untuk formasi ini --"
                          : "-- Pilih Mentor --"}
                      </option>
                      {matchingMentors.map((m) => (
                        <option key={m._id} value={m._id}>
                          {m.name}
                          {m.isMentorPkpa ? " [Mentor PKPA]" : ""}
                          {m.posisiMentor ? ` — ${m.posisiMentor}` : ""}
                        </option>
                      ))}
                    </select>
                    {matchingMentors.length === 0 && (
                      <p className="text-[11px] text-amber-600 dark:text-amber-400">
                        {isPkpaPeserta(displayPeserta) ? (
                          <>
                            Belum ada mentor aktif yang diberi akses{" "}
                            <b>Mentor PKPA</b> oleh Superadmin.
                          </>
                        ) : (
                          <>
                            Belum ada mentor aktif yang terdaftar untuk formasi{" "}
                            <b>{displayPeserta?.posisi || "-"}</b>.
                          </>
                        )}
                      </p>
                    )}
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingMentor(false)}
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 transition"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={savingMentor || matchingMentors.length === 0}
                        onClick={handleSaveMentor}
                        className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-[#0284c7] hover:bg-sky-700 text-white shadow-xs transition disabled:opacity-60"
                      >
                        {savingMentor ? "Menyimpan..." : "Simpan Mentor"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === "logbook" && (
            <div className="flex flex-col items-center justify-center text-center py-10">
              <div className="w-16 h-16 rounded-2xl bg-linear-to-br from-[#0284c7] to-blue-700 text-white flex items-center justify-center shadow-md mb-4">
                <BookOpen className="w-7 h-7" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1.5">
                Logbook Aktivitas Peserta
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mb-6">
                Tinjau seluruh catatan aktivitas harian peserta selama masa
                magang.
              </p>
              <button
                type="button"
                onClick={() => onViewLogbook(displayPeserta?.email)}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#0284c7] hover:bg-sky-700 text-white text-sm font-semibold shadow-sm transition"
              >
                <BookOpen className="w-4 h-4" />
                Buka Logbook Peserta
              </button>
            </div>
          )}

          {activeTab === "laporan" && (
            <div className="flex flex-col items-center justify-center text-center py-10">
              <div className="w-16 h-16 rounded-2xl bg-linear-to-br from-[#0284c7] to-blue-700 text-white flex items-center justify-center shadow-md mb-4">
                <FileText className="w-7 h-7" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1.5">
                Laporan Akhir Magang
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mb-6">
                Lihat dokumen laporan akhir dan penilaian yang diunggah peserta.
              </p>
              <button
                type="button"
                onClick={() => onViewLaporanAkhir(displayPeserta?.email)}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#0284c7] hover:bg-sky-700 text-white text-sm font-semibold shadow-sm transition"
              >
                <FileText className="w-4 h-4" />
                Buka Laporan Akhir
              </button>
            </div>
          )}

          {activeTab === "suratSelesai" && (
            <SuratSelesaiUpload
              peserta={displayPeserta}
              onSuccess={() => {
                onSuratSelesaiSuccess?.();
              }}
            />
          )}

          {activeTab === "sertifikat" && (
            <SertifikatUpload
              peserta={displayPeserta}
              onSuccess={() => {
                onSuratSelesaiSuccess?.();
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function InfoCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value?: string;
}) {
  return (
    <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
      <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mb-1">
        <span className="text-[#0284c7] dark:text-sky-400">{icon}</span>
        <span>{label}</span>
      </div>
      <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 break-words">
        {value || "-"}
      </p>
    </div>
  );
}

function EditInput({
  label,
  value,
  onChange,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
}) {
  return (
    <div>
      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
        {label}
      </label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]/40 focus:border-[#0284c7]"
      />
    </div>
  );
}

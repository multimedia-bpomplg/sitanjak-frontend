"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  KeyRound,
  Sparkles,
  UserCheck,
  X,
} from "lucide-react";
import { showToast } from "@/components/ui/toastDashboard";
import { canMentorGuidePeserta } from "@/lib/formasiMentor";
import { isPkpaJurusan } from "@/lib/pesertaKategori";
import { fetchFormasi, type IFormasi } from "@/services/formasiService";

type JenisInstansiOption = {
  kode: string;
  label: string;
  requireJurusan: boolean;
  jenjangDefault: "Mahasiswa" | "SMA/SMK" | "";
};

type InstansiEntry = {
  nama: string;
  jurusan: string[];
};

type MentorOption = {
  _id: string;
  name: string;
  email?: string;
  posisiMentor?: string;
  isMentorPkpa?: boolean;
  status?: string;
};

type Props = {
  open: boolean;
  apiEndpoint: string;
  mentorApiEndpoint: string;
  initialName?: string;
  initialEmail?: string;
  onClose: () => void;
  onSuccess: () => void | Promise<void>;
};

const DEFAULT_JENIS_LIST: JenisInstansiOption[] = [
  {
    kode: "Universitas",
    label: "Universitas / Perguruan Tinggi",
    requireJurusan: true,
    jenjangDefault: "Mahasiswa",
  },
  {
    kode: "SMK",
    label: "Sekolah Menengah Kejuruan (SMK)",
    requireJurusan: true,
    jenjangDefault: "SMA/SMK",
  },
  {
    kode: "Instansi",
    label: "Instansi Pemerintah / Lembaga Lainnya",
    requireJurusan: false,
    jenjangDefault: "",
  },
];

function generateStrongPassword(length = 10): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const all = upper + lower + digits;

  let pwd =
    upper[Math.floor(Math.random() * upper.length)] +
    lower[Math.floor(Math.random() * lower.length)] +
    digits[Math.floor(Math.random() * digits.length)];

  while (pwd.length < length) {
    pwd += all[Math.floor(Math.random() * all.length)];
  }
  return pwd;
}

export default function CreatePesertaDirectModal({
  open,
  apiEndpoint,
  mentorApiEndpoint,
  initialName = "",
  initialEmail = "",
  onClose,
  onSuccess,
}: Props) {
  const API_BASE = process.env.NEXT_PUBLIC_API_URL || "";

  const [submitting, setSubmitting] = useState(false);
  const [formasiList, setFormasiList] = useState<IFormasi[]>([]);
  const [mentors, setMentors] = useState<MentorOption[]>([]);
  const [jenisList, setJenisList] =
    useState<JenisInstansiOption[]>(DEFAULT_JENIS_LIST);
  const [itemsByJenis, setItemsByJenis] = useState<
    Record<string, InstansiEntry[]>
  >({});

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [wa, setWa] = useState("");
  const [password, setPassword] = useState("");
  const [asalJenis, setAsalJenis] = useState("Universitas");
  const [asalNama, setAsalNama] = useState("");
  const [asalNamaCustom, setAsalNamaCustom] = useState("");
  const [jurusan, setJurusan] = useState("");
  const [jurusanCustom, setJurusanCustom] = useState("");
  const [nomorInduk, setNomorInduk] = useState("");
  const [posisi, setPosisi] = useState("");
  const [subPosisi, setSubPosisi] = useState("");
  const [mentorId, setMentorId] = useState("");
  const [tanggalMulai, setTanggalMulai] = useState("");
  const [tanggalSelesai, setTanggalSelesai] = useState("");

  useEffect(() => {
    if (!open) return;
    setName(initialName);
    setEmail(initialEmail);
    setWa("");
    setPassword(generateStrongPassword(10));
    setAsalJenis("Universitas");
    setAsalNama("");
    setAsalNamaCustom("");
    setJurusan("");
    setJurusanCustom("");
    setNomorInduk("");
    setPosisi("");
    setSubPosisi("");
    setMentorId("");
    setTanggalMulai("");
    setTanggalSelesai("");
  }, [open, initialName, initialEmail]);

  useEffect(() => {
    if (!open) return;
    const token = localStorage.getItem("token");

    fetchFormasi()
      .then((list) => {
        if (Array.isArray(list)) setFormasiList(list);
      })
      .catch(() => {});

    if (API_BASE) {
      fetch(`${API_BASE}/instansi`)
        .then((res) => (res.ok ? res.json() : null))
        .then((json) => {
          if (!json) return;
          if (Array.isArray(json.jenisList) && json.jenisList.length > 0) {
            setJenisList(json.jenisList);
          }
          if (json.itemsByJenis && typeof json.itemsByJenis === "object") {
            setItemsByJenis(json.itemsByJenis);
          }
        })
        .catch(() => {});
    }

    if (token && mentorApiEndpoint) {
      fetch(mentorApiEndpoint, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((res) => (res.ok ? res.json() : []))
        .then((list) => {
          if (Array.isArray(list)) setMentors(list);
        })
        .catch(() => {});
    }
  }, [open, API_BASE, mentorApiEndpoint]);

  const activeJenisMeta = useMemo(() => {
    const clean = asalJenis.trim().toLowerCase();
    return jenisList.find((j) => j.kode.trim().toLowerCase() === clean);
  }, [jenisList, asalJenis]);

  const requireJurusan = activeJenisMeta
    ? activeJenisMeta.requireJurusan
    : asalJenis.trim().toLowerCase() !== "instansi";

  const isSiswaJenjang =
    activeJenisMeta?.jenjangDefault === "SMA/SMK" ||
    asalJenis.trim().toUpperCase() === "SMK" ||
    asalJenis.trim().toUpperCase() === "SMA";

  const instansiItems = useMemo(() => {
    const exact = itemsByJenis[asalJenis];
    if (Array.isArray(exact)) return exact;
    const clean = asalJenis.trim().toLowerCase();
    const matchedKey = Object.keys(itemsByJenis).find(
      (k) => k.trim().toLowerCase() === clean,
    );
    return matchedKey ? itemsByJenis[matchedKey] || [] : [];
  }, [itemsByJenis, asalJenis]);

  const jurusanOptions = useMemo(() => {
    if (!requireJurusan) return [];
    if (asalNama === "LAINNYA") {
      const union = Array.from(
        new Set(
          instansiItems.flatMap((i) =>
            (i.jurusan || []).filter((j) => j && j.toUpperCase() !== "LAINNYA"),
          ),
        ),
      );
      return [...union, "LAINNYA"];
    }
    const matched = instansiItems.find(
      (i) => i.nama.trim().toLowerCase() === asalNama.trim().toLowerCase(),
    );
    const list = matched?.jurusan || [];
    return [
      ...Array.from(new Set(list.filter((j) => j && j.toUpperCase() !== "LAINNYA"))),
      "LAINNYA",
    ];
  }, [requireJurusan, instansiItems, asalNama]);

  const selectedFormasi = useMemo(
    () =>
      formasiList.find(
        (f) => f.title.trim().toLowerCase() === posisi.trim().toLowerCase(),
      ),
    [formasiList, posisi],
  );

  const subBagianList = selectedFormasi?.subBagian || [];

  const finalJurusanPreview = !requireJurusan
    ? ""
    : jurusan === "LAINNYA"
      ? jurusanCustom.trim()
      : jurusan.trim();

  const matchingMentors = useMemo(
    () =>
      mentors.filter(
        (m) =>
          m.status?.toLowerCase() !== "nonaktif" &&
          (isPkpaJurusan(finalJurusanPreview)
            ? Boolean(m.isMentorPkpa)
            : !posisi ||
              canMentorGuidePeserta(
                { posisi, jurusan: finalJurusanPreview },
                m,
              )),
      ),
    [mentors, posisi, finalJurusanPreview],
  );

  if (!open) return null;

  const handleSubmit = async () => {
    const finalAsalNama =
      asalNama === "LAINNYA" ? asalNamaCustom.trim() : asalNama.trim();
    const finalJurusan = !requireJurusan
      ? ""
      : jurusan === "LAINNYA"
        ? jurusanCustom.trim()
        : jurusan.trim();

    if (!name.trim() || !email.trim() || !password.trim()) {
      showToast.error("Nama lengkap, email, dan password wajib diisi");
      return;
    }
    if (!asalJenis.trim() || !finalAsalNama) {
      showToast.error("Jenis dan nama instansi asal wajib diisi");
      return;
    }
    if (requireJurusan && !finalJurusan) {
      showToast.error("Jurusan / program studi wajib diisi");
      return;
    }
    if (!posisi.trim()) {
      showToast.error("Formasi / Unit Kerja wajib dipilih");
      return;
    }
    if (subBagianList.length > 0 && !subPosisi.trim()) {
      showToast.error(`Bagian / laboratorium untuk ${posisi} wajib dipilih`);
      return;
    }
    if (!tanggalMulai || !tanggalSelesai) {
      showToast.error("Tanggal mulai dan selesai magang wajib diisi");
      return;
    }
    if (tanggalSelesai < tanggalMulai) {
      showToast.error("Tanggal selesai tidak boleh lebih awal dari tanggal mulai");
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch(apiEndpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          wa: wa.trim(),
          password: password.trim(),
          asalJenis: asalJenis.trim(),
          asalNama: finalAsalNama,
          jurusan: finalJurusan,
          nim: isSiswaJenjang ? "" : nomorInduk.trim(),
          nisn: isSiswaJenjang ? nomorInduk.trim() : "",
          posisi: posisi.trim(),
          subPosisi: subBagianList.length > 0 ? subPosisi.trim() : "",
          mentorId: mentorId.trim(),
          tanggalMulaiMagang: tanggalMulai,
          tanggalSelesaiMagang: tanggalSelesai,
        }),
      });

      const result = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          result?.message || "Gagal mendaftarkan dan membuat akun peserta",
        );
      }

      if (result?.emailSent === false) {
        showToast.success("Peserta didaftarkan & akun dibuat");
        showToast.error(
          "Pengiriman email gagal. Catat kredensial untuk diberikan secara manual.",
        );
      } else {
        showToast.success(
          result?.message ||
            "Peserta berhasil didaftarkan & akun dikirim ke email",
        );
      }

      await onSuccess();
      onClose();
    } catch (err) {
      showToast.error(
        err instanceof Error
          ? err.message
          : "Gagal mendaftarkan dan membuat akun peserta",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
      onClick={() => !submitting && onClose()}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-linear-to-r from-[#0284c7] via-sky-600 to-blue-700 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <UserCheck className="w-5 h-5 shrink-0" />
            <div>
              <h2 className="text-base font-extrabold">
                Daftar &amp; Buat Akun Peserta Langsung
              </h2>
              <p className="text-xs text-sky-100">
                Langsung membuat pendaftaran disetujui, penempatan formasi, dan akun login
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/15 transition disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 overflow-y-auto text-xs sm:text-sm">
          {/* SEKSI 1: AKUN LOGIN */}
          <div className="space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#0284c7] flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5" />
              Identitas &amp; Akun Login
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Nama Lengkap Peserta <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Siti Rahmawati"
                  className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]/40 focus:border-[#0284c7]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Email Peserta <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="peserta@kampus.ac.id"
                  className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]/40 focus:border-[#0284c7]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  No. WhatsApp
                </label>
                <input
                  type="text"
                  value={wa}
                  onChange={(e) => setWa(e.target.value)}
                  placeholder="08xxxxxxxxxx (opsional)"
                  className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]/40 focus:border-[#0284c7]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Password Akun <span className="text-rose-500">*</span>
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 8 karakter"
                    className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm font-mono bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]/40 focus:border-[#0284c7]"
                  />
                  <button
                    type="button"
                    onClick={() => setPassword(generateStrongPassword(10))}
                    title="Buat password acak"
                    className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-semibold bg-sky-50 hover:bg-sky-100 text-[#0284c7] border border-sky-200 dark:bg-sky-950/60 dark:hover:bg-sky-900/60 dark:text-sky-300 dark:border-sky-800 transition shrink-0"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Acak
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* SEKSI 2: ASAL INSTANSI & JURUSAN */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#0284c7] flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5" />
              Asal Instansi &amp; Akademik
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Jenis Instansi Asal <span className="text-rose-500">*</span>
                </label>
                <select
                  value={asalJenis}
                  onChange={(e) => {
                    setAsalJenis(e.target.value);
                    setAsalNama("");
                    setAsalNamaCustom("");
                    setJurusan("");
                    setJurusanCustom("");
                  }}
                  className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]/40 focus:border-[#0284c7]"
                >
                  {jenisList.map((j) => (
                    <option key={j.kode} value={j.kode}>
                      {j.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Nama Instansi <span className="text-rose-500">*</span>
                </label>
                <select
                  value={asalNama}
                  onChange={(e) => {
                    setAsalNama(e.target.value);
                    setAsalNamaCustom("");
                    setJurusan("");
                    setJurusanCustom("");
                  }}
                  className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]/40 focus:border-[#0284c7]"
                >
                  <option value="">-- Pilih {asalJenis} --</option>
                  {instansiItems.map((inst) => (
                    <option key={inst.nama} value={inst.nama}>
                      {inst.nama}
                    </option>
                  ))}
                  <option value="LAINNYA">LAINNYA (Ketik Manual)</option>
                </select>
              </div>

              {asalNama === "LAINNYA" && (
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Ketik Nama {asalJenis}{" "}
                    <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={asalNamaCustom}
                    onChange={(e) => setAsalNamaCustom(e.target.value)}
                    placeholder={`Masukkan nama lengkap ${asalJenis}`}
                    className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]/40 focus:border-[#0284c7]"
                  />
                </div>
              )}

              {requireJurusan && (
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Jurusan / Program Studi{" "}
                    <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={jurusan}
                    onChange={(e) => {
                      setJurusan(e.target.value);
                      setJurusanCustom("");
                    }}
                    className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]/40 focus:border-[#0284c7]"
                  >
                    <option value="">-- Pilih Jurusan --</option>
                    {jurusanOptions.map((j) => (
                      <option key={j} value={j}>
                        {j}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  {isSiswaJenjang ? "NISN" : "NIM"} (Opsional)
                </label>
                <input
                  type="text"
                  value={nomorInduk}
                  onChange={(e) => setNomorInduk(e.target.value)}
                  placeholder={`Masukkan ${isSiswaJenjang ? "NISN" : "NIM"} jika sudah ada`}
                  className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]/40 focus:border-[#0284c7]"
                />
              </div>

              {requireJurusan && jurusan === "LAINNYA" && (
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Ketik Nama Jurusan <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={jurusanCustom}
                    onChange={(e) => setJurusanCustom(e.target.value)}
                    placeholder="Contoh: Farmasi (S1)"
                    className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]/40 focus:border-[#0284c7]"
                  />
                </div>
              )}
            </div>
          </div>

          {/* SEKSI 3: PENEMPATAN & PERIODE MAGANG */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#0284c7] flex items-center gap-1.5">
              <Briefcase className="w-3.5 h-3.5" />
              Penempatan &amp; Periode Magang
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Formasi / Unit Kerja <span className="text-rose-500">*</span>
                </label>
                <select
                  value={posisi}
                  onChange={(e) => {
                    setPosisi(e.target.value);
                    setSubPosisi("");
                    setMentorId("");
                  }}
                  className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]/40 focus:border-[#0284c7]"
                >
                  <option value="">-- Pilih Formasi --</option>
                  {formasiList.map((f) => (
                    <option key={f._id || f.title} value={f.title}>
                      {f.title}
                    </option>
                  ))}
                </select>
              </div>

              {subBagianList.length > 0 ? (
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Bagian / Laboratorium{" "}
                    <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={subPosisi}
                    onChange={(e) => setSubPosisi(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]/40 focus:border-[#0284c7]"
                  >
                    <option value="">-- Pilih Laboratorium --</option>
                    {subBagianList.map((sub) => (
                      <option key={sub.title} value={sub.title}>
                        {sub.title}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Mentor Pembimbing (Opsional)
                  </label>
                  <select
                    value={mentorId}
                    onChange={(e) => setMentorId(e.target.value)}
                    disabled={!posisi}
                    className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]/40 focus:border-[#0284c7] disabled:opacity-50"
                  >
                    <option value="">
                      {posisi ? "-- Pilih Mentor (Opsional) --" : "Pilih formasi dahulu"}
                    </option>
                    {matchingMentors.map((m) => (
                      <option key={m._id} value={m._id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {subBagianList.length > 0 && (
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Mentor Pembimbing (Opsional)
                  </label>
                  <select
                    value={mentorId}
                    onChange={(e) => setMentorId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]/40 focus:border-[#0284c7]"
                  >
                    <option value="">-- Pilih Mentor (Opsional) --</option>
                    {matchingMentors.map((m) => (
                      <option key={m._id} value={m._id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3 h-3 text-[#0284c7]" />
                    Tanggal Mulai Magang <span className="text-rose-500">*</span>
                  </span>
                </label>
                <input
                  type="date"
                  value={tanggalMulai}
                  onChange={(e) => setTanggalMulai(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]/40 focus:border-[#0284c7]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3 h-3 text-[#0284c7]" />
                    Tanggal Selesai Magang <span className="text-rose-500">*</span>
                  </span>
                </label>
                <input
                  type="date"
                  value={tanggalSelesai}
                  min={tanggalMulai || undefined}
                  onChange={(e) => setTanggalSelesai(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]/40 focus:border-[#0284c7]"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2.5 shrink-0">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 transition disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={handleSubmit}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold text-white bg-linear-to-r from-[#0284c7] to-blue-700 hover:from-[#0369a1] hover:to-blue-800 shadow-sm transition cursor-pointer disabled:opacity-50"
          >
            <CheckCircle2 className="w-4 h-4" />
            {submitting ? "Mendaftarkan..." : "Daftar & Buat Akun"}
          </button>
        </div>
      </div>
    </div>
  );
}

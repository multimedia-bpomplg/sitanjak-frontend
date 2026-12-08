"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Edit3,
  Eye,
  FlaskConical,
  KeyRound,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  UserCheck,
  Users,
  X,
  XCircle,
} from "lucide-react";
import PaginationFooter from "@/components/dashboard/PaginationFooter";
import { TablePageSkeleton } from "@/components/dashboard/skeletons";
import { showToast } from "@/components/ui/toastDashboard";
import {
  formatAdminUnitShortName,
  isFungsiPengujianUnit,
} from "@/lib/adminUnitHelper";
import { parseJwtPayload } from "@/lib/authSession";

type MentorAkun = {
  _id: string;
  name: string;
  email: string;
  nip: string;
  wa: string;
  status: "Aktif" | "Nonaktif";
  posisiMentor: string;
};

type FilterTab = "Semua" | "Aktif" | "Nonaktif";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "";
const ITEMS_PER_PAGE = 10;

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

function getInitials(name = "M"): string {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "M"
  );
}

export default function BuatMentorUnitPage() {
  const [unitFormasi, setUnitFormasi] = useState<string>("");
  const [data, setData] = useState<MentorAkun[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [search, setSearch] = useState("");
  const [filterTab, setFilterTab] = useState<FilterTab>("Semua");
  const [currentPage, setCurrentPage] = useState(1);

  /* ---------- Create Modal ---------- */
  const [openCreate, setOpenCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    nip: "",
    wa: "",
    password: "",
  });

  /* ---------- Detail, Edit & Toggle Modal ---------- */
  const [selected, setSelected] = useState<MentorAkun | null>(null);
  const [editTarget, setEditTarget] = useState<MentorAkun | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editForm, setEditForm] = useState({
    name: "",
    email: "",
    nip: "",
    wa: "",
    password: "",
  });
  const [confirmToggle, setConfirmToggle] = useState<{
    mentor: MentorAkun;
    targetStatus: "Aktif" | "Nonaktif";
  } | null>(null);
  const [toggling, setToggling] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("token") || "";
    const payload = parseJwtPayload(token);
    if (typeof payload?.unitFormasi === "string" && payload.unitFormasi.trim()) {
      setUnitFormasi(payload.unitFormasi.trim());
    }
  }, []);

  const effectiveUnit = unitFormasi || data[0]?.posisiMentor || "";
  const isPengujian = isFungsiPengujianUnit(effectiveUnit);
  const unitShortName = formatAdminUnitShortName(effectiveUnit);
  const UnitIcon = isPengujian ? FlaskConical : Building2;

  const fetchMentor = useCallback(async (isManual = false) => {
    try {
      if (isManual) setRefreshing(true);
      else setLoading(true);

      const res = await fetch(`${API_BASE}/admin-unit/mentor`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      });

      const result = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(result?.message || "Gagal memuat data mentor unit");
      }

      const mapped: MentorAkun[] = (Array.isArray(result) ? result : []).map(
        (m: any) => ({
          _id: m._id,
          name: m.name || "-",
          email: m.email || "-",
          nip: m.nip || "-",
          wa: m.wa || "-",
          status: m.status === "Nonaktif" ? "Nonaktif" : "Aktif",
          posisiMentor: m.posisiMentor || "-",
        }),
      );

      setData(mapped);
    } catch (err) {
      showToast.error(
        err instanceof Error ? err.message : "Gagal memuat data mentor unit",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchMentor();
  }, [fetchMentor]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (confirmToggle && !toggling) setConfirmToggle(null);
      else if (editTarget && !savingEdit) setEditTarget(null);
      else if (openCreate && !creating) setOpenCreate(false);
      else if (selected) setSelected(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    confirmToggle,
    toggling,
    editTarget,
    savingEdit,
    openCreate,
    creating,
    selected,
  ]);

  const stats = useMemo(() => {
    const aktif = data.filter((m) => m.status === "Aktif").length;
    const nonaktif = data.filter((m) => m.status === "Nonaktif").length;
    return {
      Semua: data.length,
      Aktif: aktif,
      Nonaktif: nonaktif,
    };
  }, [data]);

  const filteredData = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.filter((m) => {
      if (filterTab !== "Semua" && m.status !== filterTab) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.nip.toLowerCase().includes(q) ||
        m.wa.toLowerCase().includes(q)
      );
    });
  }, [data, search, filterTab]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredData.length / ITEMS_PER_PAGE),
  );
  const safePage = Math.min(currentPage, totalPages);

  const paginatedData = useMemo(() => {
    const start = (safePage - 1) * ITEMS_PER_PAGE;
    return filteredData.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredData, safePage]);

  const handleOpenCreate = () => {
    setForm({
      name: "",
      email: "",
      nip: "",
      wa: "",
      password: generateStrongPassword(10),
    });
    setOpenCreate(true);
  };

  const handleCreate = async () => {
    if (
      !form.name.trim() ||
      !form.email.trim() ||
      !form.nip.trim() ||
      !form.wa.trim() ||
      !form.password.trim()
    ) {
      showToast.error(
        "Nama, email, NIP, nomor WhatsApp, dan password wajib diisi",
      );
      return;
    }

    try {
      setCreating(true);
      const res = await fetch(`${API_BASE}/admin-unit/buat-mentor`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify({
          name: form.name.trim(),
          email: form.email.trim().toLowerCase(),
          nip: form.nip.trim(),
          wa: form.wa.trim(),
          password: form.password.trim(),
        }),
      });

      const result = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(result?.message || "Gagal membuat akun mentor");
      }

      showToast.success(
        result?.message || `Akun mentor ${unitShortName} berhasil dibuat`,
      );
      setOpenCreate(false);
      await fetchMentor(true);
    } catch (err) {
      showToast.error(
        err instanceof Error ? err.message : "Gagal membuat akun mentor",
      );
    } finally {
      setCreating(false);
    }
  };

  const openEditModal = (mentor: MentorAkun) => {
    setEditTarget(mentor);
    setEditForm({
      name: mentor.name,
      email: mentor.email,
      nip: mentor.nip === "-" ? "" : mentor.nip,
      wa: mentor.wa === "-" ? "" : mentor.wa,
      password: "",
    });
  };

  const handleSaveEdit = async () => {
    if (!editTarget) return;
    if (
      !editForm.name.trim() ||
      !editForm.email.trim() ||
      !editForm.nip.trim() ||
      !editForm.wa.trim()
    ) {
      showToast.error("Nama, email, NIP, dan nomor WhatsApp wajib diisi");
      return;
    }
    if (editForm.password.trim() && editForm.password.trim().length < 8) {
      showToast.error("Password baru minimal 8 karakter");
      return;
    }

    const toastId = showToast.loading("Menyimpan perubahan akun mentor...");
    try {
      setSavingEdit(true);
      const res = await fetch(
        `${API_BASE}/admin-unit/mentor/${editTarget._id}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
          body: JSON.stringify({
            name: editForm.name.trim(),
            email: editForm.email.trim().toLowerCase(),
            nip: editForm.nip.trim(),
            wa: editForm.wa.trim(),
            ...(editForm.password.trim()
              ? { password: editForm.password.trim() }
              : {}),
          }),
        },
      );

      const result = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(result?.message || "Gagal memperbarui akun mentor");
      }

      showToast.updateSuccess(
        toastId,
        result?.message || "Data mentor berhasil diperbarui",
      );
      setEditTarget(null);
      setSelected(null);
      await fetchMentor(true);
    } catch (err) {
      showToast.updateError(
        toastId,
        err instanceof Error ? err.message : "Gagal memperbarui akun mentor",
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const executeToggleStatus = async () => {
    if (!confirmToggle) return;
    const { mentor, targetStatus } = confirmToggle;
    const actionSegment = targetStatus === "Nonaktif" ? "nonaktif" : "aktif";
    const toastId = showToast.loading(
      targetStatus === "Nonaktif"
        ? "Menonaktifkan akun mentor..."
        : "Mengaktifkan akun mentor...",
    );

    try {
      setToggling(true);
      const res = await fetch(
        `${API_BASE}/admin-unit/mentor/${mentor._id}/${actionSegment}`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
        },
      );

      const result = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(result?.message || "Gagal mengubah status mentor");
      }

      setData((prev) =>
        prev.map((m) =>
          m._id === mentor._id ? { ...m, status: targetStatus } : m,
        ),
      );
      showToast.updateSuccess(
        toastId,
        targetStatus === "Nonaktif"
          ? "Akun mentor berhasil dinonaktifkan"
          : "Akun mentor berhasil diaktifkan",
      );
      setConfirmToggle(null);
      setSelected(null);
    } catch (err) {
      showToast.updateError(
        toastId,
        err instanceof Error ? err.message : "Terjadi kesalahan server",
      );
    } finally {
      setToggling(false);
    }
  };

  if (loading) {
    return (
      <TablePageSkeleton
        title={`Akun Mentor ${unitShortName}`}
        subtitle={`Memuat daftar mentor khusus formasi ${unitShortName}...`}
        columnsCount={6}
        rowsCount={6}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Mentor {unitShortName}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Tambahkan dan kelola akun pembimbing khusus formasi{" "}
            <strong>{effectiveUnit || unitShortName}</strong>.
          </p>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0 self-start lg:self-auto">
          <button
            type="button"
            onClick={() => void fetchMentor(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap transition disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
            />
            Segarkan
          </button>

          <button
            type="button"
            onClick={handleOpenCreate}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-white bg-linear-to-r from-[#0284c7] to-blue-700 hover:from-[#0369a1] hover:to-blue-800 whitespace-nowrap shadow-sm transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Tambah Mentor
          </button>
        </div>
      </div>

      {/* KPI */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Total Mentor {unitShortName}
            </p>
            <p className="text-3xl font-extrabold text-slate-900 dark:text-white mt-1 tabular-nums">
              {stats.Semua}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-teal-50 text-teal-600">
            <UnitIcon className="w-6 h-6" />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Aktif
            </p>
            <p className="text-3xl font-extrabold text-emerald-600 mt-1 tabular-nums">
              {stats.Aktif}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="w-6 h-6" />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Nonaktif
            </p>
            <p className="text-3xl font-extrabold text-rose-600 mt-1 tabular-nums">
              {stats.Nonaktif}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-rose-50 text-rose-600">
            <XCircle className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* FILTER & SEARCH */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(["Semua", "Aktif", "Nonaktif"] as FilterTab[]).map((tab) => {
            const active = filterTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setFilterTab(tab);
                  setCurrentPage(1);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  active
                    ? "bg-[#0284c7] text-white shadow-xs"
                    : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50"
                }`}
              >
                {tab} ({stats[tab]})
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Cari nama, NIP, email, atau WA..."
            className="w-full pl-9 pr-4 py-2 rounded-xl text-xs sm:text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]"
          />
        </div>
      </div>

      {/* TABLE */}
      <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-4">Mentor</th>
                <th className="py-3.5 px-4">NIP</th>
                <th className="py-3.5 px-4">WhatsApp</th>
                <th className="py-3.5 px-4">Formasi</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs sm:text-sm">
              {paginatedData.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    <Users className="w-8 h-8 mx-auto mb-2 opacity-40" />
                    Belum ada mentor pada formasi {unitShortName}.
                  </td>
                </tr>
              ) : (
                paginatedData.map((m) => (
                  <tr
                    key={m._id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                  >
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 font-bold text-xs flex items-center justify-center shrink-0">
                          {getInitials(m.name)}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 dark:text-white truncate">
                            {m.name}
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            {m.email}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                      {m.nip}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                      {m.wa}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-teal-50 text-teal-700 border border-teal-200">
                        <UnitIcon className="w-3 h-3" />
                        {m.posisiMentor}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                          m.status === "Aktif"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-rose-50 text-rose-700 border-rose-200"
                        }`}
                      >
                        {m.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(m)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-[#0284c7]" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelected(m)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-sky-50 text-[#0284c7] hover:bg-sky-100 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Detail
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <PaginationFooter
          totalItems={filteredData.length}
          currentPage={safePage}
          itemsPerPage={ITEMS_PER_PAGE}
          onPageChange={setCurrentPage}
          itemLabel="mentor"
        />
      </div>

      {/* MODAL CREATE MENTOR */}
      {openCreate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
          onClick={() => !creating && setOpenCreate(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
                  <UnitIcon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Tambah Mentor {unitShortName}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Formasi otomatis dikunci ke{" "}
                    <strong>{effectiveUnit || unitShortName}</strong>.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !creating && setOpenCreate(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, name: e.target.value }))
                  }
                  placeholder={`Nama pembimbing ${unitShortName.toLowerCase()}`}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0284c7]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    NIP
                  </label>
                  <input
                    type="text"
                    value={form.nip}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, nip: e.target.value }))
                    }
                    placeholder="NIP mentor"
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0284c7]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nomor WhatsApp
                  </label>
                  <input
                    type="tel"
                    value={form.wa}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, wa: e.target.value }))
                    }
                    placeholder="08..."
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0284c7]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Email Login
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, email: e.target.value }))
                  }
                  placeholder="mentor@pom.go.id"
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0284c7]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Formasi Penempatan
                </label>
                <div className="px-3.5 py-2.5 rounded-xl text-sm border border-teal-200 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/30 text-teal-700 dark:text-teal-300 font-semibold">
                  {effectiveUnit || unitShortName}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Password Awal
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((p) => ({
                        ...p,
                        password: generateStrongPassword(10),
                      }))
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0284c7] hover:underline cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    Buat Acak
                  </button>
                </div>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={form.password}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, password: e.target.value }))
                    }
                    className="w-full pl-9 pr-4 py-2.5 rounded-xl text-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0284c7]"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={creating}
                onClick={() => setOpenCreate(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={creating}
                onClick={() => void handleCreate()}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#0284c7] hover:bg-[#0369a1] disabled:opacity-50 cursor-pointer"
              >
                {creating ? "Menyimpan..." : "Buat Akun Mentor"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL EDIT MENTOR */}
      {editTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
          onClick={() => !savingEdit && setEditTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Edit Mentor {unitShortName}
              </h3>
              <button
                type="button"
                onClick={() => !savingEdit && setEditTarget(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Nama</label>
                <input
                  type="text"
                  value={editForm.name}
                  onChange={(e) =>
                    setEditForm((p) => ({ ...p, name: e.target.value }))
                  }
                  className="w-full px-3.5 py-2 rounded-xl text-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">NIP</label>
                  <input
                    type="text"
                    value={editForm.nip}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, nip: e.target.value }))
                    }
                    className="w-full px-3.5 py-2 rounded-xl text-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    WhatsApp
                  </label>
                  <input
                    type="tel"
                    value={editForm.wa}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, wa: e.target.value }))
                    }
                    className="w-full px-3.5 py-2 rounded-xl text-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Email</label>
                <input
                  type="email"
                  value={editForm.email}
                  onChange={(e) =>
                    setEditForm((p) => ({ ...p, email: e.target.value }))
                  }
                  className="w-full px-3.5 py-2 rounded-xl text-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  Password Baru (Opsional, min. 8 karakter)
                </label>
                <input
                  type="text"
                  value={editForm.password}
                  onChange={(e) =>
                    setEditForm((p) => ({ ...p, password: e.target.value }))
                  }
                  placeholder="Kosongkan jika tidak ingin mengganti password"
                  className="w-full px-3.5 py-2 rounded-xl text-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={savingEdit}
                onClick={() => setEditTarget(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={savingEdit}
                onClick={() => void handleSaveEdit()}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#0284c7] hover:bg-[#0369a1] disabled:opacity-50 cursor-pointer"
              >
                {savingEdit ? "Menyimpan..." : "Simpan Perubahan"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DETAIL */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  {selected.name}
                </h3>
                <p className="text-xs text-slate-500">{selected.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">NIP</span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {selected.nip}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">WhatsApp</span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {selected.wa}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Formasi</span>
                <span className="font-semibold text-teal-600">
                  {selected.posisiMentor}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Status</span>
                <span className="font-bold">{selected.status}</span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={() =>
                  setConfirmToggle({
                    mentor: selected,
                    targetStatus:
                      selected.status === "Aktif" ? "Nonaktif" : "Aktif",
                  })
                }
                className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  selected.status === "Aktif"
                    ? "bg-rose-50 text-rose-600 border border-rose-200 hover:bg-rose-100"
                    : "bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
                }`}
              >
                {selected.status === "Aktif"
                  ? "Nonaktifkan Mentor"
                  : "Aktifkan Mentor"}
              </button>

              <button
                type="button"
                onClick={() => openEditModal(selected)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-[#0284c7] text-white hover:bg-[#0369a1] cursor-pointer"
              >
                Edit Data
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRM TOGGLE STATUS */}
      {confirmToggle && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center bg-slate-900/65 backdrop-blur-xs p-4"
          onClick={() => !toggling && setConfirmToggle(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  {confirmToggle.targetStatus === "Nonaktif"
                    ? "Nonaktifkan Mentor?"
                    : "Aktifkan Mentor?"}
                </h4>
                <p className="text-xs text-slate-500">
                  {confirmToggle.mentor.name} ({confirmToggle.mentor.email})
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={toggling}
                onClick={() => setConfirmToggle(null)}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={toggling}
                onClick={() => void executeToggleStatus()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#0284c7] text-white hover:bg-[#0369a1] disabled:opacity-50 cursor-pointer"
              >
                <UserCheck className="w-3.5 h-3.5" />
                {toggling ? "Memproses..." : "Ya, Lanjutkan"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Edit3,
  Eye,
  KeyRound,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
  X,
  XCircle,
} from "lucide-react";
import ManageInternalRolesModal, {
  type ManageRolesTarget,
} from "@/components/dashboard/ManageInternalRolesModal";
import PaginationFooter from "@/components/dashboard/PaginationFooter";
import { TablePageSkeleton } from "@/components/dashboard/skeletons";
import { showToast } from "@/components/ui/toastDashboard";
import {
  ADMIN_UNIT_FORMASI_DEFAULTS,
  formatAdminUnitShortName,
  isExcludedAdminUnitFormasi,
} from "@/lib/adminUnitHelper";
import { fetchFormasi } from "@/services/formasiService";

type AdminUnitAkun = {
  _id: string;
  name: string;
  email: string;
  unitFormasi: string;
  status: "Aktif" | "Nonaktif";
  periode: string;
  roles: string[];
  posisiMentor?: string;
  nip?: string;
  wa?: string;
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

function getInitials(name = "A"): string {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "A"
  );
}

export default function BuatAkunAdminUnitPage() {
  const [data, setData] = useState<AdminUnitAkun[]>([]);
  const [unitOptions, setUnitOptions] = useState<string[]>([
    ...ADMIN_UNIT_FORMASI_DEFAULTS,
  ]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [search, setSearch] = useState("");
  const [filterTab, setFilterTab] = useState<FilterTab>("Semua");
  const [filterUnit, setFilterUnit] = useState<string>("semua");
  const [currentPage, setCurrentPage] = useState(1);

  /* ---------- Create / Edit Modal ---------- */
  const [openCreate, setOpenCreate] = useState(false);
  const [editingAkun, setEditingAkun] = useState<AdminUnitAkun | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    unitFormasi: "",
    password: "",
  });

  /* ---------- Detail & Confirm Modals ---------- */
  const [selected, setSelected] = useState<AdminUnitAkun | null>(null);
  const [confirmToggle, setConfirmToggle] = useState<{
    akun: AdminUnitAkun;
    targetStatus: "Aktif" | "Nonaktif";
  } | null>(null);
  const [roleTarget, setRoleTarget] = useState<ManageRolesTarget | null>(null);
  const [toggling, setToggling] = useState(false);

  useEffect(() => {
    fetchFormasi()
      .then((list) => {
        const dynamicUnits = list
          .map((f) => f.title?.trim())
          .filter(
            (t): t is string =>
              Boolean(t) && !isExcludedAdminUnitFormasi(t),
          );
        if (dynamicUnits.length > 0) {
          setUnitOptions(
            Array.from(
              new Set([...ADMIN_UNIT_FORMASI_DEFAULTS, ...dynamicUnits]),
            ),
          );
        }
      })
      .catch(() => {});
  }, []);

  const fetchAkun = useCallback(async (isManual = false) => {
    try {
      if (isManual) setRefreshing(true);
      else setLoading(true);

      const res = await fetch(`${API_BASE}/superadmin/admin-unit`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      });

      const result = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(
          result?.message || "Gagal memuat data akun admin unit",
        );
      }

      const mapped: AdminUnitAkun[] = (
        Array.isArray(result) ? result : []
      ).map((item: any) => ({
        _id: item._id,
        name: item.name,
        email: item.email,
        unitFormasi: item.unitFormasi || "Fungsi Pengujian",
        status: item.status === "Nonaktif" ? "Nonaktif" : "Aktif",
        roles:
          Array.isArray(item.roles) && item.roles.length > 0
            ? item.roles
            : ["admin_unit"],
        posisiMentor: item.posisiMentor || "",
        nip: item.nip || "",
        wa: item.wa || "",
        periode:
          item.periode ||
          (item.createdAt
            ? new Date(item.createdAt).getFullYear().toString()
            : "-"),
      }));

      setData(mapped);
    } catch (err) {
      showToast.error(
        err instanceof Error
          ? err.message
          : "Gagal memuat data akun admin unit",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchAkun();
  }, [fetchAkun]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (confirmToggle && !toggling) setConfirmToggle(null);
      else if (openCreate && !saving) setOpenCreate(false);
      else if (selected) setSelected(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmToggle, toggling, openCreate, saving, selected]);

  const stats = useMemo(() => {
    const aktif = data.filter((a) => a.status === "Aktif").length;
    const nonaktif = data.filter((a) => a.status === "Nonaktif").length;
    return {
      Semua: data.length,
      Aktif: aktif,
      Nonaktif: nonaktif,
    };
  }, [data]);

  const filteredData = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.filter((item) => {
      if (filterTab !== "Semua" && item.status !== filterTab) return false;
      if (filterUnit !== "semua" && item.unitFormasi !== filterUnit) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.email.toLowerCase().includes(q) ||
        item.unitFormasi.toLowerCase().includes(q)
      );
    });
  }, [data, search, filterTab, filterUnit]);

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
    setEditingAkun(null);
    setForm({
      name: "",
      email: "",
      unitFormasi: unitOptions[0] || "",
      password: generateStrongPassword(10),
    });
    setOpenCreate(true);
  };

  const handleOpenEdit = (akun: AdminUnitAkun) => {
    setEditingAkun(akun);
    setForm({
      name: akun.name,
      email: akun.email,
      unitFormasi: akun.unitFormasi || unitOptions[0] || "",
      password: "",
    });
    setOpenCreate(true);
  };

  const handleSubmitForm = async () => {
    if (!form.name.trim() || !form.email.trim() || !form.unitFormasi.trim()) {
      showToast.error("Nama, email, dan formasi unit wajib diisi");
      return;
    }
    if (!editingAkun && !form.password.trim()) {
      showToast.error("Password wajib diisi untuk akun baru");
      return;
    }

    try {
      setSaving(true);
      const url = editingAkun
        ? `${API_BASE}/superadmin/admin-unit/${editingAkun._id}`
        : `${API_BASE}/superadmin/buat-admin-unit`;
      const method = editingAkun ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify({
          name: form.name.trim(),
          email: form.email.trim().toLowerCase(),
          unitFormasi: form.unitFormasi.trim(),
          ...(form.password.trim()
            ? { password: form.password.trim() }
            : {}),
        }),
      });

      const result = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(result?.message || "Gagal menyimpan akun admin unit");
      }

      showToast.success(
        result?.message ||
          (editingAkun
            ? "Akun admin unit berhasil diperbarui"
            : "Akun admin unit berhasil dibuat & email terkirim"),
      );
      setOpenCreate(false);
      setEditingAkun(null);
      setForm({ name: "", email: "", unitFormasi: "", password: "" });
      await fetchAkun(true);
    } catch (err) {
      showToast.error(
        err instanceof Error ? err.message : "Gagal menyimpan akun admin unit",
      );
    } finally {
      setSaving(false);
    }
  };

  const executeToggleStatus = async () => {
    if (!confirmToggle) return;
    const { akun, targetStatus } = confirmToggle;
    const actionSegment = targetStatus === "Nonaktif" ? "nonaktif" : "aktif";
    const toastId = showToast.loading(
      targetStatus === "Nonaktif"
        ? "Menonaktifkan akun admin unit..."
        : "Mengaktifkan akun admin unit...",
    );

    try {
      setToggling(true);
      const res = await fetch(
        `${API_BASE}/superadmin/admin-unit/${akun._id}/${actionSegment}`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
        },
      );

      const result = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(
          result?.message || "Gagal memperbarui status akun admin unit",
        );
      }

      setData((prev) =>
        prev.map((a) =>
          a._id === akun._id ? { ...a, status: targetStatus } : a,
        ),
      );
      setSelected((prev) =>
        prev && prev._id === akun._id ? { ...prev, status: targetStatus } : prev,
      );

      showToast.updateSuccess(
        toastId,
        targetStatus === "Nonaktif"
          ? "Akun admin unit berhasil dinonaktifkan"
          : "Akun admin unit berhasil diaktifkan",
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
        title="Kelola Akun Admin Unit"
        subtitle="Memuat daftar akun pengelola per unit/formasi..."
        columnsCount={5}
        rowsCount={6}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* ================= HEADER ================= */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Akun Admin Unit
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Kelola akun khusus per unit/formasi (<strong>Fungsi Pengujian</strong>,{" "}
            <strong>Penindakan</strong>, <strong>Pemeriksaan</strong>, dan{" "}
            <strong>Infokom</strong>; kecuali Bagian Tata Usaha).
          </p>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0 self-start lg:self-auto">
          <button
            type="button"
            onClick={() => void fetchAkun(true)}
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
            Tambah Admin Unit
          </button>
        </div>
      </div>

      {/* ================= KPI CARDS ================= */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex items-center justify-between shadow-2xs">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Total Akun Unit
            </p>
            <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-1 tabular-nums">
              {stats.Semua}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400">
            <Building2 className="w-6 h-6" />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex items-center justify-between shadow-2xs">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Status Aktif
            </p>
            <p className="text-2xl sm:text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
              {stats.Aktif}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="w-6 h-6" />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex items-center justify-between shadow-2xs">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Nonaktif
            </p>
            <p className="text-2xl sm:text-3xl font-extrabold text-rose-600 dark:text-rose-400 mt-1 tabular-nums">
              {stats.Nonaktif}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400">
            <XCircle className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* ================= FILTER & SEARCH ================= */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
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
                    : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                }`}
              >
                {tab} ({stats[tab]})
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 w-full lg:w-auto">
          <select
            value={filterUnit}
            onChange={(e) => {
              setFilterUnit(e.target.value);
              setCurrentPage(1);
            }}
            aria-label="Filter formasi unit"
            className="px-3 py-2 rounded-xl text-xs sm:text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]"
          >
            <option value="semua">Semua Unit Formasi</option>
            {unitOptions.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Cari nama, email, atau unit..."
              className="w-full pl-9 pr-4 py-2 rounded-xl text-xs sm:text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]"
            />
          </div>
        </div>
      </div>

      {/* ================= TABLE ================= */}
      <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-4">Akun</th>
                <th className="py-3.5 px-4">Unit / Formasi</th>
                <th className="py-3.5 px-4">Peran</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs sm:text-sm">
              {paginatedData.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="py-12 text-center text-slate-500 dark:text-slate-400"
                  >
                    <Users className="w-8 h-8 mx-auto mb-2 opacity-40" />
                    Belum ada akun Admin Unit yang sesuai.
                  </td>
                </tr>
              ) : (
                paginatedData.map((item) => (
                  <tr
                    key={item._id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition"
                  >
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 font-bold text-xs flex items-center justify-center shrink-0">
                          {getInitials(item.name)}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 dark:text-white truncate">
                            {item.name}
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            {item.email}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-sky-50 text-[#0284c7] border border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800">
                        <Building2 className="w-3.5 h-3.5 shrink-0" />
                        <span>{formatAdminUnitShortName(item.unitFormasi)}</span>
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap gap-1">
                        {item.roles.map((r) => (
                          <span
                            key={r}
                            className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-teal-50 text-teal-700 border border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800"
                          >
                            {r === "admin_unit" ? "Admin Unit" : r}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                          item.status === "Aktif"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800"
                            : "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800"
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelected(item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#0284c7] hover:bg-sky-700 text-white shadow-2xs transition cursor-pointer"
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
        />
      </div>

      {/* ================= CREATE / EDIT MODAL ================= */}
      {openCreate && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !saving && setOpenCreate(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-linear-to-r from-[#0284c7] to-blue-700 text-white flex items-center justify-between">
              <div>
                <h2 className="text-base font-extrabold">
                  {editingAkun ? "Edit Akun Admin Unit" : "Tambah Akun Admin Unit"}
                </h2>
                <p className="text-xs text-sky-100">
                  Pilih formasi unit yang dikelola (kecuali Bagian Tata Usaha).
                </p>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => setOpenCreate(false)}
                className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Unit / Formasi <span className="text-rose-500">*</span>
                </label>
                <select
                  value={form.unitFormasi}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, unitFormasi: e.target.value }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0284c7]"
                >
                  <option value="">-- Pilih Unit / Formasi --</option>
                  {unitOptions.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nama Lengkap <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, name: e.target.value }))
                  }
                  placeholder="Nama pengelola unit"
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0284c7]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Email <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, email: e.target.value }))
                  }
                  placeholder="email.unit@instansi.id"
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0284c7]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {editingAkun
                      ? "Password Baru (opsional)"
                      : "Password Awal"}{" "}
                    {!editingAkun && <span className="text-rose-500">*</span>}
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        password: generateStrongPassword(10),
                      }))
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0284c7] hover:underline cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    Generate
                  </button>
                </div>
                <input
                  type="text"
                  value={form.password}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, password: e.target.value }))
                  }
                  placeholder={
                    editingAkun
                      ? "Kosongkan jika tidak mengubah password"
                      : "Minimal 6 karakter"
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0284c7]"
                />
              </div>
            </div>

            <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => setOpenCreate(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSubmitForm()}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-[#0284c7] hover:bg-sky-700 text-white shadow-xs transition disabled:opacity-50 cursor-pointer"
              >
                {saving
                  ? "Menyimpan..."
                  : editingAkun
                    ? "Simpan Perubahan"
                    : "Buat Akun & Kirim Email"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= DETAIL MODAL ================= */}
      {selected && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-linear-to-r from-[#0284c7] to-blue-700 text-white flex items-center justify-between">
              <div className="min-w-0">
                <h2 className="text-base font-extrabold truncate">
                  {selected.name}
                </h2>
                <p className="text-xs text-sky-100 truncate">{selected.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs sm:text-sm">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-2">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Unit / Formasi</span>
                  <span className="font-bold text-right">
                    {selected.unitFormasi}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Status Akun</span>
                  <span className="font-bold">{selected.status}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Peran</span>
                  <span className="font-semibold text-right">
                    {selected.roles.join(", ")}
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setRoleTarget({
                      _id: selected._id,
                      name: selected.name,
                      email: selected.email,
                      roles: selected.roles,
                      unitFormasi: selected.unitFormasi,
                      posisiMentor: selected.posisiMentor,
                      nip: selected.nip,
                      wa: selected.wa,
                    });
                  }}
                  className="w-full py-2.5 px-4 rounded-xl text-xs font-bold bg-sky-50 hover:bg-sky-100 text-[#0284c7] border border-sky-200 dark:bg-sky-950/40 dark:border-sky-800 dark:text-sky-300 flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Kelola Peran &amp; Unit (Multi-Role)
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setConfirmToggle({
                      akun: selected,
                      targetStatus:
                        selected.status === "Aktif" ? "Nonaktif" : "Aktif",
                    })
                  }
                  className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                    selected.status === "Aktif"
                      ? "bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200"
                      : "bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200"
                  }`}
                >
                  <KeyRound className="w-4 h-4" />
                  {selected.status === "Aktif"
                    ? "Nonaktifkan Akun"
                    : "Aktifkan Akun"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= CONFIRM TOGGLE STATUS ================= */}
      {confirmToggle && (
        <div
          className="fixed inset-0 z-60 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !toggling && setConfirmToggle(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-amber-50 text-amber-600">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold">
                  {confirmToggle.targetStatus === "Nonaktif"
                    ? "Nonaktifkan Akun Admin Unit?"
                    : "Aktifkan Akun Admin Unit?"}
                </h3>
                <p className="text-xs text-slate-500">
                  {confirmToggle.akun.name} ({confirmToggle.akun.unitFormasi})
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={toggling}
                onClick={() => setConfirmToggle(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={toggling}
                onClick={() => void executeToggleStatus()}
                className={`px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer ${
                  confirmToggle.targetStatus === "Nonaktif"
                    ? "bg-rose-600 hover:bg-rose-700"
                    : "bg-emerald-600 hover:bg-emerald-700"
                }`}
              >
                {toggling ? "Memproses..." : "Ya, Lanjutkan"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MULTI-ROLE MODAL ================= */}
      {roleTarget && (
        <ManageInternalRolesModal
          target={roleTarget}
          onClose={() => setRoleTarget(null)}
          onSaved={(updated) => {
            setData((prev) =>
              prev.map((a) =>
                a._id === updated._id
                  ? {
                      ...a,
                      roles: updated.roles,
                      unitFormasi: updated.unitFormasi || a.unitFormasi,
                      posisiMentor: updated.posisiMentor || a.posisiMentor,
                      nip: updated.nip || a.nip,
                      wa: updated.wa || a.wa,
                    }
                  : a,
              ),
            );
            setSelected((prev) =>
              prev && prev._id === updated._id
                ? {
                    ...prev,
                    roles: updated.roles,
                    unitFormasi: updated.unitFormasi || prev.unitFormasi,
                  }
                : prev,
            );
          }}
        />
      )}
    </div>
  );
}

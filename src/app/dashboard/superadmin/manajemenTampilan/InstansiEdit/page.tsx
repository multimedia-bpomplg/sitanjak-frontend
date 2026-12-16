"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  EyeOff,
  GraduationCap,
  Layers,
  Plus,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import PaginationFooter from "@/components/dashboard/PaginationFooter";
import { TablePageSkeleton } from "@/components/dashboard/skeletons";
import { showToast } from "@/components/ui/toastDashboard";

type InstansiJenis = string;
type InstansiSource = "seed" | "superadmin" | "peserta";
type FilterTab = string;
type JenjangDefault = "Mahasiswa" | "SMA/SMK" | "";

type JenisInstansiItem = {
  _id: string;
  kode: string;
  label: string;
  requireJurusan: boolean;
  jenjangDefault: JenjangDefault;
  urutan?: number;
  isActive: boolean;
  isSystem?: boolean;
};

type InstansiItem = {
  _id: string;
  jenis: InstansiJenis;
  nama: string;
  jurusan: string[];
  pendingJurusan: string[];
  source: InstansiSource;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
};

type InstansiStats = {
  total: number;
  active: number;
  pendingInstansi: number;
  pendingJurusanCount: number;
  pendingTotal: number;
  universitas: number;
  smk: number;
  instansi: number;
  countByJenis?: Record<string, number>;
};

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "";
const ITEMS_PER_PAGE = 10;

function getSourceBadge(source: InstansiSource) {
  if (source === "peserta") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-violet-50 text-violet-700 border border-violet-200 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-800">
        <Sparkles className="w-3 h-3" />
        Input Peserta
      </span>
    );
  }
  if (source === "superadmin") {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-50 text-[#0284c7] border border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800">
        Superadmin
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
      Bawaan Sistem
    </span>
  );
}

function getJenisBadgeClass(jenis: string) {
  if (jenis === "Universitas") {
    return "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800";
  }
  if (jenis === "SMK") {
    return "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800";
  }
  if (jenis === "Instansi") {
    return "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800";
  }
  return "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800";
}

export default function ManajemenTampilanInstansiPage() {
  const [items, setItems] = useState<InstansiItem[]>([]);
  const [jenisList, setJenisList] = useState<JenisInstansiItem[]>([]);
  const [stats, setStats] = useState<InstansiStats>({
    total: 0,
    active: 0,
    pendingInstansi: 0,
    pendingJurusanCount: 0,
    pendingTotal: 0,
    universitas: 0,
    smk: 0,
    instansi: 0,
    countByJenis: {},
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [filterTab, setFilterTab] = useState<FilterTab>("semua");
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  /* ---------- Add / Edit Instansi Modal ---------- */
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [formJenis, setFormJenis] = useState<InstansiJenis>("Universitas");
  const [formNama, setFormNama] = useState("");
  const [formIsActive, setFormIsActive] = useState(true);
  const [formJurusan, setFormJurusan] = useState<string[]>([]);
  const [formPendingJurusan, setFormPendingJurusan] = useState<string[]>([]);
  const [newJurusanInput, setNewJurusanInput] = useState("");

  /* ---------- Add / Edit Jenis Instansi Modal ---------- */
  const [showJenisModal, setShowJenisModal] = useState(false);
  const [savingJenis, setSavingJenis] = useState(false);
  const [editJenisItem, setEditJenisItem] = useState<JenisInstansiItem | null>(
    null,
  );
  const [jenisKode, setJenisKode] = useState("");
  const [jenisLabel, setJenisLabel] = useState("");
  const [jenisRequireJurusan, setJenisRequireJurusan] = useState(true);
  const [jenisJenjangDefault, setJenisJenjangDefault] =
    useState<JenjangDefault>("Mahasiswa");
  const [jenisIsActive, setJenisIsActive] = useState(true);

  /* ---------- Delete Jenis Confirm ---------- */
  const [deleteJenisTarget, setDeleteJenisTarget] =
    useState<JenisInstansiItem | null>(null);
  const [deletingJenis, setDeletingJenis] = useState(false);

  /* ---------- Pending Jurusan Inline Action ---------- */
  const [busyKey, setBusyKey] = useState<string | null>(null);

  /* ---------- Delete Instansi Confirm ---------- */
  const [deleteTarget, setDeleteTarget] = useState<InstansiItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchInstansi = useCallback(async (isManual = false) => {
    try {
      if (isManual) setRefreshing(true);
      else setLoading(true);

      const token = localStorage.getItem("token");
      const res = await fetch(`${API_BASE}/instansi/manage`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.message || "Gagal memuat data instansi & jurusan");
      }

      setItems(Array.isArray(json?.data) ? json.data : []);
      if (Array.isArray(json?.jenisList)) {
        setJenisList(json.jenisList);
      }
      if (json?.stats) setStats(json.stats);
    } catch (err) {
      showToast.error(
        err instanceof Error ? err.message : "Gagal memuat data instansi",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchInstansi();
  }, [fetchInstansi]);

  const jenisConfigMap = useMemo(() => {
    const map = new Map<string, JenisInstansiItem>();
    for (const j of jenisList) {
      map.set(j.kode.trim().toLowerCase(), j);
    }
    return map;
  }, [jenisList]);

  const filteredItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return items.filter((item) => {
      const hasPending =
        !item.isActive || (item.pendingJurusan?.length || 0) > 0;
      if (filterTab === "pending" && !hasPending) return false;
      if (filterTab !== "semua" && filterTab !== "pending") {
        if (item.jenis.trim().toLowerCase() !== filterTab.trim().toLowerCase()) {
          return false;
        }
      }

      if (!q) return true;
      return (
        item.nama.toLowerCase().includes(q) ||
        item.jenis.toLowerCase().includes(q) ||
        (item.jurusan || []).some((j) => j.toLowerCase().includes(q)) ||
        (item.pendingJurusan || []).some((j) => j.toLowerCase().includes(q))
      );
    });
  }, [items, filterTab, searchTerm]);

  useEffect(() => {
    setCurrentPage(1);
  }, [filterTab, searchTerm]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredItems.length / ITEMS_PER_PAGE),
  );
  const safePage = Math.min(currentPage, totalPages);
  const paginatedItems = useMemo(() => {
    const start = (safePage - 1) * ITEMS_PER_PAGE;
    return filteredItems.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredItems, safePage]);

  /* ================= JENIS INSTANSI MODAL ================= */

  const openCreateJenisModal = () => {
    setEditJenisItem(null);
    setJenisKode("");
    setJenisLabel("");
    setJenisRequireJurusan(true);
    setJenisJenjangDefault("Mahasiswa");
    setJenisIsActive(true);
    setShowJenisModal(true);
  };

  const openEditJenisModal = (j: JenisInstansiItem) => {
    setEditJenisItem(j);
    setJenisKode(j.kode);
    setJenisLabel(j.label);
    setJenisRequireJurusan(Boolean(j.requireJurusan));
    setJenisJenjangDefault(j.jenjangDefault || "");
    setJenisIsActive(Boolean(j.isActive));
    setShowJenisModal(true);
  };

  const handleSaveJenis = async () => {
    const cleanKode = jenisKode.trim().replace(/\s+/g, " ");
    const cleanLabel = (jenisLabel.trim() || cleanKode).replace(/\s+/g, " ");
    if (!cleanKode || !cleanLabel) {
      showToast.error("Nama jenis dan label tampilan wajib diisi.");
      return;
    }

    try {
      setSavingJenis(true);
      const token = localStorage.getItem("token");
      const url = editJenisItem
        ? `${API_BASE}/instansi/jenis/${editJenisItem._id}`
        : `${API_BASE}/instansi/jenis`;
      const res = await fetch(url, {
        method: editJenisItem ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          kode: cleanKode,
          label: cleanLabel,
          requireJurusan: jenisRequireJurusan,
          jenjangDefault: jenisJenjangDefault,
          isActive: jenisIsActive,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.message || "Gagal menyimpan jenis instansi");
      }
      showToast.success(json?.message || "Jenis instansi berhasil disimpan");
      setShowJenisModal(false);
      await fetchInstansi(true);
    } catch (err) {
      showToast.error(
        err instanceof Error ? err.message : "Gagal menyimpan jenis instansi",
      );
    } finally {
      setSavingJenis(false);
    }
  };

  const handleDeleteJenis = async () => {
    if (!deleteJenisTarget) return;
    try {
      setDeletingJenis(true);
      const token = localStorage.getItem("token");
      const res = await fetch(
        `${API_BASE}/instansi/jenis/${deleteJenisTarget._id}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.message || "Gagal menghapus jenis instansi");
      }
      showToast.success(json?.message || "Jenis instansi berhasil dihapus");
      if (filterTab === deleteJenisTarget.kode) {
        setFilterTab("semua");
      }
      setDeleteJenisTarget(null);
      await fetchInstansi(true);
    } catch (err) {
      showToast.error(
        err instanceof Error ? err.message : "Gagal menghapus jenis instansi",
      );
    } finally {
      setDeletingJenis(false);
    }
  };

  /* ================= INSTANSI MODAL OPENERS ================= */

  const openCreateModal = () => {
    setEditId(null);
    const defaultJenis = jenisList[0]?.kode || "Universitas";
    setFormJenis(
      filterTab !== "semua" && filterTab !== "pending"
        ? filterTab
        : defaultJenis,
    );
    setFormNama("");
    setFormIsActive(true);
    setFormJurusan([]);
    setFormPendingJurusan([]);
    setNewJurusanInput("");
    setShowModal(true);
  };

  const openEditModal = (item: InstansiItem) => {
    setEditId(item._id);
    setFormJenis(item.jenis);
    setFormNama(item.nama);
    setFormIsActive(item.isActive);
    setFormJurusan([...(item.jurusan || [])]);
    setFormPendingJurusan([...(item.pendingJurusan || [])]);
    setNewJurusanInput("");
    setShowModal(true);
  };

  const handleAddJurusanToForm = () => {
    const clean = newJurusanInput.trim().replace(/\s+/g, " ");
    if (!clean) return;
    if (clean.toUpperCase() === "LAINNYA") {
      showToast.error('Kata "LAINNYA" sudah otomatis tersedia di form.');
      return;
    }
    const exists = formJurusan.some(
      (j) => j.toLowerCase() === clean.toLowerCase(),
    );
    if (exists) {
      showToast.error(`Jurusan "${clean}" sudah ada di daftar.`);
      return;
    }
    setFormJurusan((prev) => [...prev, clean]);
    setFormPendingJurusan((prev) =>
      prev.filter((j) => j.toLowerCase() !== clean.toLowerCase()),
    );
    setNewJurusanInput("");
  };

  const handleApprovePendingInModal = (idx: number) => {
    const val = (formPendingJurusan[idx] || "").trim().replace(/\s+/g, " ");
    if (!val) return;
    setFormPendingJurusan((prev) => prev.filter((_, i) => i !== idx));
    setFormJurusan((prev) =>
      prev.some((j) => j.toLowerCase() === val.toLowerCase())
        ? prev
        : [...prev, val],
    );
  };

  const handleSaveModal = async () => {
    const cleanNama = formNama.trim().replace(/\s+/g, " ");
    if (!cleanNama) {
      showToast.error("Nama instansi wajib diisi.");
      return;
    }

    const cleanedJurusan = formJurusan
      .map((j) => j.trim().replace(/\s+/g, " "))
      .filter((j) => j && j.toUpperCase() !== "LAINNYA");

    try {
      setSaving(true);
      const token = localStorage.getItem("token");
      const url = editId
        ? `${API_BASE}/instansi/manage/${editId}`
        : `${API_BASE}/instansi/manage`;
      const res = await fetch(url, {
        method: editId ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          jenis: formJenis,
          nama: cleanNama,
          jurusan: cleanedJurusan,
          pendingJurusan: formPendingJurusan
            .map((j) => j.trim().replace(/\s+/g, " "))
            .filter(Boolean),
          isActive: formIsActive,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.message || "Gagal menyimpan data instansi");
      }

      showToast.success(json?.message || "Data instansi berhasil disimpan");
      setShowModal(false);
      await fetchInstansi(true);
    } catch (err) {
      showToast.error(
        err instanceof Error ? err.message : "Gagal menyimpan data instansi",
      );
    } finally {
      setSaving(false);
    }
  };

  /* ================= QUICK APPROVAL & TOGGLE ACTIONS ================= */

  const handleApproveInstansi = async (item: InstansiItem) => {
    try {
      setBusyKey(`approve-inst-${item._id}`);
      const token = localStorage.getItem("token");
      const res = await fetch(
        `${API_BASE}/instansi/manage/${item._id}/approve`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ approvePendingJurusan: true }),
        },
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.message || "Gagal menyetujui instansi");
      }
      showToast.success(json?.message || "Instansi berhasil disetujui");
      await fetchInstansi(true);
    } catch (err) {
      showToast.error(
        err instanceof Error ? err.message : "Gagal menyetujui instansi",
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleActive = async (item: InstansiItem) => {
    try {
      setBusyKey(`toggle-${item._id}`);
      const token = localStorage.getItem("token");
      const res = await fetch(`${API_BASE}/instansi/manage/${item._id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ isActive: !item.isActive }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.message || "Gagal mengubah status instansi");
      }
      showToast.success(
        !item.isActive
          ? `"${item.nama}" diaktifkan di dropdown pendaftaran`
          : `"${item.nama}" disembunyikan dari dropdown pendaftaran`,
      );
      await fetchInstansi(true);
    } catch (err) {
      showToast.error(
        err instanceof Error ? err.message : "Gagal mengubah status instansi",
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handlePendingJurusanAction = async (
    item: InstansiItem,
    jurusanName: string,
    mode: "approve" | "reject",
  ) => {
    try {
      setBusyKey(`${mode}-${item._id}-${jurusanName}`);
      const token = localStorage.getItem("token");
      const res = await fetch(
        `${API_BASE}/instansi/manage/${item._id}/jurusan/${mode}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            originalName: jurusanName,
            ...(mode === "approve" ? { finalName: jurusanName } : {}),
          }),
        },
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          json?.message ||
            (mode === "approve"
              ? "Gagal menyetujui jurusan"
              : "Gagal menolak jurusan"),
        );
      }
      showToast.success(json?.message || "Berhasil diperbarui");
      await fetchInstansi(true);
    } catch (err) {
      showToast.error(
        err instanceof Error ? err.message : "Gagal memproses usulan jurusan",
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      const token = localStorage.getItem("token");
      const res = await fetch(
        `${API_BASE}/instansi/manage/${deleteTarget._id}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.message || "Gagal menghapus instansi");
      }
      showToast.success(json?.message || "Instansi berhasil dihapus");
      setDeleteTarget(null);
      await fetchInstansi(true);
    } catch (err) {
      showToast.error(
        err instanceof Error ? err.message : "Gagal menghapus instansi",
      );
    } finally {
      setDeleting(false);
    }
  };

  const selectedFormJenisCfg = jenisConfigMap.get(
    formJenis.trim().toLowerCase(),
  );

  if (loading) {
    return <TablePageSkeleton />;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5">
            <GraduationCap className="w-6 h-6 text-[#0284c7] shrink-0" />
            Kelola Jenis, Instansi &amp; Jurusan
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Kelola jenis instansi, daftar nama instansi, dan jurusan per
            instansi untuk dropdown form pendaftaran serta setujui input manual
            dari peserta.
          </p>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={refreshing}
            onClick={() => fetchInstansi(true)}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition disabled:opacity-60"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 shrink-0 ${refreshing ? "animate-spin" : ""}`}
            />
            Refresh
          </button>
          <button
            type="button"
            onClick={openCreateJenisModal}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap border border-[#0284c7]/40 bg-sky-50 hover:bg-sky-100 text-[#0284c7] dark:bg-sky-950/40 dark:hover:bg-sky-950/70 dark:text-sky-300 transition"
          >
            <Layers className="w-3.5 h-3.5 shrink-0" />
            Tambah Jenis Instansi
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-xl text-xs font-semibold whitespace-nowrap bg-[#0284c7] hover:bg-sky-700 text-white shadow-xs transition"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            Tambah Instansi
          </button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <StatCard
          label="Jenis Instansi"
          value={jenisList.length}
          sub={`${jenisList.filter((j) => j.isActive).length} jenis aktif`}
          icon={<Layers className="w-4 h-4" />}
          tone="blue"
        />
        <StatCard
          label="Total Instansi"
          value={stats.total}
          sub={`${stats.active} aktif di dropdown`}
          icon={<Building2 className="w-4 h-4" />}
          tone="sky"
        />
        <StatCard
          label="Universitas & SMK"
          value={stats.universitas + stats.smk}
          sub={`${stats.universitas} Univ • ${stats.smk} SMK`}
          icon={<GraduationCap className="w-4 h-4" />}
          tone="emerald"
        />
        <StatCard
          label="Menunggu Persetujuan"
          value={stats.pendingTotal}
          sub={`${stats.pendingInstansi} instansi • ${stats.pendingJurusanCount} jurusan`}
          icon={<Clock className="w-4 h-4" />}
          tone={stats.pendingTotal > 0 ? "amber" : "slate"}
        />
      </div>

      {/* Master Jenis Instansi Card Strip */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#0284c7]" />
              Daftar Jenis Instansi Asal ({jenisList.length})
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Pilihan yang tampil pada dropdown pertama (Jenis Instansi Asal) di
              form pendaftaran.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateJenisModal}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0284c7] hover:underline"
          >
            <Plus className="w-3.5 h-3.5" />
            Jenis Baru
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {jenisList.map((j) => {
            const count = stats.countByJenis?.[j.kode] ?? 0;
            return (
              <div
                key={j._id}
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-start justify-between gap-2.5"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${getJenisBadgeClass(j.kode)}`}
                    >
                      {j.kode}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-500">
                      ({count} data)
                    </span>
                    {!j.isActive && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-200 text-slate-600">
                        Nonaktif
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                    {j.label}
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    {j.requireJurusan ? "Wajib Jurusan" : "Tanpa Jurusan"} •{" "}
                    {j.jenjangDefault ? `Jenjang: ${j.jenjangDefault}` : "Jenjang Manual"}
                  </p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditJenisModal(j)}
                    title="Edit jenis instansi"
                    className="p-1.5 rounded-lg text-slate-500 hover:text-[#0284c7] hover:bg-sky-50 dark:hover:bg-sky-950/40 transition"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  {!j.isSystem && (
                    <button
                      type="button"
                      onClick={() => setDeleteJenisTarget(j)}
                      title="Hapus jenis instansi"
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Toolbar & Table Instansi */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3.5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { key: "semua", label: `Semua (${items.length})` },
                {
                  key: "pending",
                  label: "Menunggu Persetujuan",
                  badge: stats.pendingTotal,
                },
                ...jenisList.map((j) => ({
                  key: j.kode,
                  label: `${j.kode} (${stats.countByJenis?.[j.kode] ?? 0})`,
                })),
              ] as Array<{ key: FilterTab; label: string; badge?: number }>
            ).map((tab) => {
              const active = filterTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFilterTab(tab.key)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                    active
                      ? "bg-[#0284c7] text-white shadow-xs"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                  }`}
                >
                  <span>{tab.label}</span>
                  {typeof tab.badge === "number" && tab.badge > 0 && (
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                        active
                          ? "bg-white text-[#0284c7]"
                          : "bg-amber-500 text-white"
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari nama instansi atau jurusan..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]/30 focus:border-[#0284c7]"
            />
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/70 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <th className="py-3 px-4 min-w-[220px] w-[26%]">
                  Instansi &amp; Sumber
                </th>
                <th className="py-3 px-4 whitespace-nowrap w-[180px]">
                  Status Dropdown
                </th>
                <th className="py-3 px-4 min-w-[260px]">
                  Jurusan / Usulan Baru
                </th>
                <th className="py-3 px-4 text-right whitespace-nowrap w-[165px]">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-12 text-center text-slate-500">
                    Tidak ada data instansi yang cocok.
                  </td>
                </tr>
              ) : (
                paginatedItems.map((item) => {
                  const activeJurusan = item.jurusan || [];
                  const pendingJurusan = item.pendingJurusan || [];
                  const jenisCfg = jenisConfigMap.get(
                    item.jenis.trim().toLowerCase(),
                  );

                  return (
                    <tr
                      key={item._id}
                      className="hover:bg-sky-50/30 dark:hover:bg-slate-800/40 align-top transition-colors"
                    >
                      <td className="py-3.5 px-4">
                        <div className="space-y-1.5">
                          <p className="font-bold text-slate-900 dark:text-white text-sm">
                            {item.nama}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${getJenisBadgeClass(item.jenis)}`}
                            >
                              {item.jenis}
                            </span>
                            {getSourceBadge(item.source)}
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {item.isActive ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            Aktif di Pendaftaran
                          </span>
                        ) : item.source === "peserta" ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800">
                            <Clock className="w-3.5 h-3.5 shrink-0" />
                            Menunggu Persetujuan
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap bg-slate-100 text-slate-600 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
                            <EyeOff className="w-3.5 h-3.5 shrink-0" />
                            Nonaktif
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 space-y-2.5">
                        {/* Jurusan Aktif */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          {activeJurusan.length > 0 ? (
                            <>
                              {activeJurusan.slice(0, 4).map((j) => (
                                <span
                                  key={j}
                                  className="px-2 py-0.5 rounded-lg text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700"
                                >
                                  {j}
                                </span>
                              ))}
                              {activeJurusan.length > 4 && (
                                <button
                                  type="button"
                                  onClick={() => openEditModal(item)}
                                  className="px-1.5 py-0.5 rounded-lg text-[11px] font-semibold text-[#0284c7] hover:underline whitespace-nowrap"
                                >
                                  +{activeJurusan.length - 4} jurusan lainnya
                                </button>
                              )}
                            </>
                          ) : (
                            <span className="text-[11px] text-slate-400 italic">
                              {jenisCfg && !jenisCfg.requireJurusan
                                ? "Tanpa daftar jurusan"
                                : "Belum ada jurusan aktif"}
                            </span>
                          )}
                        </div>

                        {/* Usulan Jurusan Baru dari Peserta */}
                        {pendingJurusan.length > 0 && (
                          <div className="p-2.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 space-y-1.5">
                            <p className="text-[11px] font-bold text-amber-800 dark:text-amber-200">
                              Usulan Jurusan Baru ({pendingJurusan.length}):
                            </p>
                            <div className="flex flex-col gap-1.5">
                              {pendingJurusan.map((pj) => {
                                const approving =
                                  busyKey === `approve-${item._id}-${pj}`;
                                const rejecting =
                                  busyKey === `reject-${item._id}-${pj}`;
                                return (
                                  <div
                                    key={pj}
                                    className="flex flex-wrap items-center justify-between gap-2 bg-white/80 dark:bg-slate-900/80 px-2.5 py-1.5 rounded-lg border border-amber-200/70 dark:border-amber-800/60"
                                  >
                                    <span className="font-semibold text-slate-800 dark:text-slate-100 text-[11px]">
                                      {pj}
                                    </span>
                                    <div className="flex items-center gap-1 shrink-0">
                                      <button
                                        type="button"
                                        disabled={approving || rejecting}
                                        onClick={() =>
                                          handlePendingJurusanAction(
                                            item,
                                            pj,
                                            "approve",
                                          )
                                        }
                                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition disabled:opacity-50"
                                      >
                                        <Check className="w-3 h-3" />
                                        Setujui
                                      </button>
                                      <button
                                        type="button"
                                        disabled={approving || rejecting}
                                        onClick={() =>
                                          handlePendingJurusanAction(
                                            item,
                                            pj,
                                            "reject",
                                          )
                                        }
                                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800 transition disabled:opacity-50"
                                      >
                                        <XCircle className="w-3 h-3" />
                                        Tolak
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex flex-nowrap items-center justify-end gap-1.5 whitespace-nowrap">
                          {!item.isActive && item.source === "peserta" && (
                            <button
                              type="button"
                              disabled={busyKey === `approve-inst-${item._id}`}
                              onClick={() => handleApproveInstansi(item)}
                              className="inline-flex items-center justify-center gap-1 h-8 px-2.5 rounded-xl text-xs font-semibold whitespace-nowrap bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition disabled:opacity-50"
                            >
                              <Check className="w-3.5 h-3.5 shrink-0" />
                              Setujui
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            className="inline-flex items-center justify-center gap-1 h-8 px-2.5 rounded-xl text-xs font-semibold whitespace-nowrap bg-[#0284c7] hover:bg-sky-700 text-white shadow-xs transition"
                          >
                            <Edit3 className="w-3.5 h-3.5 shrink-0" />
                            Kelola
                          </button>
                          {(item.isActive || item.source !== "peserta") && (
                            <button
                              type="button"
                              disabled={busyKey === `toggle-${item._id}`}
                              onClick={() => handleToggleActive(item)}
                              title={
                                item.isActive
                                  ? "Nonaktifkan dari dropdown pendaftaran"
                                  : "Aktifkan di dropdown pendaftaran"
                              }
                              className="inline-flex items-center justify-center w-8 h-8 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition disabled:opacity-50 shrink-0"
                            >
                              {item.isActive ? (
                                <EyeOff className="w-3.5 h-3.5" />
                              ) : (
                                <Eye className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            title="Hapus instansi"
                            className="inline-flex items-center justify-center w-8 h-8 rounded-xl text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 dark:bg-rose-950/50 dark:hover:bg-rose-900/60 dark:text-rose-300 dark:border-rose-800 transition shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <PaginationFooter
          currentPage={safePage}
          totalItems={filteredItems.length}
          itemsPerPage={ITEMS_PER_PAGE}
          itemLabel="instansi"
          onPageChange={setCurrentPage}
        />
      </div>

      {/* ================= CREATE / EDIT JENIS INSTANSI MODAL ================= */}
      {showJenisModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          onClick={(e) => {
            if (e.target === e.currentTarget && !savingJenis) {
              setShowJenisModal(false);
            }
          }}
        >
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="bg-linear-to-r from-[#0284c7] to-blue-700 px-6 py-4 text-white flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base sm:text-lg font-bold">
                  {editJenisItem
                    ? `Edit Jenis Instansi (${editJenisItem.kode})`
                    : "Tambah Jenis Instansi Baru"}
                </h2>
                <p className="text-xs text-sky-100">
                  Jenis baru akan muncul pada dropdown Jenis Instansi Asal di
                  form pendaftaran.
                </p>
              </div>
              <button
                type="button"
                disabled={savingJenis}
                onClick={() => setShowJenisModal(false)}
                className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-4 text-xs sm:text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Nama / Kode Jenis Instansi{" "}
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={jenisKode}
                  disabled={Boolean(editJenisItem?.isSystem)}
                  onChange={(e) => setJenisKode(e.target.value)}
                  placeholder="Contoh: SMA, Politeknik, atau Perusahaan Swasta"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]/40 focus:border-[#0284c7] disabled:bg-slate-100 dark:disabled:bg-slate-800/70"
                />
                {editJenisItem?.isSystem && (
                  <p className="text-[11px] text-slate-400 mt-1">
                    Kode jenis bawaan sistem tidak dapat diubah, namun label dan
                    pengaturannya tetap dapat disesuaikan.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Label Tampilan di Form Pendaftaran{" "}
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={jenisLabel}
                  onChange={(e) => setJenisLabel(e.target.value)}
                  placeholder="Contoh: Sekolah Menengah Atas (SMA)"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]/40 focus:border-[#0284c7]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Kelompok Jenjang Pendidikan (Untuk NIM / NISN)
                </label>
                <select
                  value={jenisJenjangDefault}
                  onChange={(e) =>
                    setJenisJenjangDefault(e.target.value as JenjangDefault)
                  }
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]/40 focus:border-[#0284c7]"
                >
                  <option value="Mahasiswa">Mahasiswa (Mengisi NIM)</option>
                  <option value="SMA/SMK">Siswa SMA/SMK (Mengisi NISN)</option>
                  <option value="">
                    Umum / Peserta Memilih Sendiri saat Login
                  </option>
                </select>
              </div>

              <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 cursor-pointer">
                <input
                  type="checkbox"
                  checked={jenisRequireJurusan}
                  onChange={(e) => setJenisRequireJurusan(e.target.checked)}
                  className="w-4 h-4 rounded accent-[#0284c7]"
                />
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Wajib memilih Jurusan / Program Studi di form pendaftaran
                </span>
              </label>

              <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 cursor-pointer">
                <input
                  type="checkbox"
                  checked={jenisIsActive}
                  onChange={(e) => setJenisIsActive(e.target.checked)}
                  className="w-4 h-4 rounded accent-[#0284c7]"
                />
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Aktifkan jenis instansi ini di dropdown pendaftaran
                </span>
              </label>
            </div>

            <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                disabled={savingJenis}
                onClick={() => setShowJenisModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={savingJenis}
                onClick={handleSaveJenis}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#0284c7] hover:bg-sky-700 text-white shadow-xs transition disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                {savingJenis ? "Menyimpan..." : "Simpan Jenis"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= CREATE / EDIT INSTANSI MODAL ================= */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          onClick={(e) => {
            if (e.target === e.currentTarget && !saving) setShowModal(false);
          }}
        >
          <div className="w-full max-w-2xl max-h-[90vh] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
            <div className="bg-linear-to-r from-[#0284c7] to-blue-700 px-6 py-4 text-white flex items-center justify-between gap-4 shrink-0">
              <div>
                <h2 className="text-base sm:text-lg font-bold">
                  {editId
                    ? "Kelola Instansi & Daftar Jurusan"
                    : "Tambah Instansi & Jurusan Baru"}
                </h2>
                <p className="text-xs text-sky-100">
                  Data aktif akan tampil di dropdown form pendaftaran peserta.
                </p>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => setShowModal(false)}
                className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto space-y-5 text-xs sm:text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Jenis Instansi
                  </label>
                  <select
                    value={formJenis}
                    onChange={(e) => setFormJenis(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]/40 focus:border-[#0284c7]"
                  >
                    {jenisList.map((j) => (
                      <option key={j._id} value={j.kode}>
                        {j.kode}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Nama {formJenis}
                  </label>
                  <input
                    type="text"
                    value={formNama}
                    onChange={(e) => setFormNama(e.target.value)}
                    placeholder={
                      formJenis === "Instansi"
                        ? "Contoh: Dinas Kesehatan Provinsi Sumatera Selatan"
                        : formJenis === "SMK"
                          ? "Contoh: SMK Negeri 1 Palembang"
                          : `Masukkan nama ${formJenis}`
                    }
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]/40 focus:border-[#0284c7]"
                  />
                </div>
              </div>

              {selectedFormJenisCfg && !selectedFormJenisCfg.requireJurusan && (
                <p className="text-[11px] font-medium text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 rounded-xl px-3 py-2">
                  Jenis instansi <b>{selectedFormJenisCfg.kode}</b> tidak
                  mewajibkan jurusan di form pendaftaran, sehingga daftar
                  jurusan di bawah bersifat opsional.
                </p>
              )}

              <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formIsActive}
                  onChange={(e) => setFormIsActive(e.target.checked)}
                  className="w-4 h-4 rounded accent-[#0284c7]"
                />
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Aktifkan &amp; tampilkan instansi ini di dropdown form
                  pendaftaran
                </span>
              </label>

              {/* Usulan Jurusan Pending */}
              {formPendingJurusan.length > 0 && (
                <div className="p-4 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 space-y-2.5">
                  <p className="text-xs font-bold text-amber-800 dark:text-amber-200">
                    Usulan Jurusan Baru dari Pendaftar (
                    {formPendingJurusan.length})
                  </p>
                  <div className="space-y-2">
                    {formPendingJurusan.map((pj, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={pj}
                          onChange={(e) =>
                            setFormPendingJurusan((prev) =>
                              prev.map((v, i) =>
                                i === idx ? e.target.value : v,
                              ),
                            )
                          }
                          className="flex-1 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-100"
                        />
                        <button
                          type="button"
                          onClick={() => handleApprovePendingInModal(idx)}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shrink-0"
                        >
                          Setujui
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setFormPendingJurusan((prev) =>
                              prev.filter((_, i) => i !== idx),
                            )
                          }
                          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 shrink-0"
                        >
                          Tolak
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Daftar Jurusan Aktif */}
              <div className="space-y-2.5">
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Daftar Jurusan Aktif ({formJurusan.length})
                </label>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newJurusanInput}
                    onChange={(e) => setNewJurusanInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddJurusanToForm();
                      }
                    }}
                    placeholder="Tambah jurusan baru, misal: Farmasi (S1)"
                    className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0284c7]/40 focus:border-[#0284c7]"
                  />
                  <button
                    type="button"
                    onClick={handleAddJurusanToForm}
                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white transition shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Tambah
                  </button>
                </div>

                <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
                  {formJurusan.length === 0 ? (
                    <p className="text-xs text-slate-400 italic py-2">
                      Belum ada jurusan aktif. Tambahkan di kolom atas.
                    </p>
                  ) : (
                    formJurusan.map((j, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={j}
                          onChange={(e) =>
                            setFormJurusan((prev) =>
                              prev.map((val, i) =>
                                i === idx ? e.target.value : val,
                              ),
                            )
                          }
                          className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-1.5 text-xs text-slate-800 dark:text-slate-100"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setFormJurusan((prev) =>
                              prev.filter((_, i) => i !== idx),
                            )
                          }
                          aria-label="Hapus jurusan"
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2 shrink-0">
              <button
                type="button"
                disabled={saving}
                onClick={() => setShowModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 transition disabled:opacity-60"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#0284c7] hover:bg-sky-700 text-white shadow-xs transition disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? "Menyimpan..." : "Simpan Perubahan"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= DELETE INSTANSI CONFIRM MODAL ================= */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-[60] bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deleting) {
              setDeleteTarget(null);
            }
          }}
        >
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-rose-50 dark:bg-rose-950/40 border-b border-rose-200 dark:border-rose-900/60 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  Hapus Data Instansi?
                </h3>
                <p className="text-xs text-rose-700 dark:text-rose-300">
                  Data ini akan dihapus dari daftar pilihan
                </p>
              </div>
            </div>

            <div className="p-5 text-xs sm:text-sm text-slate-600 dark:text-slate-300 space-y-2">
              <p>
                Hapus{" "}
                <strong className="text-slate-900 dark:text-white">
                  {deleteTarget.nama}
                </strong>{" "}
                ({deleteTarget.jenis})? Data pendaftaran peserta terdahulu tetap
                aman dan tidak terhapus.
              </p>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDelete}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white shadow-xs transition disabled:opacity-60"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {deleting ? "Menghapus..." : "Ya, Hapus"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= DELETE JENIS CONFIRM MODAL ================= */}
      {deleteJenisTarget && (
        <div
          className="fixed inset-0 z-[60] bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deletingJenis) {
              setDeleteJenisTarget(null);
            }
          }}
        >
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-rose-50 dark:bg-rose-950/40 border-b border-rose-200 dark:border-rose-900/60 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  Hapus Jenis Instansi?
                </h3>
                <p className="text-xs text-rose-700 dark:text-rose-300">
                  Hanya jenis tanpa instansi terkait yang dapat dihapus
                </p>
              </div>
            </div>

            <div className="p-5 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              Hapus jenis instansi{" "}
              <strong className="text-slate-900 dark:text-white">
                {deleteJenisTarget.kode}
              </strong>{" "}
              ({deleteJenisTarget.label})?
            </div>

            <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                disabled={deletingJenis}
                onClick={() => setDeleteJenisTarget(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deletingJenis}
                onClick={handleDeleteJenis}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white shadow-xs transition disabled:opacity-60"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {deletingJenis ? "Menghapus..." : "Ya, Hapus"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  sub,
  icon,
  tone,
}: {
  label: string;
  value: number;
  sub: string;
  icon: React.ReactNode;
  tone: "sky" | "blue" | "emerald" | "amber" | "slate";
}) {
  const toneCls = {
    sky: "bg-sky-50 text-[#0284c7] dark:bg-sky-950/50 dark:text-sky-300",
    blue: "bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300",
    emerald:
      "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300",
    amber:
      "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300",
    slate:
      "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
  }[tone];

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          {label}
        </span>
        <span className={`p-2 rounded-xl ${toneCls}`}>{icon}</span>
      </div>
      <p className="text-2xl font-extrabold text-slate-900 dark:text-white">
        {value}
      </p>
      <p className="text-[11px] text-slate-500 dark:text-slate-400">{sub}</p>
    </div>
  );
}

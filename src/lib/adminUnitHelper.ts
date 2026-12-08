import { normalizeFormasiKey } from "./formasiMentor";

export const ADMIN_UNIT_FORMASI_DEFAULTS = [
  "Fungsi Pengujian",
  "Fungsi Penindakan",
  "Fungsi Pemeriksaan (Inspeksi dan sertifikasi)",
  "Fungsi Informasi dan Komunikasi",
] as const;

export function isExcludedAdminUnitFormasi(formasi?: string | null): boolean {
  return normalizeFormasiKey(formasi) === "tata_usaha";
}

export function isFungsiPengujianUnit(formasi?: string | null): boolean {
  return normalizeFormasiKey(formasi) === "pengujian";
}

export function formatAdminUnitShortName(unitFormasi?: string | null): string {
  const key = normalizeFormasiKey(unitFormasi);
  if (key === "pengujian") return "Fungsi Pengujian";
  if (key === "penindakan") return "Fungsi Penindakan";
  if (key === "pemeriksaan") return "Fungsi Pemeriksaan";
  if (key === "infokom") return "Fungsi Infokom";
  return (unitFormasi || "").trim() || "Unit";
}

export function formatAdminUnitRoleName(unitFormasi?: string | null): string {
  if (!unitFormasi || !unitFormasi.trim()) return "Admin Unit";
  return `Admin ${formatAdminUnitShortName(unitFormasi)}`;
}

export function formatAdminUnitBadge(unitFormasi?: string | null): string {
  if (!unitFormasi || !unitFormasi.trim()) return "ADMIN UNIT";
  return `ADMIN ${formatAdminUnitShortName(unitFormasi).toUpperCase()}`;
}

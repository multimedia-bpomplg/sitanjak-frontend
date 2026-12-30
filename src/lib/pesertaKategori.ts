export const PKPA_JURUSAN_LABEL = "Profesi Apoteker / PKPA";

export function isPkpaJurusan(jurusan?: string | null): boolean {
  if (!jurusan) return false;
  const normalized = jurusan.trim().toLowerCase();
  if (!normalized) return false;
  if (
    normalized === "profesi apoteker / pkpa" ||
    normalized.includes("profesi apoteker") ||
    /\bpkpa\b/.test(normalized) ||
    normalized.includes("pkpa") ||
    /\bpsppa\b/.test(normalized)
  ) {
    return true;
  }
  return /\bapoteker\b/.test(normalized) && !normalized.includes("asisten");
}

export function isPkpaPeserta(
  data?: {
    kategoriMagang?: string | null;
    jurusan?: string | null;
  } | null,
): boolean {
  if (!data) return false;
  if (data.kategoriMagang === "PKPA") return true;
  return isPkpaJurusan(data.jurusan);
}

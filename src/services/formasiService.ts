import axios from "axios";

export interface IKuotaBulanan {
  bulan: string; // Format YYYY-MM, contoh: "2026-11"
  kuota: number;
}

export interface ISubBagianFormasi {
  kode: string;
  title: string;
  kuota: number;
  kuotaDefault?: number;
  kuotaBulanan?: IKuotaBulanan[];
  jumlahPendaftar: number;
  jumlahSedangMagang?: number;
  jumlahBelumWaktuMagang?: number;
  jumlahSelesaiMagang?: number;
  sisaKuota: number;
  statusMagang?: string[];
  tanggalMulaiMagang?: string[];
  tanggalSelesaiMagang?: string[];
}

export interface IFormasi {
  _id: string;
  title: string;
  kuota: number;
  kuotaDefault?: number;
  kuotaBulanan?: IKuotaBulanan[];
  subBagian?: ISubBagianFormasi[];
  jumlahPendaftar: number;
  sisaKuota: number;
  kode: string;
  divisi: string;
  jurusan: string[];

  jumlahSedangMagang?: number;
  jumlahBelumWaktuMagang?: number;
  jumlahSelesaiMagang?: number;

  statusMagang?: string[];
  tanggalMulaiMagang?: string[];
  tanggalSelesaiMagang?: string[];
}

export type FormasiQuotaTarget = Pick<
  IFormasi,
  | "title"
  | "kode"
  | "kuota"
  | "kuotaDefault"
  | "kuotaBulanan"
  | "sisaKuota"
  | "statusMagang"
  | "tanggalMulaiMagang"
  | "tanggalSelesaiMagang"
>;

export function formatPosisiLabel(
  posisi?: string | null,
  subPosisi?: string | null,
): string {
  const p = (posisi || "").trim();
  const sp = (subPosisi || "").trim();
  if (!p) return "-";
  return sp ? `${p} (${sp})` : p;
}

export function resolveFormasiTarget(
  formasi: IFormasi,
  subPosisi?: string | null,
): FormasiQuotaTarget {
  const sp = (subPosisi || "").trim().toLowerCase();
  if (sp && Array.isArray(formasi.subBagian) && formasi.subBagian.length > 0) {
    const matched = formasi.subBagian.find(
      (s) =>
        s.title.trim().toLowerCase() === sp ||
        s.kode.trim().toLowerCase() === sp,
    );
    if (matched) return matched;
  }
  return formasi;
}

export interface SimulasiKuotaBulanItem {
  bulan: string;
  bulanSingkat: string;
  monthKey: string;
  kuotaBulan: number;
  aktif: number;
  sisaKuota: number;
}

const getAuthHeaders = () => {
  const token =
    typeof window !== "undefined" ? localStorage.getItem("token") : null;
  return token ? { Authorization: `Bearer ${token}` } : {};
};

export const fetchFormasi = async (): Promise<IFormasi[]> => {
  const res = await axios.get(`${process.env.NEXT_PUBLIC_API_URL}/formasi`);
  return res.data;
};

export const fetchPrediksi = async () => {
  const res = await axios.get(
    `${process.env.NEXT_PUBLIC_API_URL}/formasi/prediksi`,
  );
  return res.data;
};

export const createFormasi = async (payload: {
  title: string;
  kuota: number;
  jurusan?: string[];
}) => {
  const res = await axios.post(
    `${process.env.NEXT_PUBLIC_API_URL}/formasi`,
    payload,
    { headers: getAuthHeaders() },
  );
  return res.data;
};

export const updateKuotaFormasi = async (
  id: string,
  payload: {
    kuota?: number;
    kuotaBulanan?: IKuotaBulanan[];
    subBagianKode?: string;
  },
) => {
  const res = await axios.put(
    `${process.env.NEXT_PUBLIC_API_URL}/formasi/${id}`,
    payload,
    { headers: getAuthHeaders() },
  );
  return res.data;
};

export const upsertKuotaBulanan = async (
  id: string,
  bulan: string,
  kuota: number,
  subBagianKode?: string,
) => {
  const res = await axios.put(
    `${process.env.NEXT_PUBLIC_API_URL}/formasi/${id}/kuota-bulanan`,
    { bulan, kuota, ...(subBagianKode ? { subBagianKode } : {}) },
    { headers: getAuthHeaders() },
  );
  return res.data;
};

export const deleteKuotaBulanan = async (
  id: string,
  bulan: string,
  subBagianKode?: string,
) => {
  const res = await axios.delete(
    `${process.env.NEXT_PUBLIC_API_URL}/formasi/${id}/kuota-bulanan/${bulan}`,
    {
      headers: getAuthHeaders(),
      ...(subBagianKode ? { params: { subBagianKode } } : {}),
    },
  );
  return res.data;
};

/* ================== HELPERS KUOTA BULANAN ================== */

export function parseLocalDate(str?: string): Date | null {
  if (!str) return null;
  const trimmed = str.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (match) {
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }
  const d = new Date(trimmed);
  return Number.isNaN(d.getTime())
    ? null
    : new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function getMonthKeyFromDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function formatMonthKeyLabel(
  monthKey: string,
  variant: "long" | "short" = "long",
): string {
  const [y, m] = monthKey.split("-").map(Number);
  if (!y || !m) return monthKey;
  return new Date(y, m - 1, 1).toLocaleDateString("id-ID", {
    month: variant,
    year: "numeric",
  });
}

export function getKuotaUntukBulan(
  formasi: Pick<IFormasi, "kuota" | "kuotaDefault" | "kuotaBulanan">,
  monthKey: string,
): number {
  const override = formasi.kuotaBulanan?.find((k) => k.bulan === monthKey);
  if (override !== undefined) return override.kuota;
  return formasi.kuotaDefault ?? formasi.kuota ?? 0;
}

export function getOverlappingMonthKeys(
  mulai?: string,
  selesai?: string,
): string[] {
  const start = parseLocalDate(mulai);
  const end = parseLocalDate(selesai) || start;
  if (!start || !end || end < start) return [];

  const keys: string[] = [];
  const cursor = new Date(start.getFullYear(), start.getMonth(), 1);
  const last = new Date(end.getFullYear(), end.getMonth(), 1);

  while (cursor <= last) {
    keys.push(getMonthKeyFromDate(cursor));
    cursor.setMonth(cursor.getMonth() + 1);
  }
  return keys;
}

export function hitungAktifDiBulan(
  formasi: FormasiQuotaTarget,
  monthStart: Date,
  monthEnd: Date,
): number {
  const mulaiList = formasi.tanggalMulaiMagang || [];
  const selesaiList = formasi.tanggalSelesaiMagang || [];
  const statusList = formasi.statusMagang || [];

  return mulaiList.reduce((acc, mulai, idx) => {
    if (statusList[idx] === "Tidak Magang") return acc;
    const start = parseLocalDate(mulai);
    const end = parseLocalDate(selesaiList[idx]) || start;
    if (!start || !end) return acc;
    const overlap = start <= monthEnd && end >= monthStart;
    return overlap ? acc + 1 : acc;
  }, 0);
}

export function hitungKuotaBulan(
  formasi: FormasiQuotaTarget,
  targetDate: Date = new Date(),
) {
  const monthStart = new Date(
    targetDate.getFullYear(),
    targetDate.getMonth(),
    1,
  );
  const monthEnd = new Date(
    targetDate.getFullYear(),
    targetDate.getMonth() + 1,
    0,
  );
  const monthKey = getMonthKeyFromDate(monthStart);
  const kuotaBulan = getKuotaUntukBulan(formasi, monthKey);
  const aktif = hitungAktifDiBulan(formasi, monthStart, monthEnd);
  const sisa = Math.max(0, kuotaBulan - aktif);

  return {
    monthKey,
    kuotaBulan,
    aktif,
    sisa,
  };
}

export function simulasiKuotaBulanan(
  formasi: FormasiQuotaTarget,
  jumlahBulan = 4,
): SimulasiKuotaBulanItem[] {
  const hasil: SimulasiKuotaBulanItem[] = [];
  const sekarang = new Date();

  for (let i = 0; i < jumlahBulan; i++) {
    const bulanStart = new Date(
      sekarang.getFullYear(),
      sekarang.getMonth() + i,
      1,
    );
    const bulanEnd = new Date(
      sekarang.getFullYear(),
      sekarang.getMonth() + i + 1,
      0,
    );
    const monthKey = getMonthKeyFromDate(bulanStart);
    const kuotaBulan = getKuotaUntukBulan(formasi, monthKey);
    const aktif = hitungAktifDiBulan(formasi, bulanStart, bulanEnd);

    hasil.push({
      bulan: bulanStart.toLocaleDateString("id-ID", {
        month: "long",
        year: "numeric",
      }),
      bulanSingkat: bulanStart.toLocaleDateString("id-ID", {
        month: "short",
        year: "numeric",
      }),
      monthKey,
      kuotaBulan,
      aktif,
      sisaKuota: Math.max(0, kuotaBulan - aktif),
    });
  }

  return hasil;
}

export function cekSlotMagangByBulan(
  formasi: FormasiQuotaTarget,
  mulai: string,
  selesai: string,
  extraPendingInSamePeriod = 0,
) {
  const newStart = parseLocalDate(mulai);
  const newEnd = parseLocalDate(selesai);
  if (!newStart || !newEnd || newEnd < newStart) {
    return {
      penuh: false,
      aktif: 0,
      kuota: formasi.kuotaDefault ?? formasi.kuota ?? 0,
      sisa: formasi.kuotaDefault ?? formasi.kuota ?? 0,
      bulanPenuh: undefined as string | undefined,
    };
  }

  const mulaiList = formasi.tanggalMulaiMagang || [];
  const selesaiList = formasi.tanggalSelesaiMagang || [];
  const statusList = formasi.statusMagang || [];
  const monthKeys = getOverlappingMonthKeys(mulai, selesai);

  let maxAktif = 0;
  let limitingKuota = formasi.kuotaDefault ?? formasi.kuota ?? 0;
  let minSisa = Number.POSITIVE_INFINITY;
  let bulanPenuh: string | undefined;

  for (const monthKey of monthKeys) {
    const [y, m] = monthKey.split("-").map(Number);
    const mStart = new Date(y, m - 1, 1);
    const mEnd = new Date(y, m, 0);
    const kuotaBulan = getKuotaUntukBulan(formasi, monthKey);

    let aktifBulanIni = 0;
    mulaiList.forEach((rawM, idx) => {
      if (statusList[idx] === "Tidak Magang") return;
      const start = parseLocalDate(rawM);
      const end = parseLocalDate(selesaiList[idx]) || start;
      if (!start || !end) return;

      const overlapApplicant = newStart <= end && newEnd >= start;
      const overlapMonth = start <= mEnd && end >= mStart;
      if (overlapApplicant && overlapMonth) {
        aktifBulanIni += 1;
      }
    });

    const sisaBulanIni = Math.max(0, kuotaBulan - aktifBulanIni);

    if (
      sisaBulanIni < minSisa ||
      (sisaBulanIni === minSisa && aktifBulanIni > maxAktif)
    ) {
      minSisa = sisaBulanIni;
      limitingKuota = kuotaBulan;
      maxAktif = aktifBulanIni;
    }

    if (aktifBulanIni + extraPendingInSamePeriod >= kuotaBulan && !bulanPenuh) {
      bulanPenuh = formatMonthKeyLabel(monthKey, "long");
    }
  }

  const resolvedSisa = Number.isFinite(minSisa) ? minSisa : limitingKuota;

  return {
    aktif: maxAktif,
    kuota: limitingKuota,
    sisa: resolvedSisa,
    penuh: Boolean(bulanPenuh),
    bulanPenuh,
  };
}

export function validasiApprovalFormasi(
  pesertaList: Array<{
    posisi?: string;
    subPosisi?: string;
    tanggalMulaiMagang?: string;
    tanggalSelesaiMagang?: string;
  }>,
  formasiList: IFormasi[],
): string | null {
  const normalize = (val?: string) => (val || "").trim().toLowerCase();

  // Hitung kebutuhan peserta per formasi & per sub-bagian per bulan
  const neededByFormasiMonth = new Map<string, Map<string, number>>();
  const neededBySubMonth = new Map<string, Map<string, number>>();
  const neededFallbackCount = new Map<string, number>();

  for (const p of pesertaList) {
    const posisiKey = (p.posisi || "").trim();
    if (!posisiKey) continue;

    const formasi = formasiList.find(
      (f) =>
        normalize(f.title) === normalize(posisiKey) ||
        normalize(f.kode) === normalize(posisiKey),
    );
    if (!formasi) continue;

    const monthKeys = getOverlappingMonthKeys(
      p.tanggalMulaiMagang,
      p.tanggalSelesaiMagang,
    );

    if (monthKeys.length === 0) {
      neededFallbackCount.set(
        formasi._id,
        (neededFallbackCount.get(formasi._id) || 0) + 1,
      );
      continue;
    }

    if (!neededByFormasiMonth.has(formasi._id)) {
      neededByFormasiMonth.set(formasi._id, new Map());
    }
    const monthMap = neededByFormasiMonth.get(formasi._id)!;
    for (const mk of monthKeys) {
      monthMap.set(mk, (monthMap.get(mk) || 0) + 1);
    }

    const subKeyRaw = normalize(p.subPosisi);
    if (subKeyRaw && Array.isArray(formasi.subBagian)) {
      const matchedSub = formasi.subBagian.find(
        (s) =>
          normalize(s.title) === subKeyRaw || normalize(s.kode) === subKeyRaw,
      );
      if (matchedSub) {
        const subMapKey = `${formasi._id}::${matchedSub.kode}`;
        if (!neededBySubMonth.has(subMapKey)) {
          neededBySubMonth.set(subMapKey, new Map());
        }
        const subMonthMap = neededBySubMonth.get(subMapKey)!;
        for (const mk of monthKeys) {
          subMonthMap.set(mk, (subMonthMap.get(mk) || 0) + 1);
        }
      }
    }
  }

  for (const [subMapKey, monthMap] of neededBySubMonth.entries()) {
    const [formasiId, subKode] = subMapKey.split("::");
    const formasi = formasiList.find((f) => f._id === formasiId);
    const sub = formasi?.subBagian?.find((s) => s.kode === subKode);
    if (!formasi || !sub) continue;

    for (const [monthKey, neededCount] of monthMap.entries()) {
      const [y, m] = monthKey.split("-").map(Number);
      const mStart = new Date(y, m - 1, 1);
      const mEnd = new Date(y, m, 0);
      const kuotaBulan = getKuotaUntukBulan(sub, monthKey);
      const terisiBulan = hitungAktifDiBulan(sub, mStart, mEnd);
      const sisaBulan = Math.max(0, kuotaBulan - terisiBulan);

      if (sisaBulan < neededCount) {
        return `Kuota bagian "${sub.title}" (${formasi.title}) pada bulan ${formatMonthKeyLabel(monthKey, "long")} tidak mencukupi (tersisa ${sisaBulan} dari ${kuotaBulan}, dibutuhkan ${neededCount}).`;
      }
    }
  }

  for (const [formasiId, monthMap] of neededByFormasiMonth.entries()) {
    const formasi = formasiList.find((f) => f._id === formasiId);
    if (!formasi) continue;

    for (const [monthKey, neededCount] of monthMap.entries()) {
      const [y, m] = monthKey.split("-").map(Number);
      const mStart = new Date(y, m - 1, 1);
      const mEnd = new Date(y, m, 0);
      const kuotaBulan = getKuotaUntukBulan(formasi, monthKey);
      const terisiBulan = hitungAktifDiBulan(formasi, mStart, mEnd);
      const sisaBulan = Math.max(0, kuotaBulan - terisiBulan);

      if (sisaBulan < neededCount) {
        return `Kuota formasi "${formasi.title}" pada bulan ${formatMonthKeyLabel(monthKey, "long")} tidak mencukupi (tersisa ${sisaBulan} dari ${kuotaBulan}, dibutuhkan ${neededCount}).`;
      }
    }
  }

  for (const [formasiId, neededCount] of neededFallbackCount.entries()) {
    const formasi = formasiList.find((f) => f._id === formasiId);
    if (formasi && formasi.sisaKuota < neededCount) {
      return `Kuota formasi "${formasi.title}" tidak mencukupi (tersisa ${formasi.sisaKuota}, dibutuhkan ${neededCount}).`;
    }
  }

  return null;
}

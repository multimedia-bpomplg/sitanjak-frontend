import { isPkpaPeserta } from "@/lib/pesertaKategori";
import type { PesertaPdfItem } from "@/lib/pesertaPdf";
import { formatPosisiLabel } from "@/services/formasiService";
import type { CellObject, CellStyle, WorkSheet } from "xlsx-js-style";

export type ExportPesertaExcelOptions = {
  roleLabel?: string;
  filterSummary?: string;
  fileName?: string;
};

type MatrixGroup = {
  key: string;
  jurusanAsal: string;
  tanggalPelaksanaan: string;
  kegiatan: string;
  evaluasi: string;
  peserta: PesertaPdfItem[];
};

const BORDER_COLOR = { rgb: "475569" };
const HEADER_BORDER_COLOR = { rgb: "334155" };
const KOP_BORDER_COLOR = { rgb: "0F172A" };

const TABLE_CELL_BORDER: CellStyle["border"] = {
  top: { style: "thin", color: BORDER_COLOR },
  bottom: { style: "thin", color: BORDER_COLOR },
  left: { style: "thin", color: BORDER_COLOR },
  right: { style: "thin", color: BORDER_COLOR },
};

const HEADER_CELL_BORDER: CellStyle["border"] = {
  top: { style: "medium", color: HEADER_BORDER_COLOR },
  bottom: { style: "medium", color: HEADER_BORDER_COLOR },
  left: { style: "thin", color: HEADER_BORDER_COLOR },
  right: { style: "thin", color: HEADER_BORDER_COLOR },
};

function formatIndoDate(dateStr?: string): string {
  if (!dateStr || dateStr === "-") return "-";
  const trimmed = dateStr.trim();
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  const d = isoMatch
    ? new Date(
        Number(isoMatch[1]),
        Number(isoMatch[2]) - 1,
        Number(isoMatch[3]),
      )
    : new Date(trimmed);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function formatTanggalPelaksanaan(start?: string, end?: string): string {
  const s = formatIndoDate(start);
  const e = formatIndoDate(end);
  if (s === "-" && e === "-") return "-";
  if (s === "-") return e;
  if (e === "-") return s;
  return `${s} - ${e}`;
}

function formatPrintDateTimeWib(): string {
  return new Date().toLocaleString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  });
}

function isSiswaSmaSmk(p: PesertaPdfItem): boolean {
  const jenis = p.asal?.jenis?.trim().toUpperCase() || "";
  return jenis === "SMK" || jenis === "SMA" || jenis === "SMA/SMK";
}

function formatNamaWithAcademicId(p: PesertaPdfItem): string {
  const nama = (p.nama || "-").trim();
  const nim = p.nim?.trim();
  const nisn = p.nisn?.trim();
  if (isSiswaSmaSmk(p)) {
    if (nisn) return `${nama} (NISN ${nisn})`;
    if (nim) return `${nama} (NIM ${nim})`;
    return nama;
  }
  if (nim) return `${nama} (NIM ${nim})`;
  if (nisn) return `${nama} (NISN ${nisn})`;
  return nama;
}

function formatJurusanDanAsal(p: PesertaPdfItem): string {
  const jurusan = p.jurusan?.trim() || "";
  const asalNama = p.asal?.nama?.trim() || "";
  if (jurusan && asalNama) return `${jurusan}\n${asalNama}`;
  return jurusan || asalNama || "-";
}

function resolveKegiatanLabel(p: PesertaPdfItem): string {
  if (isPkpaPeserta(p)) return "PKPA";
  if (isSiswaSmaSmk(p)) return "PKL";
  return "Magang";
}

function resolveEvaluasiLabel(p: PesertaPdfItem): string {
  const raw = (p.statusMagang || "").trim().toLowerCase();
  if (raw === "belum waktu magang" || raw === "menunggu") {
    return "Belum Berlangsung";
  }
  if (raw === "sedang magang") {
    return "Sedang Berlangsung";
  }
  if (raw === "selesai" || raw === "selesai magang") {
    return "Selesai";
  }
  if (raw === "tidak magang") {
    return "Tidak Magang";
  }
  return p.statusMagang?.trim() || "-";
}

function groupPesertaForMatrix(list: PesertaPdfItem[]): MatrixGroup[] {
  const map = new Map<string, MatrixGroup>();

  for (const p of list) {
    const jurusanAsal = formatJurusanDanAsal(p);
    const tanggalPelaksanaan = formatTanggalPelaksanaan(
      p.tanggalMulaiMagang,
      p.tanggalSelesaiMagang,
    );
    const kegiatan = resolveKegiatanLabel(p);
    const evaluasi = resolveEvaluasiLabel(p);
    const batchKey = p.pendaftaranId
      ? `batch:${p.pendaftaranId}`
      : `nobatch:${jurusanAsal}:${tanggalPelaksanaan}`;
    const key = [
      batchKey,
      jurusanAsal,
      tanggalPelaksanaan,
      kegiatan,
      evaluasi,
    ].join("||");

    const existing = map.get(key);
    if (existing) {
      existing.peserta.push(p);
    } else {
      map.set(key, {
        key,
        jurusanAsal,
        tanggalPelaksanaan,
        kegiatan,
        evaluasi,
        peserta: [p],
      });
    }
  }

  return Array.from(map.values());
}

function estimateWrappedLines(text: string, colWidth: number): number {
  if (!text) return 1;
  const paragraphs = text.split("\n");
  let total = 0;
  const safeWidth = Math.max(8, colWidth - 3);
  for (const p of paragraphs) {
    total += Math.max(1, Math.ceil(p.length / safeWidth));
  }
  return total;
}

export async function downloadPesertaExcelMatrix(
  pesertaList: PesertaPdfItem[],
  options: ExportPesertaExcelOptions = {},
): Promise<void> {
  if (pesertaList.length === 0) {
    throw new Error("Tidak ada data peserta untuk diekspor");
  }

  const xlsxModule = await import("xlsx-js-style");
  const XLSX = (xlsxModule.default || xlsxModule) as typeof xlsxModule;

  const ws: WorkSheet = {};
  const merges: NonNullable<WorkSheet["!merges"]> = [];
  const rowHeights: NonNullable<WorkSheet["!rows"]> = [];

  const colWidths = [
    { wch: 6 }, // A: No.
    { wch: 42 }, // B: Nama Siswa / Mahasiswa
    { wch: 32 }, // C: Formasi
    { wch: 28 }, // D: Mentor
    { wch: 36 }, // E: Jurusan dan Asal Sekolah / Universitas
    { wch: 28 }, // F: Tanggal Pelaksanaan
    { wch: 22 }, // G: Judul Penelitian / Kegiatan
    { wch: 22 }, // H: Evaluasi
  ];

  const totalCols = 8;
  const maxColIdx = totalCols - 1;

  const setCell = (
    rowIdx: number,
    colIdx: number,
    value: string | number,
    style: CellStyle,
    type: "s" | "n" = "s",
  ) => {
    const addr = XLSX.utils.encode_cell({ r: rowIdx, c: colIdx });
    const cell: CellObject = {
      v: value,
      t: type,
      s: style,
    };
    ws[addr] = cell;
  };

  const setMergedBannerRow = (
    rowIdx: number,
    text: string,
    style: CellStyle,
    heightPt: number,
  ) => {
    for (let c = 0; c < totalCols; c++) {
      setCell(rowIdx, c, c === 0 ? text : "", style, "s");
    }
    merges.push({
      s: { r: rowIdx, c: 0 },
      e: { r: rowIdx, c: maxColIdx },
    });
    rowHeights[rowIdx] = { hpt: heightPt };
  };

  let rowIdx = 0;

  /* ================= KOP SURAT (TERPUSAT) ================= */
  setMergedBannerRow(
    rowIdx++,
    "BALAI BESAR PENGAWAS OBAT DAN MAKANAN DI PALEMBANG",
    {
      font: { name: "Calibri", sz: 13, bold: true, color: { rgb: "0F172A" } },
      alignment: { horizontal: "center", vertical: "center", wrapText: true },
    },
    24,
  );

  setMergedBannerRow(
    rowIdx++,
    "Jl. Pangeran Ratu, 5 Ulu, Kec. Seberang Ulu I, Kota Palembang, Sumatera Selatan 30254",
    {
      font: { name: "Calibri", sz: 9.5, color: { rgb: "475569" } },
      alignment: { horizontal: "center", vertical: "center", wrapText: true },
    },
    18,
  );

  setMergedBannerRow(
    rowIdx++,
    "Sistem Informasi Tahapan dan Jangkauan Magang Akademik (SITANJAK)",
    {
      font: {
        name: "Calibri",
        sz: 9.5,
        italic: true,
        color: { rgb: "0284C7" },
      },
      alignment: { horizontal: "center", vertical: "center", wrapText: true },
      border: {
        bottom: { style: "medium", color: KOP_BORDER_COLOR },
      },
    },
    20,
  );

  // Spacer setelah kop
  rowHeights[rowIdx++] = { hpt: 10 };

  /* ================= JUDUL MATRIK (TERPUSAT) ================= */
  setMergedBannerRow(
    rowIdx++,
    "Matrik Monitoring dan Evaluasi Pelaksanaan PKL/Magang dan Penelitian",
    {
      font: { name: "Calibri", sz: 12, bold: true, color: { rgb: "0F172A" } },
      alignment: { horizontal: "center", vertical: "center", wrapText: true },
    },
    22,
  );

  setMergedBannerRow(
    rowIdx++,
    "Balai Besar POM di Palembang",
    {
      font: { name: "Calibri", sz: 11, bold: true, color: { rgb: "1E293B" } },
      alignment: { horizontal: "center", vertical: "center", wrapText: true },
    },
    19,
  );

  const metaParts = [`Dicetak: ${formatPrintDateTimeWib()} WIB`];
  if (options.roleLabel) metaParts.push(`Oleh: ${options.roleLabel}`);
  if (options.filterSummary) metaParts.push(`Filter: ${options.filterSummary}`);

  setMergedBannerRow(
    rowIdx++,
    metaParts.join("   |   "),
    {
      font: {
        name: "Calibri",
        sz: 9,
        italic: true,
        color: { rgb: "64748B" },
      },
      alignment: { horizontal: "center", vertical: "center", wrapText: true },
    },
    18,
  );

  // Spacer sebelum tabel
  rowHeights[rowIdx++] = { hpt: 10 };

  /* ================= HEADER TABEL ================= */
  const headers = [
    "No.",
    "Nama Siswa / Mahasiswa",
    "Formasi",
    "Mentor",
    "Jurusan dan Asal Sekolah / Universitas",
    "Tanggal Pelaksanaan",
    "Judul Penelitian / Kegiatan",
    "Evaluasi",
  ];

  const headerStyle: CellStyle = {
    font: { name: "Calibri", sz: 10.5, bold: true, color: { rgb: "0F172A" } },
    fill: { patternType: "solid", fgColor: { rgb: "E2E8F0" } },
    alignment: { horizontal: "center", vertical: "center", wrapText: true },
    border: HEADER_CELL_BORDER,
  };

  headers.forEach((h, cIdx) => {
    setCell(rowIdx, cIdx, h, headerStyle, "s");
  });
  rowHeights[rowIdx] = { hpt: 30 };
  rowIdx++;

  /* ================= BAGIAN DATA (MAHASISWA & SISWA SMA/SMK) ================= */
  const mahasiswaList = pesertaList.filter((p) => !isSiswaSmaSmk(p));
  const siswaList = pesertaList.filter((p) => isSiswaSmaSmk(p));

  const sections: Array<{ title: string; items: PesertaPdfItem[] }> = [];
  if (mahasiswaList.length > 0) {
    sections.push({
      title: "PKL/Magang Mahasiswa",
      items: mahasiswaList,
    });
  }
  if (siswaList.length > 0) {
    sections.push({
      title: "PKL/Magang Siswa SMA/SMK",
      items: siswaList,
    });
  }

  const sectionStyle: CellStyle = {
    font: { name: "Calibri", sz: 10.5, bold: true, color: { rgb: "0F172A" } },
    fill: { patternType: "solid", fgColor: { rgb: "F1F5F9" } },
    alignment: { horizontal: "left", vertical: "center", wrapText: true },
    border: TABLE_CELL_BORDER,
  };

  const centerCellStyle: CellStyle = {
    font: { name: "Calibri", sz: 10, color: { rgb: "0F172A" } },
    fill: { patternType: "solid", fgColor: { rgb: "FFFFFF" } },
    alignment: { horizontal: "center", vertical: "center", wrapText: true },
    border: TABLE_CELL_BORDER,
  };

  const nameCellStyle: CellStyle = {
    font: { name: "Calibri", sz: 10, color: { rgb: "0F172A" } },
    fill: { patternType: "solid", fgColor: { rgb: "FFFFFF" } },
    alignment: { horizontal: "left", vertical: "center", wrapText: true },
    border: TABLE_CELL_BORDER,
  };

  sections.forEach((section, secIndex) => {
    const letter = String.fromCharCode(65 + secIndex);
    setMergedBannerRow(
      rowIdx++,
      `${letter}. ${section.title}`,
      sectionStyle,
      22,
    );

    const groups = groupPesertaForMatrix(section.items);

    groups.forEach((group, groupIndex) => {
      const startRow = rowIdx;
      const endRow = rowIdx + group.peserta.length - 1;
      const groupNumber = groupIndex + 1;

      const mergedColsLines = Math.max(
        estimateWrappedLines(group.jurusanAsal, colWidths[4].wch),
        estimateWrappedLines(group.tanggalPelaksanaan, colWidths[5].wch),
        estimateWrappedLines(group.kegiatan, colWidths[6].wch),
        estimateWrappedLines(group.evaluasi, colWidths[7].wch),
      );
      const minPerRowFromMerge = Math.ceil(
        (mergedColsLines * 15 + 8) / group.peserta.length,
      );

      group.peserta.forEach((p, memberIdx) => {
        const isFirst = memberIdx === 0;
        const namaText = formatNamaWithAcademicId(p);
        const formasiText = formatPosisiLabel(p.posisi, p.subPosisi) || "-";
        const mentorText = p.mentor?.name?.trim() || "-";

        setCell(
          rowIdx,
          0,
          isFirst ? groupNumber : "",
          centerCellStyle,
          isFirst ? "n" : "s",
        );
        setCell(rowIdx, 1, namaText, nameCellStyle, "s");
        setCell(rowIdx, 2, formasiText, centerCellStyle, "s");
        setCell(rowIdx, 3, mentorText, centerCellStyle, "s");
        setCell(
          rowIdx,
          4,
          isFirst ? group.jurusanAsal : "",
          centerCellStyle,
          "s",
        );
        setCell(
          rowIdx,
          5,
          isFirst ? group.tanggalPelaksanaan : "",
          centerCellStyle,
          "s",
        );
        setCell(rowIdx, 6, isFirst ? group.kegiatan : "", centerCellStyle, "s");
        setCell(rowIdx, 7, isFirst ? group.evaluasi : "", centerCellStyle, "s");

        const nameLines = estimateWrappedLines(namaText, colWidths[1].wch);
        const formasiLines = estimateWrappedLines(
          formasiText,
          colWidths[2].wch,
        );
        const mentorLines = estimateWrappedLines(
          mentorText,
          colWidths[3].wch,
        );
        rowHeights[rowIdx] = {
          hpt: Math.max(
            20,
            nameLines * 15 + 6,
            formasiLines * 15 + 6,
            mentorLines * 15 + 6,
            minPerRowFromMerge,
          ),
        };
        rowIdx++;
      });

      if (endRow > startRow) {
        [0, 4, 5, 6, 7].forEach((c) => {
          merges.push({
            s: { r: startRow, c },
            e: { r: endRow, c },
          });
        });
      }
    });
  });

  ws["!ref"] = XLSX.utils.encode_range({
    s: { r: 0, c: 0 },
    e: { r: Math.max(0, rowIdx - 1), c: maxColIdx },
  });
  ws["!merges"] = merges;
  ws["!cols"] = colWidths;
  ws["!rows"] = rowHeights;
  ws["!views"] = [{ showGridLines: true }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Matrik Monitoring");

  const safeDate = new Date().toISOString().slice(0, 10);
  const fileName =
    options.fileName || `Matrik-Monitoring-Peserta-Magang-${safeDate}.xlsx`;
  XLSX.writeFile(wb, fileName);
}

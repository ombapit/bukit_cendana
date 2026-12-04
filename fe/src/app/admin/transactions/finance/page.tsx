"use client";

import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import { financeService } from "@/lib/services";
import { exportXLS } from "@/lib/export";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { Button } from "@/components/ui/button";
import { SkeletonTable } from "@/components/ui/skeleton";
import { Modal } from "@/components/ui/modal";
import { Table } from "@/components/ui/table";
import type { Finance, FinanceSummary } from "@/types";
import {
  Plus, Pencil, Trash2, Search, Loader2,
  ChevronLeft, ChevronRight, TrendingUp, TrendingDown, Wallet, FileDown,
} from "lucide-react";

const KATEGORI_LIST = ["IPL", "Lapak", "Kasbon", "Rutin", "Lainnya"];

const inputClass = "w-full px-3 py-2 text-sm border border-white/30 dark:border-white/10 rounded-lg bg-white/50 dark:bg-white/5 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500";
const fileInputClass = "w-full text-sm text-gray-700 dark:text-gray-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-sm file:bg-red-700/10 file:text-red-700 dark:file:text-red-400 dark:file:bg-red-700/20 hover:file:bg-red-700/20 cursor-pointer";

function getImageURL(gambar: string): string {
  if (!gambar) return "";
  const base = (process.env.NEXT_PUBLIC_API_URL ?? "").replace("/api/v1", "");
  return `${base}${gambar}`;
}

function formatRp(value: number): string {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 }).format(value);
}

function formatTanggal(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
  } catch { return "-"; }
}

function metodePembayaranLabel(metode: NonNullable<Finance["metode_pembayaran"]>): string {
  const labels = {
    cash: "Cash",
    transfer: "Transfer",
    qris: "QRIS",
    lainnya: "Lainnya",
  };
  return labels[metode];
}

function isoToDateInput(iso: string): string {
  try { return new Date(iso).toISOString().split("T")[0]; } catch { return todayStr(); }
}

function todayStr(): string {
  return new Date().toISOString().split("T")[0];
}

function firstOfMonthStr(): string {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().split("T")[0];
}

function currentMonthStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

async function imageAsDataUrl(path: string): Promise<string> {
  try {
    const blob = await fetch(path).then((response) => response.blob());
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result || ""));
      reader.readAsDataURL(blob);
    });
  } catch {
    return "";
  }
}

function formatDateOnly(year: number, monthNum: number, day: number): string {
  return `${year}-${String(monthNum).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function monthToRange(month: string): { dateFrom: string; dateTo: string; label: string } {
  const [year, monthNum] = month.split("-").map(Number);
  const end = new Date(year, monthNum, 0);
  const label = new Date(year, monthNum - 1, 1).toLocaleDateString("id-ID", { month: "long", year: "numeric" });
  return {
    // Jangan pakai toISOString() di sini: timezone browser bisa menggeser tanggal
    // (contoh WIB: 1 Juli menjadi 30 Juni UTC), sehingga saldo/penerimaan ikut salah.
    dateFrom: formatDateOnly(year, monthNum, 1),
    dateTo: formatDateOnly(year, monthNum, end.getDate()),
    label,
  };
}

function splitLines(text = ""): string[] {
  return text
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function isRoutineExpense(r: Finance): boolean {
  const text = `${r.nama_transaksi} ${r.deskripsi} ${r.kategori}`.toLowerCase();
  return [
    "gaji", "bpjs", "sampah", "satpam", "security", "kebersihan",
    "listrik", "pln", "pdam", "posyandu", "dkm", "nasrani", "insentif", "fee ipl",
  ].some((key) => text.includes(key));
}

async function getAllFinanceForRange(search: string, dateFrom: string, dateTo: string, metodePembayaran = "", kategori = ""): Promise<Finance[]> {
  const limit = 100;
  let page = 1;
  const all: Finance[] = [];
  while (true) {
    const res = await financeService.getAll(page, limit, search, dateFrom, dateTo, metodePembayaran, kategori);
    const rows = res.data?.data || [];
    all.push(...rows);
    const totalPages = res.data?.meta?.total_pages || 1;
    if (page >= totalPages || rows.length === 0) break;
    page += 1;
  }
  return all;
}

const emptyForm = {
  nama_transaksi: "", deskripsi: "", kategori: "", debit: "", kredit: "", timestamp: todayStr(),
};

export default function FinancePage() {
  const [records, setRecords] = useState<Finance[]>([]);
  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [dateFrom, setDateFrom] = useState(firstOfMonthStr);
  const [dateTo, setDateTo] = useState(todayStr);
  const [filterMetodePembayaran, setFilterMetodePembayaran] = useState("");
  const [filterKategori, setFilterKategori] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const limit = 20;

  const [successMsg, setSuccessMsg] = useState("");

  // Create
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState(emptyForm);
  const [createGambar, setCreateGambar] = useState<File | null>(null);
  const [createError, setCreateError] = useState("");
  const [creating, setCreating] = useState(false);
  const createFileRef = useRef<HTMLInputElement>(null);

  // Edit
  const [editOpen, setEditOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<Finance | null>(null);
  const [editForm, setEditForm] = useState(emptyForm);
  const [editGambar, setEditGambar] = useState<File | null>(null);
  const [editError, setEditError] = useState("");
  const [editing, setEditing] = useState(false);
  const editFileRef = useRef<HTMLInputElement>(null);

  // Delete
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletingRecord, setDeletingRecord] = useState<Finance | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [exporting, setExporting] = useState(false);
  const [pdfMonth, setPdfMonth] = useState(currentMonthStr);
  const [downloadingPDF, setDownloadingPDF] = useState(false);

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(""), 3000);
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const all = await getAllFinanceForRange(debouncedSearch, dateFrom, dateTo, filterMetodePembayaran, filterKategori);
      const suffix = dateFrom && dateTo ? `_${dateFrom}_sd_${dateTo}` : "";
      const rows = all.map((r, i) => ({
        "No": i + 1,
        "Tanggal": formatTanggal(r.timestamp),
        "Nama Transaksi": r.nama_transaksi,
        "Deskripsi": r.deskripsi || "-",
        "Kategori": r.kategori || "-",
        "Pemasukan (Rp)": r.kredit || 0,
        "Pengeluaran (Rp)": r.debit || 0,
        "Sumber": r.referensi_tipe || "-",
        "Metode Pembayaran": r.metode_pembayaran ? metodePembayaranLabel(r.metode_pembayaran) : "-",
      }));
      exportXLS(`Laporan_Keuangan_Bukit_Cendana${suffix}`, "Keuangan", rows);
    } catch { /* ignore */ }
    setExporting(false);
  };

  const handleDownloadPDF = async () => {
    if (!pdfMonth) return;
    setDownloadingPDF(true);
    try {
      const range = monthToRange(pdfMonth);
      const [year, monthNum] = pdfMonth.split("-").map(Number);
      const prevDate = new Date(year, monthNum - 1, 0);
      const prevDateStr = formatDateOnly(prevDate.getFullYear(), prevDate.getMonth() + 1, prevDate.getDate());

      const [beforeMonth, monthRows] = await Promise.all([
        getAllFinanceForRange("", "", prevDateStr),
        getAllFinanceForRange("", range.dateFrom, range.dateTo),
      ]);

      const pemasukan = monthRows.filter((r) => r.kredit > 0);
      const pengeluaran = monthRows.filter((r) => r.debit > 0);
      const saldoAwal = beforeMonth.reduce((sum, r) => sum + (r.kredit || 0) - (r.debit || 0), 0);
      const totalPemasukan = pemasukan.reduce((sum, r) => sum + (r.kredit || 0), 0);
      const incomeCategory = (r: Finance): "ipl" | "lapak" | "kasbon" | "lainnya" => {
        const category = (r.kategori || "").trim().toLowerCase();
        if (category === "ipl" || category === "lapak" || category === "kasbon" || category === "lainnya") return category;
        const text = `${r.nama_transaksi} ${r.deskripsi} ${r.referensi_tipe}`.toLowerCase();
        if (text.includes("kasbon")) return "kasbon";
        if (text.includes("lapak")) return "lapak";
        if (text.includes("ipl") || text.includes("iuran")) return "ipl";
        return "lainnya";
      };
      const totalPemasukanDanaIPL = pemasukan.filter((r) => incomeCategory(r) !== "lapak").reduce((sum, r) => sum + (r.kredit || 0), 0);
      const totalPemasukanLapak = pemasukan.filter((r) => incomeCategory(r) === "lapak").reduce((sum, r) => sum + (r.kredit || 0), 0);

      type ExpenseSection = "routine" | "nonroutine" | "lapak" | "kasbon";
      type ExpenseRow = { date: string; timestamp: string; label: string; amount: number; section: ExpenseSection };
      type IncomeRow = { date: string; label: string; amount: number; category: string };
      const expenseRows: ExpenseRow[] = [];
      const parseAmount = (line: string): number | null => {
        const match = line.match(/(?:^|[\s:=])(?:Rp\s*)?(\d{1,3}(?:[.,]\d{3})+|\d+)\s*$/i);
        if (!match) return null;
        const raw = match[1].replace(/[.,]/g, "");
        const amount = Number(raw);
        return Number.isFinite(amount) && amount > 0 ? amount : null;
      };
      const normalizeExpense = (text: string, kategori = ""): { label: string; section: ExpenseSection } => {
        const category = kategori.trim().toLowerCase();
        if (category === "kasbon") return { label: "Kasbon", section: "kasbon" };
        if (category === "rutin") return { label: "Pengeluaran Rutin", section: "routine" };
        if (category === "ipl") return { label: "Pengeluaran IPL", section: "nonroutine" };
        if (category === "lapak") return { label: "Pengeluaran Lapak", section: "lapak" };
        if (category === "lainnya") return { label: "Pengeluaran Lainnya", section: "nonroutine" };
        const lower = text.toLowerCase();
        if (lower.includes("kasbon")) return { label: "Kasbon", section: "kasbon" };
        if (lower.includes("lapak")) return { label: "Pengeluaran Lapak", section: "lapak" };
        if (lower.includes("bangunan") || lower.includes("pernak") || lower.includes("cat") || lower.includes("amplas")) return { label: "Material / Perawatan Lingkungan", section: "nonroutine" };
        if (lower.includes("pln") || lower.includes("listrik")) return { label: "Listrik Pos Satpam", section: "routine" };
        if (lower.includes("pdam")) return { label: "PDAM Balai Warga", section: "routine" };
        if (lower.includes("fee ipl")) return { label: "Fee IPL", section: "routine" };
        if (lower.includes("insentif") || lower.includes("intensif")) return { label: "Insentif Penarikan IPL", section: "routine" };
        if (lower.includes("satpam") || lower.includes("security")) return { label: "Gaji Petugas Keamanan / Satpam", section: "routine" };
        if (lower.includes("gaji kebersihan") || lower.includes("bpjs")) return { label: "Gaji Kebersihan + BPJS", section: "routine" };
        if (lower.includes("sampah")) return { label: "Bayar Sampah", section: "routine" };
        if (lower.includes("nasrani")) return { label: "Dana Nasrani", section: "routine" };
        if (lower.includes("posyandu")) return { label: "Posyandu", section: "routine" };
        if (lower.includes("dkm")) return { label: "Dana DKM", section: "routine" };
        if (lower.includes("galon") || lower.includes("air")) return { label: "Air Galon Pos / Balai Warga", section: "nonroutine" };
        if (lower.includes("sakit") || lower.includes("besuk") || lower.includes("jenguk")) return { label: "Jenguk / Besuk Warga Sakit", section: "nonroutine" };
        if (lower.includes("rapat")) return { label: "Konsumsi Rapat", section: "nonroutine" };
        if (lower.includes("atk") || lower.includes("hvs") || lower.includes("amplop") || lower.includes("kwitansi") || lower.includes("buku kas") || lower.includes("laminating")) return { label: "ATK / Administrasi", section: "nonroutine" };
        if (lower.includes("bensin")) return { label: "Bensin Operasional", section: "nonroutine" };
        if (lower.includes("lampu")) return { label: "Lampu / Perlengkapan Listrik", section: "nonroutine" };
        if (lower.includes("sapu")) return { label: "Beli Sapu", section: "nonroutine" };
        if (lower.includes("germor")) return { label: "Germor", section: "nonroutine" };
        return { label: text.split(":")[0].trim() || "Lain-lain", section: isRoutineExpense({ ...({} as Finance), nama_transaksi: text, deskripsi: "", kategori: "" }) ? "routine" : "nonroutine" };
      };
      const cleanExpenseLine = (line: string): string => line
        .replace(/\s*(?:rp\s*)?\d{1,3}(?:[.,]\d{3})+\s*$/i, "")
        .replace(/\s*(?:rp\s*)?\d+\s*$/i, "")
        .replace(/[\s:=-]+$/, "")
        .trim() || line.trim();
      const cleanExpenseName = (name: string): string => name.replace(/dana hak nasrani/gi, "Dana Nasrani").trim();
      const normalizeIncome = (r: Finance): string => ({
        ipl: "Penerimaan IPL",
        lapak: "Penerimaan Lapak",
        kasbon: "Penerimaan Kasbon",
        lainnya: "Penerimaan Lainnya",
      })[incomeCategory(r)];
      const incomeMap = new Map<string, number>();
      pemasukan.forEach((r) => {
        const category = normalizeIncome(r);
        incomeMap.set(category, (incomeMap.get(category) || 0) + (r.kredit || 0));
      });
      const incomeRows: IncomeRow[] = Array.from(incomeMap.entries())
        .map(([category, amount]) => ({ date: "", label: category, amount, category }))
        .filter((r) => r.amount > 0)
        .sort((a, b) => a.category.localeCompare(b.category));
      pengeluaran.forEach((r) => {
        const lines = splitLines(r.deskripsi);
        const info = normalizeExpense(r.nama_transaksi, r.kategori);
        const parsedLines = lines.map((line) => ({ line, amount: parseAmount(line) })).filter((item): item is { line: string; amount: number } => item.amount !== null);
        const parsedTotal = parsedLines.reduce((sum, item) => sum + item.amount, 0);
        if (info.section === "routine") {
          expenseRows.push({ date: "", timestamp: r.timestamp, label: cleanExpenseName(r.nama_transaksi) || "Pengeluaran Rutin", amount: r.debit || 0, section: "routine" });
        } else if (parsedLines.length && parsedTotal === r.debit) {
          parsedLines.forEach(({ line, amount }) => {
            expenseRows.push({ date: formatTanggal(r.timestamp), timestamp: r.timestamp, label: cleanExpenseLine(line), amount, section: info.section });
          });
        } else {
          const detail = r.deskripsi?.trim();
          const label = detail ? `${cleanExpenseName(r.nama_transaksi)} - ${detail}` : cleanExpenseName(r.nama_transaksi);
          expenseRows.push({ date: formatTanggal(r.timestamp), timestamp: r.timestamp, label, amount: r.debit || 0, section: info.section });
        }
      });
      const routineMap = new Map<string, ExpenseRow>();
      expenseRows.filter((r) => r.section === "routine").forEach((row) => {
        const existing = routineMap.get(row.label);
        routineMap.set(row.label, existing ? { ...existing, amount: existing.amount + row.amount } : { ...row, date: "" });
      });
      const routineRows = Array.from(routineMap.values()).sort((a, b) => a.label.localeCompare(b.label));
      const byDate = (a: ExpenseRow, b: ExpenseRow) => a.timestamp.localeCompare(b.timestamp);
      const nonRoutineRows = expenseRows.filter((r) => r.section === "nonroutine").sort(byDate);
      const lapakRows = expenseRows.filter((r) => r.section === "lapak").sort(byDate);
      const kasbonRows = expenseRows.filter((r) => r.section === "kasbon").sort(byDate);
      const totalRutin = routineRows.reduce((sum, r) => sum + r.amount, 0);
      const totalTidakRutin = nonRoutineRows.reduce((sum, r) => sum + r.amount, 0);
      const totalPengeluaranLapak = lapakRows.reduce((sum, r) => sum + r.amount, 0);
      const totalKasbon = kasbonRows.reduce((sum, r) => sum + r.amount, 0);
      const totalPengeluaran = totalRutin + totalTidakRutin + totalPengeluaranLapak + totalKasbon;
      const saldoAwalPerSumber = beforeMonth.reduce((saldo, r) => {
        if (incomeCategory(r) === "lapak") saldo.lapak += r.kredit || 0;
        else saldo.ipl += r.kredit || 0;
        if (r.debit > 0) {
          if (normalizeExpense(r.nama_transaksi, r.kategori).section === "lapak") saldo.lapak -= r.debit;
          else saldo.ipl -= r.debit;
        }
        return saldo;
      }, { ipl: 0, lapak: 0 });
      const saldoIPL = totalPemasukanDanaIPL - totalRutin - totalTidakRutin - totalKasbon;
      const saldoLapak = totalPemasukanLapak - totalPengeluaranLapak;
      const surplus = totalPemasukan - totalPengeluaran;
      const saldoAkhir = saldoAwal + surplus;
      const saldoAkhirIPL = saldoAwalPerSumber.ipl + saldoIPL;
      const saldoAkhirLapak = saldoAwalPerSumber.lapak + saldoLapak;

      const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const pageWidth = doc.internal.pageSize.getWidth();
      const money = (value: number) => new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(value);
      const [logo, rightLogo] = await Promise.all([imageAsDataUrl("/logo-surat.png"), imageAsDataUrl("/logo-kanan.png")]);
      const left = 20;
      const right = pageWidth - 20;
      if (logo) doc.addImage(logo, "PNG", left, 13, 18, 18);
      if (rightLogo) doc.addImage(rightLogo, "PNG", right - 18, 13, 18, 18);
      let y = 16;

      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.text("PERUMAHAN CITRA INDAH CITY", pageWidth / 2, y, { align: "center" });
      y += 5;
      doc.text("CLUSTER MANDIRI BUKIT CENDANA", pageWidth / 2, y, { align: "center" });
      y += 5;
      doc.setFontSize(9);
      doc.text("DESA SUKAMAJU RT.06 RW.09 KECAMATAN JONGGOL", pageWidth / 2, y, { align: "center" });
      y += 5;
      doc.text("KABUPATEN BOGOR 16830", pageWidth / 2, y, { align: "center" });
      y += 8;
      doc.setFontSize(9);
      doc.text("RINCIAN LAPORAN KAS BENDAHARA RT. 06/09 CLUSTER BUKIT CENDANA", pageWidth / 2, y, { align: "center" });
      y += 5;
      doc.text(`PERIODE ${range.label.toUpperCase()}`, pageWidth / 2, y, { align: "center" });
      y += 8;

      autoTable(doc, {
        startY: y,
        theme: "grid",
        styles: { fontSize: 8.5, cellPadding: 2.2, overflow: "linebreak", valign: "middle" },
        headStyles: { fillColor: [31, 78, 121], textColor: 255, halign: "center" },
        columnStyles: {
          0: { cellWidth: 12, halign: "center" },
          1: { cellWidth: 30 },
          2: { cellWidth: 96 },
          3: { cellWidth: 43, halign: "right" },
        },
        head: [["No", "Tanggal", "Uraian", "Jumlah (Rp)"]],
        body: [
          ["(I)", "", "Saldo Awal", ""],
          ["1", "", "Saldo Awal IPL", money(saldoAwalPerSumber.ipl)],
          ["2", "", "Saldo Awal Lapak", money(saldoAwalPerSumber.lapak)],
          ["", "", "Jumlah (I)", money(saldoAwal)],
          ["", "", "", ""],
          ["(II)", "", "Penerimaan", ""],
          ...incomeRows.map((r, i) => [String(i + 1), r.date, r.label, money(r.amount)]),
          ["", "", "Jumlah (II)", money(totalPemasukan)],
          ["", "", "", ""],
          ["(III)", "", "Pengeluaran Rutin", ""],
          ...routineRows.map((r, i) => [String(i + 1), r.date, r.label, money(r.amount)]),
          ["", "", "Jumlah (III)", money(totalRutin)],
          ["", "", "", ""],
          ["(IV)", "", "Pengeluaran Tidak Rutin", ""],
          ...nonRoutineRows.map((r, i) => [String(i + 1), r.date, r.label, money(r.amount)]),
          ["", "", "Jumlah (IV)", money(totalTidakRutin)],
          ["(V)", "", "Pengeluaran Lapak", ""],
          ...lapakRows.map((r, i) => [String(i + 1), r.date, r.label, money(r.amount)]),
          ["", "", "Jumlah (V)", money(totalPengeluaranLapak)],
          ["(VI)", "", "Pengeluaran Kasbon", ""],
          ...kasbonRows.map((r, i) => [String(i + 1), r.date, r.label, money(r.amount)]),
          ["", "", "Jumlah (VI)", money(totalKasbon)],
          ["", "", "", ""],
          ["", "", "Perubahan Saldo IPL Bulan Ini (Penerimaan IPL/Kasbon/Lainnya - Pengeluaran Rutin - Pengeluaran Tidak Rutin - Pengeluaran Kasbon)", money(saldoIPL)],
          ["", "", "Perubahan Saldo Lapak Bulan Ini (Penerimaan Lapak - Pengeluaran Lapak)", money(saldoLapak)],
          ["", "", "", ""],
          ["(VII)", "", "(Defisit) / Surplus (II-III-IV-V-VI)", money(surplus)],
          ["", "", "", ""],
          ["", "", "Saldo Akhir Kas (I + VII)", ""],
          ["1", "", "Saldo Akhir IPL", money(saldoAkhirIPL)],
          ["2", "", "Saldo Akhir Lapak", money(saldoAkhirLapak)],
          ["", "", "JUMLAH SALDO AKHIR KAS", money(saldoAkhir)],
        ],
        didParseCell: (data) => {
          const raw = data.row.raw as unknown;
          const label = Array.isArray(raw) ? String(raw[2] || "") : "";
          if (["Saldo Awal", "Penerimaan", "Pengeluaran Rutin", "Pengeluaran Tidak Rutin", "Pengeluaran Lapak", "Pengeluaran Kasbon"].includes(label)) {
            data.cell.styles.fontStyle = "bold";
            data.cell.styles.fillColor = [242, 242, 242];
          }
          if (label.startsWith("Jumlah") || label.includes("Defisit") || label.includes("Surplus")) {
            data.cell.styles.fontStyle = "bold";
            data.cell.styles.fillColor = [255, 242, 204];
          }
          if (label === "Saldo Akhir Kas (I + VII)" || label === "JUMLAH SALDO AKHIR KAS") {
            data.cell.styles.fontStyle = "bold";
            data.cell.styles.fillColor = [217, 234, 211];
          }
        },
      });

      const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 120;
      if (finalY > 225) doc.addPage();
      const signY = finalY > 225 ? 25 : finalY + 18;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.text(`Jonggol, ${range.label}`, 150, signY, { align: "center" });
      doc.text("Ketua RT. 06/09", 45, signY + 8, { align: "center" });
      doc.text("Sekretaris RT 06/09", 105, signY + 8, { align: "center" });
      doc.text("Bendahara", 165, signY + 8, { align: "center" });
      doc.setFont("helvetica", "bold");
      doc.text("( Harsono Tri Atmodjo )", 45, signY + 34, { align: "center" });
      doc.text("( Renie Hilda Afriyanti )", 105, signY + 34, { align: "center" });
      doc.text("( Lilik Wiyana )", 165, signY + 34, { align: "center" });

      doc.save(`Laporan_Keuangan_Bukit_Cendana_${pdfMonth}.pdf`);
    } catch {
      showSuccess("Gagal membuat PDF");
    }
    setDownloadingPDF(false);
  };

  useEffect(() => {
    const t = setTimeout(() => { setPage(1); setDebouncedSearch(search); }, 400);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => { setPage(1); }, [dateFrom, dateTo, filterMetodePembayaran, filterKategori]);

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    try {
      const [listRes, sumRes] = await Promise.all([
        financeService.getAll(page, limit, debouncedSearch, dateFrom, dateTo, filterMetodePembayaran, filterKategori),
        financeService.getSummary(dateFrom, dateTo, filterMetodePembayaran, filterKategori),
      ]);
      const body = listRes.data;
      setRecords(body?.data || []);
      setTotal(body?.meta?.total || 0);
      setTotalPages(body?.meta?.total_pages || 1);
      setSummary(sumRes.data?.data ?? null);
    } catch {
      setRecords([]);
    }
    setLoading(false);
  }, [page, debouncedSearch, dateFrom, dateTo, filterMetodePembayaran, filterKategori]);

  useEffect(() => { fetchRecords(); }, [fetchRecords]);

  const pageRange = useMemo(() => {
    if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1) as (number | "...")[];
    if (page <= 4) return [1, 2, 3, 4, 5, "...", totalPages] as (number | "...")[];
    if (page >= totalPages - 3) return [1, "...", totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages] as (number | "...")[];
    return [1, "...", page - 1, page, page + 1, "...", totalPages] as (number | "...")[];
  }, [page, totalPages]);

  // ========== Create ==========
  const openCreate = () => {
    setCreateForm({ ...emptyForm, timestamp: todayStr() });
    setCreateGambar(null);
    if (createFileRef.current) createFileRef.current.value = "";
    setCreateError("");
    setCreateOpen(true);
  };

  const handleCreate = async () => {
    if (!createForm.nama_transaksi.trim()) { setCreateError("Nama transaksi wajib diisi"); return; }
    if (!parseFloat(createForm.debit) && !parseFloat(createForm.kredit)) {
      setCreateError("Isi salah satu: debit atau kredit"); return;
    }
    setCreating(true);
    setCreateError("");
    try {
      const fd = new FormData();
      fd.append("nama_transaksi", createForm.nama_transaksi.trim());
      fd.append("deskripsi", createForm.deskripsi.trim());
      fd.append("kategori", createForm.kategori);
      fd.append("debit", String(parseFloat(createForm.debit) || 0));
      fd.append("kredit", String(parseFloat(createForm.kredit) || 0));
      fd.append("timestamp", createForm.timestamp);
      if (createGambar) fd.append("gambar", createGambar);
      await financeService.create(fd);
      setCreateOpen(false);
      setCreateGambar(null);
      if (createFileRef.current) createFileRef.current.value = "";
      showSuccess("Transaksi berhasil ditambahkan");
      fetchRecords();
    } catch { setCreateError("Gagal menambahkan transaksi"); }
    setCreating(false);
  };

  // ========== Edit ==========
  const openEdit = (r: Finance) => {
    setEditingRecord(r);
    setEditForm({
      nama_transaksi: r.nama_transaksi,
      deskripsi: r.deskripsi,
      kategori: r.kategori,
      debit: String(r.debit),
      kredit: String(r.kredit),
      timestamp: isoToDateInput(r.timestamp),
    });
    setEditGambar(null);
    if (editFileRef.current) editFileRef.current.value = "";
    setEditError("");
    setEditOpen(true);
  };

  const handleEdit = async () => {
    if (!editingRecord) return;
    if (!editForm.nama_transaksi.trim()) { setEditError("Nama transaksi wajib diisi"); return; }
    setEditing(true);
    setEditError("");
    try {
      const fd = new FormData();
      fd.append("nama_transaksi", editForm.nama_transaksi.trim());
      fd.append("deskripsi", editForm.deskripsi.trim());
      fd.append("kategori", editForm.kategori);
      fd.append("debit", String(parseFloat(editForm.debit) || 0));
      fd.append("kredit", String(parseFloat(editForm.kredit) || 0));
      fd.append("timestamp", editForm.timestamp);
      if (editGambar) fd.append("gambar", editGambar);
      await financeService.update(editingRecord.id, fd);
      setEditOpen(false);
      setEditGambar(null);
      if (editFileRef.current) editFileRef.current.value = "";
      showSuccess("Transaksi berhasil diperbarui");
      fetchRecords();
    } catch { setEditError("Gagal memperbarui transaksi"); }
    setEditing(false);
  };

  // ========== Delete ==========
  const openDelete = (r: Finance) => { setDeletingRecord(r); setDeleteOpen(true); };

  const handleDelete = async () => {
    if (!deletingRecord) return;
    setDeleting(true);
    try {
      await financeService.delete(deletingRecord.id);
      setDeleteOpen(false);
      setDeletingRecord(null);
      showSuccess("Transaksi berhasil dihapus");
      fetchRecords();
    } catch { /* stay open */ }
    setDeleting(false);
  };

  const columns = [
    {
      key: "timestamp",
      header: "Tanggal",
      render: (r: Finance) => (
        <span className="text-sm text-gray-600 dark:text-gray-400 whitespace-nowrap">{formatTanggal(r.timestamp)}</span>
      ),
    },
    {
      key: "nama_transaksi",
      header: "Transaksi",
      render: (r: Finance) => (
        <div>
          <p className="font-medium text-gray-900 dark:text-white text-sm">{r.nama_transaksi}</p>
          {r.deskripsi && <p className="text-xs text-gray-500 dark:text-gray-400">{r.deskripsi}</p>}
        </div>
      ),
    },
    {
      key: "kategori",
      header: "Kategori",
      render: (r: Finance) => (
        <div className="flex flex-col gap-1">
          {r.kategori && (
            <span className="inline-block px-2 py-0.5 text-xs rounded-full bg-blue-500/10 text-blue-700 dark:text-blue-400 w-fit">
              {r.kategori}
            </span>
          )}
          {r.referensi_tipe === "ipl" && (
            <span className="inline-block px-2 py-0.5 text-xs rounded-full bg-purple-500/10 text-purple-700 dark:text-purple-400 w-fit">
              auto-IPL
            </span>
          )}
        </div>
      ),
    },
    {
      key: "metode_pembayaran",
      header: "Metode Pembayaran",
      render: (r: Finance) => (
        <span className="text-sm text-gray-600 dark:text-gray-400">
          {r.metode_pembayaran ? metodePembayaranLabel(r.metode_pembayaran) : "Tidak ada"}
        </span>
      ),
    },
    {
      key: "gambar",
      header: "Bukti",
      render: (r: Finance) => r.gambar ? (
        <a href={getImageURL(r.gambar)} target="_blank" rel="noopener noreferrer">
          <img src={getImageURL(r.gambar)} alt="bukti" className="h-9 w-14 object-cover rounded border border-white/20 hover:opacity-80 transition-opacity" />
        </a>
      ) : <span className="text-gray-300 dark:text-gray-600 text-sm">—</span>,
    },
    {
      key: "kredit",
      header: "Pemasukan",
      render: (r: Finance) => r.kredit > 0 ? (
        <span className="text-green-600 dark:text-green-400 font-medium text-sm">{formatRp(r.kredit)}</span>
      ) : <span className="text-gray-300 dark:text-gray-600 text-sm">—</span>,
    },
    {
      key: "debit",
      header: "Pengeluaran",
      render: (r: Finance) => r.debit > 0 ? (
        <span className="text-red-600 dark:text-red-400 font-medium text-sm">{formatRp(r.debit)}</span>
      ) : <span className="text-gray-300 dark:text-gray-600 text-sm">—</span>,
    },
    {
      key: "actions",
      header: "Aksi",
      render: (r: Finance) => (
        <div className="flex gap-1">
          <button onClick={() => openEdit(r)} className="p-1.5 rounded-lg hover:bg-white/40 dark:hover:bg-white/5 transition-colors" title="Edit">
            <Pencil className="w-4 h-4 text-gray-600 dark:text-gray-400" />
          </button>
          <button onClick={() => openDelete(r)} className="p-1.5 rounded-lg hover:bg-rose-500/10 transition-colors" title="Hapus">
            <Trash2 className="w-4 h-4 text-red-600" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Pemasukan & Pengeluaran</h1>
          <p className="text-gray-600 dark:text-gray-400 text-sm mt-1">{total} transaksi tercatat</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
          <div className="flex gap-2 items-center">
            <input
              type="month"
              value={pdfMonth}
              onChange={(e) => setPdfMonth(e.target.value)}
              className="px-3 py-2 text-sm border border-white/30 dark:border-white/10 rounded-lg bg-white/50 dark:bg-white/5 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              title="Pilih bulan laporan PDF"
            />
            <Button variant="outline" onClick={handleDownloadPDF} loading={downloadingPDF}>
              <FileDown className="w-4 h-4 mr-2" />
              Download PDF
            </Button>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={handleExport} loading={exporting}>
              <FileDown className="w-4 h-4 mr-2" />
              Export XLS
            </Button>
            <Button onClick={openCreate}>
              <Plus className="w-4 h-4 mr-2" />
              Tambah Transaksi
            </Button>
          </div>
        </div>
      </div>

      {successMsg && (
        <div className="mb-4 bg-green-500/10 text-green-700 dark:text-green-400 text-sm p-3 rounded-xl border border-green-500/20">{successMsg}</div>
      )}

      {/* Summary cards */}
      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <div className="glass rounded-2xl p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-green-500/10 flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-green-600 dark:text-green-400" />
            </div>
            <div>
              <p className="text-xs text-gray-500 dark:text-gray-400">Total Pemasukan</p>
              <p className="text-sm font-bold text-green-600 dark:text-green-400">{formatRp(summary.total_kredit)}</p>
              <p className="text-[10px] text-gray-400 dark:text-gray-500 mt-0.5">periode terpilih</p>
            </div>
          </div>
          <div className="glass rounded-2xl p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-500/10 flex items-center justify-center">
              <TrendingDown className="w-5 h-5 text-red-600 dark:text-red-400" />
            </div>
            <div>
              <p className="text-xs text-gray-500 dark:text-gray-400">Total Pengeluaran</p>
              <p className="text-sm font-bold text-red-600 dark:text-red-400">{formatRp(summary.total_debit)}</p>
              <p className="text-[10px] text-gray-400 dark:text-gray-500 mt-0.5">periode terpilih</p>
            </div>
          </div>
          <div className="glass rounded-2xl p-4 flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${summary.saldo >= 0 ? "bg-blue-500/10" : "bg-rose-500/10"}`}>
              <Wallet className={`w-5 h-5 ${summary.saldo >= 0 ? "text-blue-600 dark:text-blue-400" : "text-rose-600 dark:text-rose-400"}`} />
            </div>
            <div>
              <p className="text-xs text-gray-500 dark:text-gray-400">Saldo</p>
              <p className={`text-sm font-bold ${summary.saldo >= 0 ? "text-blue-600 dark:text-blue-400" : "text-rose-600 dark:text-rose-400"}`}>
                {formatRp(summary.saldo)}
              </p>
              <p className="text-[10px] text-gray-400 dark:text-gray-500 mt-0.5">keseluruhan</p>
            </div>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col gap-3 mb-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 dark:text-gray-500" />
          <input type="text" placeholder="Cari transaksi, kategori, atau metode pembayaran..."
            value={search} onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 text-sm border border-white/30 dark:border-white/10 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-transparent backdrop-blur-sm dark:text-slate-100 dark:placeholder:text-gray-500"
          />
        </div>
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
		  <div className="col-span-2 sm:col-auto flex items-center gap-1.5 min-w-0">
			<label className="text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap">Metode</label>
			<select
			  value={filterMetodePembayaran}
			  onChange={(e) => setFilterMetodePembayaran(e.target.value)}
			  className="w-full sm:w-auto px-3 py-2 text-sm border border-white/30 dark:border-white/10 rounded-lg bg-white/50 dark:bg-white/5 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
			>
			  <option value="">Semua metode</option>
			  <option value="cash">Cash</option>
			  <option value="transfer">Transfer</option>
			  <option value="qris">QRIS</option>
			  <option value="lainnya">Lainnya</option>
			</select>
		  </div>
          <div className="flex items-center gap-1.5 min-w-0">
            <label className="text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap">Kategori</label>
            <select
              value={filterKategori}
              onChange={(e) => setFilterKategori(e.target.value)}
              className="w-full sm:w-auto px-3 py-2 text-sm border border-white/30 dark:border-white/10 rounded-lg bg-white/50 dark:bg-white/5 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Semua kategori</option>
              {KATEGORI_LIST.map((kategori) => <option key={kategori} value={kategori}>{kategori}</option>)}
            </select>
          </div>
          <div className="flex items-center gap-1.5 min-w-0">
            <label className="text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap">Dari</label>
            <input type="date" value={dateFrom} max={dateTo || undefined}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full sm:w-auto px-3 py-2 text-sm border border-white/30 dark:border-white/10 rounded-lg bg-white/50 dark:bg-white/5 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="flex items-center gap-1.5 min-w-0">
            <label className="text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap">Sampai</label>
            <input type="date" value={dateTo} min={dateFrom || undefined}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full sm:w-auto px-3 py-2 text-sm border border-white/30 dark:border-white/10 rounded-lg bg-white/50 dark:bg-white/5 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <button
            onClick={() => { setDateFrom(firstOfMonthStr()); setDateTo(todayStr()); }}
            className="col-span-2 sm:col-auto text-xs text-gray-400 hover:text-blue-500 dark:hover:text-blue-400 transition-colors whitespace-nowrap text-center sm:text-left"
            title="Reset ke bulan berjalan"
          >
            ↺ Reset ke bulan ini
          </button>
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <SkeletonTable rows={7} columns={7} />
      ) : (
        <>
          {/* Mobile: cards */}
          <div className="lg:hidden space-y-3">
            {records.length === 0 ? (
              <p className="text-center text-gray-500 dark:text-gray-400 py-8">Tidak ada data</p>
            ) : (
              records.map((r) => (
                <div key={r.id} className="glass rounded-xl p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-gray-900 dark:text-white text-sm truncate">{r.nama_transaksi}</p>
                      {r.deskripsi && <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">{r.deskripsi}</p>}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button onClick={() => openEdit(r)} className="p-1.5 rounded-lg hover:bg-white/40 dark:hover:bg-white/5 transition-colors" title="Edit">
                        <Pencil className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                      </button>
                      <button onClick={() => openDelete(r)} className="p-1.5 rounded-lg hover:bg-rose-500/10 transition-colors" title="Hapus">
                        <Trash2 className="w-4 h-4 text-red-600" />
                      </button>
                    </div>
                  </div>
                  {(r.kategori || r.referensi_tipe === "ipl") && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {r.kategori && (
                        <span className="px-2 py-0.5 text-xs rounded-full bg-blue-500/10 text-blue-700 dark:text-blue-400">{r.kategori}</span>
                      )}
                      {r.referensi_tipe === "ipl" && (
                        <span className="px-2 py-0.5 text-xs rounded-full bg-purple-500/10 text-purple-700 dark:text-purple-400">auto-IPL</span>
                      )}
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-3 mt-3 pt-3 border-t border-white/20 dark:border-white/5">
                    <div>
                      <p className="text-[11px] uppercase tracking-wide text-gray-400 dark:text-gray-500">Tanggal</p>
                      <p className="text-sm text-gray-700 dark:text-gray-300">{formatTanggal(r.timestamp)}</p>
                    </div>
                    <div className="text-right">
                      {r.kredit > 0 && <p className="text-sm font-semibold text-green-600 dark:text-green-400">+ {formatRp(r.kredit)}</p>}
                      {r.debit > 0 && <p className="text-sm font-semibold text-red-600 dark:text-red-400">− {formatRp(r.debit)}</p>}
                    </div>
					{r.metode_pembayaran && (
					  <div>
						<p className="text-[11px] uppercase tracking-wide text-gray-400 dark:text-gray-500">Metode Pembayaran</p>
						<p className="text-sm text-gray-700 dark:text-gray-300">{metodePembayaranLabel(r.metode_pembayaran)}</p>
					  </div>
					)}
                  </div>
                  {r.gambar && (
                    <a href={getImageURL(r.gambar)} target="_blank" rel="noopener noreferrer" className="mt-3 block">
                      <img src={getImageURL(r.gambar)} alt="bukti" className="w-full h-32 object-cover rounded-lg border border-white/20 hover:opacity-80 transition-opacity" />
                    </a>
                  )}
                </div>
              ))
            )}
          </div>

          {/* Desktop: table */}
          <div className="hidden lg:block">
            <Table columns={columns} data={records} />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between mt-4 gap-3">
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Menampilkan {total === 0 ? 0 : (page - 1) * limit + 1}–{Math.min(page * limit, total)} dari {total}
            </p>
            <div className="flex items-center gap-1">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                <ChevronLeft className="w-4 h-4" />
              </Button>
              {pageRange.map((p, i) =>
                p === "..." ? (
                  <span key={`e-${i}`} className="px-1 text-sm text-gray-400">...</span>
                ) : (
                  <Button key={p} variant={page === p ? "primary" : "outline"} size="sm" onClick={() => setPage(p as number)}>
                    {p}
                  </Button>
                )
              )}
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </>
      )}

      {/* Modal: Create */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Tambah Transaksi" size="md">
        <div className="space-y-4">
          {createError && <div className="bg-rose-500/10 text-rose-700 dark:text-rose-400 text-sm p-3 rounded-xl border border-rose-500/20">{createError}</div>}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Nama Transaksi <span className="text-red-500">*</span></label>
            <input type="text" value={createForm.nama_transaksi} onChange={(e) => setCreateForm({ ...createForm, nama_transaksi: e.target.value })} className={inputClass} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Kategori</label>
              <select value={createForm.kategori} onChange={(e) => setCreateForm({ ...createForm, kategori: e.target.value })} className={inputClass}>
                <option value="">-- Pilih --</option>
                {KATEGORI_LIST.map((k) => <option key={k} value={k}>{k}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Tanggal</label>
              <input type="date" value={createForm.timestamp} onChange={(e) => setCreateForm({ ...createForm, timestamp: e.target.value })} className={inputClass} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Pemasukan / Kredit (Rp)</label>
              <input type="number" min="0" value={createForm.kredit} onChange={(e) => setCreateForm({ ...createForm, kredit: e.target.value })} placeholder="0" className={inputClass} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Pengeluaran / Debit (Rp)</label>
              <input type="number" min="0" value={createForm.debit} onChange={(e) => setCreateForm({ ...createForm, debit: e.target.value })} placeholder="0" className={inputClass} />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Deskripsi</label>
            <textarea rows={3} value={createForm.deskripsi} onChange={(e) => setCreateForm({ ...createForm, deskripsi: e.target.value })} className={`${inputClass} resize-none`} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Bukti / Gambar</label>
            <input
              ref={createFileRef}
              type="file"
              accept="image/*"
              onChange={(e) => setCreateGambar(e.target.files?.[0] ?? null)}
              className={fileInputClass}
            />
          </div>
          <div className="flex justify-end gap-2 pt-4 border-t border-white/20 dark:border-white/10">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Batal</Button>
            <Button onClick={handleCreate} loading={creating}>Simpan</Button>
          </div>
        </div>
      </Modal>

      {/* Modal: Edit */}
      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit Transaksi" size="md">
        <div className="space-y-4">
          {editingRecord?.referensi_tipe === "ipl" && (
            <div className="bg-purple-500/10 text-purple-700 dark:text-purple-300 text-xs p-3 rounded-xl border border-purple-500/20">
              Transaksi ini dibuat otomatis dari pembayaran IPL.
            </div>
          )}
          {editError && <div className="bg-rose-500/10 text-rose-700 dark:text-rose-400 text-sm p-3 rounded-xl border border-rose-500/20">{editError}</div>}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Nama Transaksi <span className="text-red-500">*</span></label>
            <input type="text" value={editForm.nama_transaksi} onChange={(e) => setEditForm({ ...editForm, nama_transaksi: e.target.value })} className={inputClass} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Kategori</label>
              <select value={editForm.kategori} onChange={(e) => setEditForm({ ...editForm, kategori: e.target.value })} className={inputClass}>
                <option value="">-- Pilih --</option>
                {KATEGORI_LIST.map((k) => <option key={k} value={k}>{k}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Tanggal</label>
              <input type="date" value={editForm.timestamp} onChange={(e) => setEditForm({ ...editForm, timestamp: e.target.value })} className={inputClass} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Pemasukan / Kredit (Rp)</label>
              <input type="number" min="0" value={editForm.kredit} onChange={(e) => setEditForm({ ...editForm, kredit: e.target.value })} placeholder="0" className={inputClass} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Pengeluaran / Debit (Rp)</label>
              <input type="number" min="0" value={editForm.debit} onChange={(e) => setEditForm({ ...editForm, debit: e.target.value })} placeholder="0" className={inputClass} />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Deskripsi</label>
            <textarea rows={3} value={editForm.deskripsi} onChange={(e) => setEditForm({ ...editForm, deskripsi: e.target.value })} className={`${inputClass} resize-none`} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Bukti / Gambar</label>
            {editingRecord?.gambar && !editGambar && (
              <div className="mb-2">
                <a href={getImageURL(editingRecord.gambar)} target="_blank" rel="noopener noreferrer">
                  <img src={getImageURL(editingRecord.gambar)} alt="bukti saat ini" className="h-24 object-cover rounded-lg border border-white/20 hover:opacity-80 transition-opacity" />
                </a>
                <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">Gambar saat ini. Upload baru untuk mengganti.</p>
              </div>
            )}
            <input
              ref={editFileRef}
              type="file"
              accept="image/*"
              onChange={(e) => setEditGambar(e.target.files?.[0] ?? null)}
              className={fileInputClass}
            />
          </div>
          <div className="flex justify-end gap-2 pt-4 border-t border-white/20 dark:border-white/10">
            <Button variant="outline" onClick={() => setEditOpen(false)}>Batal</Button>
            <Button onClick={handleEdit} loading={editing}>Simpan Perubahan</Button>
          </div>
        </div>
      </Modal>

      {/* Modal: Delete */}
      <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} title="Hapus Transaksi" size="sm">
        <div className="space-y-4">
          <div className="bg-rose-500/10 rounded-xl border border-rose-500/20 p-4">
            <p className="text-sm text-rose-700 dark:text-rose-400">
              Apakah Anda yakin ingin menghapus transaksi <strong>{deletingRecord?.nama_transaksi}</strong>?
            </p>
            <p className="text-xs text-rose-600 dark:text-rose-400 mt-2">Tindakan ini tidak dapat dibatalkan.</p>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setDeleteOpen(false)}>Batal</Button>
            <Button variant="danger" onClick={handleDelete} loading={deleting}>Hapus</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

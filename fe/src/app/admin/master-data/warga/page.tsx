"use client";

import { useEffect, useState, useCallback } from "react";
import { wargaService, anggotaKeluargaService } from "@/lib/services";
import { exportWargaXLS, exportWargaPDF } from "@/lib/export";
import { Button } from "@/components/ui/button";
import { SkeletonTable } from "@/components/ui/skeleton";
import { Skeleton } from "@/components/ui/skeleton";
import { Modal } from "@/components/ui/modal";
import { Table } from "@/components/ui/table";
import type { WargaWithLastPayment, AnggotaKeluarga } from "@/types";
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  Loader2,
  FileDown,
  QrCode,
  Download,
  Users,
} from "lucide-react";

function formatIuran(value: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(value);
}

function formatLastPayment(val: string): string {
  if (!val || val.length !== 6) return "-";
  const tahun = val.substring(0, 4);
  const bulan = val.substring(4, 6);
  const bulanNames: Record<string, string> = {
    "01": "Jan", "02": "Feb", "03": "Mar", "04": "Apr",
    "05": "Mei", "06": "Jun", "07": "Jul", "08": "Ags",
    "09": "Sep", "10": "Okt", "11": "Nov", "12": "Des",
  };
  return `${bulanNames[bulan] || bulan} ${tahun}`;
}

function getQRImageURL(qrCode: string): string {
  if (!qrCode) return "";
  const base = (process.env.NEXT_PUBLIC_API_URL ?? "").replace("/api/v1", "");
  return `${base}${qrCode}`;
}

const KONDISI_OPTIONS = ["", "Ditinggali", "Kosong", "Disewakan", "Rusak"] as const;

const AGAMA_OPTIONS = ["", "Islam", "Kristen", "Katolik", "Hindu", "Buddha", "Konghucu"] as const;

const emptyForm = { nama: "", blok: "", agama: "", no_telp: "", pemilik: "", no_telp_pemilik: "", alamat_email: "", iuran: "", kondisi_rumah: "", notes: "" };
const emptyAnggotaForm = { nama: "", status_hubungan: "", no_telp: "" };

export default function WargaAdminPage() {
  const [wargas, setWargas] = useState<WargaWithLastPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterBlok, setFilterBlok] = useState("");
  const [filterKondisi, setFilterKondisi] = useState("");
  const [filterTunggakan, setFilterTunggakan] = useState("");
  const [filterTanggal, setFilterTanggal] = useState("");
  const [total, setTotal] = useState(0);

  const [successMsg, setSuccessMsg] = useState("");

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState(emptyForm);
  const [createError, setCreateError] = useState("");
  const [creating, setCreating] = useState(false);

  // Edit modal
  const [editOpen, setEditOpen] = useState(false);
  const [editingWarga, setEditingWarga] = useState<WargaWithLastPayment | null>(null);
  const [editForm, setEditForm] = useState(emptyForm);
  const [editError, setEditError] = useState("");
  const [editing, setEditing] = useState(false);

  // Delete modal
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletingWarga, setDeletingWarga] = useState<WargaWithLastPayment | null>(null);
  const [deleting, setDeleting] = useState(false);

  // QR modal
  const [qrWarga, setQrWarga] = useState<WargaWithLastPayment | null>(null);

  // Anggota modal
  const [anggotaWarga, setAnggotaWarga] = useState<WargaWithLastPayment | null>(null);
  const [anggotaList, setAnggotaList] = useState<AnggotaKeluarga[]>([]);
  const [anggotaLoading, setAnggotaLoading] = useState(false);

  // Anggota create/edit form
  const [anggotaFormOpen, setAnggotaFormOpen] = useState(false);
  const [editingAnggota, setEditingAnggota] = useState<AnggotaKeluarga | null>(null);
  const [anggotaForm, setAnggotaForm] = useState(emptyAnggotaForm);
  const [anggotaFormError, setAnggotaFormError] = useState("");
  const [anggotaFormSaving, setAnggotaFormSaving] = useState(false);

  // Anggota delete
  const [deletingAnggota, setDeletingAnggota] = useState<AnggotaKeluarga | null>(null);
  const [anggotaDeleting, setAnggotaDeleting] = useState(false);

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(""), 3000);
  };

  const fetchWargas = useCallback(async () => {
    setLoading(true);
    try {
      const res = await wargaService.getAll(1, 1000, filterTunggakan ? parseInt(filterTunggakan) : undefined);
      const body = res.data;
      const data = body?.data || [];
      setWargas(data);
      setTotal(data.length);
    } catch {
      setWargas([]);
    }
    setLoading(false);
  }, [filterTunggakan]);

  useEffect(() => {
    fetchWargas();
  }, [fetchWargas]);

  const blokPrefix = (b: string) => (b || "").split("/")[0].trim();

  const blokOptions = Array.from(new Set(wargas.map((w) => blokPrefix(w.blok)).filter(Boolean)))
    .sort((a, b) => a.localeCompare(b, "id", { numeric: true }));

  const filtered = wargas
    .filter((w) => {
      if (filterBlok && blokPrefix(w.blok) !== filterBlok) return false;
      if (filterKondisi && (w.kondisi_rumah || "") !== filterKondisi) return false;
      if (search) {
        const s = search.toLowerCase();
        return w.nama.toLowerCase().includes(s) || w.blok.toLowerCase().includes(s);
      }
      return true;
    })
    .sort((a, b) => a.blok.localeCompare(b.blok, "id", { numeric: true, sensitivity: "base" }) || a.nama.localeCompare(b.nama, "id"));

  // ========== Create ==========
  const openCreate = () => {
    setCreateForm(emptyForm);
    setCreateError("");
    setCreateOpen(true);
  };

  const handleCreate = async () => {
    if (!createForm.nama.trim() || !createForm.blok.trim()) {
      setCreateError("Nama dan blok wajib diisi");
      return;
    }
    setCreating(true);
    setCreateError("");
    try {
      await wargaService.create({
        nama: createForm.nama.trim(),
        blok: createForm.blok.trim(),
        agama: createForm.agama || undefined,
        no_telp: createForm.no_telp.trim() || undefined,
        pemilik: createForm.pemilik.trim() || undefined,
        no_telp_pemilik: createForm.no_telp_pemilik.trim() || undefined,
        alamat_email: createForm.alamat_email.trim() || undefined,
        iuran: parseFloat(createForm.iuran) || 0,
        kondisi_rumah: createForm.kondisi_rumah || undefined,
        notes: createForm.notes.trim() || undefined,
      });
      setCreateOpen(false);
      showSuccess("Warga berhasil ditambahkan");
      fetchWargas();
    } catch {
      setCreateError("Gagal menambahkan warga");
    }
    setCreating(false);
  };

  // ========== Edit ==========
  const openEdit = async (w: WargaWithLastPayment) => {
    setEditingWarga(w);
    setEditForm({
      nama: w.nama,
      blok: w.blok,
      agama: w.agama || "",
      no_telp: w.no_telp || "",
      pemilik: w.pemilik || "",
      no_telp_pemilik: w.no_telp_pemilik || "",
      alamat_email: w.alamat_email || "",
      iuran: String(w.iuran),
      kondisi_rumah: w.kondisi_rumah || "",
      notes: w.notes || "",
    });
    setEditError("");
    setEditOpen(true);
    try {
      const res = await wargaService.getById(String(w.id));
      const detail = res.data?.data;
      if (detail) {
        setEditForm((current) => ({
          ...current,
          nama: detail.nama,
          blok: detail.blok,
          agama: detail.agama || "",
          no_telp: detail.no_telp || "",
          pemilik: detail.pemilik || "",
          no_telp_pemilik: detail.no_telp_pemilik || "",
          alamat_email: detail.alamat_email || "",
          iuran: String(detail.iuran),
          kondisi_rumah: detail.kondisi_rumah || "",
          notes: detail.notes || "",
        }));
      }
    } catch {
      // Keep the list values visible if the detail request fails.
    }
  };

  const handleEdit = async () => {
    if (!editingWarga) return;
    if (!editForm.nama.trim() || !editForm.blok.trim()) {
      setEditError("Nama dan blok wajib diisi");
      return;
    }
    setEditing(true);
    setEditError("");
    try {
      await wargaService.update(String(editingWarga.id), {
        nama: editForm.nama.trim(),
        blok: editForm.blok.trim(),
        agama: editForm.agama,
        no_telp: editForm.no_telp.trim(),
        pemilik: editForm.pemilik.trim(),
        no_telp_pemilik: editForm.no_telp_pemilik.trim(),
        alamat_email: editForm.alamat_email.trim(),
        iuran: parseFloat(editForm.iuran) || 0,
        kondisi_rumah: editForm.kondisi_rumah,
        notes: editForm.notes.trim(),
      });
      setEditOpen(false);
      showSuccess("Data warga berhasil diperbarui");
      fetchWargas();
    } catch {
      setEditError("Gagal memperbarui data warga");
    }
    setEditing(false);
  };

  // ========== Delete ==========
  const openDelete = (w: WargaWithLastPayment) => {
    setDeletingWarga(w);
    setDeleteOpen(true);
  };

  const handleDelete = async () => {
    if (!deletingWarga) return;
    setDeleting(true);
    try {
      await wargaService.delete(String(deletingWarga.id));
      setDeleteOpen(false);
      setDeletingWarga(null);
      showSuccess("Warga berhasil dihapus");
      fetchWargas();
    } catch { /* stay open */ }
    setDeleting(false);
  };

  // ========== Anggota Keluarga ==========
  const openAnggota = async (w: WargaWithLastPayment) => {
    setAnggotaWarga(w);
    setAnggotaLoading(true);
    try {
      const res = await anggotaKeluargaService.getByWarga(String(w.id));
      setAnggotaList(res.data?.data || []);
    } catch {
      setAnggotaList([]);
    }
    setAnggotaLoading(false);
  };

  const openAnggotaCreate = () => {
    setEditingAnggota(null);
    setAnggotaForm(emptyAnggotaForm);
    setAnggotaFormError("");
    setAnggotaFormOpen(true);
  };

  const openAnggotaEdit = (a: AnggotaKeluarga) => {
    setEditingAnggota(a);
    setAnggotaForm({ nama: a.nama, status_hubungan: a.status_hubungan, no_telp: a.no_telp });
    setAnggotaFormError("");
    setAnggotaFormOpen(true);
  };

  const handleAnggotaSave = async () => {
    if (!anggotaForm.nama.trim()) {
      setAnggotaFormError("Nama wajib diisi");
      return;
    }
    setAnggotaFormSaving(true);
    setAnggotaFormError("");
    try {
      if (editingAnggota) {
        await anggotaKeluargaService.update(editingAnggota.id, anggotaForm);
      } else {
        await anggotaKeluargaService.create(String(anggotaWarga!.id), anggotaForm);
      }
      setAnggotaFormOpen(false);
      const res = await anggotaKeluargaService.getByWarga(String(anggotaWarga!.id));
      setAnggotaList(res.data?.data || []);
    } catch {
      setAnggotaFormError("Gagal menyimpan data");
    }
    setAnggotaFormSaving(false);
  };

  const handleAnggotaDelete = async () => {
    if (!deletingAnggota) return;
    setAnggotaDeleting(true);
    try {
      await anggotaKeluargaService.delete(deletingAnggota.id);
      setDeletingAnggota(null);
      const res = await anggotaKeluargaService.getByWarga(String(anggotaWarga!.id));
      setAnggotaList(res.data?.data || []);
    } catch { /* stay open */ }
    setAnggotaDeleting(false);
  };

  // ========== QR Download ==========
  const handleDownloadQR = async (w: WargaWithLastPayment) => {
    if (!w.qr_code) return;
    const url = getQRImageURL(w.qr_code);
    const res = await fetch(url);
    const blob = await res.blob();
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `QR_${w.nama.replace(/\s+/g, "_")}_${w.blok}.png`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const columns = [
    {
      key: "nama",
      header: "Nama",
      render: (w: WargaWithLastPayment) => (
        <p className="font-medium text-gray-900 dark:text-white">{w.nama}</p>
      ),
    },
    {
      key: "blok",
      header: "Blok",
      render: (w: WargaWithLastPayment) => (
        <span className="px-2 py-1 bg-blue-500/10 text-blue-700 dark:text-blue-400 rounded text-sm font-medium">
          {w.blok}
        </span>
      ),
    },
    {
      key: "agama",
      header: "Agama",
      render: (w: WargaWithLastPayment) => (
        <span className="text-sm text-gray-600 dark:text-gray-400">{w.agama || "-"}</span>
      ),
    },
    {
      key: "kondisi_rumah",
      header: "Status Rumah",
      render: (w: WargaWithLastPayment) => {
        const kondisi = w.kondisi_rumah;
        if (!kondisi) return <span className="text-gray-400 dark:text-gray-500 text-xs">-</span>;
        const colors: Record<string, string> = {
          "Ditinggali": "bg-green-500/10 text-green-700 dark:text-green-400",
          "Kosong":     "bg-gray-500/10 text-gray-600 dark:text-gray-400",
          "Disewakan":  "bg-blue-500/10 text-blue-700 dark:text-blue-400",
          "Rusak":      "bg-rose-500/10 text-rose-700 dark:text-rose-400",
        };
        return (
          <span className={`px-2 py-0.5 rounded text-xs font-medium ${colors[kondisi] ?? "bg-gray-100 text-gray-600"}`}>
            {kondisi}
          </span>
        );
      },
    },
    {
      key: "iuran",
      header: "Iuran/Bulan",
      render: (w: WargaWithLastPayment) => (
        <span className="text-gray-800 dark:text-gray-200 text-sm font-medium">
          {formatIuran(w.iuran)}
        </span>
      ),
    },
    {
      key: "last_payment",
      header: "Bayar Terakhir",
      render: (w: WargaWithLastPayment) => (
        <span className={`text-sm ${w.last_payment ? "text-green-600 dark:text-green-400" : "text-gray-400 dark:text-gray-500"}`}>
          {formatLastPayment(w.last_payment)}
        </span>
      ),
    },
    {
      key: "qr_code",
      header: "QR Code",
      render: (w: WargaWithLastPayment) =>
        w.qr_code ? (
          <button
            onClick={() => setQrWarga(w)}
            className="group relative"
            title="Lihat QR Code"
          >
            <img
              src={getQRImageURL(w.qr_code)}
              alt="QR"
              className="w-10 h-10 rounded border border-white/30 dark:border-white/10 object-cover group-hover:opacity-80 transition-opacity"
            />
          </button>
        ) : (
          <span className="text-xs text-gray-400 dark:text-gray-500">-</span>
        ),
    },
    {
      key: "actions",
      header: "Aksi",
      render: (w: WargaWithLastPayment) => (
        <div className="flex gap-1">
          <button
            onClick={() => openAnggota(w)}
            className="p-1.5 rounded-lg hover:bg-blue-500/10 transition-colors"
            title="Anggota Keluarga"
          >
            <Users className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </button>
          <button
            onClick={() => openEdit(w)}
            className="p-1.5 rounded-lg hover:bg-white/40 dark:hover:bg-white/5 transition-colors"
            title="Edit"
          >
            <Pencil className="w-4 h-4 text-gray-600 dark:text-gray-400" />
          </button>
          <button
            onClick={() => openDelete(w)}
            className="p-1.5 rounded-lg hover:bg-rose-500/10 transition-colors"
            title="Hapus"
          >
            <Trash2 className="w-4 h-4 text-red-600" />
          </button>
        </div>
      ),
    },
  ];

  const [exporting, setExporting] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  const handleExport = async () => {
    setExporting(true);
    try {
      const anggotaRes = await anggotaKeluargaService.getAll();
      const allAnggota = anggotaRes.data?.data || [];

      // Gunakan data yang sudah difilter
      const filteredWargaIds = new Set(filtered.map((w) => String(w.id)));
      const wargaMap = new Map(filtered.map((w) => [String(w.id), w]));

      const anggotaRows = allAnggota
        .filter((a) => filteredWargaIds.has(a.warga_id)) // Hanya anggota dari warga yang terfilter
        .map((a) => {
          const kk = wargaMap.get(a.warga_id);
          return {
            blok_sort: kk?.blok || "",
            nama_kk: kk?.nama || "-",
            blok: kk?.blok || "-",
            nama: a.nama,
            status_hubungan: a.status_hubungan || "-",
            no_telp: a.no_telp || "-",
          };
        })
        .sort((a, b) => a.blok_sort.localeCompare(b.blok_sort, "id", { numeric: true, sensitivity: "base" }))
        .map(({ blok_sort: _b, ...rest }, i) => ({ no: i + 1, ...rest }));

      await exportWargaXLS(
        "Data_Warga_Bukit_Cendana",
        filtered.map((w, i) => ({ // Gunakan filtered bukan wargas
          no: i + 1,
          nama: w.nama,
          blok: w.blok,
          agama: w.agama || "-",
          no_telp: "",
          iuran: w.iuran,
          last_payment_label: formatLastPayment(w.last_payment),
          last_payment_raw: w.last_payment,
        })),
        anggotaRows,
      );
    } catch { /* silent */ }
    setExporting(false);
  };

  const handleExportPDF = async () => {
    setExportingPdf(true);
    try {
      const customDate = filterTanggal ? new Date(filterTanggal) : undefined;
      const pdfRows = filtered.filter((w) => (w.kondisi_rumah || "") !== "Rusak");

      await exportWargaPDF(
        pdfRows.map((w, i) => ({
          no: i + 1,
          nama: w.nama,
          blok: w.blok,
          agama: w.agama || "",
          kondisi_rumah: w.kondisi_rumah || "-",
          last_payment_raw: w.last_payment,
        })),
        customDate
      );
    } catch { /* silent */ }
    setExportingPdf(false);
  };

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Data Warga</h1>
          <p className="text-gray-600 dark:text-gray-400 text-sm mt-1">
            Daftar penghuni Bukit Cendana ({total} warga)
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleExport} loading={exporting} disabled={wargas.length === 0}>
            <FileDown className="w-4 h-4 mr-2" />
            Export XLS
          </Button>
          <Button variant="outline" onClick={handleExportPDF} loading={exportingPdf} disabled={wargas.length === 0}>
            <FileDown className="w-4 h-4 mr-2" />
            Export PDF
          </Button>
          <Button onClick={openCreate}>
            <Plus className="w-4 h-4 mr-2" />
            Tambah Warga
          </Button>
        </div>
      </div>

      {successMsg && (
        <div className="mb-4 bg-green-500/10 text-green-700 dark:text-green-400 text-sm p-3 rounded-xl border border-green-500/20">
          {successMsg}
        </div>
      )}

      {/* Search & Filter */}
      <div className="mb-4 flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 dark:text-gray-500" />
          <input
            type="text"
            placeholder="Cari nama atau no. telp..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 text-sm border border-white/30 dark:border-white/10 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-transparent backdrop-blur-sm dark:text-slate-100 dark:placeholder:text-gray-500"
          />
        </div>
        <select
          value={filterBlok}
          onChange={(e) => setFilterBlok(e.target.value)}
          className="px-3 py-2 text-sm border border-white/30 dark:border-white/10 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white/50 dark:bg-white/5 dark:text-slate-100 sm:w-40"
        >
          <option value="">Semua Blok</option>
          {blokOptions.map((b) => (
            <option key={b} value={b}>{b}</option>
          ))}
        </select>
        <select
          value={filterKondisi}
          onChange={(e) => setFilterKondisi(e.target.value)}
          className="px-3 py-2 text-sm border border-white/30 dark:border-white/10 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white/50 dark:bg-white/5 dark:text-slate-100 sm:w-40"
        >
          <option value="">Semua Status Rumah</option>
          {KONDISI_OPTIONS.filter(Boolean).map((k) => (
            <option key={k} value={k}>{k}</option>
          ))}
        </select>
        <select
          value={filterTunggakan}
          onChange={(e) => setFilterTunggakan(e.target.value)}
          className="px-3 py-2 text-sm border border-white/30 dark:border-white/10 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white/50 dark:bg-white/5 dark:text-slate-100 sm:w-44"
        >
          <option value="">Semua Pembayaran</option>
          <option value="2">Tunggakan &gt; 2 Bulan</option>
          <option value="3">Tunggakan &gt; 3 Bulan</option>
          <option value="4">Tunggakan 4+ Bulan</option>
        </select>
        <input
          type="date"
          value={filterTanggal}
          onChange={(e) => setFilterTanggal(e.target.value)}
          className="px-3 py-2 text-sm border border-white/30 dark:border-white/10 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white/50 dark:bg-white/5 dark:text-slate-100 sm:w-40"
          title="Tanggal Periode"
        />
      </div>

      {/* Table */}
      {loading ? (
        <SkeletonTable rows={8} columns={7} />
      ) : (
        <>
          {/* Mobile: cards */}
          <div className="lg:hidden space-y-3">
            {filtered.length === 0 ? (
              <p className="text-center text-gray-500 dark:text-gray-400 py-8">Tidak ada data</p>
            ) : (
              filtered.map((w) => (
                <div key={w.id} className="glass rounded-xl p-4">
                  <div className="flex items-start gap-3">
                    {/* QR thumbnail on mobile */}
                    {w.qr_code && (
                      <button onClick={() => setQrWarga(w)} className="shrink-0" title="Lihat QR">
                        <img
                          src={getQRImageURL(w.qr_code)}
                          alt="QR"
                          className="w-14 h-14 rounded-lg border border-white/30 dark:border-white/10 object-cover"
                        />
                      </button>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-gray-900 dark:text-white truncate">{w.nama}</p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button onClick={() => openAnggota(w)} className="p-1.5 rounded-lg hover:bg-blue-500/10 transition-colors" title="Anggota Keluarga">
                            <Users className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                          </button>
                          <button onClick={() => openEdit(w)} className="p-1.5 rounded-lg hover:bg-white/40 dark:hover:bg-white/5 transition-colors" title="Edit">
                            <Pencil className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                          </button>
                          <button onClick={() => openDelete(w)} className="p-1.5 rounded-lg hover:bg-rose-500/10 transition-colors" title="Hapus">
                            <Trash2 className="w-4 h-4 text-red-600" />
                          </button>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                        <span className="px-2 py-0.5 text-xs rounded bg-blue-500/10 text-blue-700 dark:text-blue-400 font-medium">{w.blok}</span>
                        {w.agama && (
                          <span className="text-xs text-gray-500 dark:text-gray-400">{w.agama}</span>
                        )}
                        {w.kondisi_rumah && (
                          <span className={`px-2 py-0.5 text-xs rounded font-medium ${
                            w.kondisi_rumah === "Ditinggali" ? "bg-green-500/10 text-green-700 dark:text-green-400" :
                            w.kondisi_rumah === "Disewakan"  ? "bg-blue-500/10 text-blue-700 dark:text-blue-400" :
                            w.kondisi_rumah === "Rusak"      ? "bg-rose-500/10 text-rose-700 dark:text-rose-400" :
                            "bg-gray-500/10 text-gray-600 dark:text-gray-400"
                          }`}>{w.kondisi_rumah}</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3 mt-3 pt-3 border-t border-white/20 dark:border-white/5">
                    <div>
                      <p className="text-[11px] uppercase tracking-wide text-gray-400 dark:text-gray-500">Iuran/Bulan</p>
                      <p className="text-sm font-medium text-gray-900 dark:text-white">{formatIuran(w.iuran)}</p>
                    </div>
                    <div>
                      <p className="text-[11px] uppercase tracking-wide text-gray-400 dark:text-gray-500">Bayar Terakhir</p>
                      <p className={`text-sm ${w.last_payment ? "text-green-600 dark:text-green-400" : "text-gray-400 dark:text-gray-500"}`}>{formatLastPayment(w.last_payment)}</p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Desktop: table */}
          <div className="hidden lg:block">
            <Table columns={columns} data={filtered} />
          </div>

          <p className="text-sm text-gray-500 dark:text-gray-400 mt-3">
            {filtered.length === total
              ? `Total ${total} warga`
              : `Menampilkan ${filtered.length} dari ${total} warga`}
          </p>
        </>
      )}

      {/* ========== Modal: Create ========== */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Tambah Warga" size="md">
        <div className="space-y-4">
          {createError && (
            <div className="bg-rose-500/10 text-rose-700 dark:text-rose-400 text-sm p-3 rounded-xl border border-rose-500/20">
              {createError}
            </div>
          )}
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2 order-1">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Nama <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={createForm.nama}
                onChange={(e) => setCreateForm({ ...createForm, nama: e.target.value })}
                placeholder="Nama lengkap"
                className="w-full px-3 py-2 text-sm border border-white/30 dark:border-white/10 rounded-lg bg-white/50 dark:bg-white/5 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="order-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Blok <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={createForm.blok}
                onChange={(e) => setCreateForm({ ...createForm, blok: e.target.value })}
                placeholder="Cth: A1"
                className="w-full px-3 py-2 text-sm border border-white/30 dark:border-white/10 rounded-lg bg-white/50 dark:bg-white/5 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="order-4">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Agama
              </label>
              <select
                value={createForm.agama}
                onChange={(e) => setCreateForm({ ...createForm, agama: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-white/30 dark:border-white/10 rounded-lg bg-white/50 dark:bg-white/5 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {AGAMA_OPTIONS.map((agama) => (
                  <option key={agama} value={agama}>{agama || "- Tidak diisi -"}</option>
                ))}
              </select>
            </div>
            <div className="order-3">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                No. Telp
              </label>
              <input
                type="text"
                value={createForm.no_telp}
                onChange={(e) => setCreateForm({ ...createForm, no_telp: e.target.value })}
                placeholder="08xxxxxxxxxx"
                className="w-full px-3 py-2 text-sm border border-white/30 dark:border-white/10 rounded-lg bg-white/50 dark:bg-white/5 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="order-8">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Pemilik</label>
              <input type="text" value={createForm.pemilik} onChange={(e) => setCreateForm({ ...createForm, pemilik: e.target.value })} className="w-full px-3 py-2 text-sm border border-white/30 dark:border-white/10 rounded-lg bg-white/50 dark:bg-white/5 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div className="order-5">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Alamat Email</label>
              <input type="email" value={createForm.alamat_email} onChange={(e) => setCreateForm({ ...createForm, alamat_email: e.target.value })} className="w-full px-3 py-2 text-sm border border-white/30 dark:border-white/10 rounded-lg bg-white/50 dark:bg-white/5 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div className="order-7">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Iuran/Bulan (Rp)
              </label>
              <input
                type="number"
                min="0"
                value={createForm.iuran}
                onChange={(e) => setCreateForm({ ...createForm, iuran: e.target.value })}
                placeholder="0"
                className="w-full px-3 py-2 text-sm border border-white/30 dark:border-white/10 rounded-lg bg-white/50 dark:bg-white/5 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="order-6">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Status Rumah
              </label>
              <select
                value={createForm.kondisi_rumah}
                onChange={(e) => setCreateForm({ ...createForm, kondisi_rumah: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-white/30 dark:border-white/10 rounded-lg bg-white/50 dark:bg-white/5 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {KONDISI_OPTIONS.map((k) => (
                  <option key={k} value={k}>{k || "— Tidak diisi —"}</option>
                ))}
              </select>
            </div>
            <div className="order-9">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">No. Telepon Pemilik</label>
              <input type="text" value={createForm.no_telp_pemilik} onChange={(e) => setCreateForm({ ...createForm, no_telp_pemilik: e.target.value })} placeholder="08xxxxxxxxxx" className="w-full px-3 py-2 text-sm border border-white/30 dark:border-white/10 rounded-lg bg-white/50 dark:bg-white/5 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div className="col-span-2 order-10">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Notes</label>
              <textarea rows={3} value={createForm.notes} onChange={(e) => setCreateForm({ ...createForm, notes: e.target.value })} className="w-full px-3 py-2 text-sm border border-white/30 dark:border-white/10 rounded-lg bg-white/50 dark:bg-white/5 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-4 border-t border-white/20 dark:border-white/10">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Batal</Button>
            <Button onClick={handleCreate} loading={creating}>Simpan</Button>
          </div>
        </div>
      </Modal>

      {/* ========== Modal: Edit ========== */}
      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit Data Warga" size="md">
        <div className="space-y-4">
          {editError && (
            <div className="bg-rose-500/10 text-rose-700 dark:text-rose-400 text-sm p-3 rounded-xl border border-rose-500/20">
              {editError}
            </div>
          )}
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2 order-1">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Nama <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={editForm.nama}
                onChange={(e) => setEditForm({ ...editForm, nama: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-white/30 dark:border-white/10 rounded-lg bg-white/50 dark:bg-white/5 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="order-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Blok <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={editForm.blok}
                onChange={(e) => setEditForm({ ...editForm, blok: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-white/30 dark:border-white/10 rounded-lg bg-white/50 dark:bg-white/5 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="order-4">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Agama
              </label>
              <select
                value={editForm.agama}
                onChange={(e) => setEditForm({ ...editForm, agama: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-white/30 dark:border-white/10 rounded-lg bg-white/50 dark:bg-white/5 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {AGAMA_OPTIONS.map((agama) => (
                  <option key={agama} value={agama}>{agama || "- Tidak diisi -"}</option>
                ))}
              </select>
            </div>
            <div className="order-3">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                No. Telp
              </label>
              <input
                type="text"
                value={editForm.no_telp}
                onChange={(e) => setEditForm({ ...editForm, no_telp: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-white/30 dark:border-white/10 rounded-lg bg-white/50 dark:bg-white/5 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="order-8">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Pemilik</label>
              <input type="text" value={editForm.pemilik} onChange={(e) => setEditForm({ ...editForm, pemilik: e.target.value })} className="w-full px-3 py-2 text-sm border border-white/30 dark:border-white/10 rounded-lg bg-white/50 dark:bg-white/5 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div className="order-5">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Alamat Email</label>
              <input type="email" value={editForm.alamat_email} onChange={(e) => setEditForm({ ...editForm, alamat_email: e.target.value })} className="w-full px-3 py-2 text-sm border border-white/30 dark:border-white/10 rounded-lg bg-white/50 dark:bg-white/5 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div className="order-7">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Iuran/Bulan (Rp)
              </label>
              <input
                type="number"
                min="0"
                value={editForm.iuran}
                onChange={(e) => setEditForm({ ...editForm, iuran: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-white/30 dark:border-white/10 rounded-lg bg-white/50 dark:bg-white/5 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="order-6">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Status Rumah
              </label>
              <select
                value={editForm.kondisi_rumah}
                onChange={(e) => setEditForm({ ...editForm, kondisi_rumah: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-white/30 dark:border-white/10 rounded-lg bg-white/50 dark:bg-white/5 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {KONDISI_OPTIONS.map((k) => (
                  <option key={k} value={k}>{k || "— Tidak diisi —"}</option>
                ))}
              </select>
            </div>
            <div className="order-9">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">No. Telepon Pemilik</label>
              <input type="text" value={editForm.no_telp_pemilik} onChange={(e) => setEditForm({ ...editForm, no_telp_pemilik: e.target.value })} placeholder="08xxxxxxxxxx" className="w-full px-3 py-2 text-sm border border-white/30 dark:border-white/10 rounded-lg bg-white/50 dark:bg-white/5 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div className="col-span-2 order-10">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Notes</label>
              <textarea rows={3} value={editForm.notes} onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })} className="w-full px-3 py-2 text-sm border border-white/30 dark:border-white/10 rounded-lg bg-white/50 dark:bg-white/5 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-4 border-t border-white/20 dark:border-white/10">
            <Button variant="outline" onClick={() => setEditOpen(false)}>Batal</Button>
            <Button onClick={handleEdit} loading={editing}>Simpan Perubahan</Button>
          </div>
        </div>
      </Modal>

      {/* ========== Modal: Delete ========== */}
      <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} title="Hapus Warga" size="sm">
        <div className="space-y-4">
          <div className="bg-rose-500/10 rounded-xl border border-rose-500/20 p-4">
            <p className="text-sm text-rose-700 dark:text-rose-400">
              Apakah Anda yakin ingin menghapus warga{" "}
              <strong>{deletingWarga?.nama}</strong> — Blok{" "}
              <strong>{deletingWarga?.blok}</strong>?
            </p>
            <p className="text-xs text-rose-600 dark:text-rose-400 mt-2">
              Tindakan ini tidak dapat dibatalkan.
            </p>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setDeleteOpen(false)}>Batal</Button>
            <Button variant="danger" onClick={handleDelete} loading={deleting}>Hapus</Button>
          </div>
        </div>
      </Modal>

      {/* ========== Modal: Anggota Keluarga ========== */}
      <Modal
        open={!!anggotaWarga}
        onClose={() => setAnggotaWarga(null)}
        title={anggotaWarga ? `Anggota Keluarga — ${anggotaWarga.nama} (${anggotaWarga.blok})` : ""}
        size="lg"
      >
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button size="sm" onClick={openAnggotaCreate}>
              <Plus className="w-4 h-4 mr-1" />
              Tambah Anggota
            </Button>
          </div>

          {anggotaLoading ? (
            <div className="flex justify-center py-8">
              <div className="space-y-2 w-full"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-4 w-1/2" /></div>
            </div>
          ) : anggotaList.length === 0 ? (
            <p className="text-center text-gray-400 dark:text-gray-500 text-sm py-6">
              Belum ada anggota keluarga
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/20 dark:border-white/10 text-left">
                    <th className="pb-2 font-medium text-gray-600 dark:text-gray-400">Nama</th>
                    <th className="pb-2 font-medium text-gray-600 dark:text-gray-400">Status</th>
                    <th className="pb-2 font-medium text-gray-600 dark:text-gray-400">No. Telp</th>
                    <th className="pb-2 w-16"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 dark:divide-white/5">
                  {anggotaList.map((a) => (
                    <tr key={a.id}>
                      <td className="py-2 pr-4 text-gray-900 dark:text-white">{a.nama}</td>
                      <td className="py-2 pr-4 text-gray-600 dark:text-gray-400">{a.status_hubungan || "-"}</td>
                      <td className="py-2 pr-4 text-gray-600 dark:text-gray-400">{a.no_telp || "-"}</td>
                      <td className="py-2">
                        <div className="flex gap-1 justify-end">
                          <button
                            onClick={() => openAnggotaEdit(a)}
                            className="p-1 rounded hover:bg-white/30 dark:hover:bg-white/5 transition-colors"
                            title="Edit"
                          >
                            <Pencil className="w-3.5 h-3.5 text-gray-500 dark:text-gray-400" />
                          </button>
                          <button
                            onClick={() => setDeletingAnggota(a)}
                            className="p-1 rounded hover:bg-rose-500/10 transition-colors"
                            title="Hapus"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-red-500" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Modal>

      {/* ========== Modal: Anggota Form (Create/Edit) ========== */}
      <Modal
        open={anggotaFormOpen}
        onClose={() => setAnggotaFormOpen(false)}
        title={editingAnggota ? "Edit Anggota" : "Tambah Anggota"}
        size="sm"
      >
        <div className="space-y-4">
          {anggotaFormError && (
            <div className="bg-rose-500/10 text-rose-700 dark:text-rose-400 text-sm p-3 rounded-xl border border-rose-500/20">
              {anggotaFormError}
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Nama <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={anggotaForm.nama}
              onChange={(e) => setAnggotaForm({ ...anggotaForm, nama: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-white/30 dark:border-white/10 rounded-lg bg-white/50 dark:bg-white/5 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Status Hubungan
            </label>
            <input
              type="text"
              value={anggotaForm.status_hubungan}
              onChange={(e) => setAnggotaForm({ ...anggotaForm, status_hubungan: e.target.value })}
              placeholder="Istri / Anak / Ponakan / dll"
              className="w-full px-3 py-2 text-sm border border-white/30 dark:border-white/10 rounded-lg bg-white/50 dark:bg-white/5 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              No. Telp
            </label>
            <input
              type="text"
              value={anggotaForm.no_telp}
              onChange={(e) => setAnggotaForm({ ...anggotaForm, no_telp: e.target.value })}
              placeholder="08xxxxxxxxxx"
              className="w-full px-3 py-2 text-sm border border-white/30 dark:border-white/10 rounded-lg bg-white/50 dark:bg-white/5 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-white/20 dark:border-white/10">
            <Button variant="outline" onClick={() => setAnggotaFormOpen(false)}>Batal</Button>
            <Button onClick={handleAnggotaSave} loading={anggotaFormSaving}>Simpan</Button>
          </div>
        </div>
      </Modal>

      {/* ========== Modal: Hapus Anggota ========== */}
      <Modal
        open={!!deletingAnggota}
        onClose={() => setDeletingAnggota(null)}
        title="Hapus Anggota"
        size="sm"
      >
        <div className="space-y-4">
          <div className="bg-rose-500/10 rounded-xl border border-rose-500/20 p-4">
            <p className="text-sm text-rose-700 dark:text-rose-400">
              Hapus <strong>{deletingAnggota?.nama}</strong> dari daftar anggota keluarga?
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDeletingAnggota(null)}>Batal</Button>
            <Button variant="danger" onClick={handleAnggotaDelete} loading={anggotaDeleting}>Hapus</Button>
          </div>
        </div>
      </Modal>

      {/* ========== Modal: QR Code ========== */}
      <Modal open={!!qrWarga} onClose={() => setQrWarga(null)} title="QR Code Warga" size="sm">
        {qrWarga && (
          <div className="flex flex-col items-center gap-4">
            <div className="flex items-center gap-2 text-gray-500 dark:text-gray-400">
              <QrCode className="w-4 h-4" />
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                {qrWarga.nama}
              </span>
              <span className="px-2 py-0.5 text-xs rounded bg-blue-500/10 text-blue-700 dark:text-blue-400 font-medium">
                {qrWarga.blok}
              </span>
            </div>
            {qrWarga.qr_code ? (
              <img
                src={getQRImageURL(qrWarga.qr_code)}
                alt={`QR ${qrWarga.nama}`}
                className="w-56 h-56 rounded-2xl border border-white/30 dark:border-white/10 bg-white p-2"
              />
            ) : (
              <div className="w-56 h-56 rounded-2xl border border-white/30 dark:border-white/10 flex items-center justify-center text-gray-400">
                QR tidak tersedia
              </div>
            )}
            <p className="text-xs text-gray-400 dark:text-gray-500 text-center">
              Scan untuk identifikasi warga Perumahan Bukit Cendana
            </p>
            <Button
              onClick={() => handleDownloadQR(qrWarga)}
              disabled={!qrWarga.qr_code}
              className="w-full"
            >
              <Download className="w-4 h-4 mr-2" />
              Unduh QR Code
            </Button>
          </div>
        )}
      </Modal>
    </div>
  );
}

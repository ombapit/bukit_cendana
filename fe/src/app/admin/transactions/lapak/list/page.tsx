"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, Pencil, Plus, Printer, Search, Trash2 } from "lucide-react";
import { lapakService, lapakTransaksiService } from "@/lib/services";
import { printPaymentReceipt } from "@/lib/payment-receipt";
import type { Lapak, LapakTransaksi } from "@/types";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { SkeletonTable } from "@/components/ui/skeleton";

const methods = [{ value: "cash", label: "Cash" }, { value: "transfer", label: "Transfer" }, { value: "qris", label: "QRIS" }, { value: "lainnya", label: "Lainnya" }] as const;
const formatRupiah = (n: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 }).format(n || 0);
const formatPeriod = (period: string) => period?.length === 6 ? new Date(Number(period.slice(0, 4)), Number(period.slice(4, 6)) - 1, 1).toLocaleDateString("id-ID", { month: "long", year: "numeric" }) : "-";
const formatDate = (value: string) => value ? new Date(value).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" }) : "-";
const inputClass = "w-full rounded-lg border border-white/30 bg-white/50 px-3 py-2 text-sm text-gray-900 dark:border-white/10 dark:bg-white/5 dark:text-white";

export default function LapakTransactionPage() {
  const [rows, setRows] = useState<LapakTransaksi[]>([]); const [lapaks, setLapaks] = useState<Lapak[]>([]); const [loading, setLoading] = useState(true); const [search, setSearch] = useState(""); const [page, setPage] = useState(1); const [total, setTotal] = useState(0); const [totalPages, setTotalPages] = useState(1);
  const [open, setOpen] = useState(false); const [editing, setEditing] = useState<LapakTransaksi | null>(null); const [deleting, setDeleting] = useState<LapakTransaksi | null>(null); const [deleteOpen, setDeleteOpen] = useState(false); const [form, setForm] = useState({ lapak_id: "", tanggal_lapak: "", nominal: "", metode_pembayaran: "cash", created_at: "", gambar: null as File | null }); const [error, setError] = useState(""); const [busy, setBusy] = useState(false); const [success, setSuccess] = useState(""); const [receiptError, setReceiptError] = useState(""); const fileRef = useRef<HTMLInputElement>(null);
  const load = useCallback(async () => { setLoading(true); try { const result = await lapakTransaksiService.getAll(page, 20, search); setRows(result.data?.data || []); setTotal(result.data?.meta?.total || 0); setTotalPages(Math.max(1, result.data?.meta?.total_pages || 1)); } catch { setRows([]); } setLoading(false); }, [page, search]);
  useEffect(() => { load(); lapakService.getAll(1, 1000).then((result) => setLapaks(result.data?.data || [])).catch(() => setLapaks([])); }, [load]);
  const selectedLapak = useMemo(() => lapaks.find((item) => item.id === form.lapak_id), [lapaks, form.lapak_id]);
  const notify = (message: string) => { setSuccess(message); setTimeout(() => setSuccess(""), 3000); };
  const printReceipt = (row: LapakTransaksi) => {
    setReceiptError("");
    printPaymentReceipt({
      id: row.id,
      type: "Lapak",
      payer: row.lapak_nama,
      period: row.tanggal_lapak,
      amount: row.nominal,
      method: row.metode_pembayaran,
      paidAt: row.created_at,
    }).catch(() => setReceiptError("Gagal membuat kuitansi Lapak."));
  };
  const openCreate = () => { setEditing(null); setError(""); setForm({ lapak_id: "", tanggal_lapak: "", nominal: "", metode_pembayaran: "cash", created_at: "", gambar: null }); if (fileRef.current) fileRef.current.value = ""; setOpen(true); };
  const openEdit = (row: LapakTransaksi) => { setEditing(row); setError(""); setForm({ lapak_id: row.lapak_id, tanggal_lapak: row.tanggal_lapak ? `${row.tanggal_lapak.slice(0, 4)}-${row.tanggal_lapak.slice(4)}` : "", nominal: String(row.nominal), metode_pembayaran: row.metode_pembayaran || "lainnya", created_at: row.created_at?.slice(0, 10) || "", gambar: null }); if (fileRef.current) fileRef.current.value = ""; setOpen(true); };
  const save = async () => { if (!form.lapak_id || !form.tanggal_lapak) { setError("Lapak dan periode wajib dipilih"); return; } setBusy(true); setError(""); try { const data = new FormData(); if (!editing) data.append("lapak_id", form.lapak_id); data.append("tanggal_lapak", form.tanggal_lapak.replace("-", "")); data.append("nominal", String(Number(form.nominal) || 0)); data.append("metode_pembayaran", form.metode_pembayaran); if (form.created_at) data.append("created_at", form.created_at); if (form.gambar) data.append("gambar", form.gambar); if (editing) await lapakTransaksiService.update(editing.id, data); else await lapakTransaksiService.create(data); setOpen(false); notify(editing ? "Transaksi lapak diperbarui" : "Transaksi lapak berhasil ditambahkan"); await load(); } catch { setError("Gagal menyimpan transaksi. Periksa kemungkinan periode sudah dibayar."); } setBusy(false); };
  const remove = async () => { if (!deleting) return; setBusy(true); try { await lapakTransaksiService.delete(deleting.id); setDeleteOpen(false); setDeleting(null); notify("Transaksi lapak dihapus"); if (rows.length === 1 && page > 1) setPage(page - 1); else await load(); } catch { setError("Gagal menghapus transaksi"); } setBusy(false); };
  return <main className="space-y-6"><header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><h1 className="text-2xl font-bold text-gray-900 dark:text-white">Transaksi Lapak</h1><p className="text-sm text-gray-500 dark:text-gray-400">Pembayaran lapak otomatis tercatat sebagai pemasukan kategori Lapak.</p></div><Button onClick={openCreate}><Plus className="mr-2 h-4 w-4" />Tambah Pembayaran</Button></header>
    {success && <div className="rounded-xl border border-green-500/20 bg-green-500/10 p-3 text-sm text-green-700 dark:text-green-400">{success}</div>}
    {receiptError && <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-400">{receiptError}</div>}
    <section className="glass flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between"><div className="relative w-full sm:max-w-sm"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" /><input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Cari nama lapak atau periode..." className={`${inputClass} pl-10`} /></div><span className="text-sm text-gray-500">{total} transaksi</span></section>
    {loading ? <SkeletonTable rows={6} columns={6} /> : (
      <section className="glass overflow-hidden rounded-2xl">
        <div className="space-y-3 p-3 md:hidden">
          {rows.length === 0 ? <p className="py-8 text-center text-gray-500">Belum ada transaksi lapak.</p> : rows.map((row) => (
            <article key={row.id} className="rounded-xl border border-gray-200 p-4 dark:border-white/10">
              <div className="flex items-start justify-between gap-3">
                <div><h3 className="font-semibold text-gray-900 dark:text-white">{row.lapak_nama}</h3><p className="text-sm text-gray-500">{formatPeriod(row.tanggal_lapak)}</p></div>
                <strong className="text-sm text-green-600 dark:text-green-400">{formatRupiah(row.nominal)}</strong>
              </div>
              <p className="mt-2 text-xs text-gray-500">{row.metode_pembayaran} · {formatDate(row.created_at)}</p>
              <div className="mt-3 flex gap-2">
                <Button size="sm" variant="outline" onClick={() => printReceipt(row)} title="Cetak kuitansi Lapak" aria-label="Cetak kuitansi Lapak"><Printer className="h-4 w-4" /></Button>
                <Button size="sm" variant="outline" onClick={() => openEdit(row)} title="Edit"><Pencil className="h-4 w-4" /></Button>
                <Button size="sm" variant="danger" onClick={() => { setDeleting(row); setError(""); setDeleteOpen(true); }} title="Hapus"><Trash2 className="h-4 w-4" /></Button>
              </div>
            </article>
          ))}
        </div>
        <table className="hidden w-full text-sm md:table">
          <thead><tr className="border-b text-left"><th className="p-4">Lapak</th><th className="p-4">Periode</th><th className="p-4">Nominal</th><th className="p-4">Metode</th><th className="p-4">Dibuat</th><th className="p-4">Aksi</th></tr></thead>
          <tbody>{rows.map((row) => (
            <tr key={row.id} className="border-b border-white/5">
              <td className="p-4 font-medium">{row.lapak_nama}</td>
              <td className="p-4">{formatPeriod(row.tanggal_lapak)}</td>
              <td className="p-4 text-green-600 dark:text-green-400">{formatRupiah(row.nominal)}</td>
              <td className="p-4 capitalize">{row.metode_pembayaran}</td>
              <td className="p-4 whitespace-nowrap">{formatDate(row.created_at)}</td>
              <td className="p-4"><div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => printReceipt(row)} title="Cetak kuitansi Lapak" aria-label="Cetak kuitansi Lapak"><Printer className="h-4 w-4" /></Button>
                <Button size="sm" variant="outline" onClick={() => openEdit(row)} title="Edit"><Pencil className="h-4 w-4" /></Button>
                <Button size="sm" variant="danger" onClick={() => { setDeleting(row); setError(""); setDeleteOpen(true); }} title="Hapus"><Trash2 className="h-4 w-4" /></Button>
              </div></td>
            </tr>
          ))}</tbody>
        </table>
        <div className="flex items-center justify-between border-t p-4 text-sm"><button disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded-lg px-3 py-2 disabled:opacity-40">Sebelumnya</button><span>Halaman {page} dari {totalPages}</span><button disabled={page >= totalPages} onClick={() => setPage(page + 1)} className="rounded-lg px-3 py-2 disabled:opacity-40">Berikutnya</button></div>
      </section>
    )}
    <Modal open={open} onClose={() => setOpen(false)} title={editing ? "Edit Transaksi Lapak" : "Tambah Pembayaran Lapak"} size="md"><div className="space-y-4"><label className="block text-sm font-medium">Lapak<select disabled={Boolean(editing)} value={form.lapak_id} onChange={(e) => { const lapak = lapaks.find((item) => item.id === e.target.value); setForm({ ...form, lapak_id: e.target.value, nominal: lapak ? String(lapak.iuran) : form.nominal }); }} className={`${inputClass} mt-1`}><option value="">Pilih lapak</option>{lapaks.map((lapak) => <option key={lapak.id} value={lapak.id}>{lapak.nama}</option>)}</select></label><label className="block text-sm font-medium">Periode<input type="month" value={form.tanggal_lapak} onChange={(e) => setForm({ ...form, tanggal_lapak: e.target.value })} className={`${inputClass} mt-1`} /></label><label className="block text-sm font-medium">Nominal<input type="number" min="0" value={form.nominal} onChange={(e) => setForm({ ...form, nominal: e.target.value })} className={`${inputClass} mt-1`} />{selectedLapak && !editing && <span className="mt-1 block text-xs text-gray-500">Iuran master: {formatRupiah(selectedLapak.iuran)}</span>}</label><label className="block text-sm font-medium">Metode Pembayaran<select value={form.metode_pembayaran} onChange={(e) => setForm({ ...form, metode_pembayaran: e.target.value })} className={`${inputClass} mt-1`}>{methods.map((method) => <option key={method.value} value={method.value}>{method.label}</option>)}</select></label><label className="block text-sm font-medium">Tanggal Dibuat<input type="date" value={form.created_at} onChange={(e) => setForm({ ...form, created_at: e.target.value })} className={`${inputClass} mt-1`} /></label><label className="block text-sm font-medium">Bukti Pembayaran<input ref={fileRef} type="file" accept="image/*,.pdf" onChange={(e) => setForm({ ...form, gambar: e.target.files?.[0] || null })} className="mt-1 block w-full text-sm" /></label>{error && <p className="text-sm text-red-600">{error}</p>}<div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setOpen(false)}>Batal</Button><Button onClick={save} loading={busy}>Simpan</Button></div></div></Modal>
    <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} title="Hapus Transaksi Lapak" size="sm"><p className="text-sm text-gray-600 dark:text-gray-300">Yakin ingin menghapus transaksi <strong>{deleting?.lapak_nama}</strong> periode <strong>{deleting && formatPeriod(deleting.tanggal_lapak)}</strong>?</p>{error && <p className="mt-3 text-sm text-red-600">{error}</p>}<div className="mt-5 flex justify-end gap-2"><Button variant="outline" onClick={() => setDeleteOpen(false)}>Batal</Button><Button variant="danger" onClick={remove} loading={busy}>Hapus</Button></div></Modal>
  </main>;
}

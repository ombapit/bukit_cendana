"use client";

import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Send } from "lucide-react";
import { wargaService, wargaUpdateService } from "@/lib/services";
import type { WargaWithLastPayment } from "@/types";
import { Button } from "@/components/ui/button";

const AGAMA_OPTIONS = ["", "Islam", "Kristen", "Katolik", "Hindu", "Buddha", "Konghucu"];
const KONDISI_OPTIONS = ["", "Ditinggali", "Kosong", "Disewakan", "Rusak"];
const inputClass = "w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 dark:border-white/10 dark:bg-white/5 dark:text-white";
const emptyForm = { nama: "", blok: "", no_telp: "", pemilik: "", alamat_email: "", agama: "", iuran: "", kondisi_rumah: "" };

export default function InputWargaPage() {
  const [wargas, setWargas] = useState<WargaWithLastPayment[]>([]);
  const [blok, setBlok] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => { wargaService.getAll(1, 1000).then((res) => setWargas(res.data?.data || [])).catch(() => setError("Data blok gagal dimuat")).finally(() => setLoading(false)); }, []);
  const selected = useMemo(() => wargas.find((item) => item.id === blok), [wargas, blok]);
  const chooseBlok = (id: string) => {
    setBlok(id); setError(""); setSuccess("");
    const warga = wargas.find((item) => item.id === id);
    setForm(warga ? { nama: warga.nama || "", blok: warga.blok || "", no_telp: warga.no_telp || "", pemilik: warga.pemilik || "", alamat_email: warga.alamat_email || "", agama: warga.agama || "", iuran: String(warga.iuran || 0), kondisi_rumah: warga.kondisi_rumah || "" } : emptyForm);
  };
  const submit = async () => {
    if (!selected || !form.nama.trim() || !form.blok.trim()) { setError("Blok dan nama wajib diisi"); return; }
    setSaving(true); setError(""); setSuccess("");
    try {
      await wargaUpdateService.create({ warga_id: selected.id, nama: form.nama.trim(), blok: form.blok.trim(), no_telp: form.no_telp.trim(), pemilik: form.pemilik.trim(), alamat_email: form.alamat_email.trim(), agama: form.agama, iuran: Number(form.iuran) || 0, kondisi_rumah: form.kondisi_rumah });
      setSuccess("Perubahan berhasil dikirim dan menunggu persetujuan admin.");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch { setError("Pengajuan gagal dikirim. Silakan coba lagi."); }
    setSaving(false);
  };
  return <main className="mx-auto max-w-3xl space-y-6 px-4 py-8">
    <header><h1 className="text-2xl font-bold text-gray-900 dark:text-white">Input Data Warga</h1><p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Pilih blok, periksa data, lalu kirim perubahan untuk disetujui admin.</p></header>
    {success && <div className="flex items-start gap-2 rounded-xl border border-green-500/20 bg-green-500/10 p-4 text-sm text-green-700 dark:text-green-400"><CheckCircle2 className="h-5 w-5 shrink-0" />{success}</div>}
    {error && <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-400">{error}</div>}
    <section className="glass rounded-2xl p-5">
      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Pilih Blok <span className="text-red-500">*</span><select value={blok} onChange={(e) => chooseBlok(e.target.value)} disabled={loading} className={`${inputClass} mt-1`}><option value="">{loading ? "Memuat blok..." : "Pilih nama dan blok"}</option>{wargas.map((warga) => <option key={warga.id} value={warga.id}>{warga.nama} — {warga.blok}</option>)}</select></label>
      {selected && <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Nama <span className="text-red-500">*</span><input value={form.nama} onChange={(e) => setForm({ ...form, nama: e.target.value })} className={`${inputClass} mt-1`} /></label>
        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Blok <span className="text-red-500">*</span><input value={form.blok} onChange={(e) => setForm({ ...form, blok: e.target.value })} className={`${inputClass} mt-1`} /></label>
        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Pemilik<input value={form.pemilik} onChange={(e) => setForm({ ...form, pemilik: e.target.value })} className={`${inputClass} mt-1`} /></label>
        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Alamat Email<input type="email" value={form.alamat_email} onChange={(e) => setForm({ ...form, alamat_email: e.target.value })} className={`${inputClass} mt-1`} /></label>
        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">No. Telepon<input value={form.no_telp} onChange={(e) => setForm({ ...form, no_telp: e.target.value })} className={`${inputClass} mt-1`} /></label>
        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Agama<select value={form.agama} onChange={(e) => setForm({ ...form, agama: e.target.value })} className={`${inputClass} mt-1`}>{AGAMA_OPTIONS.map((item) => <option key={item} value={item}>{item || "- Tidak diisi -"}</option>)}</select></label>
        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Iuran/Bulan (Rp)<input type="number" min="0" value={form.iuran} onChange={(e) => setForm({ ...form, iuran: e.target.value })} className={`${inputClass} mt-1`} /></label>
        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Kondisi Rumah<select value={form.kondisi_rumah} onChange={(e) => setForm({ ...form, kondisi_rumah: e.target.value })} className={`${inputClass} mt-1`}>{KONDISI_OPTIONS.map((item) => <option key={item} value={item}>{item || "- Tidak diisi -"}</option>)}</select></label>
      </div>}
      {selected && <div className="mt-6 flex justify-end"><Button onClick={submit} loading={saving}><Send className="mr-2 h-4 w-4" />Kirim Pengajuan</Button></div>}
    </section>
  </main>;
}

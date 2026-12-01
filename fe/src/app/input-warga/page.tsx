"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Send, X } from "lucide-react";
import { wargaService, wargaUpdateService } from "@/lib/services";
import type { WargaLookup, WargaResponse } from "@/types";
import { Button } from "@/components/ui/button";

const AGAMA_OPTIONS = ["", "Islam", "Kristen", "Katolik", "Hindu", "Buddha", "Konghucu"];
const KONDISI_OPTIONS = ["", "Ditinggali", "Kosong", "Disewakan", "Rusak"];
const inputClass = "w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 dark:border-white/10 dark:bg-white/5 dark:text-white";
const emptyForm = { nama: "", blok: "", no_telp: "", agama: "", pemilik: "", no_telp_pemilik: "", alamat_email: "", kondisi_rumah: "", notes: "" };

function WargaCombobox({
  results,
  selectedId,
  selectedLabel,
  disabled,
  searchLoading,
  onSearch,
  onSelect,
}: {
  results: WargaLookup[];
  selectedId: string;
  selectedLabel: string;
  disabled?: boolean;
  searchLoading?: boolean;
  onSearch: (query: string) => void;
  onSelect: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    };
  }, []);

  const handleSearch = (value: string) => {
    setQuery(value);
    setOpen(true);
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    if (value.trim().length < 2) {
      onSearch(value);
      return;
    }
    searchTimerRef.current = setTimeout(() => onSearch(value), 300);
  };

  return (
    <div ref={containerRef} className="relative mt-1">
      <div className="relative">
        <input
          type="text"
          placeholder={disabled ? "Memuat..." : "Ketik minimal 2 karakter nama atau blok..."}
          disabled={disabled}
          onFocus={() => { setOpen(true); onSearch(query); }}
          onChange={(event) => handleSearch(event.target.value)}
          value={open ? query : selectedLabel}
          className={`${inputClass} pr-8`}
          role="combobox"
          aria-expanded={open}
          aria-autocomplete="list"
        />
        {selectedId && !disabled && (
          <button
            type="button"
            aria-label="Hapus pilihan warga"
            onClick={() => { onSelect(""); setQuery(""); setOpen(false); }}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      {open && !disabled && (
        <ul className="absolute z-50 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border border-gray-200 bg-white py-1 text-sm shadow-lg dark:border-white/10 dark:bg-gray-900">
          {searchLoading ? (
            <li className="px-3 py-2 text-gray-500 dark:text-gray-400">Mencari...</li>
          ) : query.trim().length < 2 ? (
            <li className="px-3 py-2 text-gray-500 dark:text-gray-400">Ketik minimal 2 karakter</li>
          ) : results.length === 0 ? (
            <li className="px-3 py-2 text-gray-500 dark:text-gray-400">Tidak ditemukan</li>
          ) : results.map((item) => (
            <li
              key={item.id}
              onMouseDown={() => { onSelect(item.id); setQuery(""); setOpen(false); }}
              className={`cursor-pointer px-3 py-2 hover:bg-blue-500/10 ${item.id === selectedId ? "bg-blue-500/10 font-medium text-blue-700 dark:text-blue-400" : "text-gray-900 dark:text-white"}`}
            >
              {item.nama} <span className="text-gray-500 dark:text-gray-400">— {item.blok}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function InputWargaPage() {
  const [results, setResults] = useState<WargaLookup[]>([]);
  const [blok, setBlok] = useState("");
  const [selected, setSelected] = useState<WargaResponse | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const searchWarga = (query: string) => {
    if (query.trim().length < 2) { setResults([]); setSearchLoading(false); return; }
    setSearchLoading(true);
    wargaService.search(query).then((res) => setResults(res.data?.data || [])).catch(() => setError("Pencarian warga gagal dilakukan")).finally(() => setSearchLoading(false));
  };
  const chooseBlok = async (id: string) => {
    setBlok(id); setError(""); setSuccess("");
    if (!id) { setSelected(null); setForm(emptyForm); return; }
    setLoading(true);
    try {
      const res = await wargaService.getById(id);
      const warga = res.data?.data;
      setSelected(warga || null);
      setForm(warga ? { nama: warga.nama || "", blok: warga.blok || "", no_telp: warga.no_telp || "", agama: warga.agama || "", pemilik: warga.pemilik || "", no_telp_pemilik: warga.no_telp_pemilik || "", alamat_email: warga.alamat_email || "", kondisi_rumah: warga.kondisi_rumah || "", notes: warga.notes || "" } : emptyForm);
    } catch { setSelected(null); setForm(emptyForm); setError("Data warga gagal dimuat"); }
    finally { setLoading(false); }
  };
  const submit = async () => {
    if (!selected || !form.nama.trim() || !form.blok.trim()) { setError("Blok dan nama wajib diisi"); return; }
    setSaving(true); setError(""); setSuccess("");
    try {
      await wargaUpdateService.create({ warga_id: selected.id, nama: form.nama.trim(), blok: form.blok.trim(), no_telp: form.no_telp.trim(), agama: form.agama, pemilik: form.pemilik.trim(), no_telp_pemilik: form.no_telp_pemilik.trim(), alamat_email: form.alamat_email.trim(), kondisi_rumah: form.kondisi_rumah, notes: form.notes.trim() });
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
      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Pilih Blok <span className="text-red-500">*</span><WargaCombobox results={results} selectedId={blok} selectedLabel={selected ? `${selected.nama} — ${selected.blok}` : ""} disabled={loading} searchLoading={searchLoading} onSearch={searchWarga} onSelect={chooseBlok} /></label>
      {selected && <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Nama <span className="text-red-500">*</span><input value={form.nama} onChange={(e) => setForm({ ...form, nama: e.target.value })} className={`${inputClass} mt-1`} /></label>
        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Blok <span className="text-red-500">*</span><input value={form.blok} onChange={(e) => setForm({ ...form, blok: e.target.value })} className={`${inputClass} mt-1`} /></label>
        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">No. Telepon<input value={form.no_telp} onChange={(e) => setForm({ ...form, no_telp: e.target.value })} className={`${inputClass} mt-1`} /></label>
        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Agama<select value={form.agama} onChange={(e) => setForm({ ...form, agama: e.target.value })} className={`${inputClass} mt-1`}>{AGAMA_OPTIONS.map((item) => <option key={item} value={item}>{item || "- Tidak diisi -"}</option>)}</select></label>
        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Alamat Email<input type="email" value={form.alamat_email} onChange={(e) => setForm({ ...form, alamat_email: e.target.value })} className={`${inputClass} mt-1`} /></label>
        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Status Rumah<select value={form.kondisi_rumah} onChange={(e) => setForm({ ...form, kondisi_rumah: e.target.value })} className={`${inputClass} mt-1`}>{KONDISI_OPTIONS.map((item) => <option key={item} value={item}>{item || "- Tidak diisi -"}</option>)}</select></label>
        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Pemilik<input value={form.pemilik} onChange={(e) => setForm({ ...form, pemilik: e.target.value })} className={`${inputClass} mt-1`} /></label>
        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">No. Telepon Pemilik<input value={form.no_telp_pemilik} onChange={(e) => setForm({ ...form, no_telp_pemilik: e.target.value })} className={`${inputClass} mt-1`} /></label>
        <label className="text-sm font-medium text-gray-700 dark:text-gray-300 sm:col-span-2">Notes<textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className={`${inputClass} mt-1 resize-y`} /></label>
      </div>}
      {selected && <div className="mt-6 flex justify-end"><Button onClick={submit} loading={saving}><Send className="mr-2 h-4 w-4" />Kirim Pengajuan</Button></div>}
    </section>
  </main>;
}

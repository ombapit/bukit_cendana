"use client";

import { useEffect, useState, useCallback } from "react";
import { wargaService } from "@/lib/services";
import { Table } from "@/components/ui/table";
import type { WargaWithLastPayment } from "@/types";
import { Search, ArrowLeft } from "lucide-react";
import { useLocale } from "@/contexts/locale-context";
import { PublicNavbar } from "@/components/public-navbar";
import { PublicFooter } from "@/components/public-footer";
import Link from "next/link";
import { SkeletonList } from "@/components/ui/skeleton";

const bulanIndonesia: Record<string, string> = {
  "01": "Januari",
  "02": "Februari",
  "03": "Maret",
  "04": "April",
  "05": "Mei",
  "06": "Juni",
  "07": "Juli",
  "08": "Agustus",
  "09": "September",
  "10": "Oktober",
  "11": "November",
  "12": "Desember",
};

function formatTanggalIPL(tanggal: string): string {
  if (!tanggal || tanggal.length !== 6) return "-";
  const tahun = tanggal.substring(0, 4);
  const bulan = tanggal.substring(4, 6);
  return `${bulanIndonesia[bulan] || bulan} ${tahun}`;
}

function monthsSince(yyyymm: string): number {
  if (!yyyymm || yyyymm.length !== 6) return 999;
  const year = parseInt(yyyymm.substring(0, 4), 10);
  const month = parseInt(yyyymm.substring(4, 6), 10);
  const now = new Date();
  return (now.getFullYear() - year) * 12 + (now.getMonth() + 1 - month);
}

function getCardStyle(lastPayment: string) {
  const late = monthsSince(lastPayment);
  if (late > 3) return {
    card: "bg-red-100 dark:bg-red-900/50 border border-red-300 dark:border-red-700 rounded-xl p-4",
    name: "font-semibold text-red-900 dark:text-red-100 truncate",
    phone: "text-xs text-red-600 dark:text-red-400 mt-0.5 truncate",
    blok: "shrink-0 px-2.5 py-1 bg-red-300 dark:bg-red-800 text-red-900 dark:text-red-200 rounded-md text-xs font-semibold whitespace-nowrap",
    divider: "grid grid-cols-2 gap-3 mt-3 pt-3 border-t border-red-300/70 dark:border-red-700/60",
    label: "text-[11px] uppercase tracking-wide text-red-500 dark:text-red-400",
    value: "text-sm font-medium text-red-900 dark:text-red-100 truncate",
    valueAlt: "text-sm text-red-800 dark:text-red-200 truncate",
  };
  if (late > 2) return {
    card: "bg-amber-100 dark:bg-amber-900/50 border border-amber-300 dark:border-amber-600 rounded-xl p-4",
    name: "font-semibold text-amber-900 dark:text-amber-100 truncate",
    phone: "text-xs text-amber-700 dark:text-amber-400 mt-0.5 truncate",
    blok: "shrink-0 px-2.5 py-1 bg-amber-300 dark:bg-amber-800 text-amber-900 dark:text-amber-200 rounded-md text-xs font-semibold whitespace-nowrap",
    divider: "grid grid-cols-2 gap-3 mt-3 pt-3 border-t border-amber-300/70 dark:border-amber-600/60",
    label: "text-[11px] uppercase tracking-wide text-amber-600 dark:text-amber-400",
    value: "text-sm font-medium text-amber-900 dark:text-amber-100 truncate",
    valueAlt: "text-sm text-amber-800 dark:text-amber-200 truncate",
  };
  return {
    card: "glass rounded-xl p-4",
    name: "font-semibold text-gray-900 dark:text-white truncate",
    phone: "text-xs text-gray-500 dark:text-gray-400 mt-0.5 truncate",
    blok: "shrink-0 px-2.5 py-1 bg-red-700/10 text-red-700 dark:bg-red-700/20 dark:text-red-400 rounded-md text-xs font-semibold whitespace-nowrap",
    divider: "grid grid-cols-2 gap-3 mt-3 pt-3 border-t border-white/20 dark:border-white/5",
    label: "text-[11px] uppercase tracking-wide text-gray-400 dark:text-gray-500",
    value: "text-sm font-medium text-gray-900 dark:text-white truncate",
    valueAlt: "text-sm text-gray-900 dark:text-white truncate",
  };
}

export default function WargaPage() {
  const { t } = useLocale();
  const [warga, setWarga] = useState<WargaWithLastPayment[]>([]);
  const [allWarga, setAllWarga] = useState<WargaWithLastPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [blokFilter, setBlokFilter] = useState("");
  const [agamaFilter, setAgamaFilter] = useState("");
  const [tunggakanFilter, setTunggakanFilter] = useState("");
  const [kondisiFilter, setKondisiFilter] = useState("");

  const fetchWarga = useCallback(async () => {
    setLoading(true);
    try {
      const res = await wargaService.getAll(1, 1000, tunggakanFilter ? parseInt(tunggakanFilter) : undefined);
      const data = res.data?.data || [];
      setWarga(data);
      if (!tunggakanFilter) {
        setAllWarga(data);
      }
    } catch {
      setWarga([]);
    }
    setLoading(false);
  }, [tunggakanFilter]);

  useEffect(() => {
    fetchWarga();
  }, [fetchWarga]);

  const allBlocksSource = allWarga.length > 0 ? allWarga : warga;
  const allBlocks = [...new Set(allBlocksSource.map((w) => w.blok.split("/")[0].trim()))].sort();
  const allAgama = [...new Set(allBlocksSource.map((w) => (w.agama || "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "id"));

  const matchesClientFilters = (w: WargaWithLastPayment) => {
    const matchSearch =
      !search ||
      w.nama.toLowerCase().includes(search.toLowerCase()) ||
      w.blok.toLowerCase().includes(search.toLowerCase());
    const matchBlok = !blokFilter || w.blok.startsWith(blokFilter);
    const matchAgama = !agamaFilter || (w.agama || "").trim() === agamaFilter;
    const matchKondisi = !kondisiFilter || (w.kondisi_rumah || "") === kondisiFilter;
    return matchSearch && matchBlok && matchAgama && matchKondisi;
  };

  const filteredWarga = warga
    .filter(matchesClientFilters)
    .sort((a, b) => a.blok.localeCompare(b.blok, "id", { numeric: true, sensitivity: "base" }));

  const summarySource = tunggakanFilter && allWarga.length > 0 ? allWarga : warga;
  const summaryTotal = summarySource.filter(matchesClientFilters).length;

  const columns = [
    {
      key: "nama",
      header: t.common.name,
      render: (w: WargaWithLastPayment) => (
        <div>
          <p className="font-medium text-gray-900 dark:text-white">{w.nama}</p>
        </div>
      ),
    },
    {
      key: "blok",
      header: "Blok",
      render: (w: WargaWithLastPayment) => (
        <span className="px-2 py-1 bg-red-700/10 text-red-700 dark:bg-red-700/20 dark:text-red-400 rounded text-sm whitespace-nowrap">
          {w.blok}
        </span>
      ),
    },
    {
      key: "kondisi_rumah",
      header: "Status Rumah",
      render: (w: WargaWithLastPayment) => {
        const k = w.kondisi_rumah;
        if (!k) return <span className="text-gray-400 text-xs">-</span>;
        const colors: Record<string, string> = {
          "Ditinggali": "bg-green-500/10 text-green-700 dark:text-green-400",
          "Kosong":     "bg-gray-500/10 text-gray-600 dark:text-gray-400",
          "Disewakan":  "bg-blue-500/10 text-blue-700 dark:text-blue-400",
          "Rusak":      "bg-rose-500/10 text-rose-700 dark:text-rose-400",
        };
        return <span className={`px-2 py-0.5 rounded text-xs font-medium ${colors[k] ?? ""}`}>{k}</span>;
      },
    },
    {
      key: "iuran",
      header: "Iuran/Bulan",
      render: (w: WargaWithLastPayment) => (
        <span className="text-gray-900 dark:text-white font-medium">
          {w.iuran > 0 ? `Rp ${w.iuran.toLocaleString("id-ID")}` : "-"}
        </span>
      ),
    },
    {
      key: "last_payment",
      header: "Pembayaran IPL Terakhir",
      render: (w: WargaWithLastPayment) => (
        <span className="text-gray-900 dark:text-white">
          {formatTanggalIPL(w.last_payment)}
        </span>
      ),
    },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      <PublicNavbar />

      <div className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="mb-8">
          <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors mb-4">
            <ArrowLeft className="w-4 h-4" />
            Kembali
          </Link>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">{t.landing.features.warga.title}</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1 text-sm">
            Daftar penghuni resmi Perumahan Bukit Cendana beserta status pembayaran IPL terakhir.
          </p>
          <div className="flex flex-wrap items-center gap-3 mt-3">
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-red-400 dark:bg-red-500 shrink-0" />
              <span className="text-xs text-gray-500 dark:text-gray-400">Tunggakan &gt; 3 bulan</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-amber-400 dark:bg-amber-500 shrink-0" />
              <span className="text-xs text-gray-500 dark:text-gray-400">Tunggakan &gt; 2 bulan</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-white border border-gray-200 dark:border-gray-600 shrink-0" />
              <span className="text-xs text-gray-500 dark:text-gray-400">Pembayaran lancar</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:flex gap-3 mb-4">
          <div className="col-span-2 lg:flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 dark:text-gray-500" />
            <input
              type="text"
              placeholder="Cari nama atau blok..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-sm border border-white/30 dark:border-white/10 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 bg-transparent backdrop-blur-sm text-gray-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-gray-500"
            />
          </div>
          <select
            value={blokFilter}
            onChange={(e) => setBlokFilter(e.target.value)}
            className="min-w-0 lg:w-auto px-3 py-2 text-sm border border-white/30 dark:border-white/10 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 bg-white/50 dark:bg-white/5 text-gray-900 dark:text-white"
          >
            <option value="">Semua Blok</option>
            {allBlocks.map((blok) => (
              <option key={blok} value={blok}>{blok}</option>
            ))}
          </select>
          <select
            value={agamaFilter}
            onChange={(e) => setAgamaFilter(e.target.value)}
            className="min-w-0 lg:w-auto px-3 py-2 text-sm border border-white/30 dark:border-white/10 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 bg-white/50 dark:bg-white/5 text-gray-900 dark:text-white"
          >
            <option value="">Semua Agama</option>
            {allAgama.map((agama) => (
              <option key={agama} value={agama}>{agama}</option>
            ))}
          </select>
          <select
            value={tunggakanFilter}
            onChange={(e) => setTunggakanFilter(e.target.value)}
            className="min-w-0 lg:w-auto px-3 py-2 text-sm border border-white/30 dark:border-white/10 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 bg-white/50 dark:bg-white/5 text-gray-900 dark:text-white"
          >
            <option value="">Semua Pembayaran</option>
            <option value="2">Tunggakan &gt; 2 Bulan</option>
            <option value="3">Tunggakan &gt; 3 Bulan</option>
            <option value="4">Tunggakan 4+ Bulan</option>
          </select>
          <select
            value={kondisiFilter}
            onChange={(e) => setKondisiFilter(e.target.value)}
            className="min-w-0 lg:w-auto px-3 py-2 text-sm border border-white/30 dark:border-white/10 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 bg-white/50 dark:bg-white/5 text-gray-900 dark:text-white"
          >
            <option value="">Semua Status Rumah</option>
            <option value="Ditinggali">Ditinggali</option>
            <option value="Kosong">Kosong</option>
            <option value="Disewakan">Disewakan</option>
            <option value="Rusak">Rusak</option>
          </select>
        </div>

        {loading ? (
          <SkeletonList rows={5} />
        ) : (
          <>
            {/* Mobile & tablet: card list */}
            <div className="lg:hidden space-y-3">
              {filteredWarga.length === 0 ? (
                <p className="text-center text-gray-500 dark:text-gray-400 py-8">Tidak ada data</p>
              ) : (
                filteredWarga.map((w) => {
                  const s = getCardStyle(w.last_payment);
                  return (
                    <div key={w.id} className={s.card}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <p className={s.name}>{w.nama}</p>
                        </div>
                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <span className={s.blok}>{w.blok}</span>
                          {w.kondisi_rumah && (
                            <span className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                              w.kondisi_rumah === "Ditinggali" ? "bg-green-500/15 text-green-700 dark:text-green-400" :
                              w.kondisi_rumah === "Kosong" ? "bg-gray-500/15 text-gray-600 dark:text-gray-400" :
                              w.kondisi_rumah === "Rusak" ? "bg-rose-500/15 text-rose-700 dark:text-rose-400" :
                              "bg-blue-500/15 text-blue-700 dark:text-blue-400"
                            }`}>{w.kondisi_rumah}</span>
                          )}
                        </div>
                      </div>
                      <div className={s.divider}>
                        <div className="min-w-0">
                          <p className={s.label}>Iuran/Bulan</p>
                          <p className={s.value}>
                            {w.iuran > 0 ? `Rp ${w.iuran.toLocaleString("id-ID")}` : "-"}
                          </p>
                        </div>
                        <div className="min-w-0">
                          <p className={s.label}>Bayar Terakhir</p>
                          <p className={s.valueAlt}>{formatTanggalIPL(w.last_payment)}</p>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Desktop: table */}
            <div className="hidden lg:block glass rounded-2xl overflow-hidden">
              <Table
                columns={columns}
                data={filteredWarga}
                rowClassName={(w) => {
                  const late = monthsSince(w.last_payment);
                  if (late > 3) return "bg-red-100 dark:bg-red-900/40";
                  if (late > 2) return "bg-amber-100 dark:bg-amber-900/40";
                  return "";
                }}
              />
            </div>

            <p className="text-sm text-gray-500 dark:text-gray-400 mt-4">
              Menampilkan {filteredWarga.length} dari {summaryTotal || filteredWarga.length} warga
            </p>
          </>
        )}
      </div>
      <PublicFooter />
    </div>
  );
}

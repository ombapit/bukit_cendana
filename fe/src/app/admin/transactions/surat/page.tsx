"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Download, Eye, FileText, Pencil, X } from "lucide-react";
import { jsPDF } from "jspdf";
import { embedPdfSerif } from "@/lib/pdf-fonts";
import { suratService } from "@/lib/services";
import type { Surat } from "@/types";
import { Button } from "@/components/ui/button";
import { PermissionGuard } from "@/components/admin/permission-guard";
import { SkeletonTable } from "@/components/ui/skeleton";

type JenisSurat = Surat["jenis_surat"];
type DetailData = Record<string, unknown>;
type SpecialField = { key: string; label: string; type?: "text" | "date" | "number"; multiline?: boolean; options?: string[] };

const JENIS_LABEL: Record<JenisSurat, string> = {
  pengantar: "Pengantar",
  keterangan: "Keterangan",
  domisili: "Domisili",
  kematian: "Kematian",
  pindah: "Pindah",
};

const SPECIAL_FIELDS: Record<JenisSurat, SpecialField[]> = {
  pengantar: [
    { key: "tempat_lahir", label: "Tempat Lahir" },
    { key: "tanggal_lahir", label: "Tanggal Lahir", type: "date" },
    { key: "jenis_kelamin", label: "Jenis Kelamin", options: ["Laki-laki", "Perempuan"] },
    { key: "agama", label: "Agama" },
    { key: "kewarganegaraan", label: "Kewarganegaraan" },
    { key: "pekerjaan", label: "Pekerjaan" },
  ],
  keterangan: [
    { key: "tempat_lahir", label: "Tempat Lahir" },
    { key: "tanggal_lahir", label: "Tanggal Lahir", type: "date" },
    { key: "jenis_kelamin", label: "Jenis Kelamin", options: ["Laki-laki", "Perempuan"] },
    { key: "agama", label: "Agama" },
    { key: "kewarganegaraan", label: "Kewarganegaraan" },
    { key: "pekerjaan", label: "Pekerjaan" },
    { key: "hal_yang_diterangkan", label: "Hal yang Diterangkan", multiline: true },
  ],
  domisili: [
    { key: "jenis_kelamin", label: "Jenis Kelamin", options: ["Laki-laki", "Perempuan"] },
    { key: "tempat_lahir", label: "Tempat Lahir" },
    { key: "tanggal_lahir", label: "Tanggal Lahir", type: "date" },
    { key: "agama", label: "Agama" },
    { key: "status_perkawinan", label: "Status Perkawinan", options: ["Belum kawin", "Kawin", "Cerai hidup", "Cerai mati"] },
    { key: "pekerjaan", label: "Pekerjaan" },
    { key: "kewarganegaraan", label: "Kewarganegaraan" },
    { key: "blok", label: "Blok / Nomor Rumah" },
    { key: "alamat_domisili", label: "Alamat Domisili", multiline: true },
    { key: "mulai_tinggal", label: "Mulai Tinggal Sejak", type: "date" },
    { key: "status_tempat_tinggal", label: "Status Tempat Tinggal" },
    { key: "keperluan_domisili", label: "Surat Digunakan Untuk", multiline: true },
    { key: "berlaku_sampai", label: "Berlaku Sampai", type: "date" },
  ],
  kematian: [
    { key: "nama_almarhum", label: "Nama Almarhum/Almarhumah" },
    { key: "nik_almarhum", label: "NIK Almarhum/Almarhumah" },
    { key: "tempat_lahir_almarhum", label: "Tempat Lahir Almarhum/Almarhumah" },
    { key: "tanggal_lahir_almarhum", label: "Tanggal Lahir Almarhum/Almarhumah", type: "date" },
    { key: "agama_almarhum", label: "Agama Almarhum/Almarhumah" },
    { key: "hubungan_pelapor", label: "Hubungan Pelapor" },
    { key: "tempat_meninggal", label: "Tempat Meninggal" },
    { key: "tanggal_meninggal", label: "Tanggal Meninggal", type: "date" },
    { key: "penyebab_meninggal", label: "Penyebab Meninggal" },
  ],
  pindah: [
    { key: "alamat_tujuan", label: "Alamat Tujuan Pindah", multiline: true },
    { key: "alasan_pindah", label: "Alasan Pindah" },
    { key: "jumlah_anggota", label: "Jumlah Anggota Keluarga", type: "number" },
    { key: "tanggal_pindah", label: "Tanggal Pindah", type: "date" },
  ],
};

const GENERAL_LABELS: Partial<Record<keyof Surat, string>> = {
  nama_pemohon: "Nama Pemohon",
  nik: "NIK",
  alamat: "Alamat Pemohon",
  keperluan: "Keperluan",
  tujuan: "Tujuan/Instansi",
  keterangan: "Keterangan Tambahan",
};

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/api\/v1\/?$/, "");
const getFileUrl = (value: string) => value.startsWith("http") ? value : `${API_BASE}${value.startsWith("/") ? value : `/${value}`}`;
const isImage = (value: string) => /\.(jpe?g|png|gif|webp)(?:\?.*)?$/i.test(value);
const hasValue = (value: unknown) => value !== null && value !== undefined && String(value).trim() !== "";
const upperFirst = (value: unknown) => { const text = String(value ?? "-"); return text ? text.charAt(0).toUpperCase() + text.slice(1) : text; };
const titleCase = (value: string) => value.replaceAll("_", " ").replace(/\b\w/g, char => char.toUpperCase());

function formatDate(value: unknown, _includeTime = false) {
  if (!hasValue(value)) return "-";
  const raw = String(value);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? new Date(`${raw}T00:00:00`) : new Date(raw);
  if (Number.isNaN(date.getTime())) return raw;
  return date.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
}

async function imageAsDataUrl(path: string) {
  try {
    const blob = await fetch(path.replace(/\.png$/, "-pdf.png")).then(response => response.blob());
    return await new Promise<string>(resolve => { const reader = new FileReader(); reader.onloadend = () => resolve(String(reader.result || "")); reader.readAsDataURL(blob); });
  } catch { return ""; }
}

function drawPdfTitle(doc: jsPDF, title: string, x: number, y: number) {
  doc.text(title, x, y, { align: "center" });
  const width = doc.getTextWidth(title);
  doc.setLineWidth(0.35);
  doc.line(x - width / 2, y + 1.5, x + width / 2, y + 1.5);
  doc.setLineWidth(0.2);
}

const ROMAN_MONTHS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

function displayNomorSurat(surat: Surat): string {
  const original = surat.nomor_surat || "";
  const match = original.match(/^(\d+)\/(SP|SK|DOM|KMT|PND)\/RT\. 06\/(?:IX|009|09)(?:\/([IVX]+))?\/(\d{4})$/);
  if (!match) return original;
  const approved = new Date(surat.approved_at || surat.created_at);
  const month = match[3] || ROMAN_MONTHS[Number.isNaN(approved.getTime()) ? 0 : approved.getMonth()];
  return `${match[1].padStart(4, "0")}/${match[2]}/RT. 06/09/${month}/${match[4]}`;
}

function normalizeSuratRw(doc: jsPDF, surat: Surat) {
  const originalText = doc.text.bind(doc);
  const normalize = (value: string) => {
    const withNumber = surat.nomor_surat ? value.replace(surat.nomor_surat, displayNomorSurat(surat)) : value;
    return withNumber
      .replace(/\bRT(\.)? 006\b/g, "RT$1 06")
      .replace(/\bRW(\.)? (?:IX|009)\b/g, "RW$1 09");
  };
  doc.text = ((value: string | string[], ...args: unknown[]) =>
    originalText(Array.isArray(value) ? value.map(normalize) : normalize(value), ...(args as [number, number]))) as typeof doc.text;
}

async function downloadDomisiliPdf(surat: Surat) {
  const detail = surat.detail_data || {};
  const value = (key: string) => hasValue(detail[key]) ? String(detail[key]) : "-";
  const logo = await imageAsDataUrl("/logo-surat.png"); const rightLogo = await imageAsDataUrl("/logo-kanan.png");
  const tanggalSurat = formatDate(surat.approved_at || new Date().toISOString());
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
  await embedPdfSerif(doc);
  normalizeSuratRw(doc, surat);
  const pageWidth = doc.internal.pageSize.getWidth();
  const left = 20; const right = pageWidth - 20;
  doc.setFont("times", "normal"); doc.setTextColor(20, 20, 20);
  if (logo) doc.addImage(logo, "PNG", left, 13, 18, 18); if (rightLogo) doc.addImage(rightLogo, "PNG", right - 18, 13, 18, 18);
  doc.setFont("times", "bold"); doc.setFontSize(12); doc.text("PEMERINTAH KABUPATEN BOGOR", pageWidth / 2, 15, { align: "center" });
  doc.setFontSize(11); doc.text("KECAMATAN JONGGOL", pageWidth / 2, 21, { align: "center" });
  doc.setFontSize(12); doc.text("DESA SUKAMAJU", pageWidth / 2, 28, { align: "center" });
  doc.setFont("times", "normal"); doc.setFontSize(8.5); doc.text("Jl. Rawa Gembira No 12 Sukamaju Jonggol - Kode Pos 16830", pageWidth / 2, 33, { align: "center" });
  doc.setLineWidth(0.7); doc.line(left, 38, right, 38); doc.setLineWidth(0.2); doc.line(left, 40, right, 40);
  doc.setFont("times", "bold"); doc.setFontSize(14); drawPdfTitle(doc, "SURAT KETERANGAN DOMISILI", pageWidth / 2, 51);
  doc.setFont("times", "normal"); doc.setFontSize(10); doc.text(`Nomor: ${surat.nomor_surat || "-"}`, pageWidth / 2, 57, { align: "center" });
  let y = 66; doc.setFontSize(12); doc.text("Yang bertanda tangan di bawah ini menerangkan bahwa:", left, y); y += 7;
  const labelX = left; const colonX = left + 54; const valueX = left + 59;
  const rows: Array<[string, string]> = [["Nama", surat.nama_pemohon], ["Jenis Kelamin", value("jenis_kelamin")], ["NIK", surat.nik || "-"], ["Tempat, Tanggal Lahir", `${value("tempat_lahir")}, ${formatDate(detail.tanggal_lahir)}`], ["Agama", value("agama")], ["Status Perkawinan", value("status_perkawinan")], ["Pekerjaan", value("pekerjaan")], ["Kewarganegaraan", value("kewarganegaraan")], ["Alamat Pemohon", surat.alamat || "-"]];
  rows.forEach(([label, content]) => { doc.setFont("times", "bold"); doc.text(label, labelX, y); doc.setFont("times", "normal"); doc.text(":", colonX, y); const lines = doc.splitTextToSize(content, right - valueX); doc.text(lines, valueX, y); y += Math.max(6, lines.length * 5); });
  const addParagraph = (content: string) => { const lines = doc.splitTextToSize(content, right - left) as string[]; doc.text(lines, left, y); y += lines.length * 4.5 + 3; };
  y += 2;
  const residenceDetails = [
    hasValue(detail.mulai_tinggal) ? `mulai tinggal sejak ${formatDate(detail.mulai_tinggal)}` : "",
    hasValue(detail.status_tempat_tinggal) ? `status tempat tinggal: ${value("status_tempat_tinggal")}` : "",
  ].filter(Boolean);
  const alamatDomisili = value("alamat_domisili");
  const blok = value("blok");
  const alamatDenganBlok = blok !== "-" && !alamatDomisili.toLowerCase().includes(blok.toLowerCase()) ? `${alamatDomisili}, Blok ${blok}` : alamatDomisili;
  const domicile = `Benar nama tersebut di atas saat ini berdomisili di ${alamatDenganBlok}, RT 006 RW IX, Kelurahan Sukamaju, Kecamatan Jonggol, Kabupaten Bogor, Provinsi Jawa Barat${residenceDetails.length ? `, ${residenceDetails.join(", ")}` : ""}.`;
  addParagraph(domicile);
  addParagraph(`Surat Keterangan Domisili ini dipergunakan untuk: ${value("keperluan_domisili")}.${hasValue(detail.berlaku_sampai) ? ` Berlaku sampai ${formatDate(detail.berlaku_sampai)}.` : ""}`);
  if (hasValue(surat.keterangan)) addParagraph(`Keterangan tambahan: ${surat.keterangan?.trim()}`);
  const closingLines = doc.splitTextToSize("Demikian surat keterangan ini dibuat dengan sebenarnya, agar yang berkepentingan menjadi maklum.", right - left); doc.text(closingLines, left, y); y += closingLines.length * 4.5 + 5;
  doc.text(`Sukamaju, ${tanggalSurat}`, right, y, { align: "right" }); y += 8;
  doc.text("Pemohon", left + 28, y, { align: "center" }); doc.text("Mengetahui,", right - 35, y, { align: "center" }); y += 5; doc.text("Ketua RT 006/RW IX", right - 35, y, { align: "center" }); y += 22;
  doc.setFont("times", "bold"); doc.text("( Harsono Tri Atmodjo )", right - 35, y, { align: "center" }); y += 8; doc.setFont("times", "normal"); doc.text("Ketua RW IX", right - 35, y, { align: "center" }); y += 22; doc.setFont("times", "bold"); doc.text("( Nur Hadi S S.pd. )", right - 35, y, { align: "center" });
  doc.setFont("times", "normal"); doc.text("Mencatat:", pageWidth / 2, y + 8, { align: "center" }); doc.setFont("times", "bold"); doc.text("KEPALA DESA SUKAMAJU", pageWidth / 2, y + 14, { align: "center" }); doc.text("( H. Holil )", pageWidth / 2, y + 36, { align: "center" });
  doc.save(`surat-domisili-${surat.nama_pemohon.toLowerCase().replace(/[^a-z0-9]+/gi, "-")}.pdf`);
}

async function downloadPengantarPdf(surat: Surat) {
  const detail = surat.detail_data || {};
  const logo = await imageAsDataUrl("/logo-surat.png"); const rightLogo = await imageAsDataUrl("/logo-kanan.png");
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
  await embedPdfSerif(doc);
  normalizeSuratRw(doc, surat);
  const pageWidth = doc.internal.pageSize.getWidth(); const left = 20; const right = pageWidth - 20;
  doc.setFont("times", "normal"); doc.setTextColor(20, 20, 20);
  if (logo) doc.addImage(logo, "PNG", left, 13, 18, 18); if (rightLogo) doc.addImage(rightLogo, "PNG", right - 18, 13, 18, 18);
  doc.setFont("times", "bold"); doc.setFontSize(12); doc.text("KETUA RT. 006 / RW. IX CLUSTER BUKIT CENDANA", pageWidth / 2, 16, { align: "center" });
  doc.setFontSize(11); doc.text("DESA SUKAMAJU - KECAMATAN JONGGOL", pageWidth / 2, 23, { align: "center" });
  doc.text("KABUPATEN BOGOR - JAWA BARAT 16830", pageWidth / 2, 30, { align: "center" });
  doc.setLineWidth(0.7); doc.line(left, 38, right, 38); doc.setLineWidth(0.2); doc.line(left, 40, right, 40);
  doc.setFontSize(14); drawPdfTitle(doc, "SURAT PENGANTAR", pageWidth / 2, 52);
  doc.setFont("times", "normal"); doc.setFontSize(10); doc.text(`No. ${surat.nomor_surat || "-"}`, pageWidth / 2, 59, { align: "center" });
  let y = 70; doc.setFontSize(12); doc.text("Yang bertanda tangan di bawah ini, Ketua RT. 006 / RW. IX Cluster Bukit Cendana,", left, y); y += 7; doc.text("menerangkan bahwa:", left, y); y += 8;
  const labelX = left; const colonX = left + 53; const valueX = left + 58;
  const rows: Array<[string, string]> = [["Nama", surat.nama_pemohon], ["Tempat/Tgl. Lahir", `${String(detail.tempat_lahir ?? "-")}, ${formatDate(detail.tanggal_lahir)}`], ["Jenis Kelamin", String(detail.jenis_kelamin ?? "-")], ["No. KTP/NIK", surat.nik || "-"], ["Agama", String(detail.agama ?? "-")], ["Kewarganegaraan", String(detail.kewarganegaraan ?? "-")], ["Pekerjaan", String(detail.pekerjaan ?? "-")], ["Alamat", surat.alamat || "-"]];
  rows.forEach(([label, content]) => { doc.setFont("times", "bold"); doc.text(label, labelX, y); doc.setFont("times", "normal"); doc.text(":", colonX, y); const lines = doc.splitTextToSize(content, right - valueX); doc.text(lines, valueX, y); y += Math.max(6.5, lines.length * 5 + 1); });
  y += 4; const body = `Surat pengantar ini dibuat untuk keperluan ${surat.keperluan || "-"}.`; const bodyLines = doc.splitTextToSize(body, right - left); doc.text(bodyLines, left, y); y += bodyLines.length * 5 + 5;
  const closing = doc.splitTextToSize("Demikian surat pengantar ini dibuat untuk dapat dipergunakan sebagaimana mestinya.", right - left); doc.text(closing, left, y); y += closing.length * 5 + 8;
  const signY = y; doc.setFont("times", "normal"); doc.text("Ketua RW. IX", left + 30, signY + 3, { align: "center" }); doc.text("Ketua RT. 006", right - 30, signY + 3, { align: "center" }); doc.text("Sukamaju, ____________________", right, signY - 4, { align: "right" }); doc.setFont("times", "bold"); doc.text("( Nur Hadi S S.pd. )", left + 30, signY + 25, { align: "center" }); doc.text("( Harsono Tri Atmodjo )", right - 30, signY + 25, { align: "center" });
  doc.save(`surat-pengantar-${surat.nama_pemohon.toLowerCase().replace(/[^a-z0-9]+/gi, "-")}.pdf`);
}

async function downloadKeteranganPdf(surat: Surat) {
  const detail = surat.detail_data || {};
  const value = (key: string) => hasValue(detail[key]) ? String(detail[key]).trim() : "-";
  const [logo, rightLogo] = await Promise.all([imageAsDataUrl("/logo-surat.png"), imageAsDataUrl("/logo-kanan.png")]);
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
  await embedPdfSerif(doc);
  normalizeSuratRw(doc, surat);
  const width = doc.internal.pageSize.getWidth();
  const left = 20; const right = width - 20;
  doc.setTextColor(20, 20, 20);
  const drawHeader = () => {
    if (logo) doc.addImage(logo, "PNG", left, 13, 18, 18);
    if (rightLogo) doc.addImage(rightLogo, "PNG", right - 18, 13, 18, 18);
    doc.setFont("times", "bold"); doc.setFontSize(12);
    doc.text("KETUA RT. 006 / RW. IX CLUSTER BUKIT CENDANA", width / 2, 16, { align: "center" });
    doc.setFontSize(11);
    doc.text("DESA SUKAMAJU - KECAMATAN JONGGOL", width / 2, 23, { align: "center" });
    doc.text("KABUPATEN BOGOR - JAWA BARAT 16830", width / 2, 30, { align: "center" });
    doc.setLineWidth(0.7); doc.line(left, 38, right, 38);
    doc.setLineWidth(0.2); doc.line(left, 40, right, 40);
    doc.setFontSize(14); drawPdfTitle(doc, "SURAT KETERANGAN", width / 2, 51);
    doc.setFont("times", "normal"); doc.setFontSize(10);
    doc.text(`No. ${surat.nomor_surat || "-"}`, width / 2, 58, { align: "center" });
    doc.setFontSize(12);
  };
  drawHeader();
  let y = 69;
  const ensureSpace = (height: number) => {
    if (y + height <= 265) return;
    doc.addPage(); drawHeader(); y = 69;
  };
  const intro = doc.splitTextToSize("Yang bertanda tangan di bawah ini, Ketua RT. 006 / RW. IX Cluster Bukit Cendana, menerangkan bahwa:", right - left) as string[];
  doc.text(intro, left, y);
  y += intro.length * 5.5 + 6;
  const rows: Array<[string, string]> = [
    ["Nama", surat.nama_pemohon],
    ["Tempat/Tgl. Lahir", `${value("tempat_lahir")}, ${formatDate(detail.tanggal_lahir)}`],
    ["Jenis Kelamin", value("jenis_kelamin")],
    ["No. KTP/NIK", surat.nik || "-"],
    ["Agama", value("agama")],
    ["Kewarganegaraan", value("kewarganegaraan")],
    ["Pekerjaan", value("pekerjaan")],
    ["Alamat", surat.alamat || "-"],
  ];
  rows.forEach(([label, content]) => {
    const lines = doc.splitTextToSize(content, right - left - 41) as string[];
    const height = Math.max(6.5, lines.length * 5.3 + 1);
    ensureSpace(height);
    doc.setFont("times", "bold"); doc.text(label, left, y);
    doc.setFont("times", "normal"); doc.text(":", left + 35, y);
    doc.text(lines, left + 40, y); y += height;
  });
  y += 5;
  const paragraph = (content: string, gap = 4) => {
    const lines = doc.splitTextToSize(content, right - left) as string[];
    lines.forEach(line => { ensureSpace(6); doc.text(line, left, y); y += 5.5; });
    y += gap;
  };
  paragraph("Adapun hal yang diterangkan adalah sebagai berikut:", 2);
  paragraph(value("hal_yang_diterangkan"), 5);
  paragraph(`Surat keterangan ini dipergunakan untuk ${surat.keperluan || "-"}.`, 5);
  paragraph("Demikian surat keterangan ini dibuat dengan sebenarnya agar dapat dipergunakan sebagaimana mestinya.", 7);
  ensureSpace(47);
  const signY = y;
  doc.text("Sukamaju, ____________________", right, signY, { align: "right" });
  doc.text("Ketua RT. 006", right - 30, signY + 13, { align: "center" });
  doc.setFont("times", "bold");
  doc.text("( Harsono Tri Atmodjo )", right - 30, signY + 36, { align: "center" });
  doc.save(`surat-keterangan-${surat.nama_pemohon.toLowerCase().replace(/[^a-z0-9]+/gi, "-")}.pdf`);
}

async function downloadKematianPdf(surat: Surat) {
  const detail = surat.detail_data || {};
  const value = (key: string) => hasValue(detail[key]) ? String(detail[key]) : "-";
  const [logo, rightLogo] = await Promise.all([imageAsDataUrl("/logo-surat.png"), imageAsDataUrl("/logo-kanan.png")]);
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
  await embedPdfSerif(doc);
  normalizeSuratRw(doc, surat);
  const pageWidth = doc.internal.pageSize.getWidth();
  const left = 20; const right = pageWidth - 20;
  doc.setFont("times", "normal"); doc.setTextColor(20, 20, 20);
  if (logo) doc.addImage(logo, "PNG", left, 13, 18, 18);
  if (rightLogo) doc.addImage(rightLogo, "PNG", right - 18, 13, 18, 18);
  doc.setFont("times", "bold"); doc.setFontSize(12);
  doc.text("KETUA RT. 006 / RW. IX CLUSTER BUKIT CENDANA", pageWidth / 2, 16, { align: "center" });
  doc.setFontSize(11);
  doc.text("DESA SUKAMAJU - KECAMATAN JONGGOL", pageWidth / 2, 23, { align: "center" });
  doc.text("KABUPATEN BOGOR - JAWA BARAT 16830", pageWidth / 2, 30, { align: "center" });
  doc.setLineWidth(0.7); doc.line(left, 38, right, 38);
  doc.setLineWidth(0.2); doc.line(left, 40, right, 40);
  doc.setFontSize(14); drawPdfTitle(doc, "SURAT KETERANGAN KEMATIAN", pageWidth / 2, 52);
  doc.setFont("times", "normal"); doc.setFontSize(10);
  doc.text(`No. ${surat.nomor_surat || "-"}`, pageWidth / 2, 59, { align: "center" });

  let y = 70;
  doc.setFontSize(12);
  doc.text("Yang bertanda tangan di bawah ini menerangkan bahwa:", left, y);
  const section = (title: string, rows: Array<[string, string]>) => {
    y += 8;
    doc.setFont("times", "bold"); doc.text(title, left, y);
    y += 7;
    rows.forEach(([label, content]) => {
      doc.setFont("times", "normal");
      const labelLines = doc.splitTextToSize(label, 50) as string[];
      doc.text(labelLines, left, y);
      doc.text(":", left + 53, y);
      const lines = doc.splitTextToSize(content || "-", right - left - 59) as string[];
      doc.text(lines, left + 58, y);
      y += Math.max(6.5, Math.max(labelLines.length, lines.length) * 5 + 1);
    });
  };
  section("Data Pemohon / Pelapor", [
    ["Nama", surat.nama_pemohon],
    ["NIK", surat.nik || "-"],
    ["Alamat", surat.alamat || "-"],
    ["Hubungan dengan Almarhum/Almarhumah", value("hubungan_pelapor")],
  ]);
  section("Data Almarhum / Almarhumah", [
    ["Nama", value("nama_almarhum")],
    ["NIK", value("nik_almarhum")],
    ["Tempat, Tanggal Lahir", `${value("tempat_lahir_almarhum")}, ${formatDate(detail.tanggal_lahir_almarhum)}`],
    ["Agama", value("agama_almarhum")],
    ["Tempat Meninggal", value("tempat_meninggal")],
    ["Tanggal Meninggal", formatDate(detail.tanggal_meninggal)],
    ["Penyebab Meninggal", value("penyebab_meninggal")],
  ]);
  y += 4;
  doc.setFont("times", "normal");
  const closing = doc.splitTextToSize("Demikian surat keterangan ini dibuat dengan sebenarnya agar dapat dipergunakan sebagaimana mestinya.", right - left) as string[];
  doc.text(closing, left, y);
  y += closing.length * 5 + 8;
  const signY = y;
  doc.text("Sukamaju, ____________________", right, signY - 4, { align: "right" });
  doc.text("Ketua RW. IX", left + 30, signY + 3, { align: "center" });
  doc.text("Ketua RT. 006", right - 30, signY + 3, { align: "center" });
  doc.setFont("times", "bold");
  doc.text("( Nur Hadi S S.pd. )", left + 30, signY + 23, { align: "center" });
  doc.text("( Harsono Tri Atmodjo )", right - 30, signY + 23, { align: "center" });
  doc.save(`surat-kematian-${surat.nama_pemohon.toLowerCase().replace(/[^a-z0-9]+/gi, "-")}.pdf`);
}

async function downloadPindahPdf(surat: Surat) {
  const detail = surat.detail_data || {}; const logo = await imageAsDataUrl("/logo-surat.png"); const rightLogo = await imageAsDataUrl("/logo-kanan.png"); const doc = new jsPDF({ unit: "mm", format: "a4", compress: true }); await embedPdfSerif(doc); normalizeSuratRw(doc, surat); const pageWidth = doc.internal.pageSize.getWidth(); const left = 20; const right = pageWidth - 20;
  doc.setFont("times", "normal"); doc.setTextColor(20, 20, 20); if (logo) { doc.addImage(logo, "PNG", left, 13, 18, 18); doc.addImage(rightLogo || logo, "PNG", right - 18, 13, 18, 18); } doc.setFont("times", "bold"); doc.setFontSize(12); doc.text("KETUA RT. 006 / RW. IX CLUSTER BUKIT CENDANA", pageWidth / 2, 16, { align: "center" }); doc.setFontSize(11); doc.text("DESA SUKAMAJU - KECAMATAN JONGGOL", pageWidth / 2, 23, { align: "center" }); doc.text("KABUPATEN BOGOR - JAWA BARAT 16830", pageWidth / 2, 30, { align: "center" }); doc.setLineWidth(0.7); doc.line(left, 38, right, 38); doc.setLineWidth(0.2); doc.line(left, 40, right, 40); doc.setFontSize(14); drawPdfTitle(doc, "SURAT KETERANGAN PINDAH", pageWidth / 2, 52); doc.setFont("times", "normal"); doc.setFontSize(10); doc.text(`No. ${surat.nomor_surat || "-"}`, pageWidth / 2, 59, { align: "center" });
  let y = 70; doc.setFontSize(12); doc.text("Yang bertanda tangan di bawah ini menerangkan bahwa:", left, y); y += 8; const rows: Array<[string, string]> = [["Nama Pemohon", surat.nama_pemohon], ["NIK", surat.nik || "-"], ["Alamat Asal", surat.alamat || "-"], ["Alamat Tujuan", String(detail.alamat_tujuan ?? "-")], ["Alasan Pindah", String(detail.alasan_pindah ?? "-")], ["Jumlah Anggota Keluarga", String(detail.jumlah_anggota ?? "-")], ["Tanggal Pindah", formatDate(detail.tanggal_pindah)]]; rows.forEach(([label, content]) => { doc.setFont("times", "bold"); doc.text(label, left, y); doc.setFont("times", "normal"); doc.text(":", left + 55, y); const lines = doc.splitTextToSize(content, right - left - 61); doc.text(lines, left + 60, y); y += Math.max(6.5, lines.length * 5 + 1); });
  if (hasValue(surat.keterangan)) { const noteLines = doc.splitTextToSize(`Keterangan tambahan: ${surat.keterangan?.trim()}`, right - left) as string[]; y += 4; doc.text(noteLines, left, y); y += noteLines.length * 5; }
  y += 4; const closing = doc.splitTextToSize("Demikian surat keterangan ini dibuat dengan sebenarnya agar dapat dipergunakan sebagaimana mestinya.", right - left); doc.text(closing, left, y); y += closing.length * 5 + 8; const signY = y; doc.text("Ketua RW. IX", left + 30, signY + 3, { align: "center" }); doc.text("Ketua RT. 006", right - 30, signY + 3, { align: "center" }); doc.text("Sukamaju, ____________________", right, signY - 4, { align: "right" }); doc.setFont("times", "bold"); doc.text("( Nur Hadi S S.pd. )", left + 30, signY + 23, { align: "center" }); doc.text("( Harsono Tri Atmodjo )", right - 30, signY + 23, { align: "center" }); doc.save(`surat-pindah-${surat.nama_pemohon.toLowerCase().replace(/[^a-z0-9]+/gi, "-")}.pdf`);
}

function FieldValue({ label, value }: { label: string; value: unknown }) {
  if (!hasValue(value)) return null;
  return <div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">{label}</p><p className="mt-1 break-words text-sm text-gray-900 dark:text-gray-100">{String(value)}</p></div>;
}

function FormField({ label, value, type = "text", multiline = false, options, onChange }: { label: string; value: string; type?: string; multiline?: boolean; options?: string[]; onChange: (value: string) => void }) {
  return <label className="block text-sm text-gray-700 dark:text-gray-300"><span className="font-medium">{label}</span>{options
    ? <select value={value} onChange={event => onChange(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-gray-300 bg-transparent px-3 dark:border-white/15"><option value="">Pilih {label.toLowerCase()}</option>{options.map(option => <option key={option} value={option}>{option}</option>)}</select>
    : multiline
    ? <textarea rows={3} value={value} onChange={event => onChange(event.target.value)} className="mt-1.5 w-full resize-y rounded-lg border border-gray-300 bg-transparent p-2.5 dark:border-white/15" />
    : <input type={type} value={value} onChange={event => onChange(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-gray-300 bg-transparent px-3 dark:border-white/15" />}</label>;
}

function AttachmentGallery({ files }: { files: string[] }) {
  if (!files.length) return <p className="text-sm text-gray-500">Tidak ada lampiran.</p>;
  return <div className="grid gap-3 sm:grid-cols-2">{files.map((file, index) => { const url = getFileUrl(file); return isImage(file)
    ? <a key={`${file}-${index}`} href={url} target="_blank" rel="noreferrer" className="group overflow-hidden rounded-xl border border-gray-200 bg-gray-50 dark:border-white/10 dark:bg-white/5"><img src={url} alt={`Lampiran ${index + 1}`} className="h-44 w-full object-contain transition-transform group-hover:scale-[1.02]" /><span className="block px-3 py-2 text-xs text-gray-500">Lampiran gambar {index + 1}</span></a>
    : <a key={`${file}-${index}`} href={url} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-xl border border-gray-200 p-4 text-blue-600 hover:bg-blue-50 dark:border-white/10 dark:hover:bg-white/5"><FileText className="h-5 w-5" /><span>Buka lampiran {index + 1}</span></a>; })}</div>;
}

function DetailView({ surat, attachments, onEdit }: { surat: Surat; attachments: string[]; onEdit: () => void }) {
  const generalFields: Array<[keyof Surat, string]> = [
    ["nama_pemohon", "Nama Pemohon"], ["nik", "NIK"], ["alamat", "Alamat Pemohon"],
    ["keperluan", "Keperluan"], ...(["pengantar", "keterangan"].includes(surat.jenis_surat) ? [] : [["tujuan", "Tujuan/Instansi"] as [keyof Surat, string]]), ["keterangan", "Keterangan Tambahan"],
  ];
  const detailFields = Object.entries(surat.detail_data || {}).filter(([key, value]) => hasValue(value) && !["nama_ketua_rt", "nama_ketua_rw", "nama_kepala_desa", "nomor_pengesahan_desa", "nomor_surat"].includes(key));
  const specialLabel = new Map(SPECIAL_FIELDS[surat.jenis_surat].map(field => [field.key, field.label]));
  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-gray-200 p-4 dark:border-white/10">
        <h3 className="mb-4 font-semibold">Informasi Pemohon</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          {generalFields.map(([key, label]) => <FieldValue key={key} label={label} value={surat[key]} />)}
          {hasValue(surat.nomor_surat) && <FieldValue label="Nomor Surat" value={displayNomorSurat(surat)} />}
          <FieldValue label="Status" value={upperFirst(surat.status)} />
          <FieldValue label="Tanggal Dibuat" value={formatDate(surat.created_at)} />
        </div>
      </section>
      {detailFields.length > 0 && (
        <section className="rounded-xl border border-gray-200 p-4 dark:border-white/10">
          <h3 className="mb-4 font-semibold">Data Khusus {JENIS_LABEL[surat.jenis_surat]}</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            {detailFields.map(([key, value]) => <FieldValue key={key} label={specialLabel.get(key) || titleCase(key)} value={key.includes("tanggal") || key === "mulai_tinggal" ? formatDate(value) : upperFirst(value)} />)}
          </div>
        </section>
      )}
      <section className="rounded-xl border border-gray-200 p-4 dark:border-white/10">
        <h3 className="mb-4 font-semibold">Lampiran</h3>
        <AttachmentGallery files={attachments} />
      </section>
      {surat.status === "menunggu" && <Button onClick={onEdit}><Pencil className="mr-1 h-4 w-4" />Edit Surat</Button>}
    </div>
  );
}

function EditForm({ surat, form, details, attachments, onFormChange, onDetailChange, onFiles, onSave, onCancel }: { surat: Surat; form: Partial<Surat>; details: DetailData; attachments: string[]; onFormChange: (key: keyof Surat, value: string) => void; onDetailChange: (key: string, value: string) => void; onFiles: (files: File[]) => void; onSave: () => void; onCancel: () => void }) {
  return <div className="space-y-5"><section className="grid gap-4 sm:grid-cols-2"><FormField label="Nama Pemohon" value={String(form.nama_pemohon || "")} onChange={value => onFormChange("nama_pemohon", value)} /><FormField label="NIK" value={String(form.nik || "")} onChange={value => onFormChange("nik", value)} /><div className="sm:col-span-2"><FormField label="Alamat Pemohon" multiline value={String(form.alamat || "")} onChange={value => onFormChange("alamat", value)} /></div>{["pengantar", "keterangan"].includes(surat.jenis_surat) && <FormField label="Keperluan" value={String(form.keperluan || "")} onChange={value => onFormChange("keperluan", value)} />}{SPECIAL_FIELDS[surat.jenis_surat].map(field => <div key={field.key} className={field.multiline ? "sm:col-span-2" : ""}><FormField label={field.label} type={field.type} multiline={field.multiline} options={field.options} value={String(details[field.key] || "")} onChange={value => onDetailChange(field.key, value)} /></div>)}<div className="sm:col-span-2"><FormField label="Keterangan Tambahan" multiline value={String(form.keterangan || "")} onChange={value => onFormChange("keterangan", value)} /></div></section><section className="rounded-xl border border-gray-200 p-4 dark:border-white/10"><h3 className="mb-3 font-semibold">Lampiran Saat Ini</h3><AttachmentGallery files={attachments} /><label className="mt-4 block text-sm font-medium">Ganti lampiran<input type="file" multiple accept="image/*,.pdf" onChange={event => onFiles(Array.from(event.target.files || []))} className="mt-2 block w-full text-sm" /></label><p className="mt-1 text-xs text-gray-500">Jika dipilih, lampiran lama akan diganti dengan file baru.</p></section><div className="flex gap-2"><Button onClick={onSave}>Simpan</Button><Button variant="outline" onClick={onCancel}>Batal</Button></div></div>;
}

export default function SuratAdminPage() {
  const today = new Date();
  const defaultTo = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const defaultFrom = `${defaultTo.slice(0, 8)}01`;
  const [rows, setRows] = useState<Surat[]>([]); const [loading, setLoading] = useState(true); const [status, setStatus] = useState(""); const [jenisFilter, setJenisFilter] = useState(""); const [search, setSearch] = useState(""); const [dateFrom, setDateFrom] = useState(defaultFrom); const [dateTo, setDateTo] = useState(defaultTo); const [page, setPage] = useState(1); const [totalPages, setTotalPages] = useState(1); const [total, setTotal] = useState(0); const [selected, setSelected] = useState<Surat | null>(null); const [editing, setEditing] = useState(false); const [form, setForm] = useState<Partial<Surat>>({}); const [details, setDetails] = useState<DetailData>({}); const [newFiles, setNewFiles] = useState<File[]>([]);
  const load = useCallback(async () => { setLoading(true); try { const response = await suratService.getAll(page, 20, status, jenisFilter, search, dateFrom, dateTo); setRows(response.data?.data || []); setTotalPages(Math.max(1, response.data?.meta?.total_pages || 1)); setTotal(response.data?.meta?.total || 0); } finally { setLoading(false); } }, [page, status, jenisFilter, search, dateFrom, dateTo]);
  useEffect(() => { load(); }, [load]);
  const attachments = useMemo(() => selected?.lampiran_list?.length ? selected.lampiran_list : selected?.lampiran ? [selected.lampiran] : [], [selected]);
  const open = (surat: Surat, edit = false) => { setSelected(surat); setForm({ ...surat }); setDetails(surat.detail_data || {}); setNewFiles([]); setEditing(edit); };
  const save = async () => { if (!selected) return; let response; if (newFiles.length) { const data = new FormData(); (["nama_pemohon", "nik", "alamat", "keperluan", "tujuan", "keterangan"] as const).forEach(key => data.append(key, String(form[key] || ""))); data.append("jenis_surat", selected.jenis_surat); data.append("detail_data", JSON.stringify(details)); newFiles.forEach(file => data.append("lampiran", file)); response = await suratService.update(selected.id, data); } else { response = await suratService.update(selected.id, { ...form, detail_data: details }); } const updated = response.data?.data; if (updated) { setSelected(updated); setForm({ ...updated }); setDetails(updated.detail_data || {}); } setNewFiles([]); setEditing(false); await load(); };
  const updateStatus = async (surat: Surat, next: "disetujui" | "ditolak") => {
    const action = next === "disetujui" ? "menyetujui" : "menolak";
    if (!window.confirm(`Yakin ingin ${action} surat dari ${surat.nama_pemohon}?`)) return;
    try {
      await suratService.updateStatus(surat.id, next);
      await load();
      window.alert(`Surat dari ${surat.nama_pemohon} berhasil ${next}.`);
    } catch {
      window.alert(`Gagal ${action} surat. Silakan coba lagi.`);
    }
  };
  return (
    <PermissionGuard>
      <main className="space-y-6">
        <header>
          <h1 className="text-2xl font-bold dark:text-white">Surat Menyurat</h1>
          <p className="text-sm text-gray-500">Lihat, koreksi, setujui, dan kelola surat warga.</p>
        </header>
        <section className="glass grid gap-3 rounded-2xl p-4 sm:grid-cols-2 lg:grid-cols-5"><select value={jenisFilter} onChange={event => { setJenisFilter(event.target.value); setPage(1); }} className="rounded-lg border bg-white/50 p-2.5 dark:bg-white/5"><option value="">Semua jenis surat</option>{Object.entries(JENIS_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select><select value={status} onChange={event => { setStatus(event.target.value); setPage(1); }} className="rounded-lg border bg-white/50 p-2.5 dark:bg-white/5"><option value="">Semua status</option><option value="menunggu">Menunggu</option><option value="disetujui">Disetujui</option><option value="ditolak">Ditolak</option></select><input value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} placeholder="Cari nama pemohon" className="rounded-lg border bg-white/50 p-2.5 dark:bg-white/5" type="search" /><label className="text-xs text-gray-500">Dari tanggal<input type="date" value={dateFrom} onChange={event => { setDateFrom(event.target.value); setPage(1); }} className="mt-1 block w-full rounded-lg border bg-white/50 p-2.5 text-sm dark:bg-white/5" /></label><label className="text-xs text-gray-500">Sampai tanggal<input type="date" value={dateTo} onChange={event => { setDateTo(event.target.value); setPage(1); }} className="mt-1 block w-full rounded-lg border bg-white/50 p-2.5 text-sm dark:bg-white/5" /></label></section>
        {loading ? <SkeletonTable rows={6} columns={6} /> : (
          <div className="glass overflow-hidden rounded-2xl">
            <div className="space-y-3 p-3 md:hidden">
              {rows.map(surat => <article key={surat.id} className="rounded-xl border border-gray-200 p-4 dark:border-white/10">
                <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-gray-500">{JENIS_LABEL[surat.jenis_surat]}</p><h3 className="mt-1 font-semibold dark:text-white">{surat.nama_pemohon}</h3></div><span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs capitalize dark:bg-white/10">{surat.status}</span></div>
                <dl className="mt-3 grid grid-cols-2 gap-3 text-sm"><div><dt className="text-xs text-gray-500">Dibuat</dt><dd className="mt-0.5 dark:text-gray-200">{formatDate(surat.created_at)}</dd></div><div><dt className="text-xs text-gray-500">Disetujui</dt><dd className="mt-0.5 dark:text-gray-200">{formatDate(surat.approved_at)}</dd></div></dl>
                <div className="mt-4 flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => open(surat)}><Eye className="h-4 w-4" /><span className="sr-only">Lihat</span></Button>{surat.jenis_surat === "domisili" && surat.status === "disetujui" && <Button size="sm" variant="outline" title="Unduh PDF" onClick={() => downloadDomisiliPdf(surat)}><Download className="h-4 w-4" /></Button>}{surat.jenis_surat === "pengantar" && surat.status === "disetujui" && <Button size="sm" variant="outline" title="Unduh PDF" onClick={() => downloadPengantarPdf(surat)}><Download className="h-4 w-4" /></Button>}{surat.jenis_surat === "keterangan" && surat.status === "disetujui" && <Button size="sm" variant="outline" title="Unduh PDF surat keterangan" onClick={() => downloadKeteranganPdf(surat)}><Download className="h-4 w-4" /></Button>}{surat.jenis_surat === "kematian" && surat.status === "disetujui" && <Button size="sm" variant="outline" title="Unduh PDF" onClick={() => downloadKematianPdf(surat)}><Download className="h-4 w-4" /></Button>}{surat.jenis_surat === "pindah" && surat.status === "disetujui" && <Button size="sm" variant="outline" title="Unduh PDF" onClick={() => downloadPindahPdf(surat)}><Download className="h-4 w-4" /></Button>}{surat.status === "menunggu" && <Button size="sm" variant="outline" onClick={() => open(surat, true)}><Pencil className="h-4 w-4" /></Button>}{surat.status === "menunggu" && <><Button size="sm" onClick={() => updateStatus(surat, "disetujui")}><Check className="h-4 w-4" /></Button><Button size="sm" variant="danger" onClick={() => updateStatus(surat, "ditolak")}><X className="h-4 w-4" /></Button></>}</div>
              </article>)}
            </div>
            <table className="hidden w-full text-sm md:table">
              <thead><tr className="border-b text-left"><th className="p-4">Jenis</th><th className="p-4">Pemohon</th><th className="p-4">Dibuat Tanggal</th><th className="p-4">Disetujui Tanggal</th><th className="p-4">Status</th><th className="p-4">Aksi</th></tr></thead>
              <tbody>{rows.map(surat => (
                <tr key={surat.id} className="border-b border-white/5">
                  <td className="p-4">{JENIS_LABEL[surat.jenis_surat]}</td>
                  <td className="p-4">{surat.nama_pemohon}</td>
                  <td className="p-4 whitespace-nowrap">{formatDate(surat.created_at)}</td>
                  <td className="p-4 whitespace-nowrap">{formatDate(surat.approved_at)}</td>
                  <td className="p-4 capitalize">{surat.status}</td>
                  <td className="flex gap-2 p-4">
                    <Button size="sm" variant="outline" onClick={() => open(surat)}><Eye className="h-4 w-4" /></Button>
                    {surat.jenis_surat === "domisili" && surat.status === "disetujui" && <Button size="sm" variant="outline" title="Unduh PDF" aria-label="Unduh PDF surat domisili" onClick={() => downloadDomisiliPdf(surat)}><Download className="h-4 w-4" /></Button>}
                    {surat.jenis_surat === "pengantar" && surat.status === "disetujui" && <Button size="sm" variant="outline" title="Unduh PDF" aria-label="Unduh PDF surat pengantar" onClick={() => downloadPengantarPdf(surat)}><Download className="h-4 w-4" /></Button>}
                    {surat.jenis_surat === "keterangan" && surat.status === "disetujui" && <Button size="sm" variant="outline" title="Unduh PDF" aria-label="Unduh PDF surat keterangan" onClick={() => downloadKeteranganPdf(surat)}><Download className="h-4 w-4" /></Button>}
                    {surat.jenis_surat === "kematian" && surat.status === "disetujui" && <Button size="sm" variant="outline" title="Unduh PDF" aria-label="Unduh PDF surat kematian" onClick={() => downloadKematianPdf(surat)}><Download className="h-4 w-4" /></Button>}
                    {surat.jenis_surat === "pindah" && surat.status === "disetujui" && <Button size="sm" variant="outline" title="Unduh PDF" aria-label="Unduh PDF surat pindah" onClick={() => downloadPindahPdf(surat)}><Download className="h-4 w-4" /></Button>}
                    {surat.status === "menunggu" && <Button size="sm" variant="outline" onClick={() => open(surat, true)}><Pencil className="h-4 w-4" /></Button>}
                    {surat.status === "menunggu" && <><Button size="sm" onClick={() => updateStatus(surat, "disetujui")}><Check className="h-4 w-4" /></Button><Button size="sm" variant="danger" onClick={() => updateStatus(surat, "ditolak")}><X className="h-4 w-4" /></Button></>}
                  </td>
                </tr>
              ))}</tbody>
            </table>
            {!rows.length && <p className="p-8 text-center text-gray-500">Belum ada pengajuan surat.</p>}
            {totalPages > 1 && <div className="flex items-center justify-between border-t border-white/10 p-4 text-sm"><span>Halaman {page} dari {totalPages} ({total} surat)</span><div className="flex gap-2"><Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(value => value - 1)}>Sebelumnya</Button><Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage(value => value + 1)}>Berikutnya</Button></div></div>}
          </div>
        )}
        {selected && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"><div className="relative max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl dark:bg-slate-900 sm:p-7"><button aria-label="Tutup" onClick={() => setSelected(null)} className="absolute right-4 top-4 text-2xl leading-none text-gray-500 hover:text-gray-900 dark:hover:text-white">×</button><h2 className="mb-6 pr-8 text-xl font-bold">{editing ? `Edit Surat ${JENIS_LABEL[selected.jenis_surat]}` : `Detail Surat ${JENIS_LABEL[selected.jenis_surat]}`}</h2>{editing ? <EditForm surat={selected} form={form} details={details} attachments={attachments} onFormChange={(key, value) => setForm(current => ({ ...current, [key]: value }))} onDetailChange={(key, value) => setDetails(current => ({ ...current, [key]: value }))} onFiles={setNewFiles} onSave={save} onCancel={() => setEditing(false)} /> : <DetailView surat={selected} attachments={attachments} onEdit={() => setEditing(true)} />}</div></div>}
      </main>
    </PermissionGuard>
  );
}


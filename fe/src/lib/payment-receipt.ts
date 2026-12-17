import jsPDF from "jspdf";
import { embedPdfFonts } from "./pdf-fonts";

export type PaymentReceipt = {
  id: string;
  type: "IPL" | "Lapak";
  payer: string;
  block?: string;
  period: string;
  periodEnd?: string;
  periodCount?: number;
  amount: number;
  method: "cash" | "transfer" | "qris" | "lainnya";
  paidAt: string;
};

const months = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

function formatPeriod(period: string): string {
  if (!/^\d{6}$/.test(period)) return period || "-";
  const month = Number(period.slice(4, 6));
  return month >= 1 && month <= 12 ? `${months[month - 1]} ${period.slice(0, 4)}` : period;
}

function formatPeriodRange(start: string, end?: string): string {
  if (!end || end === start) return formatPeriod(start);
  if (/^\d{6}$/.test(start) && /^\d{6}$/.test(end) && start.slice(0, 4) === end.slice(0, 4)) {
    const startMonth = Number(start.slice(4, 6));
    const endMonth = Number(end.slice(4, 6));
    if (startMonth >= 1 && startMonth <= 12 && endMonth >= 1 && endMonth <= 12) {
      return `${months[startMonth - 1]} - ${months[endMonth - 1]} ${start.slice(0, 4)}`;
    }
  }
  return `${formatPeriod(start)} - ${formatPeriod(end)}`;
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "-"
    : date.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
}

async function loadLogo(path: string): Promise<string | null> {
  try {
    const response = await fetch(path.replace(/\.png$/, "-pdf.png"));
    if (!response.ok) return null;
    const blob = await response.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function printPaymentReceipt(receiptInput: PaymentReceipt | Promise<PaymentReceipt>): Promise<void> {
  // Dibuka langsung dari klik agar browser tidak memblokir tab setelah proses async.
  const preview = window.open("", "_blank");
  if (preview) {
    preview.opener = null;
    preview.document.title = "Menyiapkan kuitansi";
    preview.document.body.textContent = "Menyiapkan kuitansi pembayaran...";
  }

  try {
    const receipt = await receiptInput;
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
    await embedPdfFonts(doc);
    const width = doc.internal.pageSize.getWidth();
    const [leftLogo, rightLogo] = await Promise.all([
      loadLogo("/logo-surat.png"),
      loadLogo("/logo-kanan.png"),
    ]);

    const drawReceipt = (top: number) => {
      if (leftLogo) doc.addImage(leftLogo, "PNG", 18, top + 5, 15, 15);
      if (rightLogo) doc.addImage(rightLogo, "PNG", width - 33, top + 5, 15, 15);
      doc.setTextColor(25, 36, 52);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.5);
      doc.text("PERUMAHAN CITRA INDAH CITY", width / 2, top + 8, { align: "center" });
      doc.text("CLUSTER MANDIRI BUKIT CENDANA", width / 2, top + 13, { align: "center" });
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.text("RT 006 / RW IX - DESA SUKAMAJU - JONGGOL, BOGOR", width / 2, top + 18, { align: "center" });
      doc.setDrawColor(80, 90, 105);
      doc.line(18, top + 24, width - 18, top + 24);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      doc.text(`KUITANSI PEMBAYARAN ${receipt.type.toUpperCase()}`, width / 2, top + 33, { align: "center" });
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.text(receipt.periodCount && receipt.periodCount > 1
        ? `ID Referensi: ${receipt.id} (${receipt.periodCount} bulan)`
        : `ID Transaksi: ${receipt.id}`, width / 2, top + 39, { align: "center" });

      let y = top + 47;
      const field = (label: string, value: string) => {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        doc.text(label, 22, y);
        doc.text(":", 64, y);
        const maxWidth = width - 90;
        const wrapped = doc.splitTextToSize(value || "-", maxWidth) as string[];
        const lines = wrapped.slice(0, 2);
        if (wrapped.length > 2) {
          let lastLine = lines[1].trimEnd();
          while (lastLine && doc.getTextWidth(`${lastLine}...`) > maxWidth) lastLine = lastLine.slice(0, -1);
          lines[1] = `${lastLine.trimEnd()}...`;
        }
        doc.text(lines, 70, y);
        y += lines.length > 1 ? 9 : 7.5;
      };
      field("Diterima dari", receipt.payer);
      if (receipt.type === "IPL") field("Blok", receipt.block || "-");
      field("Periode", formatPeriodRange(receipt.period, receipt.periodEnd));
      field("Tanggal pembayaran", formatDate(receipt.paidAt));
      field("Metode pembayaran", ({ cash: "Cash", transfer: "Transfer", qris: "QRIS", lainnya: "Lainnya" })[receipt.method] || "-");

      const amountY = Math.max(top + 84, y + 1);
      doc.setFillColor(242, 245, 249);
      doc.roundedRect(18, amountY, width - 36, 14, 2, 2, "F");
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.text("Jumlah diterima", 24, amountY + 9);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(13);
      doc.text(new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(receipt.amount), width - 24, amountY + 9.5, { align: "right" });

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.text("Bendahara RT 006 / RW IX", width - 57, top + 114, { align: "center" });
      doc.setFont("helvetica", "bold");
      doc.text("( Lilik Wiyana )", width - 57, top + 134, { align: "center" });
    };

    drawReceipt(0);

    doc.autoPrint();
    const url = URL.createObjectURL(doc.output("blob"));
    if (preview) preview.location.href = url;
    else doc.save(`Kuitansi_${receipt.type}_${receipt.period}_${receipt.id.slice(0, 8)}.pdf`);
    window.setTimeout(() => URL.revokeObjectURL(url), 5 * 60 * 1000);
  } catch (error) {
    preview?.close();
    throw error;
  }
}

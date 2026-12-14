import jsPDF from "jspdf";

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
    const response = await fetch(path);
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
    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a5" });
    const width = doc.internal.pageSize.getWidth();
    const [leftLogo, rightLogo] = await Promise.all([
      loadLogo("/logo-surat.png"),
      loadLogo("/logo-kanan.png"),
    ]);

    if (leftLogo) doc.addImage(leftLogo, "PNG", 18, 10, 17, 17);
    if (rightLogo) doc.addImage(rightLogo, "PNG", width - 35, 10, 17, 17);
    doc.setTextColor(25, 36, 52);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text("PERUMAHAN CITRA INDAH CITY", width / 2, 14, { align: "center" });
    doc.text("CLUSTER MANDIRI BUKIT CENDANA", width / 2, 19, { align: "center" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text("RT 006 / RW IX - DESA SUKAMAJU - JONGGOL, BOGOR", width / 2, 24, { align: "center" });
    doc.setDrawColor(80, 90, 105);
    doc.line(17, 31, width - 17, 31);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.text(`KUITANSI PEMBAYARAN ${receipt.type.toUpperCase()}`, width / 2, 41, { align: "center" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(receipt.periodCount && receipt.periodCount > 1
      ? `ID Referensi: ${receipt.id} (${receipt.periodCount} bulan)`
      : `ID Transaksi: ${receipt.id}`, width / 2, 47, { align: "center" });

    let y = 58;
    const field = (label: string, value: string) => {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.text(label, 23, y);
      doc.text(":", 62, y);
      const lines = doc.splitTextToSize(value || "-", width - 90) as string[];
      doc.text(lines, 69, y);
      y += Math.max(9, lines.length * 5 + 4);
    };
    field("Diterima dari", receipt.payer);
    if (receipt.type === "IPL") field("Blok", receipt.block || "-");
    field("Periode", formatPeriodRange(receipt.period, receipt.periodEnd));
    field("Tanggal pembayaran", formatDate(receipt.paidAt));
    field("Metode pembayaran", ({ cash: "Cash", transfer: "Transfer", qris: "QRIS", lainnya: "Lainnya" })[receipt.method] || "-");

    const amountY = Math.max(103, y + 2);
    doc.setFillColor(242, 245, 249);
    doc.roundedRect(18, amountY, width - 36, 16, 2, 2, "F");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text("Jumlah diterima", 24, amountY + 10);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.text(new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(receipt.amount), width - 24, amountY + 11, { align: "right" });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text("Bendahara RT 006 / RW IX", width - 55, 129, { align: "center" });
    doc.setFont("helvetica", "bold");
    doc.text("( Lilik Wiyana )", width - 55, 143, { align: "center" });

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

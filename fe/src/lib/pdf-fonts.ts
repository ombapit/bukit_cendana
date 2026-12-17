import type { jsPDF } from "jspdf";

let regularFont: Promise<string> | undefined;
let boldFont: Promise<string> | undefined;

async function loadFont(path: string): Promise<string> {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Unable to load PDF font: ${path}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

export async function embedPdfFonts(doc: jsPDF): Promise<void> {
  regularFont ??= loadFont("/fonts/noto-sans/NotoSans-Regular.ttf").catch(error => { regularFont = undefined; throw error; });
  boldFont ??= loadFont("/fonts/noto-sans/NotoSans-Bold.ttf").catch(error => { boldFont = undefined; throw error; });
  const [regular, bold] = await Promise.all([regularFont, boldFont]);
  doc.addFileToVFS("NotoSans-Regular.ttf", regular);
  doc.addFont("NotoSans-Regular.ttf", "NotoSans", "normal");
  doc.addFileToVFS("NotoSans-Bold.ttf", bold);
  doc.addFont("NotoSans-Bold.ttf", "NotoSans", "bold");
  const setFont = doc.setFont.bind(doc);
  doc.setFont = ((family?: string, style?: string, weight?: string | number) =>
    setFont(family === "helvetica" || family === "times" ? "NotoSans" : family || "NotoSans", style, weight)) as typeof doc.setFont;
  doc.setFont("NotoSans", "normal");
}

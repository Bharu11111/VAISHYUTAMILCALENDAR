/**
 * Vaishyu Tamil Calendar — True 1-Page A4 Matrimonial Biodata PDF Exporter
 *
 * Works reliably on BOTH:
 *   1. Android Capacitor App (saves real .pdf into Phone Downloads/VaishyuCalendar + opens PDF Viewer / Share Sheet!)
 *   2. Desktop & Mobile Web Browsers (downloads real .pdf file directly!)
 *
 * Uses native browser SVG foreignObject rasterization (html-to-image) at full unscaled 794px A4 × 2x HiDPI
 * so Tamil Unicode complex script & ligatures, gradients, gold borders, and portrait photos render 100% crisply.
 */
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';

interface VaishyuAndroidPdfBridge {
  savePdf: (base64Pdf: string, fileName: string, openAfterSave: boolean) => string;
  sharePdf: (base64Pdf: string, fileName: string) => string;
  printWebView: (jobName: string) => boolean;
}

function getAndroidPdfBridge(): VaishyuAndroidPdfBridge | null {
  try {
    const win = window as unknown as { VaishyuAndroidPdf?: VaishyuAndroidPdfBridge };
    return win.VaishyuAndroidPdf ?? null;
  } catch {
    return null;
  }
}

export function isAndroidPdfBridgeAvailable(): boolean {
  return Boolean(getAndroidPdfBridge());
}

function buildSafePdfFilename(rawName: string): string {
  const cleaned = (rawName || 'Vaishyu_Matrimonial_Biodata')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 42);
  return `${cleaned || 'Vaishyu_Biodata'}_1Page_Biodata.pdf`;
}

/**
 * Generates a strict 1-page A4 portrait PDF from #biodata-onepage-sheet.
 * Always captures at full unscaled 794px width (even when previewed scaled on a 360px phone!).
 */
async function buildOnePageA4PdfDoc(elementId = 'biodata-onepage-sheet'): Promise<{
  pdf: jsPDF;
  base64: string;
}> {
  const node = document.getElementById(elementId);
  if (!node) {
    throw new Error('Biodata preview sheet is not ready yet.');
  }

  // Ensure fonts & images inside the sheet are completely loaded before capture
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  // Temporarily remove mobile CSS scale transform on parent wrapper so capture is full 794px crisp resolution
  const scaleWrapper = node.closest('[data-a4-scale-wrapper="true"]') as HTMLElement | null;
  const prevTransform = scaleWrapper ? scaleWrapper.style.transform : '';
  if (scaleWrapper) {
    scaleWrapper.style.transform = 'none';
  }

  let dataUrl: string;
  let naturalW = 794;
  let naturalH = 1123;
  try {
    naturalW = node.offsetWidth || 794;
    naturalH = node.scrollHeight || node.offsetHeight || 1123;
    dataUrl = await toPng(node, {
      cacheBust: false,
      skipFonts: true,
      pixelRatio: 2,
      width: naturalW,
      height: naturalH,
      backgroundColor: '#FFFDF5',
      style: {
        transform: 'none',
        margin: '0',
      },
    });
  } finally {
    if (scaleWrapper) {
      scaleWrapper.style.transform = prevTransform;
    }
  }

  // Strict 1-Page A4 Portrait (210mm x 297mm) with balanced 4mm margin
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageW = 210;
  const pageH = 297;
  const margin = 4;
  const maxW = pageW - margin * 2;
  const maxH = pageH - margin * 2;

  const imgRatio = naturalW / Math.max(1, naturalH);
  let drawW = maxW;
  let drawH = drawW / imgRatio;
  if (drawH > maxH) {
    drawH = maxH;
    drawW = drawH * imgRatio;
  }
  const offsetX = (pageW - drawW) / 2;
  const offsetY = (pageH - drawH) / 2;

  pdf.addImage(dataUrl, 'PNG', offsetX, offsetY, drawW, drawH, undefined, 'FAST');

  const dataUri = pdf.output('datauristring');
  const base64 = dataUri.includes(',') ? dataUri.split(',')[1] : dataUri;
  return { pdf, base64 };
}

export async function downloadOnePageBiodataPdf(options: {
  personName: string;
  mode?: 'download' | 'share';
}): Promise<{ ok: boolean; fileName: string; method: 'android_native' | 'web_download' }> {
  const fileName = buildSafePdfFilename(options.personName);
  const { pdf, base64 } = await buildOnePageA4PdfDoc('biodata-onepage-sheet');

  const androidBridge = getAndroidPdfBridge();
  if (androidBridge) {
    const res =
      options.mode === 'share'
        ? androidBridge.sharePdf(base64, fileName)
        : androidBridge.savePdf(base64, fileName, true);
    if (typeof res === 'string' && res.startsWith('ERROR:')) {
      throw new Error(res.replace(/^ERROR:/, ''));
    }
    return { ok: true, fileName, method: 'android_native' };
  }

  // Web Browser: share via Web Share API if requested and supported, else direct .pdf file download
  if (options.mode === 'share' && typeof navigator !== 'undefined' && navigator.share) {
    try {
      const blob = pdf.output('blob');
      const file = new File([blob], fileName, { type: 'application/pdf' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: fileName,
          files: [file],
        });
        return { ok: true, fileName, method: 'web_download' };
      }
    } catch {
      // Fall back to direct file download
    }
  }

  pdf.save(fileName);
  return { ok: true, fileName, method: 'web_download' };
}

export function triggerBiodataPrint(personName?: string): void {
  const androidBridge = getAndroidPdfBridge();
  const jobName = personName
    ? `${personName} - Vaishyu Biodata`
    : 'Vaishyu Matrimonial Biodata';
  if (androidBridge) {
    androidBridge.printWebView(jobName);
    return;
  }
  window.print();
}

import html2canvas from 'html2canvas-pro';
import { jsPDF } from 'jspdf';

export type PrintBodyClass = 'printing-voucher' | 'printing-booklet' | 'printing-notes';

const ALL_PRINT_BODY_CLASSES: PrintBodyClass[] = [
  'printing-voucher',
  'printing-booklet',
  'printing-notes',
];

export interface PdfSlice {
  sourceY: number;
  sourceHeight: number;
  targetWidthMm: number;
  targetHeightMm: number;
}

export interface PdfExportOptions {
  filename: string;
  orientation?: 'portrait' | 'landscape';
  marginMm?: number;
  scale?: number;
  backgroundColor?: string;
}

export function sanitizePdfFilename(rawName: string): string {
  const cleaned = (rawName || 'document')
    .trim()
    .replace(/[/\\:*?"<>|]+/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 110);
  const base = cleaned || 'document';
  return base.toLowerCase().endsWith('.pdf') ? base : `${base}.pdf`;
}

export function computePdfPageSlices(
  canvasWidth: number,
  canvasHeight: number,
  orientation: 'portrait' | 'landscape' = 'portrait',
  marginMm = 8
): PdfSlice[] {
  const pageWidthMm = orientation === 'landscape' ? 297 : 210;
  const pageHeightMm = orientation === 'landscape' ? 210 : 297;
  const safeMargin = Math.max(0, Math.min(marginMm, 30));
  const usableWidthMm = Math.max(40, pageWidthMm - safeMargin * 2);
  const usableHeightMm = Math.max(40, pageHeightMm - safeMargin * 2);

  if (canvasWidth <= 0 || canvasHeight <= 0) {
    return [];
  }

  const pxPerMm = canvasWidth / usableWidthMm;
  const maxSliceHeightPx = Math.max(1, Math.floor(usableHeightMm * pxPerMm));
  const slices: PdfSlice[] = [];

  let currentY = 0;
  while (currentY < canvasHeight) {
    const remainingPx = canvasHeight - currentY;
    const sliceHeightPx = Math.min(maxSliceHeightPx, remainingPx);
    const sliceHeightMm = sliceHeightPx / pxPerMm;
    slices.push({
      sourceY: currentY,
      sourceHeight: sliceHeightPx,
      targetWidthMm: usableWidthMm,
      targetHeightMm: sliceHeightMm,
    });
    currentY += sliceHeightPx;
  }

  return slices;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = sanitizePdfFilename(filename);
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/**
 * Replaces live <input>, <textarea>, and <select> elements in the cloned DOM
 * with crisp static text nodes so Arabic & English typography renders cleanly
 * in PDFs without browser form-control chrome or vertical clipping.
 */
function flattenFormControlsForPdf(liveRoot: HTMLElement, clonedRoot: HTMLElement): void {
  const liveInputs = Array.from(liveRoot.querySelectorAll('input, textarea, select'));
  const clonedInputs = Array.from(clonedRoot.querySelectorAll('input, textarea, select'));

  clonedInputs.forEach((clonedEl, idx) => {
    const liveEl = liveInputs[idx];
    if (!liveEl) return;

    if (clonedEl instanceof HTMLInputElement) {
      if (clonedEl.type === 'checkbox' || clonedEl.type === 'radio' || clonedEl.type === 'file' || clonedEl.type === 'hidden') {
        return;
      }
      const value = liveEl instanceof HTMLInputElement ? liveEl.value : clonedEl.value;
      const replacement = clonedRoot.ownerDocument.createElement('span');
      replacement.className = clonedEl.className;
      replacement.style.display = 'inline-block';
      replacement.style.border = 'none';
      replacement.style.background = 'transparent';
      replacement.style.padding = '1px 2px';
      replacement.textContent = value || '';
      clonedEl.replaceWith(replacement);
    } else if (clonedEl instanceof HTMLTextAreaElement) {
      const value = liveEl instanceof HTMLTextAreaElement ? liveEl.value : clonedEl.value;
      const replacement = clonedRoot.ownerDocument.createElement('div');
      replacement.className = clonedEl.className;
      replacement.style.whiteSpace = 'pre-wrap';
      replacement.style.height = 'auto';
      replacement.style.minHeight = '42px';
      replacement.textContent = value || '';
      clonedEl.replaceWith(replacement);
    } else if (clonedEl instanceof HTMLSelectElement) {
      const liveSelect = liveEl instanceof HTMLSelectElement ? liveEl : clonedEl;
      const selectedOption = liveSelect.options[liveSelect.selectedIndex];
      const replacement = clonedRoot.ownerDocument.createElement('span');
      replacement.className = clonedEl.className;
      replacement.style.display = 'inline-block';
      replacement.textContent = selectedOption ? selectedOption.text : '';
      clonedEl.replaceWith(replacement);
    }
  });
}

function prepareClonedElementForPdf(liveRoot: HTMLElement, clonedDoc: Document, clonedRoot: HTMLElement): void {
  const wasHidden = clonedRoot.classList.contains('hidden');
  // Unhide if exported from a hidden print container (#print-booklet-root / #print-voucher-root)
  clonedRoot.classList.remove('hidden');
  clonedRoot.style.display = 'block';
  clonedRoot.style.position = 'static';
  clonedRoot.style.maxHeight = 'none';
  clonedRoot.style.height = 'auto';
  clonedRoot.style.overflow = 'visible';
  clonedRoot.style.boxShadow = 'none';
  if (wasHidden && (!clonedRoot.style.width || clonedRoot.getBoundingClientRect().width < 320)) {
    clonedRoot.style.width = '920px';
  }

  // Hide UI chrome marked .no-print inside the capture root
  clonedRoot.querySelectorAll('.no-print').forEach((node) => {
    (node as HTMLElement).style.display = 'none';
  });

  // Unclip scrollable regions & tables inside the cloned root
  clonedRoot.querySelectorAll('.overflow-auto, .overflow-y-auto, .overflow-x-auto, .overflow-hidden').forEach((node) => {
    const el = node as HTMLElement;
    el.style.overflow = 'visible';
    el.style.maxHeight = 'none';
  });

  // Expand SVGs with viewBox so they never collapse to 0px inside flex/scroll containers
  clonedRoot.querySelectorAll('.floorplan-print-dropzone > div').forEach((node) => {
    const el = node as HTMLElement;
    el.style.width = '100%';
    el.style.maxWidth = '100%';
  });

  clonedRoot.querySelectorAll('svg[viewBox]').forEach((svgNode) => {
    const svgEl = svgNode as SVGSVGElement;
    const vb = svgEl.getAttribute('viewBox');
    if (!vb) return;
    const parts = vb.trim().split(/[\s,]+/).map(Number);
    if (parts.length === 4 && parts[2] > 0 && parts[3] > 0 && svgEl.dataset.testid === 'floorplan-svg-canvas') {
      svgEl.setAttribute('width', String(parts[2]));
      svgEl.setAttribute('height', String(parts[3]));
      svgEl.style.width = '100%';
      svgEl.style.height = 'auto';
      svgEl.style.maxWidth = '100%';
    }
  });

  // Make sure text & form values copy faithfully
  flattenFormControlsForPdf(liveRoot, clonedRoot);

  // Also expand any parent wrapper in clonedDoc holding clonedRoot
  let p = clonedRoot.parentElement;
  while (p && p !== clonedDoc.body) {
    p.style.overflow = 'visible';
    p.style.maxHeight = 'none';
    if (p.classList.contains('hidden')) {
      p.classList.remove('hidden');
      p.style.display = 'block';
    }
    p = p.parentElement;
  }
}

/**
 * Renders any printable HTML/SVG element cleanly to a multi-page A4 PDF
 * and downloads it directly in-browser (works inside iframes & mobile WebViews
 * without window.open or native window.print popups).
 */
export async function exportElementToPdf(
  element: HTMLElement | null | undefined,
  options: PdfExportOptions
): Promise<void> {
  if (!element) {
    throw new Error('Printable document element not found.');
  }

  if (document.fonts?.ready) {
    await document.fonts.ready.catch(() => undefined);
  }

  const orientation = options.orientation || 'portrait';
  const marginMm = options.marginMm ?? 8;

  // Pick a safe scale that keeps total canvas height well below browser 16384px limit
  const approxHeight = Math.max(element.scrollHeight || 0, element.getBoundingClientRect().height || 800);
  const autoScale = approxHeight > 5200 ? 1.25 : approxHeight > 3000 ? 1.5 : 2;
  const scale = options.scale ?? autoScale;

  const canvas = await html2canvas(element, {
    scale,
    useCORS: true,
    allowTaint: true,
    backgroundColor: options.backgroundColor || '#ffffff',
    logging: false,
    windowWidth: Math.max(element.scrollWidth || 0, 960),
    onclone: (clonedDoc, clonedEl) => {
      prepareClonedElementForPdf(element, clonedDoc, clonedEl);
    },
  });

  const slices = computePdfPageSlices(canvas.width, canvas.height, orientation, marginMm);
  if (slices.length === 0) {
    throw new Error('Captured document had zero dimensions.');
  }

  const pdf = new jsPDF({
    orientation,
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const sliceCanvas = document.createElement('canvas');
  const sliceCtx = sliceCanvas.getContext('2d');
  if (!sliceCtx) {
    throw new Error('Canvas 2D context unavailable for PDF export.');
  }

  slices.forEach((slice, index) => {
    if (index > 0) {
      pdf.addPage('a4', orientation);
    }
    sliceCanvas.width = canvas.width;
    sliceCanvas.height = slice.sourceHeight;
    sliceCtx.fillStyle = '#ffffff';
    sliceCtx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
    sliceCtx.drawImage(
      canvas,
      0,
      slice.sourceY,
      canvas.width,
      slice.sourceHeight,
      0,
      0,
      canvas.width,
      slice.sourceHeight
    );

    const imgData = sliceCanvas.toDataURL('image/png');
    pdf.addImage(imgData, 'PNG', marginMm, marginMm, slice.targetWidthMm, slice.targetHeightMm, undefined, 'FAST');
  });

  const pdfBlob = pdf.output('blob');
  triggerBlobDownload(pdfBlob, options.filename);
}

/**
 * Triggers native browser print safely with body-class isolation and
 * reliable cleanup so print preview isn't cleared prematurely while open.
 */
export function triggerSafePrint(bodyClass?: PrintBodyClass): void {
  ALL_PRINT_BODY_CLASSES.forEach((cls) => document.body.classList.remove(cls));

  if (!bodyClass) {
    window.print();
    return;
  }

  document.body.classList.add(bodyClass);

  let cleaned = false;
  let fallbackTimer = 0;

  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    document.body.classList.remove(bodyClass);
    window.removeEventListener('afterprint', cleanup);
    window.removeEventListener('pointerdown', handleLatePointerCleanup);
    if (fallbackTimer) window.clearTimeout(fallbackTimer);
  };

  const startedAt = Date.now();
  const handleLatePointerCleanup = () => {
    if (Date.now() - startedAt > 1200) {
      cleanup();
    }
  };

  window.addEventListener('afterprint', cleanup);
  window.addEventListener('pointerdown', handleLatePointerCleanup);
  fallbackTimer = window.setTimeout(cleanup, 20000);

  window.setTimeout(() => {
    window.print();
  }, 120);
}

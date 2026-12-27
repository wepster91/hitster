// Print-ready A4 PDF: alternating front (QR) and back (solution) pages,
// back pages mirrored so the cards line up when printed double-sided.
import { jsPDF } from 'jspdf';
import { renderQrSide, renderSolutionSide } from './render.js';
import { ensureFont } from './fonts.js';

const A4 = { w: 210, h: 297 };
const MIN_MARGIN = 2; // mm

export function pageLayout(s) {
  const card = s.cardSizeMm;
  const gap = s.gapMm;
  const cols = Math.max(1, Math.floor((A4.w - 2 * MIN_MARGIN + gap) / (card + gap)));
  const rows = Math.max(1, Math.floor((A4.h - 2 * MIN_MARGIN + gap) / (card + gap)));
  const mx = (A4.w - (cols * card + (cols - 1) * gap)) / 2;
  const my = (A4.h - (rows * card + (rows - 1) * gap)) / 2;
  return { card, gap, cols, rows, perPage: cols * rows, mx, my };
}

const nextFrame = () => new Promise((r) => setTimeout(r, 0));

export async function buildPdf(songs, s, { onProgress, signal } = {}) {
  await ensureFont(s.font);
  const L = pageLayout(s);
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  const canvas = document.createElement('canvas');
  const years = songs.map((x) => x.year).filter(Number.isFinite);
  const px = s.resolution;
  const total = songs.length;
  const pos = (i) => ({ row: Math.floor(i / L.cols), col: i % L.cols });
  const xy = (row, col, side) => [
    L.mx + col * (L.card + L.gap) + (side === 'front' ? s.frontOffsetX : s.backOffsetX),
    L.my + row * (L.card + L.gap) + (side === 'front' ? s.frontOffsetY : s.backOffsetY),
  ];
  let done = 0;
  let first = true;

  for (let start = 0; start < total; start += L.perPage) {
    const batch = songs.slice(start, start + L.perPage);

    // FRONT
    if (!first) doc.addPage();
    first = false;
    doc.setFillColor(s.inkSaving ? '#FFFFFF' : s.qrBgColor);
    doc.rect(0, 0, A4.w, A4.h, 'F');
    for (let i = 0; i < batch.length; i++) {
      if (signal?.aborted) throw new DOMException('Geannuleerd', 'AbortError');
      const { row, col } = pos(i);
      await renderQrSide(canvas, batch[i], s, px);
      const [x, y] = xy(row, col, 'front');
      doc.addImage(canvas.toDataURL('image/jpeg', 0.93), 'JPEG', x, y, L.card, L.card, undefined, 'FAST');
      onProgress?.(++done / (total * 2));
      await nextFrame();
    }

    // BACK (mirrored)
    doc.addPage();
    doc.setFillColor('#FFFFFF');
    doc.rect(0, 0, A4.w, A4.h, 'F');
    for (let i = 0; i < batch.length; i++) {
      if (signal?.aborted) throw new DOMException('Geannuleerd', 'AbortError');
      const { row, col } = pos(i);
      const mRow = s.flipEdge === 'short' ? L.rows - 1 - row : row;
      const mCol = s.flipEdge === 'short' ? col : L.cols - 1 - col;
      await renderSolutionSide(canvas, batch[i], years, s, px);
      const [x, y] = xy(mRow, mCol, 'back');
      doc.addImage(canvas.toDataURL('image/jpeg', 0.93), 'JPEG', x, y, L.card, L.card, undefined, 'FAST');
      onProgress?.(++done / (total * 2));
      await nextFrame();
    }
  }
  return doc.output('blob');
}

/**
 * Two-page alignment test: print it double-sided exactly like the cards,
 * hold it against a window/lamp and read how far the two grids are apart on
 * the millimetre rulers. Uses the current offsets, so after correcting you can
 * print it again to verify.
 */
export function buildCalibrationPdf(s) {
  const L = pageLayout(s);
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const sides = [
    { side: 'front', color: '#E0004D', ox: s.frontOffsetX, oy: s.frontOffsetY, label: 'VOORKANT' },
    { side: 'back', color: '#0077CC', ox: s.backOffsetX, oy: s.backOffsetY, label: 'ACHTERKANT' },
  ];
  sides.forEach(({ side, color, ox, oy, label }, p) => {
    if (p) doc.addPage();
    doc.setDrawColor(color);
    doc.setTextColor(color);
    doc.setLineWidth(0.2);
    for (let row = 0; row < L.rows; row++) {
      for (let col = 0; col < L.cols; col++) {
        const x = L.mx + col * (L.card + L.gap) + ox;
        const y = L.my + row * (L.card + L.gap) + oy;
        doc.rect(x, y, L.card, L.card);
        const cx = x + L.card / 2;
        const cy = y + L.card / 2;
        doc.line(cx - 6, cy, cx + 6, cy);
        doc.line(cx, cy - 6, cx, cy + 6);
        // Millimetre rulers next to the cross. Seen through the paper the back is
        // mirrored along the flip axis, so place the back's rulers such that they
        // end up on the opposite side of the front's rulers (never overlapping).
        const back = side === 'back';
        const dy = back && s.flipEdge !== 'short' ? -1 : 1; // horizontal ruler: below/above
        const dx = back && s.flipEdge === 'short' ? -1 : 1; // vertical ruler: right/left
        for (let mm = -5; mm <= 5; mm++) {
          const len = mm % 5 === 0 ? 3 : 1.5;
          doc.line(cx + mm, cy + dy * 8, cx + mm, cy + dy * (8 + len));
          doc.line(cx + dx * 8, cy + mm, cx + dx * (8 + len), cy + mm);
        }
      }
    }
    doc.setFontSize(9);
    doc.text(`${label} — kalibratiepagina`, A4.w / 2, Math.max(6, L.my / 2), { align: 'center' });
    if (side === 'front') {
      const lines = [
        'Print dubbelzijdig, zelfde printer en instellingen als de kaarten, schaal 100% / werkelijke grootte.',
        'Houd het vel tegen het licht. Het rode en blauwe kruis horen precies over elkaar te liggen.',
        'Lees op de streepjes (1 mm) af hoeveel ze verschillen en vul dat in bij Instellingen → Uitlijning.',
      ];
      doc.setFontSize(7);
      lines.forEach((t, i) => doc.text(t, A4.w / 2, A4.h - Math.max(4, L.my / 2) - (lines.length - 1 - i) * 3.5, { align: 'center' }));
    }
  });
  return doc.output('blob');
}

// Canvas port of the card renderer in utils.py. All drawing happens in a
// 2000×2000 "design space" (same numbers as the Python version) and is scaled
// to the requested pixel size.
import QRCode from 'qrcode';
import { fontSpec } from './fonts.js';
import { hitsterLink } from './gameset.js';

const S = 2000; // design-space card size
const C = S / 2;

// ---------- helpers ----------
/** The URL a card's QR code points to, given the chosen streaming service. */
export function qrLinkFor(song, s) {
  if (s.qrTarget === 'apple' && song.appleLink) return song.appleLink;
  if (s.qrTarget === 'hitster' && hitsterLink(song)) return hitsterLink(song);
  return song.link || 'https://open.spotify.com/';
}

export function hexToRgb(hex = '#000000') {
  let h = String(hex).replace('#', '');
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  const n = Number.parseInt(h.slice(0, 6), 16);
  if (Number.isNaN(n)) return [0, 0, 0];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const rgbStr = ([r, g, b]) => `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function mulberry32(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const randint = (rnd, a, b) => a + Math.floor(rnd() * (b - a + 1));

const imageCache = new Map();
export function loadImage(src) {
  if (!src) return Promise.resolve(null);
  if (!imageCache.has(src)) {
    imageCache.set(
      src,
      new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = src;
      }),
    );
  }
  return imageCache.get(src);
}

function setup(canvas, px) {
  canvas.width = px;
  canvas.height = px;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.setTransform(px / S, 0, 0, px / S, 0, 0);
  ctx.imageSmoothingQuality = 'high';
  return ctx;
}

function drawBgImage(ctx, img, scale, ox, oy) {
  const aspect = img.width / img.height;
  const bw = aspect > 1 ? S * aspect : S;
  const bh = aspect > 1 ? S : S / aspect;
  const w = bw * scale;
  const h = bh * scale;
  ctx.drawImage(img, (S - w) / 2 + ox * S, (S - h) / 2 + oy * S, w, h);
}

function drawCutBorder(ctx, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 20;
  ctx.strokeRect(30, 30, S - 60, S - 60);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
  else ctx.rect(x, y, w, h);
}

/** Percentile-based colour from the gradient (port of get_year_color). */
export function yearColor(year, allYears, gradient) {
  const colors = (gradient || []).map(hexToRgb);
  if (!colors.length) return [0, 0, 0];
  if (colors.length === 1) return colors[0];
  const ys = allYears.length ? allYears : [year];
  let below = 0;
  let equal = 0;
  for (const y of ys) {
    if (y < year) below++;
    else if (y === year) equal++;
  }
  const pct = (below + equal / 2) / ys.length;
  const idx = pct * (colors.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return colors[lo];
  const f = idx - lo;
  return colors[lo].map((c, i) => c + (colors[hi][i] - c) * f);
}

function median(arr) {
  const a = [...arr].sort((x, y) => x - y);
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : Math.round((a[m - 1] + a[m]) / 2);
}

// ---------- title ----------
function drawTitle(ctx, s, side) {
  const p = side === 'qr' ? 'qr' : 'sol';
  const title = s[`${p}Title`];
  if (!s[`${p}TitleOn`] || !title) return;
  const pos = s[`${p}TitlePos`];
  let color = s[`${p}TitleColor`];
  if (s.inkSaving && side === 'qr' && color.toUpperCase() === '#FFFFFF') color = '#000000';
  const bgColor = side === 'qr' ? (s.inkSaving ? '#FFFFFF' : s.qrBgColor) : '#FFFFFF';

  ctx.font = fontSpec(s.font, 'title', s[`${p}TitleSize`]);
  const m = ctx.measureText(title);
  const tw = m.width;
  const asc = m.actualBoundingBoxAscent;
  const desc = m.actualBoundingBoxDescent;
  const th = asc + desc;
  const margin = 100;
  const qrBound = C + (S * s.qrSize) / 100 / 2 + (s.qrMode === 'solid' ? s.qrPlatePadding : 40);
  const bw = s.solBorderWidth / 2;

  const P = {
    top: [C, margin + th / 2, 'center'],
    bottom: [C, S - margin - th / 2, 'center'],
    top_left: [margin + tw / 2, margin + th / 2, 'center'],
    top_right: [S - margin - tw / 2, margin + th / 2, 'center'],
    bottom_left: [margin + tw / 2, S - margin - th / 2, 'center'],
    bottom_right: [S - margin - tw / 2, S - margin - th / 2, 'center'],
    center_above_qr: [C, S - qrBound - margin - th / 2, 'center'],
    center_below_qr: [C, qrBound + margin + th / 2, 'center'],
    in_border_bottom_right: [S - bw, S - bw, 'right'],
    in_border_bottom_left: [bw, S - bw, 'left'],
    in_border_top_right: [S - bw, bw, 'right'],
    in_border_top_left: [bw, bw, 'left'],
  };
  if (!P[pos]) return;
  const [x, y, align] = P[pos];

  if (s[`${p}TitleBg`]) {
    const pad = 15;
    const left = align === 'right' ? x - tw - pad : align === 'left' ? x - pad : x - tw / 2 - pad;
    ctx.fillStyle = bgColor;
    ctx.fillRect(left, y - th / 2 - pad, tw + 2 * pad, th + 2 * pad);
  }
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(title, x, y + (asc - desc) / 2); // vertically centre the ink box
}

// ---------- QR side ----------
export async function renderQrSide(canvas, song, s, px = 1000) {
  const ctx = setup(canvas, px);
  const ink = s.inkSaving;
  const bg = ink ? '#FFFFFF' : s.qrBgColor;
  const qrSize = (S * s.qrSize) / 100;
  const solid = s.qrMode === 'solid';

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, S, S);

  if (s.qrBgType === 'image' && s.qrBgImage) {
    const img = await loadImage(s.qrBgImage);
    if (img) drawBgImage(ctx, img, s.qrBgScale, s.qrBgX, s.qrBgY);
  } else if (s.qrBgType === 'neon_rings') {
    drawNeonRings(ctx, canvas, s, qrSize, song.link || song.name || '');
  }

  if (s.drawBorder) drawCutBorder(ctx, ink ? '#BBBBBB' : '#FFFFFF');

  // QR matrix
  const qr = QRCode.create(qrLinkFor(song, s), { errorCorrectionLevel: 'M' });
  const n = qr.modules.size;
  const cell = qrSize / n;
  const left = C - qrSize / 2;
  const top = C - qrSize / 2;

  let moduleColor = s.qrModuleColor;
  const auto = ['#FFFFFF', '#000000'].includes(moduleColor.toUpperCase());
  if (solid) {
    const side = qrSize + 2 * s.qrPlatePadding;
    ctx.fillStyle = s.qrPlateColor;
    roundRect(ctx, C - side / 2, C - side / 2, side, side, s.qrPlateRadius);
    ctx.fill();
    // pure black/white modules always contrast with the plate
    if (auto) {
      const [r, g, b] = hexToRgb(s.qrPlateColor);
      moduleColor = 0.299 * r + 0.587 * g + 0.114 * b > 127 ? '#000000' : '#FFFFFF';
    }
  } else {
    if (s.qrBgType === 'neon_rings') {
      // Keep the code area (+2-module quiet zone) clean so rings never
      // cross the modules — makes the transparent look reliably scannable.
      const q = 2 * cell;
      ctx.fillStyle = bg;
      ctx.fillRect(left - q, top - q, qrSize + 2 * q, qrSize + 2 * q);
    }
    // Same auto-contrast rule as the original: pure black/white modules
    // flip to whatever contrasts with the background underneath.
    if (auto) {
      moduleColor = meanBrightness(ctx, canvas, left, top, qrSize) > 127 ? '#000000' : '#FFFFFF';
    }
  }

  ctx.fillStyle = moduleColor;
  ctx.beginPath();
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (qr.modules.get(r, c)) ctx.rect(left + c * cell, top + r * cell, cell, cell);
    }
  }
  ctx.fill();

  drawTitle(ctx, s, 'qr');
  return canvas;
}

function meanBrightness(ctx, canvas, left, top, size) {
  const k = canvas.width / S;
  const x = Math.max(0, Math.floor(left * k));
  const y = Math.max(0, Math.floor(top * k));
  const w = Math.max(1, Math.floor(size * k));
  const data = ctx.getImageData(x, y, w, w).data;
  let sum = 0;
  let cnt = 0;
  for (let i = 0; i < data.length; i += 16) {
    sum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    cnt++;
  }
  return cnt ? sum / cnt : 0;
}

function drawNeonRings(ctx, canvas, s, qrSize, seedText) {
  const layer = document.createElement('canvas');
  layer.width = canvas.width;
  layer.height = canvas.height;
  const l = layer.getContext('2d');
  l.setTransform(canvas.width / S, 0, 0, canvas.width / S, 0, 0);

  const rnd = mulberry32(hashString(seedText));
  const maxR = S / 2 - 50;
  const count = Math.max(1, s.neonCount);
  const step = Math.floor(maxR / count);
  const t = s.neonThickness;
  const pad = s.qrMode === 'solid' ? s.qrPlatePadding : 0;
  const safety = qrSize / 2 + pad + 20;
  const colors = s.neonColors.length ? s.neonColors : ['#FFFFFF'];

  for (let i = 0; i < count; i++) {
    const r = maxR - i * step;
    if (r <= 0) break;
    if (s.qrMode === 'solid' && r < safety) continue;
    const ringR = r - t / 2; // PIL draws the width inward from the radius
    l.globalCompositeOperation = 'source-over';
    l.strokeStyle = colors[i % colors.length];
    l.lineWidth = t;
    l.beginPath();
    l.arc(C, C, ringR, 0, Math.PI * 2);
    l.stroke();

    const gaps = randint(rnd, 1, 3);
    l.globalCompositeOperation = 'destination-out';
    l.lineWidth = t + 2;
    for (let g = 0; g < gaps; g++) {
      const start = randint(rnd, 0, 360);
      const len = randint(rnd, 20, 60);
      l.beginPath();
      l.arc(C, C, ringR, (start * Math.PI) / 180, ((start + len) * Math.PI) / 180);
      l.stroke();
    }
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(layer, 0, 0);
  ctx.restore();
}

// ---------- Solution side ----------
function wrapLines(ctx, text, maxW) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width <= maxW || !line) line = test;
    else {
      lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [''];
}

function drawTextBlock(ctx, text, family, role, basePx, y, maxW, maxLines = 3) {
  let px = basePx;
  let lines;
  // shrink until it fits in maxLines and no single word overflows
  for (;;) {
    ctx.font = fontSpec(family, role, px);
    lines = wrapLines(ctx, text, maxW);
    const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
    if ((lines.length <= maxLines && widest <= maxW) || px <= basePx * 0.45) break;
    px = Math.round(px * 0.9);
  }
  const lh = px * 1.18;
  const y0 = y - ((lines.length - 1) * lh) / 2;
  lines.forEach((l, i) => ctx.fillText(l, C, y0 + i * lh));
}

export async function renderSolutionSide(canvas, song, allYears, s, px = 1000) {
  const ctx = setup(canvas, px);
  const valid = allYears.filter((y) => Number.isFinite(y));
  const pool = valid.length ? valid : [2000];
  const year = Number.isFinite(song.year) ? song.year : null;
  const effective = year ?? median(pool);
  const color = yearColor(effective, pool, s.gradient);
  const ink = s.inkSaving;

  ctx.fillStyle = ink ? '#FFFFFF' : rgbStr(color);
  ctx.fillRect(0, 0, S, S);

  if (s.solBgType === 'image' && s.solBgImage) {
    const img = await loadImage(s.solBgImage);
    if (img) drawBgImage(ctx, img, s.solBgScale, s.solBgX, s.solBgY);
  }
  if (s.drawBorder) drawCutBorder(ctx, ink ? '#BBBBBB' : '#FFFFFF');
  if (ink) {
    const bw = s.solBorderWidth;
    ctx.strokeStyle = rgbStr(color);
    ctx.lineWidth = bw;
    ctx.strokeRect(bw / 2, bw / 2, S - bw, S - bw);
  }

  const lum = (0.299 * color[0] + 0.587 * color[1] + 0.114 * color[2]) / 255;
  ctx.fillStyle = ink || lum > 0.5 ? '#000000' : '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const maxW = S - 2 * (ink ? Math.max(150, s.solBorderWidth + 60) : 150);
  const gap = 400;
  ctx.font = fontSpec(s.font, 'year', 380);
  ctx.fillText(year ? String(year) : '????', C, C);
  drawTextBlock(ctx, song.artist, s.font, 'artist', 110, C - gap, maxW);
  drawTextBlock(ctx, song.name, s.font, 'song', 100, C + gap, maxW);

  drawTitle(ctx, s, 'sol');
  return canvas;
}

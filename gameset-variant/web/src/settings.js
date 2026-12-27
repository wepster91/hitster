// Design settings — same knobs as the Streamlit sidebar, plus a few print
// options (card size, gap, flip edge, resolution).

export const DEFAULT_SETTINGS = {
  // Global / print
  inkSaving: false,
  drawBorder: false,
  font: 'Montserrat',
  cardSizeMm: 50,
  gapMm: 0,
  flipEdge: 'long', // 'long' | 'short'
  resolution: 1000, // px per card in the PDF
  qrTarget: 'hitster', // 'hitster' | 'spotify' | 'apple'
  version: 2,
  // Printer alignment correction in mm (positive = right / down, as you look at that side)
  frontOffsetX: 0,
  frontOffsetY: 0,
  backOffsetX: 0,
  backOffsetY: 0,

  // QR side
  qrBgType: 'neon_rings', // 'neon_rings' | 'solid' | 'image'
  qrBgColor: '#000000',
  qrBgImage: null, // data URL (not persisted)
  qrBgScale: 1,
  qrBgX: 0,
  qrBgY: 0,
  neonThickness: 12,
  neonCount: 8,
  neonColors: ['#FF0064', '#00C8FF', '#00FF78', '#FFFF00'],
  qrMode: 'transparent', // 'transparent' | 'solid'
  qrModuleColor: '#FFFFFF',
  qrPlateColor: '#FFFFFF',
  qrPlatePadding: 40,
  qrPlateRadius: 20,
  qrSize: 45, // % of card
  qrTitleOn: false,
  qrTitle: 'HITSTER',
  qrTitlePos: 'top',
  qrTitleSize: 80,
  qrTitleColor: '#FFFFFF',
  qrTitleBg: false,

  // Solution side
  gradient: ['#7030A0', '#E31C79', '#FF6B9D', '#FFA500', '#FFD700', '#87CEEB', '#4169E1'],
  solBgType: 'gradient', // 'gradient' | 'image'
  solBgImage: null,
  solBgScale: 1,
  solBgX: 0,
  solBgY: 0,
  solBorderWidth: 100,
  solTitleOn: false,
  solTitle: 'HITSTER',
  solTitlePos: 'in_border_bottom_right',
  solTitleSize: 80,
  solTitleColor: '#000000',
  solTitleBg: false,
};

export const QR_TITLE_POSITIONS = {
  top: 'Boven',
  bottom: 'Onder',
  top_left: 'Linksboven',
  top_right: 'Rechtsboven',
  bottom_left: 'Linksonder',
  bottom_right: 'Rechtsonder',
  center_above_qr: 'Boven de QR',
  center_below_qr: 'Onder de QR',
};

export const SOL_TITLE_POSITIONS = {
  in_border_bottom_right: 'In rand, rechtsonder',
  in_border_bottom_left: 'In rand, linksonder',
  in_border_top_right: 'In rand, rechtsboven',
  in_border_top_left: 'In rand, linksboven',
  top: 'Boven',
  bottom: 'Onder',
  top_left: 'Linksboven',
  top_right: 'Rechtsboven',
  bottom_left: 'Linksonder',
  bottom_right: 'Rechtsonder',
};

export const FONT_CHOICES = ['Montserrat', 'Oswald', 'Roboto', 'Bebas Neue', 'Dancing Script', 'Pacifico'];

const KEY = 'hitster.settings.v1';
const IMAGE_KEYS = ['qrBgImage', 'solBgImage'];

export function loadSettings() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
    // v1 had Spotify als standaard; zet bestaande instellingen eenmalig om.
    if (raw.version !== 2) Object.assign(raw, { qrTarget: 'hitster', version: 2 });
    return { ...DEFAULT_SETTINGS, ...raw };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(s) {
  const copy = { ...s };
  for (const k of IMAGE_KEYS) delete copy[k];
  try {
    localStorage.setItem(KEY, JSON.stringify(copy));
  } catch {
    /* storage full or blocked — not critical */
  }
}

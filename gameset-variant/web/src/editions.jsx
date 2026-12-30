// Eigen iconen en kleuren per editie voor het keuzescherm (geen officiële logo's).
import { GAMESET_NAMES } from './gameset.js';

const INK = '#17121f';
const line = { fill: 'none', stroke: INK, strokeWidth: 4, strokeLinecap: 'round', strokeLinejoin: 'round' };

const Note = () => (
  <>
    <path d="M24 47V16l26-6v31" {...line} />
    <path d="M24 25l26-6" {...line} />
    <ellipse cx="17" cy="48" rx="8" ry="6.5" fill="#fff" stroke={INK} strokeWidth="4" />
    <ellipse cx="43" cy="42" rx="8" ry="6.5" fill="#fff" stroke={INK} strokeWidth="4" />
  </>
);
const Heart = () => (
  <>
    <path d="M32 54C12 40 7 30 9 21c2-9 14-13 23-2 9-11 21-7 23 2 2 9-3 19-23 33z" fill="#fff" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
    <path d="M22 30h.01M42 30h.01" {...line} strokeWidth="6" />
    <path d="M23 38q9 7 18 0" {...line} />
  </>
);

const ICONS = {
  note: <Note />,
  noteStar: (
    <>
      <Note />
      <path d="M54 42l2.5 6 6 2.5-6 2.5-2.5 6-2.5-6-6-2.5 6-2.5z" fill="#fff" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
    </>
  ),
  heart: <Heart />,
  sun: (
    <>
      <path d="M32 3v7M32 54v7M3 32h7M54 32h7M11.500 11.500l5 5M47.500 47.500l5 5M52.500 11.500l-5 5M16.500 47.500l-5 5" {...line} />
      <circle cx="32" cy="32" r="16" fill="#fff" stroke={INK} strokeWidth="4" />
      <path d="M18 28h28v3a6 6 0 0 1-12 1h-4a6 6 0 0 1-12-1z" fill={INK} />
      <path d="M27 41q5 4 10 0" {...line} strokeWidth="3" />
    </>
  ),
  cocktail: (
    <>
      <path d="M8 18h42L29 40z" fill="#fff" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <path d="M29 40v16M18 57h22M16 26h26" {...line} />
      <path d="M36 32L48 6" {...line} strokeWidth="3" />
      <circle cx="51" cy="15" r="8" fill="#ffe14d" stroke={INK} strokeWidth="4" />
    </>
  ),
  bingo: (
    <>
      <rect x="8" y="8" width="48" height="48" rx="8" fill="#fff" stroke={INK} strokeWidth="4" />
      <path d="M24 9v46M40 9v46M9 24h46M9 40h46" stroke={INK} strokeWidth="3" />
      <circle cx="16" cy="16" r="4.500" fill="#ff3d81" />
      <circle cx="32" cy="32" r="4.500" fill="#ff3d81" />
      <circle cx="48" cy="48" r="4.500" fill="#ff3d81" />
      <circle cx="48" cy="16" r="4.500" fill="#2f7dff" />
    </>
  ),
  rock: <path d="M37 4L12 36h15l-5 24 29-35H35z" fill="#fff" stroke={INK} strokeWidth="4" strokeLinejoin="round" />,
  boombox: (
    <>
      <path d="M16 20V9h32v11" {...line} />
      <rect x="4" y="20" width="56" height="34" rx="6" fill="#fff" stroke={INK} strokeWidth="4" />
      <circle cx="18" cy="39" r="8" fill="none" stroke={INK} strokeWidth="4" />
      <circle cx="46" cy="39" r="8" fill="none" stroke={INK} strokeWidth="4" />
      <path d="M27 28h10" {...line} />
      <path d="M18 39h.01M46 39h.01" {...line} strokeWidth="5" />
    </>
  ),
  santaHat: (
    <>
      <path d="M10 46C11 25 21 8 36 8c13 0 21 11 21 27-5-7-10-10-15-10 4 6 6 13 6 21z" fill="#f0394b" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <path d="M42 25c-3-4-7-6-11-6" {...line} strokeWidth="3" />
      <rect x="4" y="43" width="50" height="14" rx="7" fill="#fff" stroke={INK} strokeWidth="4" />
      <circle cx="56" cy="37" r="6" fill="#fff" stroke={INK} strokeWidth="4" />
    </>
  ),
  tulip: (
    <>
      <path d="M32 36v23" {...line} />
      <path d="M32 58C31 47 24 42 14 41c0 10 7 17 18 17zM32 58c1-11 8-16 18-17 0 10-7 17-18 17z" fill="#4fdc7a" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <path d="M16 8l8 8 8-11 8 11 8-8v14a16 16 0 0 1-32 0z" fill="#ff7a1a" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
    </>
  ),
  platinum: (
    <>
      <circle cx="32" cy="32" r="27" fill="#eef2f9" stroke={INK} strokeWidth="4" />
      <circle cx="32" cy="32" r="20.500" fill="none" stroke={INK} strokeOpacity="0.35" strokeWidth="2" />
      <path d="M32 16l4.700 10.200 11.100 1.300-8.200 7.600 2.200 11L32 40.600l-9.800 5.500 2.200-11-8.200-7.600 11.100-1.300z" fill="#ffd23f" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
    </>
  ),
  clapper: (
    <>
      <rect x="7" y="27" width="50" height="30" rx="5" fill="#fff" stroke={INK} strokeWidth="4" />
      <path d="M7 27L5.500 18.500 53.500 6l2.500 9z" fill="#fff" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <path d="M17 15.500l7 7M29 12.500l7 7M41 9.500l7 7" {...line} strokeWidth="5" />
      <path d="M28 35v14l12-7z" fill={INK} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
    </>
  ),
  popper: (
    <>
      <path d="M20 22L6 54a3 3 0 0 0 4 4l32-14z" fill="#fff" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <path d="M15.500 32.500l16 16M10.500 44l9.500 9.500" {...line} strokeWidth="3" />
      <ellipse cx="31" cy="33" rx="6" ry="15.500" transform="rotate(-45 31 33)" fill="#7a5cff" stroke={INK} strokeWidth="4" />
      <path d="M31 21c-3-5 3-8 0-14M43 33c5 3 8-3 14 0M37 27L49 15" {...line} strokeWidth="3.500" />
      <circle cx="42" cy="8" r="3.500" fill="#2f7dff" />
      <circle cx="56" cy="22" r="3.500" fill="#f0394b" />
      <path d="M54 6l1.800 3.700 4 .6-2.900 2.800.7 4L54 15.200l-3.600 1.900.7-4-2.900-2.800 4-.6z" fill="#fff" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
    </>
  ),
  vinyl: (
    <>
      <circle cx="32" cy="32" r="27" fill={INK} />
      <circle cx="32" cy="32" r="19" fill="none" stroke="#fff" strokeOpacity="0.45" strokeWidth="2" />
      <circle cx="32" cy="32" r="14" fill="none" stroke="#fff" strokeOpacity="0.45" strokeWidth="2" />
      <circle cx="32" cy="32" r="9" fill="#fff" />
      <circle cx="32" cy="32" r="2.500" fill={INK} />
    </>
  ),
  mic: (
    <>
      <g transform="rotate(38 32 32)">
        <path d="M25 31h14l-3 28a4 4 0 0 1-8 0z" fill="#fff" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
        <rect x="21" y="24" width="22" height="8" rx="3" fill="#ffe14d" stroke={INK} strokeWidth="4" />
        <path d="M20 24V14a12 12 0 0 1 24 0v10z" fill={INK} stroke={INK} strokeWidth="4" strokeLinejoin="round" />
        <path d="M21 11h22M21 17h22M27 5v17M37 5v17" stroke="#fff" strokeOpacity="0.7" strokeWidth="1.800" />
        <path d="M32 40v6" {...line} />
      </g>
      <path d="M8 14l7 4M21 4l3 7M4 28h7" {...line} strokeWidth="3" />
    </>
  ),
};

// [icoon, kleur linksboven, kleur rechtsonder]; op alle kleuren past donkere tekst.
const STYLE = {
  top2000: ['vinyl', '#ff9d8a', '#ffd36b'],
  own: ['noteStar', '#7fe0d4', '#b79bff'],
  aaaa0001: ['note', '#ff8cc0', '#ffc04d'],
  aaaa0002: ['note', '#8ee3ff', '#b8a5ff'],
  aaaa0006: ['heart', '#ff9ec7', '#ff8a7a'],
  aaaa0011: ['sun', '#ffe14d', '#ff9f43'],
  aaaa0012: ['cocktail', '#6ff0d0', '#6cc6ff'],
  aaaa0015: ['heart', '#d9a6ff', '#ff9ec7'],
  aaaa0020: ['bingo', '#a8f06a', '#4fdc9a'],
  aaaa0026: ['clapper', '#ffd23f', '#ff8f6b'],
  aaaa0029: ['tulip', '#ffb14d', '#8fc7ff'],
  aaaa0036: ['rock', '#ff9a6b', '#ff7d7d'],
  aaaa0037: ['santaHat', '#8ff0b0', '#5cc9c0'],
  aaaa0041: ['popper', '#ffd95c', '#ff9ac2'],
  aaaa0054: ['platinum', '#dfe5f2', '#a9b9dc'],
  aaaa0060: ['boombox', '#c8b4ff', '#8fb0ff'],
  aaaa0062: ['sun', '#8fe3ff', '#ffe14d'],
  aaaa0063: ['vinyl', '#ffb36b', '#ff8cc0'],
  aaaa0069: ['noteStar', '#5fe3c0', '#c6f36b'],
  aaaa0078: ['mic', '#7fd0ff', '#ff9ee0'],
  aaaa0082: ['mic', '#ffe14d', '#ff8f8f'],
  aaaa0103: ['bingo', '#ffc04d', '#7fe08a'],
};

export const editionName = (sku) => (sku === 'own' ? 'Eigen afspeellijst' : sku === 'risk' ? 'Kaartspel zonder muziek' : sku === 'party' ? 'Bordspel voor teams' : sku === 'who' ? 'Raadspel met kaartjes' : sku === 'sound' ? 'Geluiden' : GAMESET_NAMES[sku]) || `Editie ${sku}`;

export function EditionIcon({ sku }) {
  return (
    <svg className="edition-icon" viewBox="0 0 64 64" aria-hidden>
      {ICONS[(STYLE[sku] || ['note'])[0]]}
    </svg>
  );
}

export function EditionTile({ sku, onClick }) {
  const [, from, to] = STYLE[sku] || ['note', '#d5d5e2', '#b9b9cc'];
  return (
    <button type="button" className="edition" style={{ background: `linear-gradient(135deg, ${from}, ${to})` }} onClick={onClick}>
      <EditionIcon sku={sku} />
      <strong>
        {editionName(sku)
          .split(' ')
          .map((word, i) => [i > 0 && ' ', <span key={i}>{word}</span>])}
      </strong>
    </button>
  );
}

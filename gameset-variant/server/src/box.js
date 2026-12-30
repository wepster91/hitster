// Eigen lijst met antwoorden en hints bij Het Geluid thuiseditie, ingevuld door de beheerder of tijdens het
// spelen. Staat alleen in data/thuiseditie.json op deze server en komt niet in de app of op GitHub.
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { requireAdmin } from './admin.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = process.env.DATA_DIR || path.join(root, 'data');
const FILE = path.join(DIR, 'thuiseditie.json');
const text = (v, max) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : '');
const isNr = (n) => Number.isInteger(n) && n >= 1 && n <= 200;

function read() {
  try {
    return JSON.parse(fs.readFileSync(FILE, 'utf8'));
  } catch (e) {
    if (e.code === 'ENOENT') return {};
    throw e; // onleesbaar: niet stilletjes overschrijven
  }
}
function write(cards) {
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(`${FILE}.tmp`, JSON.stringify(cards, null, 1));
  fs.renameSync(`${FILE}.tmp`, FILE);
}

/** Wat wij van dit kaartje weten: { answer, hints } of null. */
export const boxCard = (nr) => (isNr(nr) ? read()[nr] : null) || null;

/** Antwoord onthouden dat de spelleider intypte. Een antwoord dat er al staat, blijft staan. */
export function rememberBox(nr, answer) {
  const clean = text(answer, 80);
  if (!isNr(nr) || !clean) return;
  try {
    const cards = read();
    if (!cards[nr]?.answer) write({ ...cards, [nr]: { hints: [], ...cards[nr], answer: clean } });
  } catch (e) {
    console.error('Antwoord bewaren mislukt:', e.message);
  }
}

export const box = express.Router();
box.use((req, res, next) => requireAdmin(req, res, next)); // pas bij gebruik opzoeken: admin.js en games.js laden elkaar
box.get('/', (_req, res) => res.set('Cache-Control', 'no-store').json({ cards: read() }));
box.put('/', (req, res) => {
  const cards = {};
  for (const [k, c] of Object.entries(req.body?.cards || {})) {
    const answer = text(c?.answer, 80);
    const hints = [0, 1].map((i) => text(c?.hints?.[i], 140));
    if (isNr(Number(k)) && (answer || hints.some(Boolean))) cards[Number(k)] = { answer, hints: hints[1] ? hints : hints.filter(Boolean) };
  }
  write(cards);
  res.json({ cards });
});

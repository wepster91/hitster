// Eigen geluiden voor Wat hoor je?: korte wav-bestanden met het antwoord en twee hints, in data/geluiden.
// Toevoegen, bekijken en verwijderen kan alleen na aanmelden; afspelen kan met het (niet te raden) nummer.
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { requireAdmin } from './admin.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(process.env.DATA_DIR || path.join(root, 'data'), 'geluiden');
const LIST = path.join(DIR, 'lijst.json');
const MAX = 60;
const MAX_BYTES = 600_000;

const read = () => {
  try {
    return JSON.parse(fs.readFileSync(LIST, 'utf8'));
  } catch (e) {
    if (e.code === 'ENOENT') return [];
    throw e; // onleesbaar: niet stilletjes overschrijven met een lege lijst
  }
};
const write = (list) => {
  fs.writeFileSync(`${LIST}.tmp`, JSON.stringify(list, null, 1));
  fs.renameSync(`${LIST}.tmp`, LIST);
};
const text = (v, max) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : '');

export const sounds = express.Router();

sounds.get('/:id.wav', (req, res) => {
  if (!/^[a-f0-9]{16}$/.test(req.params.id)) return res.status(404).json({ error: 'Niet gevonden' });
  return res.sendFile(path.join(DIR, `${req.params.id}.wav`), { maxAge: '1d', dotfiles: 'allow', headers: { 'Content-Type': 'audio/wav' } }, (e) => e && !res.headersSent && res.status(404).json({ error: 'Niet gevonden' }));
});

sounds.use(requireAdmin);
sounds.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
sounds.get('/', (_req, res) => res.json({ sounds: read() }));
sounds.post('/', (req, res) => {
  const answer = text(req.body?.answer, 60);
  const hints = [0, 1].map((i) => text(req.body?.hints?.[i], 140)).filter(Boolean);
  if (!answer) return res.status(400).json({ error: 'Vul in wat het geluid is.' });
  const wav = Buffer.from(typeof req.body?.audio === 'string' ? req.body.audio : '', 'base64');
  if (wav.length < 2000 || wav.length > MAX_BYTES || wav.toString('latin1', 0, 4) !== 'RIFF' || wav.toString('latin1', 8, 12) !== 'WAVE') return res.status(400).json({ error: 'Dit geluid kan ik niet bewaren. Maak het korter of neem het opnieuw op.' });
  fs.mkdirSync(DIR, { recursive: true });
  const list = read();
  if (list.length >= MAX) return res.status(409).json({ error: `Er zijn al ${MAX} eigen geluiden. Verwijder er eerst een.` });
  const id = randomBytes(8).toString('hex');
  fs.writeFileSync(path.join(DIR, `${id}.wav`), wav);
  write([...list, { id, answer, hints }]);
  return res.json({ sounds: read() });
});
sounds.delete('/:id', (req, res) => {
  const list = read();
  if (list.some((s) => s.id === req.params.id)) {
    write(list.filter((s) => s.id !== req.params.id));
    fs.rmSync(path.join(DIR, `${req.params.id}.wav`), { force: true });
  }
  res.json({ sounds: read() });
});

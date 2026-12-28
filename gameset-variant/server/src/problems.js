// Storingen die een telefoon meldt: in de log van de server en in data/storingen.log.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FILE = path.join(process.env.DATA_DIR || path.join(root, 'data'), 'storingen.log');
const MAX_BYTES = 200_000;

const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').slice(0, max);

export function reportProblem(body, agent) {
  const { kind, detail, screen } = body || {};
  if (!kind) return;
  const line = `${new Date().toISOString()} [${clean(kind, 30)}] ${clean(detail, 400)} | scherm: ${clean(screen, 200)} | ${clean(agent, 200)}`;
  console.error('Storing op een toestel:', line);
  try {
    fs.mkdirSync(path.dirname(FILE), { recursive: true });
    if (fs.existsSync(FILE) && fs.statSync(FILE).size > MAX_BYTES) fs.renameSync(FILE, `${FILE}.oud`);
    fs.appendFileSync(FILE, `${line}\n`);
  } catch {
    /* niet te bewaren: staat al in de log */
  }
}

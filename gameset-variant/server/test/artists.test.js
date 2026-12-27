import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { fillArtistTypes, typesFor } from '../src/artists.js';

const row = (Spotify, ArtistType) => ({ CardNumber: '00001', Spotify, ...(ArtistType ? { ArtistType } : {}) });
const database = { gamesets: [{ sku: 'aaaa0001', gameset_data: { cards: [row('x1', 'group'), row('x2'), row('x3', 'solo'), row('x4', 'group'), row('x8', 'solo')] } }] };
const c = (spotify, ...artists) => ({ spotify, artists });

test('artiesttype: invullen, eigen waarde houden en terugvallen op andere kaarten', () => {
  const all = [c('x1', 'ABBA'), c('x2', 'abba'), c('x3', 'Prins'), c('x4', 'Prins'), c('x5', 'Prins'), c('x6', 'A', 'B'), c('x7', 'Onbekend'), { ...c('x8', 'Eigen'), artist_type: 'group' }];
  assert.equal(fillArtistTypes(all, database), 3);
  assert.equal(fillArtistTypes(all, database), 0);
  assert.deepEqual(typesFor(all, all), { x1: 'group', x2: 'group', x3: 'solo', x4: 'group', x6: 'group', x8: 'group' });
});

test('hulpprogramma schrijft artist_type in de editiebestanden', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hitster-'));
  const db = path.join(dir, 'database.json');
  const file = path.join(dir, 'aaaa0001.json');
  fs.writeFileSync(db, JSON.stringify(database));
  fs.writeFileSync(file, JSON.stringify([c('x1', 'ABBA'), c('x7', 'Onbekend')]));
  const tool = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'tools', 'artist-types.js');
  const run = (arg) => execFileSync(process.execPath, [tool, arg], { env: { ...process.env, GAMESETS_DIR: dir }, encoding: 'utf8', stdio: 'pipe' });
  assert.match(run(db), /aaaa0001 +2 +1 +1/);
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), [{ ...c('x1', 'ABBA'), artist_type: 'group' }, c('x7', 'Onbekend')]);
  assert.throws(() => run(path.join(dir, 'weg.json')));
});

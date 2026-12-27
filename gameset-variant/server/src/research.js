// Releasejaren vergelijken tussen Wikipedia, MusicBrainz en Spotify.
// Puur parsen en beslissen; het ophalen staat in tools/find-years.js.
import { sanitizeName } from './sanitize.js';

export const norm = (s = '') =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’‘`´]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/** Titel zonder versie-aanduidingen, "(feat. …)" en "- From …". */
export function baseTitle(title) {
  const t = sanitizeName(title)
    .replace(/\s+-\s+.*$/, '')
    .replace(/\s*[([](?:feat|ft|with|from|remaster|live|remix|radio|single|original|mono|stereo|met)\b[^)\]]*[)\]]/gi, '')
    .trim();
  return t || title;
}
/** Afwijkende uitvoering: het jaar van het origineel hoeft dan niet te kloppen. */
export const isOtherVersion = (title) => /\b(live|remix|acoustic|akoestisch|unplugged|re-?recorded|rework|taylor'?s version|medley)\b/i.test(title);

const loose = (t) => norm(t.replace(/\s*[([][^)\]]*[)\]]/g, ''));
export function sameTitle(a, b) {
  const [x, y] = [norm(a), norm(b)];
  return !!x && !!y && (x === y || (!!loose(a) && loose(a) === loose(b)));
}
export function sameArtist(found, artists) {
  const f = ` ${norm(found).replace(/^the /, '')} `;
  return artists.some((a) => {
    const n = norm(a).replace(/^the /, '');
    return !!n && (f.includes(` ${n} `) || ` ${n} `.includes(f));
  });
}

const yearIn = (s) => {
  const ys = [...String(s).matchAll(/(?<!\d)(19[0-9]{2}|20[0-4][0-9])(?!\d)/g)].map((m) => Number(m[1]));
  return ys.length ? Math.min(...ys) : null;
};

// ---------- Wikipedia ----------
/** Inhoud van elk {{Infobox song/single …}} in de wikitekst, met geneste accolades. */
function infoboxes(wikitext) {
  const out = [];
  const re = /\{\{\s*infobox[ _]+(song|single|nummer|lied|musiktitel|musical composition)\b/gi;
  for (const m of wikitext.matchAll(re)) {
    let depth = 0;
    for (let i = m.index; i < wikitext.length - 1; i++) {
      const two = wikitext.slice(i, i + 2);
      if (two === '{{') {
        depth++;
        i++;
      } else if (two === '}}') {
        depth--;
        i++;
        if (!depth) {
          out.push(wikitext.slice(m.index + 2, i - 1));
          break;
        }
      }
    }
  }
  return out;
}

function fields(box) {
  const parts = [];
  let depth = 0;
  let cur = '';
  for (let i = 0; i < box.length; i++) {
    const two = box.slice(i, i + 2);
    if (two === '{{' || two === '[[') depth++;
    if (two === '}}' || two === ']]') depth--;
    if (['{{', '[[', '}}', ']]'].includes(two)) {
      cur += two;
      i++;
    } else if (box[i] === '|' && !depth) {
      parts.push(cur);
      cur = '';
    } else cur += box[i];
  }
  parts.push(cur);
  const out = {};
  for (const p of parts.slice(1)) {
    const eq = p.indexOf('=');
    if (eq > 0) out[p.slice(0, eq).trim().toLowerCase()] ??= p.slice(eq + 1).trim();
  }
  return out;
}

const plain = (s = '') =>
  s
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<ref[^>]*\/>|<ref[\s\S]*?<\/ref>/gi, '')
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/'{2,}/g, '')
    .replace(/<[^>]+>/g, ' ');
const noTemplates = (s) => s.replace(/\{\{[^{}]*\}\}/g, ' ').replace(/[{}]/g, ' ');
const pick = (f, re) => Object.entries(f).find(([k, v]) => re.test(k) && v)?.[1];

/** Zoekt in de gevonden pagina's het infobox van dit nummer door deze artiest. */
export function wikipediaYear(pages, title, artists) {
  let best = null;
  for (const page of pages || []) {
    const text = page.revisions?.[0]?.slots?.main?.content;
    if (!text) continue;
    const pageTitle = page.title.replace(/\s*\([^)]*\)$/, '');
    for (const box of infoboxes(text)) {
      const f = fields(box);
      const names = [pageTitle, page.title, ...(page.aliases || []).map((a) => a.replace(/\s*\([^)]*\)$/, '')), noTemplates(plain(pick(f, /^(name|titel|title|naam)$/)))];
      const all = names.flatMap((n) => [n, ...n.split(/\s+\/\s+|"\s*\/\s*"/)]);
      if (!all.some((n) => sameTitle(n, title))) continue;
      // {{hlist|A|B}} en dergelijke: laat de namen staan
      const artist = plain(pick(f, /^(artist|artiest|interpret|künstler|musiker)/)).replace(/[{}|*]/g, ' ');
      if (!sameArtist(artist, artists)) continue;
      const released = pick(f, /^(released|release.?dat|datum|uitgebracht|uitgave|veröffentlichung|jaar$)/);
      const year = yearIn(plain(released));
      if (year && (!best || year < best.year)) best = { year, page: page.title };
    }
  }
  return best;
}

const SMALL = new Set('a an and as at but by for from in into nor of off on or over so the to up with'.split(' '));
/** Engelse schrijfwijze van Wikipedia: kleine tussenwoorden zonder hoofdletter. */
const wikiCase = (t) =>
  t.replace(/\S+/g, (w, i) => (i && SMALL.has(w.toLowerCase()) ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1)));

/** Paginanamen waaronder dit nummer waarschijnlijk staat. */
export function pageTitles(lang, title, artist) {
  if (/[#<>[\]|{}]/.test(title)) return [];
  const forms = lang === 'en' ? [title, wikiCase(title)] : [title];
  const suffix = {
    en: ['', ' (song)', ` (${artist} song)`],
    nl: ['', ' (lied)', ' (single)', ` (${artist})`],
    de: ['', ' (Lied)', ` (${artist.replace(/ /g, '-')}-Lied)`],
  }[lang];
  return [...new Set(forms.flatMap((f) => suffix.map((s) => f + s)))].filter((t) => !/[#<>[\]|{}]/.test(t));
}

/** Antwoord van een verzoek met titles=…&redirects=1 omzetten naar pagina's met hun doorverwijzingen. */
export function pagesWithAliases(query) {
  const alias = {};
  for (const r of query?.redirects || []) (alias[r.to] ||= []).push(r.from);
  return (query?.pages || []).filter((p) => !p.missing).map((p) => ({ ...p, aliases: alias[p.title] || [] }));
}

// ---------- MusicBrainz ----------
const BAD = /\b(live|demo|remix|karaoke|instrumental|cover|tribute|rehearsal|session|re-?recorded)\b/i;
export function musicbrainzYear(recordings, title, artists) {
  const years = [];
  for (const r of recordings || []) {
    const credit = (r['artist-credit'] || []).map((a) => `${a.name || ''}${a.joinphrase || ' '}`).join('');
    if (!sameTitle(baseTitle(r.title || ''), title) || !sameArtist(credit, artists)) continue;
    if (BAD.test(r.disambiguation || '') || isOtherVersion(r.title || '')) continue;
    const dates = [r['first-release-date'], ...(r.releases || []).map((x) => x.date)];
    const y = dates.map(yearIn).filter(Boolean);
    if (y.length) years.push(Math.min(...y));
  }
  if (!years.length) return null;
  years.sort((a, b) => a - b);
  return { year: years[0], seen: [...new Set(years)].slice(0, 5) };
}

// ---------- beslissen ----------
/**
 * eens:     twee bronnen geven hetzelfde jaar (basis zegt welke)
 * bijna:    Wikipedia en MusicBrainz schelen één jaar (vaak single tegenover album)
 * verschil: meer dan een jaar verschil
 * een-bron: maar één van beide gevonden
 * geen:     niets gevonden
 */
export function decide({ wikipedia, musicbrainz, spotify }) {
  const w = wikipedia?.year;
  const m = musicbrainz?.year;
  const s = spotify?.year;
  if (w && w === m) return { year: w, status: 'eens', basis: 'wikipedia+musicbrainz' };
  // Een later jaar bij MusicBrainz zegt weinig, een eerder jaar wel.
  if (w && w === s && !(m < w)) return { year: w, status: 'eens', basis: 'wikipedia+spotify' };
  if (w && m) return { year: w, status: Math.abs(w - m) === 1 ? 'bijna' : 'verschil', basis: null };
  if (!w && m && m === s) return { year: m, status: 'eens', basis: 'musicbrainz+spotify' };
  if (w || m) return { year: w || m, status: 'een-bron', basis: w ? 'wikipedia' : 'musicbrainz' };
  return { year: null, status: 'geen', basis: null };
}

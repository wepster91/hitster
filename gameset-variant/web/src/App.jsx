import { useEffect, useMemo, useRef, useState } from 'react';
import SettingsPanel from './components/SettingsPanel.jsx';
import SongTable from './components/SongTable.jsx';
import CardPreview from './components/CardPreview.jsx';
import { loadSettings, saveSettings } from './settings.js';
import { api } from './api.js';
import { buildPdf, pageLayout } from './pdf.js';
import { GAMESET_NAMES, hitsterLink, looksLikeJson, normalizeSku, parseSongsJson, searchArtist, skuFromFilename } from './gameset.js';

const SONGS_KEY = 'hitster.songs.v1';
const CONCURRENCY = 3;

const EXAMPLE_TRACKS = [
  'https://open.spotify.com/track/4PTG3Z6ehGkBFwjybzWkR8',
  'https://open.spotify.com/track/0Bo5fjMtTfCD8vHGebivqc',
  'https://open.spotify.com/track/6Sy9BUbgFse0n0LPA5lwy5',
].join('\n');
const EXAMPLE_PLAYLIST = 'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M';

function loadSongs() {
  try {
    const list = JSON.parse(localStorage.getItem(SONGS_KEY) || '[]');
    return list.map((s) => (s.status === 'loading' ? { ...s, status: 'error', error: 'Onderbroken' } : s));
  } catch {
    return [];
  }
}

function countInput(text) {
  const re = /(?:open\.spotify\.com\/(?:intl-[a-z-]+\/)?|spotify:)(track|playlist|album)[/:]([A-Za-z0-9]{22})/gi;
  const out = { track: new Set(), playlist: new Set(), album: new Set() };
  for (const m of text.matchAll(re)) out[m[1].toLowerCase()].add(m[2]);
  return { tracks: out.track.size, playlists: out.playlist.size, albums: out.album.size };
}

export default function App() {
  const [settings, setSettings] = useState(loadSettings);
  const [songs, setSongs] = useState(loadSongs);
  const [input, setInput] = useState('');
  const [selected, setSelected] = useState(0);
  const [config, setConfig] = useState({ spotifyApiConfigured: false });
  const [creds, setCreds] = useState({ clientId: '', clientSecret: '' });
  const [fetchState, setFetchState] = useState(null); // {done,total,warnings,running}
  const [pdf, setPdf] = useState(null); // {progress,url,error,running,size}
  const [appleBulk, setAppleBulk] = useState(null); // {running,done,total,found}
  const [imported, setImported] = useState(null); // {ok,errors}
  const [yearBulk, setYearBulk] = useState(null); // {running,done,total,found}
  const yearAbort = useRef(null);
  const editedYears = useRef(new Set()); // id's van jaren die nu in de tabel zijn aangepast
  const appleAbort = useRef(null);
  const fetchAbort = useRef(null);
  const songsRef = useRef(songs);
  songsRef.current = songs;
  const pdfAbort = useRef(null);
  const signedOut = useRef(false);
  const importRef = useRef();

  useEffect(() => {
    api.config().then(setConfig).catch(() => {});
  }, []);
  useEffect(() => {
    const t = setTimeout(() => saveSettings(settings), 300);
    return () => clearTimeout(t);
  }, [settings]);
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        localStorage.setItem(SONGS_KEY, JSON.stringify(songs.map(({ looking, appleLooking, ...rest }) => rest)));
      } catch {
        /* ignore */
      }
    }, 300);
    return () => clearTimeout(t);
  }, [songs]);
  // Jaartallen van gameset-kaarten (ook handmatig verbeterde) delen met /speel.
  useEffect(() => {
    const t = setTimeout(() => {
      const list = songs
        .filter((s) => s.cardNumber && s.spotifyId && s.year >= 1900)
        .map((s) => ({ id: s.spotifyId, year: s.year, source: s.yearSource, edited: editedYears.current.has(s.id) }));
      if (list.length)
        api.storeYears(list).catch((e) => {
          if (e.status === 401 && !signedOut.current) {
            signedOut.current = true;
            alert('Je bent afgemeld, dus je wijzigingen in jaartallen worden niet meer op de server bewaard. Ververs de pagina om opnieuw aan te melden. Je lijst blijft staan.');
          }
        });
    }, 1500);
    return () => clearTimeout(t);
  }, [songs]);
  // An old PDF no longer matches once songs or design change.
  useEffect(() => {
    setPdf((p) => (p?.url && !p.running ? { ...p, stale: true } : p));
  }, [songs, settings]);

  const ready = useMemo(() => songs.filter((s) => s.status === 'ok'), [songs]);
  const years = useMemo(() => ready.map((s) => s.year).filter(Number.isFinite), [ready]);
  const missingYears = ready.length - years.length;
  const missingApple = ready.filter((s) => !s.appleLink).length;
  const missingCard = ready.filter((s) => !hitsterLink(s)).length;
  const isJson = looksLikeJson(input);
  const counts = countInput(isJson ? '' : input);
  const hasInput = counts.tracks + counts.playlists + counts.albums > 0;
  const L = pageLayout(settings);

  const patchById = (id, patch) => setSongs((list) => list.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  const patchAt = (i, patch) => setSongs((list) => list.map((s, j) => (j === i ? { ...s, ...patch } : s)));

  async function loadTrack(id, signal) {
    try {
      const song = await api.track(id, signal);
      patchById(id, { ...song, status: 'ok', error: null });
    } catch (e) {
      if (e.name === 'AbortError') patchById(id, { status: 'error', error: 'Geannuleerd' });
      else patchById(id, { status: 'error', error: e.message });
    }
  }

  async function fetchSongs() {
    const ctrl = new AbortController();
    fetchAbort.current = ctrl;
    setFetchState({ running: true, done: 0, total: 0, warnings: [], phase: 'Links verwerken…' });
    try {
      const { trackIds, warnings } = await api.resolve(input, config.spotifyApiConfigured ? {} : creds);
      const existing = new Set(songs.flatMap((s) => [s.id, s.spotifyId]));
      const todo = trackIds.filter((id) => !existing.has(id));
      const dupes = trackIds.length - todo.length;
      if (dupes) warnings.push(`${dupes} nummer(s) stonden al in de lijst.`);
      setSongs((list) => [
        ...list,
        ...todo.map((id) => ({ id, link: `https://open.spotify.com/track/${id}`, name: '', artist: '', year: null, status: 'loading' })),
      ]);
      setFetchState({ running: true, done: 0, total: todo.length, warnings, phase: 'Nummers ophalen…' });
      setInput('');

      let next = 0;
      let done = 0;
      const worker = async () => {
        while (next < todo.length && !ctrl.signal.aborted) {
          const id = todo[next++];
          await loadTrack(id, ctrl.signal);
          done++;
          setFetchState((f) => ({ ...f, done }));
        }
      };
      await Promise.all(Array.from({ length: CONCURRENCY }, worker));
      if (ctrl.signal.aborted) {
        setSongs((list) => list.map((s) => (s.status === 'loading' ? { ...s, status: 'error', error: 'Geannuleerd' } : s)));
      }
      setFetchState((f) => ({ ...f, running: false }));
    } catch (e) {
      setFetchState({ running: false, done: 0, total: 0, warnings: [e.message], error: true });
    }
  }

  async function relookup(i) {
    const s = songs[i];
    patchAt(i, { looking: true });
    try {
      const r = await api.year(s.name, searchArtist(s));
      patchAt(i, { looking: false, ...(r.year ? { year: r.year, yearSource: r.source } : {}) });
      if (!r.year) alert(`Geen jaartal gevonden voor “${s.artist} — ${s.name}”. Vul het handmatig in.`);
    } catch (e) {
      patchAt(i, { looking: false });
      alert(e.message);
    }
  }

  function askAppleLink(i, current = '') {
    const s = songs[i];
    const v = prompt(`Apple Music-link voor “${s.artist} — ${s.name}”:\n(leeg laten om te verwijderen)`, current);
    if (v === null) return;
    const link = v.trim();
    if (link && !/^https:\/\/(music|itunes)\.apple\.com\//.test(link)) return alert('Dat lijkt geen Apple Music-link (https://music.apple.com/…).');
    patchAt(i, { appleLink: link || null });
  }

  async function appleFor(i, edit = false) {
    const s = songs[i];
    if (edit) return askAppleLink(i, s.appleLink || '');
    patchAt(i, { appleLooking: true });
    try {
      const r = await api.apple(s.name, searchArtist(s));
      patchAt(i, { appleLooking: false, ...(r.link ? { appleLink: r.link } : {}) });
      if (!r.link) {
        if (r.unavailable) alert('iTunes is even niet bereikbaar (te veel verzoeken). Probeer het over een minuut opnieuw, of plak de link zelf.');
        else askAppleLink(i);
      }
    } catch (e) {
      patchAt(i, { appleLooking: false });
      alert(e.message);
    }
  }

  async function findAppleLinks() {
    const todo = songs.filter((s) => s.status === 'ok' && !s.appleLink && s.name && s.artist).map((s) => s.id);
    const ctrl = new AbortController();
    appleAbort.current = ctrl;
    let found = 0;
    setAppleBulk({ running: true, done: 0, total: todo.length, found: 0 });
    for (let n = 0; n < todo.length && !ctrl.signal.aborted; n++) {
      const s = songsRef.current.find((x) => x.id === todo[n]);
      if (!s || s.appleLink) continue;
      patchById(s.id, { appleLooking: true });
      try {
        const r = await api.apple(s.name, searchArtist(s), ctrl.signal);
        if (r.link) found++;
        patchById(s.id, { appleLooking: false, ...(r.link ? { appleLink: r.link } : {}) });
      } catch {
        patchById(s.id, { appleLooking: false });
      }
      setAppleBulk({ running: true, done: n + 1, total: todo.length, found });
    }
    setSongs((list) => list.map((x) => (x.appleLooking ? { ...x, appleLooking: false } : x)));
    setAppleBulk((b) => ({ ...b, running: false }));
  }

  function retry(i) {
    const s = songs[i];
    if (!/^[A-Za-z0-9]{22}$/.test(s.id)) return;
    patchAt(i, { status: 'loading', error: null });
    loadTrack(s.id);
  }

  function remove(i) {
    setSongs((list) => list.filter((_, j) => j !== i));
    setSelected((sel) => (sel > i ? sel - 1 : Math.min(sel, songs.length - 2)));
  }

  function addManual() {
    const link = prompt('Spotify-link (of een andere link) voor de QR-code:');
    if (!link) return;
    const m = link.match(/track[/:]([A-Za-z0-9]{22})/);
    const id = m ? m[1] : `m-${Date.now().toString(36)}`;
    if (songs.some((s) => s.id === id)) return alert('Dit nummer staat al in de lijst.');
    setSongs((list) => [...list, { id, link: link.trim(), name: '', artist: '', year: null, yearSource: 'Manual', status: 'ok' }]);
    setSelected(songs.length);
  }

  function exportJson() {
    const data = ready.map(({ name, artist, year, link, yearSource, originalName, spotifyYear, appleLink, sku, cardNumber, artists, album, youtube }) => ({
      name,
      artist,
      year,
      link,
      year_source: yearSource,
      apple_link: appleLink ?? null,
      original_name: originalName,
      original_year: spotifyYear ?? null,
      ...(cardNumber ? { sku, card_number: cardNumber, artists, album, youtube } : {}),
    }));
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: 'songs.json' });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function addParsed(results) {
    const existing = new Set(songs.map((s) => s.id));
    const add = [];
    const messages = [];
    for (const { label, kind, sku, songs: found, skipped } of results) {
      const fresh = found.filter((s) => !existing.has(s.id));
      fresh.forEach((s) => existing.add(s.id));
      add.push(...fresh);
      const title = kind === 'gameset' ? `Gameset ${sku ? `${sku}${GAMESET_NAMES[sku] ? ` — ${GAMESET_NAMES[sku]}` : ''}` : '(editie onbekend)'}` : label;
      const extra = [
        found.length - fresh.length && `${found.length - fresh.length} stonden al in de lijst`,
        skipped && `${skipped} ongeldig, overgeslagen`,
      ].filter(Boolean);
      messages.push(`${title}: ${fresh.length} kaarten toegevoegd${extra.length ? ` (${extra.join(', ')})` : ''}.`);
    }
    setSongs((list) => [...list, ...add]);
    return messages;
  }

  // Zonder SKU is de Hitster-link niet te maken, dus vraag erom.
  function parseWithSku(source, label, sku = null) {
    const r = parseSongsJson(source, sku);
    if (r.kind !== 'gameset' || r.sku || !r.songs.some((s) => s.cardNumber)) return { label, ...r };
    const answer = prompt(`Van welke editie is “${label}”? Vul de SKU in, bijvoorbeeld aaaa0078:`);
    const given = normalizeSku(answer);
    if (!given) throw new Error('geen geldige SKU ingevuld (4 letters en 4 cijfers, zoals aaaa0078)');
    return { label, ...parseSongsJson(source, given) };
  }

  async function importFiles(files) {
    const results = [];
    const errors = [];
    for (const file of files) {
      try {
        results.push(parseWithSku(await file.text(), file.name, skuFromFilename(file.name)));
      } catch (e) {
        errors.push(`${file.name}: ${e.message}`);
      }
    }
    const ok = results.length ? addParsed(results) : [];
    setImported({ ok, errors });
    importRef.current.value = '';
  }

  function importPasted() {
    try {
      setImported({ ok: addParsed([parseWithSku(input, 'Geplakte JSON')]), errors: [] });
      setInput('');
    } catch (e) {
      setImported({ ok: [], errors: [e.message] });
    }
  }

  // Gameset-JSON bevat geen jaartallen: zoek ze per nummer op via de server.
  async function findYears() {
    const todo = songs.filter((s) => s.status === 'ok' && !Number.isFinite(s.year) && s.name && s.artist).map((s) => s.id);
    const ctrl = new AbortController();
    yearAbort.current = ctrl;
    let next = 0;
    let done = 0;
    let found = 0;
    setYearBulk({ running: true, done, total: todo.length, found });
    const worker = async () => {
      while (next < todo.length && !ctrl.signal.aborted) {
        const id = todo[next++];
        const s = songsRef.current.find((x) => x.id === id);
        if (s && !Number.isFinite(s.year)) {
          patchById(id, { looking: true });
          let r = null;
          try {
            if (s.spotifyId) r = await api.track(s.spotifyId, ctrl.signal);
          } catch {
            /* Spotify niet leesbaar: hieronder op artiest + titel zoeken */
          }
          try {
            if (!r?.year && !ctrl.signal.aborted) {
              const y = await api.year(s.name, searchArtist(s));
              r = { ...r, year: y.year, yearSource: y.source };
            }
          } catch {
            /* blijft zonder jaar */
          }
          if (r?.year) found++;
          setSongs((list) =>
            list.map((x) => {
              if (x.id !== id) return x;
              const out = { ...x, looking: false, image: x.image || r?.image || null, appleLink: x.appleLink || r?.appleLink || null };
              // een intussen handmatig ingevuld jaar blijft staan
              if (r?.year && !Number.isFinite(x.year)) Object.assign(out, { year: r.year, yearSource: r.yearSource, spotifyYear: r.spotifyYear ?? null });
              return out;
            }),
          );
        }
        done++;
        setYearBulk({ running: true, done, total: todo.length, found });
      }
    };
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
    setYearBulk({ running: false, done, total: todo.length, found });
  }

  async function makePdf() {
    if (pdf?.url) URL.revokeObjectURL(pdf.url);
    const ctrl = new AbortController();
    pdfAbort.current = ctrl;
    setPdf({ running: true, progress: 0 });
    try {
      const blob = await buildPdf(ready, settings, {
        signal: ctrl.signal,
        onProgress: (p) => setPdf((x) => ({ ...x, progress: p })),
      });
      const url = URL.createObjectURL(blob);
      setPdf({ running: false, progress: 1, url, size: blob.size });
      Object.assign(document.createElement('a'), { href: url, download: 'hitster-kaarten.pdf' }).click();
    } catch (e) {
      setPdf(e.name === 'AbortError' ? null : { running: false, error: e.message });
    }
  }

  const sel = songs[selected];
  const pages = Math.ceil(ready.length / L.perPage) * 2;

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="logo" aria-hidden>
            <i />
            <i />
            <i />
          </span>
          <div>
            <h1>Hitster Kaartengenerator — gamesets</h1>
            <p>Van gameset-JSON of Spotify-playlist naar printklare muziekkaarten</p>
          </div>
          <div className="spacer" />
          <a href="/speel">Mobiel spelen</a>
        </div>
      </header>

      <div className="layout">
        <SettingsPanel s={settings} set={setSettings} creds={creds} setCreds={setCreds} apiConfigured={config.spotifyApiConfigured} />

        <main className="main">
          <section className="card step">
            <h2>
              <span className="step-no">1</span> Nummers toevoegen
            </h2>
            <p className="muted">
              Open een gameset van Webster (bijvoorbeeld <code>aaaa0078.json</code>) of plak de JSON hieronder. Of selecteer in Spotify Desktop de nummers van je playlist (<kbd>Ctrl</kbd>+<kbd>A</kbd>, <kbd>Ctrl</kbd>+<kbd>C</kbd>) en plak ze
              hier. Een playlist- of albumlink werkt ook (zonder API-sleutel tot ~100 nummers).
            </p>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={'[{ "card_number": "00224", "spotify": "…", "title": "…" }]\nof\nhttps://open.spotify.com/playlist/…'}
              rows={5}
              spellCheck={false}
            />
            <div className="row">
              <button type="button" className="primary" onClick={() => importRef.current.click()}>
                Open JSON-bestand
              </button>
              <span className={`detect ${hasInput || isJson ? 'ok' : ''}`}>
                {isJson
                  ? 'JSON herkend'
                  : hasInput
                  ? [
                      counts.tracks && `${counts.tracks} track${counts.tracks > 1 ? 's' : ''}`,
                      counts.playlists && `${counts.playlists} playlist${counts.playlists > 1 ? 's' : ''}`,
                      counts.albums && `${counts.albums} album${counts.albums > 1 ? 's' : ''}`,
                    ]
                      .filter(Boolean)
                      .join(' · ') + ' herkend'
                  : 'Nog geen links of JSON herkend'}
              </span>
              <div className="spacer" />
              <button type="button" className="ghost small" onClick={() => setInput(EXAMPLE_TRACKS)}>
                Voorbeeld-tracks
              </button>
              <button type="button" className="ghost small" onClick={() => setInput(EXAMPLE_PLAYLIST)}>
                Voorbeeld-playlist
              </button>
              {fetchState?.running ? (
                <button type="button" className="danger" onClick={() => fetchAbort.current?.abort()}>
                  Stoppen
                </button>
              ) : (
                <button type="button" className="primary" disabled={!hasInput && !isJson} onClick={isJson ? importPasted : fetchSongs}>
                  {isJson ? 'Inlezen' : 'Ophalen'}
                </button>
              )}
            </div>
            {imported && (
              <div className="fetch-status">
                {imported.ok.map((m) => (
                  <span key={m} className="ok-text small">✓ {m}</span>
                ))}
                {imported.errors.map((m) => (
                  <div key={m} className="alert error">Importeren mislukt — {m}</div>
                ))}
              </div>
            )}
            {fetchState && (
              <div className="fetch-status">
                {fetchState.running && (
                  <>
                    <div className="progress">
                      <div style={{ width: `${fetchState.total ? (100 * fetchState.done) / fetchState.total : 5}%` }} />
                    </div>
                    <span className="muted small">
                      {fetchState.total ? `${fetchState.done} / ${fetchState.total} nummers — jaartallen opzoeken via iTunes en MusicBrainz` : fetchState.phase}
                    </span>
                  </>
                )}
                {!fetchState.running && !fetchState.error && fetchState.total > 0 && (
                  <span className="ok-text small">✓ {fetchState.done} nummers verwerkt</span>
                )}
                {fetchState.warnings?.map((w, i) => (
                  <div key={i} className={fetchState.error ? 'alert error' : 'alert'}>
                    {w}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="card step">
            <div className="step-head">
              <h2>
                <span className="step-no">2</span> Controleren
              </h2>
              <div className="row tight">
                <button type="button" className="ghost small" onClick={addManual}>
                  + Handmatig
                </button>
                {yearBulk?.running ? (
                  <button type="button" className="ghost small" onClick={() => yearAbort.current?.abort()}>
                    <span className="spinner" /> Jaartallen {yearBulk.done}/{yearBulk.total} — stoppen
                  </button>
                ) : (
                  missingYears > 0 && (
                    <button type="button" className="primary small" onClick={findYears} disabled={fetchState?.running || appleBulk?.running}>
                      Jaartallen zoeken ({missingYears})
                    </button>
                  )
                )}
                {appleBulk?.running ? (
                  <button type="button" className="ghost small" onClick={() => appleAbort.current?.abort()}>
                    <span className="spinner" /> Apple Music {appleBulk.done}/{appleBulk.total} — stoppen
                  </button>
                ) : (
                  missingApple > 0 && (
                    <button
                      type="button"
                      className={`small ${settings.qrTarget === 'apple' ? 'apple-cta' : 'ghost'}`}
                      onClick={findAppleLinks}
                      disabled={fetchState?.running || yearBulk?.running}
                      title="Zoekt via iTunes naar hetzelfde nummer op Apple Music. Max. ~20 per minuut."
                    >
                      ♫ Apple Music-links zoeken ({missingApple})
                    </button>
                  )
                )}
                <button type="button" className="ghost small" onClick={exportJson} disabled={!ready.length}>
                  Exporteer JSON
                </button>
                <button
                  type="button"
                  className="ghost small"
                  disabled={!songs.length || fetchState?.running || yearBulk?.running}
                  onClick={() => confirm('Hele lijst leegmaken?') && (setSongs([]), setSelected(0))}
                >
                  Leegmaken
                </button>
                <input ref={importRef} type="file" accept="application/json,.json" multiple hidden onChange={(e) => importFiles([...e.target.files])} />
              </div>
            </div>
            {yearBulk && !yearBulk.running && yearBulk.total > 0 && (
              <div className="alert">
                {yearBulk.found} van {yearBulk.done} jaartallen gevonden. Controleer ze: ze komen van iTunes, MusicBrainz of Spotify, niet van Hitster.
              </div>
            )}
            {appleBulk && !appleBulk.running && appleBulk.total > 0 && (
              <div className="alert">
                ♫ {appleBulk.found} van {appleBulk.done} Apple Music-links gevonden. Voor de rest: klik op het grijze ♫-icoon om zelf een link te plakken.
              </div>
            )}
            {songs.length ? (
              <>
                <p className="muted">
                  Spotify geeft vaak het jaar van een remaster of verzamelalbum. Klopt een jaartal niet? Pas het direct aan. Klik op een rij voor
                  de preview.
                </p>
                <SongTable
                  songs={songs}
                  selected={selected}
                  onSelect={setSelected}
                  onChange={(i, patch) => {
                    if ('year' in patch) editedYears.current.add(songs[i].id);
                    patchAt(i, patch);
                  }}
                  onRemove={remove}
                  onRelookup={relookup}
                  onRetry={retry}
                  onApple={appleFor}
                />
              </>
            ) : (
              <div className="empty">Nog geen nummers. Open hierboven een gameset-JSON of plak links.</div>
            )}
          </section>
        </main>

        <aside className="side">
          <section className="card sticky">
            <h2>Preview</h2>
            <CardPreview song={sel} years={years} settings={settings} />

            <div className="pdf-box">
              <h2>
                <span className="step-no">3</span> PDF maken
              </h2>
              <p className="muted small">
                {ready.length} kaarten · {pages || 0} pagina’s A4 · {settings.cardSizeMm}×{settings.cardSizeMm} mm. Dubbelzijdig printen,
                omslaan langs de {settings.flipEdge === 'short' ? 'korte' : 'lange'} zijde, op <em>werkelijke grootte</em>.
              </p>
              {missingYears > 0 && <div className="alert">{missingYears} nummer(s) zonder jaar — die krijgen “????”.</div>}
              {settings.qrTarget === 'apple' && missingApple > 0 && (
                <div className="alert">{missingApple} nummer(s) zonder Apple Music-link — die krijgen een Spotify-QR.</div>
              )}
              {settings.qrTarget === 'hitster' && missingCard > 0 && (
                <div className="alert">{missingCard} nummer(s) zonder editie of kaartnummer — die krijgen een Spotify-QR.</div>
              )}
              {songs.some((s) => s.status === 'error') && <div className="alert">Mislukte nummers worden overgeslagen.</div>}
              {pdf?.running ? (
                <>
                  <div className="progress big">
                    <div style={{ width: `${Math.round(pdf.progress * 100)}%` }} />
                  </div>
                  <div className="row">
                    <span className="muted small">Kaarten tekenen… {Math.round(pdf.progress * 100)}%</span>
                    <div className="spacer" />
                    <button type="button" className="ghost small" onClick={() => pdfAbort.current?.abort()}>
                      Annuleren
                    </button>
                  </div>
                </>
              ) : (
                <button type="button" className="primary wide" disabled={!ready.length || fetchState?.running || yearBulk?.running} onClick={makePdf}>
                  {pdf?.url ? 'Opnieuw genereren' : 'Maak printklare PDF'}
                </button>
              )}
              {pdf?.url && !pdf.running && (
                <a className={`download ${pdf.stale ? 'stale' : ''}`} href={pdf.url} download="hitster-kaarten.pdf">
                  ⬇ hitster-kaarten.pdf <small>({(pdf.size / 1024 / 1024).toFixed(1)} MB)</small>
                  {pdf.stale && <small> — verouderd, genereer opnieuw</small>}
                </a>
              )}
              {pdf?.error && <div className="alert error">{pdf.error}</div>}
            </div>
          </section>
        </aside>
      </div>

      <footer className="foot muted small">
        Gebaseerd op{' '}
        <a href="https://github.com/WhiteShunpo/hitster-card-generator" target="_blank" rel="noreferrer">
          WhiteShunpo/hitster-card-generator
        </a>{' '}
        (MIT). Niet gelieerd aan Hitster of Jumbo.
      </footer>
    </div>
  );
}

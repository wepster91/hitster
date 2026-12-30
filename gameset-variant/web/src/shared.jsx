// Onderdelen die Hitster en Match my Beat allebei gebruiken.
import { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { api } from './api.js';
import { stopClip, useClip } from './clip.js';
import { OWN } from './beat.js';
import { DEFAULT_SETTINGS } from './settings.js';
import { hexToRgb, yearColor } from './render.js';
import { cueCode, parseSongsJson, searchArtist } from './gameset.js';

const YEAR_RANGE = Array.from({ length: 71 }, (_, i) => 1955 + i);

/** Kaarten van een editie plus jaartallen, die per kaart worden opgezocht. */
export function useCards(sku) {
  const [songs, setSongs] = useState(null); // Map kaartnummer -> nummer
  const [years, setYears] = useState({}); // spotifyId -> jaar | null (niet gevonden)
  const [error, setError] = useState(null);
  const pending = useRef(new Map());

  useEffect(() => {
    let off = false;
    if (sku === OWN || sku === 'risk' || sku === 'party' || sku === 'sound' || sku === 'who') {
      setSongs(new Map());
      return undefined;
    } // eigen afspeellijst of spel zonder muziek: geen kaarten
    setSongs(null); // een ander toestel kan een spel met een andere editie beginnen
    let retry;
    const fetchSet = () => api
      .gameset(sku)
      .then((g) => {
        if (off) return;
        setError(null);
        setYears(g.years);
        setSongs(new Map(parseSongsJson(JSON.stringify(g.cards), sku).songs.filter((s) => s.cardNumber).map((s) => [s.cardNumber, { ...s, artistType: g.types?.[s.spotifyId] }])));
      })
      .catch((e) => {
        if (off) return;
        setError(e.message);
        if (e.status !== 404) retry = setTimeout(fetchSet, 3000); // bijvoorbeeld net ontgrendeld, nog geen wifi
      });
    fetchSet();
    return () => {
      off = true;
      clearTimeout(retry);
    };
  }, [sku]);

  function lookup(song) {
    const id = song.spotifyId;
    if (years[id] !== undefined) return Promise.resolve(years[id]);
    if (!pending.current.has(id)) {
      pending.current.set(
        id,
        api
          .cardYear(id, song.name, searchArtist(song))
          .then((r) => r.year ?? null)
          .catch(() => null)
          .then((y) => {
            pending.current.delete(id);
            setYears((all) => ({ ...all, [id]: y }));
            return y;
          }),
      );
    }
    return pending.current.get(id);
  }
  // Een niet gevonden jaar mag een volgende keer opnieuw worden geprobeerd.
  const forget = (song) => song && setYears((all) => (all[song.spotifyId] === null ? { ...all, [song.spotifyId]: undefined } : all));
  return { songs, years, error, lookup, forget };
}

export function Qr({ link, label = 'QR-code van dit kaartje' }) {
  const { size, d } = useMemo(() => {
    const m = QRCode.create(link, { errorCorrectionLevel: 'M' }).modules;
    let p = '';
    for (let r = 0; r < m.size; r++) for (let c = 0; c < m.size; c++) if (m.get(r, c)) p += `M${c} ${r}h1v1h-1z`;
    return { size: m.size, d: p };
  }, [link]);
  return (
    <svg className="qr" viewBox={`-4 -4 ${size + 8} ${size + 8}`} role="img" aria-label={label} shapeRendering="crispEdges">
      <path d={d} fill="#000" />
    </svg>
  );
}

/** Fragment van 30 seconden, zonder iets over het nummer te verklappen. */
function Clip({ song, onPlay }) {
  const { status, at, toggle } = useClip(song.spotifyId, onPlay);
  const playing = status === 'playing';
  const text = { loading: 'Fragment zoeken…', none: 'Van dit nummer is geen fragment. Kies hieronder QR-code.', error: 'Afspelen lukt niet. Tik om het opnieuw te proberen.' }[status];
  const R = 46;
  return (
    <div className="face clip">
      <button type="button" className="clip-play" disabled={status === 'loading' || status === 'none'} aria-label={playing ? 'Fragment pauzeren' : 'Fragment afspelen'} onClick={toggle}>
        <svg viewBox="0 0 100 100" aria-hidden>
          <circle cx="50" cy="50" r={R} fill="#fff" fillOpacity="0.25" stroke="#17121f" strokeOpacity="0.25" strokeWidth="6" />
          <circle cx="50" cy="50" r={R} fill="none" stroke="#17121f" strokeWidth="6" strokeDasharray={2 * Math.PI * R} strokeDashoffset={2 * Math.PI * R * (1 - at)} transform="rotate(-90 50 50)" />
          {playing ? <path d="M36 32h10v36H36zM54 32h10v36H54z" fill="#17121f" /> : <path d="M40 30l32 20-32 20z" fill="#17121f" />}
        </svg>
      </button>
      {text && <p role="status">{text}</p>}
      <a href="https://www.deezer.com" target="_blank" rel="noreferrer">
        Fragmenten van Deezer
      </a>
    </div>
  );
}

/** Bij Menu tijdens een lopend spel: later verder, of stoppen en verwijderen. */
export function LeaveDialog({ shared, busy, onStay, onPause, onEnd }) {
  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && onStay();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, []);
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="Spel verlaten" onClick={(e) => e.target === e.currentTarget && onStay()}>
      <div className="share leave">
        <h2>Wil je stoppen?</h2>
        <button type="button" className="primary" onClick={onStay} autoFocus>
          Doorspelen
        </button>
        <button type="button" className="secondary" onClick={onPause}>
          Later verder spelen
        </button>
        <button type="button" className="secondary danger" disabled={busy} onClick={onEnd}>
          {busy ? 'Bezig…' : 'Spel beëindigen'}
        </button>
        <p>{shared ? 'Beëindigen stopt het spel voor iedereen en verwijdert het.' : 'Beëindigen verwijdert het spel.'}</p>
      </div>
    </div>
  );
}

/** Een ander toestel heeft het spel beëindigd. */
export function Ended({ onBack }) {
  useEffect(stopClip, []);
  return (
    <main className="picker">
      <h1>Dit spel is beëindigd</h1>
      <p className="muted">Een van de spelers heeft het spel gestopt.</p>
      <button type="button" className="primary" onClick={onBack}>
        Naar het menu
      </button>
    </main>
  );
}

/** Instellen: iedereen op zijn eigen telefoon, of een gedeeld toestel op tafel. */
export function HowToPlay({ lead, onChange, leader }) {
  return (
    <fieldset>
      <legend>Hoe spelen jullie?</legend>
      <label className={`option ${lead ? 'on' : ''}`}>
        <input type="radio" name="lead" checked={lead} onChange={() => onChange(true)} />
        <span>
          <strong>Iedereen op zijn eigen telefoon</strong>
          <small>Geen extra toestel nodig. {leader} speelt de muziek af en bedient de ronde.</small>
        </span>
      </label>
      <label className={`option ${lead ? '' : 'on'}`}>
        <input type="radio" name="lead" checked={!lead} onChange={() => onChange(false)} />
        <span>
          <strong>Met een gedeeld toestel</strong>
          <small>Een tablet of laptop op tafel speelt de muziek. Meedoen zonder telefoon kan ook.</small>
        </span>
      </label>
    </fieldset>
  );
}

/** Kleine knop om het fragment te stoppen of te hervatten als de kaart niet in beeld is. */
export function ClipButton({ song }) {
  const { status, toggle } = useClip(song.spotifyId);
  if (!['ready', 'playing'].includes(status)) return null;
  return (
    <button type="button" className="secondary" onClick={toggle}>
      {status === 'playing' ? '❚❚ Stop de muziek' : '▶ Speel de muziek'}
    </button>
  );
}

const SOUND = 'hitster.speel.geluid'; // 'qr' of 'clip', per toestel
const PHONE_SOUND = 'hitster.speel.geluid.telefoon'; // idem voor de jury op een telefoon
function savedSound(phone) {
  const standard = phone ? 'clip' : 'qr'; // je eigen telefoon kun je niet scannen
  try {
    return localStorage.getItem(phone ? PHONE_SOUND : SOUND) || standard;
  } catch {
    return standard;
  }
}
export const usesClip = (phone) => savedSound(phone) === 'clip';

/** Zo hoor je het nummer: QR-code scannen, of een fragment in de browser. */
/** Top 2000: niet elk nummer heeft een Hitster-kaart, dus boven de code staat waarmee je hem scant. */
function CodeKind({ kind }) {
  return kind === 'hitster' ? (
    <p className="code-kind">
      <strong>Hitster-code</strong> Scan met de Hitster-app
    </p>
  ) : (
    <p className="code-kind spotify">
      <strong>Spotify-code</strong> Scan met de camera, niet met de Hitster-app
    </p>
  );
}

/** Melding vooraf bij het kiezen van de Top 2000. */
export function TopNotice() {
  const [info, setInfo] = useState(null);
  useEffect(() => {
    let off = false;
    api
      .gamesets()
      .then((sets) => !off && setInfo(sets.find((s) => s.sku === 'top2000')))
      .catch(() => {});
    return () => {
      off = true;
    };
  }, []);
  const others = info ? info.count - info.hitster : null;
  if (others === 0)
    return (
      <div className="notice top-notice">
        <strong>{info.count} nummers uit de Top 2000</strong>
        <p>Dit zijn de nummers met een echte Hitster-kaart, dus alle QR-codes werken met de Hitster-app.</p>
      </div>
    );
  return (
    <div className="notice top-notice warn">
      <strong>Niet alle QR-codes werken met de Hitster-app</strong>
      <p>{info ? `Van de ${info.count} nummers hebben er ${info.hitster} een Hitster-code. De andere ${others}` : 'Nummers zonder Hitster-kaart'} hebben een Spotify-code: scan die met de camera van je telefoon. Boven elke code staat welke het is.</p>
      <p>Let op: Spotify laat de titel en artiest zien. Laat iemand scannen die niet meeraadt, of kies Fragment.</p>
    </div>
  );
}

export function Cue({ song, onPlay, phone = false }) {
  const code = cueCode(song);
  const [sound, setSound] = useState(() => savedSound(phone));
  function choose(v) {
    setSound(v);
    if (v === 'qr') stopClip();
    try {
      localStorage.setItem(phone ? PHONE_SOUND : SOUND, v);
    } catch {
      /* opslag geblokkeerd: alleen voor nu */
    }
  }
  return (
    <div className="cue">
      {sound === 'clip' ? (
        <Clip song={song} onPlay={onPlay} />
      ) : (
        <>
          {song.sku === 'top2000' && <CodeKind kind={code.kind} />}
          <div className="face front">
            <Qr link={code.link} />
          </div>
        </>
      )}
      <div className="cue-pick" role="group" aria-label="Muziek afspelen via">
        <button type="button" aria-pressed={sound === 'qr'} onClick={() => choose('qr')}>
          QR-code
        </button>
        <button type="button" aria-pressed={sound === 'clip'} onClick={() => choose('clip')}>
          Fragment
        </button>
      </div>
    </div>
  );
}

/** Meedoen met een spel dat op een ander toestel loopt. */
export function JoinForm({ onJoin, initial = '' }) {
  const [code, setCode] = useState(initial);
  const [error, setError] = useState(null);
  const ready = code.length === 4;
  async function join(as) {
    setError(null);
    try {
      await onJoin(code, as);
    } catch (e) {
      setError(e.message);
    }
  }
  return (
    <form
      className="join"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) join('play');
      }}
    >
      <label htmlFor="code">Meedoen met een spel op een ander toestel</label>
      <div>
        <input
          id="code"
          type="text"
          value={code}
          placeholder="CODE"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4))}
        />
        <button type="submit" disabled={!ready}>
          Meespelen
        </button>
        <button type="button" disabled={!ready} onClick={() => join('board')}>
          Scorebord
        </button>
      </div>
      {error && <p className="bad">{error}</p>}
    </form>
  );
}

/** Code en link om een ander toestel te laten meedoen. */
/** Adres waarmee een ander toestel meedoet. */
export function useJoinLink(code) {
  const [host, setHost] = useState(window.location.host);
  useEffect(() => {
    // Op de pc zelf werkt "localhost"; andere toestellen hebben het netwerkadres nodig.
    if (/^(localhost|127\.|\[::1\])/.test(window.location.hostname))
      api.config().then((c) => c.lan?.[0] && setHost(`${c.lan[0]}:${window.location.port}`)).catch(() => {});
  }, []);
  return { host, link: `${window.location.protocol}//${host}/speel?spel=${code}` };
}

export function Share({ code, players, onClose }) {
  const { host, link } = useJoinLink(code);
  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, []);
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="Spel delen" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="share">
        <h2>{players ? 'Doe mee op je eigen telefoon' : 'Ander toestel laten meedoen'}</h2>
        <p className="big-code">{code}</p>
        <Qr link={link} label="QR-code om mee te doen met dit spel" />
        <p>
          {players ? 'Scan deze code met je camera, tik op Meespelen en kies je naam. Of open' : 'Scan met de camera van het andere toestel, of open'} {host}/speel en vul de code in.
        </p>
        <button type="button" className="primary" onClick={onClose} autoFocus>
          {players ? 'Iedereen doet mee' : 'Sluiten'}
        </button>
      </div>
    </div>
  );
}

export function CodeButton({ code, status }) {
  const [open, setOpen] = useState(false);
  if (!code) return <span className="code">Niet gedeeld</span>;
  return (
    <>
      <button type="button" className={`code ${status}`} onClick={() => setOpen(true)}>
        {status === 'offline' ? 'Geen verbinding' : `Code ${code}`}
      </button>
      {open && <Share code={code} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Kleur van een jaar, van paars (oud) via roze en geel naar blauw (nieuw), met leesbare tekst. */
export function yearStyle(year) {
  const rgb = Number.isFinite(year) ? yearColor(year, YEAR_RANGE, DEFAULT_SETTINGS.gradient) : hexToRgb('#2A2A38');
  const light = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2] > 127;
  return { background: `rgb(${rgb.map(Math.round).join(',')})`, color: light ? '#000' : '#fff' };
}

/** hideYear: artiest en titel mogen gezien worden, het jaar nog niet. */
export function Solution({ song, year, hideYear }) {
  if (hideYear)
    return (
      <div className="face solution" style={yearStyle(null)}>
        <p className="artist">{song.artist}</p>
        <p className="year">?</p>
        <p className="song">{song.name}</p>
      </div>
    );
  const known = Number.isFinite(year);
  return (
    <div className="face solution" style={yearStyle(year)} aria-live="polite">
      <p className="artist">{song.artist}</p>
      <p className="year">{known ? year : year === undefined ? '…' : '????'}</p>
      <p className="song">{song.name}</p>
      {year === undefined && <p className="hint">Jaartal wordt opgezocht</p>}
      {year === null && <p className="hint">Jaartal niet gevonden</p>}
    </div>
  );
}

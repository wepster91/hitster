// Beheerpagina (/admin): overzicht van de spellen op deze server. Met wachtwoord.
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { api } from './api.js';
import { editionName } from './editions.jsx';
import { ERAS, MODES } from './game.js';
import './speel.css';
import './admin.css';

const REFRESH_MS = 5000;
const RECENT_MS = 15 * 60_000; // een telefoon met het scherm uit is even niet verbonden

function ago(ms) {
  const min = Math.floor(ms / 60_000);
  if (min < 1) return 'zojuist';
  if (min < 60) return `${min} min geleden`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `${hours} uur geleden`;
  const days = Math.floor(hours / 24);
  return days === 1 ? 'gisteren' : `${days} dagen geleden`;
}
const devices = (n) => (n === 0 ? 'Geen toestel verbonden' : n === 1 ? '1 toestel verbonden' : `${n} toestellen verbonden`);

function Session({ game, onRemove }) {
  const done = game.winner !== null;
  return (
    <li>
      <div className="session-code">
        <strong>{game.code}</strong>
        <span className={game.devices ? 'online' : 'muted'}>{devices(game.devices)}</span>
      </div>
      <div className="session-info">
        <h3>{editionName(game.sku)}</h3>
        <p className="muted">
          {MODES[game.mode]?.name || game.mode}
          {game.goal ? `, tot ${game.goal}` : ', geen limiet'}
        </p>
        <ul className="session-players">
          {game.players.map((p, i) => (
            <li key={i} className={game.winner === i ? 'won' : ''}>
              <span>
                {p.name}
                {ERAS[p.era] && <small> {ERAS[p.era].short}</small>}
              </span>
              <strong>{p.score}</strong>
            </li>
          ))}
        </ul>
      </div>
      <div className="session-side">
        <p>
          {done ? `${game.players[game.winner]?.name ?? 'Iemand'} heeft gewonnen` : 'Bezig'}
          <span className="muted">Laatste wijziging: {ago(game.age)}</span>
        </p>
        <a href={`/speel?spel=${game.code}&bord=1`} target="_blank" rel="noreferrer">
          Scorebord
        </a>
        <a href={`/speel?spel=${game.code}`} target="_blank" rel="noreferrer">
          Meespelen
        </a>
        <a href={`/speel?spel=${game.code}&beheer=1`} target="_blank" rel="noreferrer">
          Stand aanpassen
        </a>
        {game.devices === 0 && (
          <button type="button" onClick={() => onRemove([game])}>
            Verwijderen
          </button>
        )}
      </div>
    </li>
  );
}

/** Wachtwoord kiezen (eerste keer) of aanmelden. */
function Login({ first, onDone }) {
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    if (first && password.length < 8) return setError('Kies een wachtwoord van minstens 8 tekens.');
    if (first && password !== again) return setError('De twee wachtwoorden zijn niet gelijk.');
    setBusy(true);
    setError(null);
    try {
      await (first ? api.adminSetup(password, code.trim()) : api.adminLogin(password));
      return onDone();
    } catch (err) {
      setError(err.status ? err.message : 'Geen verbinding met de server.');
      setBusy(false);
      if (err.status === 409) onDone(); // intussen op een ander toestel ingesteld
      return undefined;
    }
  }
  return (
    <main className="admin login">
      <h1>{first ? 'Kies een wachtwoord' : 'Beheer'}</h1>
      <p className="muted">
        {first ? 'Hiermee beveilig je deze pagina. Gebruik minstens 8 tekens, en geen wachtwoord dat je ergens anders gebruikt.' : 'Meld je aan om spellen te beheren en kaarten te maken.'}
      </p>
      <form onSubmit={submit}>
        <input type="text" name="username" value="beheer" autoComplete="username" readOnly hidden />
        {first && (
          <>
            <label htmlFor="code">Eenmalige code</label>
            <input id="code" type="text" inputMode="numeric" value={code} maxLength={8} required autoFocus autoComplete="off" onChange={(e) => setCode(e.target.value)} />
            <p className="muted hint">De code van 8 cijfers staat in het venster van de app, of op je server in het bestand admin-code.txt.</p>
          </>
        )}
        <label htmlFor="password">Wachtwoord</label>
        <input id="password" type="password" value={password} maxLength={200} required autoFocus={!first} autoComplete={first ? 'new-password' : 'current-password'} onChange={(e) => setPassword(e.target.value)} />
        {first && (
          <>
            <label htmlFor="again">Wachtwoord herhalen</label>
            <input id="again" type="password" value={again} maxLength={200} required autoComplete="new-password" onChange={(e) => setAgain(e.target.value)} />
          </>
        )}
        {error && (
          <p className="bad" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="primary" disabled={busy}>
          {first ? 'Wachtwoord instellen' : 'Aanmelden'}
        </button>
      </form>
    </main>
  );
}

function Admin() {
  const [auth, setAuth] = useState(null); // { configured, loggedIn }
  const [error, setError] = useState(null);
  async function check() {
    setError(null);
    try {
      const status = await api.adminStatus();
      // De kaartengenerator stuurt je hierheen om aan te melden.
      if (status.loggedIn && new URLSearchParams(window.location.search).has('kaarten')) return window.location.replace('/');
      setAuth(status);
    } catch (e) {
      setError(e.status === 404 ? 'De server draait nog een oudere versie. Start de app opnieuw en ververs deze pagina.' : e.status ? e.message : 'Geen verbinding met de server. Ververs de pagina om het opnieuw te proberen.');
    }
  }
  useEffect(() => {
    check();
  }, []);
  if (error || !auth)
    return (
      <main className="admin">
        {error ? (
          <p className="notice" role="alert">
            {error}
          </p>
        ) : (
          <p className="muted">Laden…</p>
        )}
      </main>
    );
  if (!auth.loggedIn) return <Login key={String(auth.configured)} first={!auth.configured} onDone={check} />;
  return <Sessions onLogout={check} />;
}

function Sessions({ onLogout }) {
  const [games, setGames] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let off = false;
    let timer;
    async function refresh() {
      clearTimeout(timer);
      try {
        const r = await api.sessions();
        if (off) return;
        setGames(r.games);
        setError(null);
      } catch (e) {
        if (off) return;
        if (e.status === 401) return onLogout();
        setError('Geen verbinding met de server. De lijst kan verouderd zijn.');
      }
      clearTimeout(timer);
      if (document.visibilityState === 'visible') timer = setTimeout(refresh, REFRESH_MS);
    }
    const wake = () => document.visibilityState === 'visible' && refresh();
    refresh();
    document.addEventListener('visibilitychange', wake);
    return () => {
      off = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', wake);
    };
  }, []);

  async function remove(list) {
    const text =
      list.length === 1
        ? `Spel ${list[0].code} verwijderen? De stand is dan weg.`
        : `${list.length} eerdere spellen verwijderen? De standen zijn dan weg.`;
    if (!confirm(text)) return;
    try {
      const r = await api.removeSessions(list.map((g) => g.code));
      setGames(r.games);
      setError(r.removed.length < list.length ? 'Niet alles is verwijderd: met een spel is intussen weer een toestel verbonden, of het was al weg.' : null);
    } catch (e) {
      if (e.status === 401) onLogout();
      else setError('Verwijderen is niet gelukt. Controleer de verbinding en probeer het opnieuw.');
    }
  }
  async function logout() {
    await api.adminLogout().catch(() => {});
    onLogout();
  }

  const isActive = (g) => g.devices > 0 || (g.winner === null && g.age < RECENT_MS);
  const active = games?.filter(isActive) || [];
  const earlier = games?.filter((g) => !isActive(g)) || [];
  return (
    <main className="admin">
      <header>
        <h1>Actieve spellen{games && ` (${active.length})`}</h1>
        <div>
          <a className="link" href="/">
            Kaarten maken
          </a>
          <button type="button" className="link" onClick={logout}>
            Afmelden
          </button>
        </div>
      </header>
      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
      {!games && !error && <p className="muted">Laden…</p>}
      {games && !active.length && <p className="notice">Er is nu geen actief spel. Zodra iemand een spel start, verschijnt het hier.</p>}
      <ul className="sessions">
        {active.map((g) => (
          <Session key={g.code} game={g} onRemove={remove} />
        ))}
      </ul>
      {earlier.length > 0 && (
        <details>
          <summary>Eerdere spellen ({earlier.length})</summary>
          <button type="button" className="cleanup" onClick={() => remove(earlier)}>
            Alle eerdere spellen opruimen
          </button>
          <ul className="sessions">
            {earlier.map((g) => (
              <Session key={g.code} game={g} onRemove={remove} />
            ))}
          </ul>
        </details>
      )}
    </main>
  );
}

createRoot(document.getElementById('root')).render(<Admin />);

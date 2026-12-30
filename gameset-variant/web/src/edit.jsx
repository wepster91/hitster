// Scherm waarop de beheerder de stand van een spel aanpast.
import { useEffect, useMemo, useState } from 'react';
import { api } from './api.js';
import { BingoCard } from './bingo.jsx';
import { giveCard, inRound, removeCard, setScore, setTokens, setTurn, toggleCross } from './edit.js';
import { MAX_TOKENS, scoreOf, usesTimeline } from './game.js';
import { parseSongsJson } from './gameset.js';

function Stepper({ label, value, min = 0, max = Infinity, onChange }) {
  return (
    <div className="edit-step" role="group" aria-label={label}>
      <span>{label}</span>
      <button type="button" aria-label={`${label}: één minder`} disabled={value <= min} onClick={() => onChange(-1)}>
        −
      </button>
      <output>{value}</output>
      <button type="button" aria-label={`${label}: één meer`} disabled={value >= max} onClick={() => onChange(1)}>
        +
      </button>
    </div>
  );
}

export function Editor({ game, setGame }) {
  const [set, setSet] = useState(null); // kaarten en jaartallen van de editie
  const [error, setError] = useState(null);
  const lines = usesTimeline(game.mode);
  useEffect(() => {
    if (!lines) return;
    api.gameset(game.sku).then(setSet).catch((e) => setError(`Kaarten laden mislukt: ${e.message}`));
  }, [game.sku, lines]);
  const cardOf = useMemo(() => {
    if (!set) return null;
    const songs = new Map(parseSongsJson(JSON.stringify(set.cards), set.sku).songs.map((s) => [s.cardNumber, s]));
    return (n) => {
      const s = songs.get(n);
      const year = s && set.years[s.spotifyId];
      return Number.isFinite(year) ? { n, year, artist: s.artist, name: s.name } : null;
    };
  }, [set]);
  const busy = inRound(game) || !game.dealt;

  function give(i) {
    if (giveCard(game, i, cardOf) === game) return setError('Er zijn geen kaarten meer over op deze stapel.');
    setError(null);
    return setGame((g) => giveCard(g, i, cardOf));
  }
  return (
    <div className="edit">
      {busy && game.mode === 'beat' && <p className="notice">Deze ronde is nog bezig. Punten kun je nu al aanpassen; wie de jury is, kies je bij de volgende ronde.</p>}
      {busy && (lines || game.mode === 'bingo') && (
        <p className="notice">
          Deze ronde is nog bezig. {game.players[0].tokens !== undefined && 'Tokens kun je nu al aanpassen. '}
          {lines ? 'Kaarten' : 'Kruisjes'} en de beurt pas je aan als de ronde klaar is.
        </p>
      )}
      {error && <p className="notice bad">{error}</p>}
      {game.players.map((p, i) => (
        <section key={i} className="edit-player">
          <div className="edit-head">
            <h3>{p.name}</h3>
            {game.winner === null && (
              <button type="button" className="edit-turn" aria-pressed={game.turn === i} disabled={busy && game.turn !== i} onClick={() => setGame((g) => setTurn(g, i))}>
                {game.mode === 'beat' ? (game.turn === i ? 'Is de jury' : 'Maak jury') : game.turn === i ? 'Is aan de beurt' : 'Beurt geven'}
              </button>
            )}
          </div>
          {p.tokens !== undefined && <Stepper label="Tokens" value={p.tokens} max={MAX_TOKENS} onChange={(d) => setGame((g) => setTokens(g, i, g.players[i].tokens + d))} />}
          {['guess', 'beat', 'near', 'buzz', 'top', 'risk', 'party', 'sound', 'who'].includes(game.mode) && <Stepper label="Punten" value={p.score} onChange={(d) => setGame((g) => setScore(g, i, g.players[i].score + d))} />}
          {lines && (
            <>
              <div className="edit-step">
                <span>Kaarten: {scoreOf(game, p)}</span>
                <button type="button" className="wide" disabled={busy || !cardOf} onClick={() => give(i)}>
                  Kaart erbij
                </button>
              </div>
              <details>
                <summary>Een kaart weghalen</summary>
                <ul>
                  {p.timeline.map((c) => (
                    <li key={c.n}>
                      <span>
                        <strong>{c.year}</strong> {c.artist} – {c.name}
                      </span>
                      <button type="button" disabled={busy || p.timeline.length < 2} aria-label={`${c.name} weghalen bij ${p.name}`} onClick={() => setGame((g) => removeCard(g, i, c.n))}>
                        Weg
                      </button>
                    </li>
                  ))}
                </ul>
              </details>
            </>
          )}
          {game.mode === 'bingo' && (
            <>
              <p className="muted">Tik op een vakje om een kruisje te zetten of weg te halen.</p>
              <BingoCard game={game} player={p} pickable={() => !busy} onPick={(cell) => setGame((g) => toggleCross(g, i, cell))} />
            </>
          )}
        </section>
      ))}
      <button type="button" className="secondary" disabled={!game.undo} onClick={() => setGame((g) => g.undo || g)}>
        Laatste wijziging ongedaan maken
      </button>
    </div>
  );
}

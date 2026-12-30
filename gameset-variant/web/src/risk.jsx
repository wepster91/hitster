// Schermen van Durf jij?: instellen, op de eigen telefoon en als scorebord.
import { useEffect, useState } from 'react';
import { act } from './beat.jsx';
import { Celebration } from './fireworks.jsx';
import { MODES } from './game.js';
import { MAX_RISK, MIN_RISK, POWERS, ROUNDS, againRisk, cardsLeft, discard, discardSpots, enoughRisk, flip, goodGuesses, guess, guessers, keep, nextRisk, skipRisk, take, topOf, validGuess, valuesFor } from './risk.js';
import { InfoButton } from './rules.jsx';
import { isFree } from './seats.js';
import { CodeButton, Share } from './shared.jsx';

const SIGN = { turn: '⇄', flip: '↻', risk: '!', triple: '×3' };
const POWER_TEXT = { turn: 'Omkeren: de speelrichting draait om.', flip: 'Kies zelf: telt als 19 of als 61.', risk: 'Risico: je moet ook de volgende kaart van de stapel pakken.', triple: 'Deze kaart is 3 punten waard.' };
const names = (g, list) => list.map((i) => g.players[i].name).join(', ').replace(/, ([^,]*)$/, ' en $1');
const points = (n) => `${n} ${n === 1 ? 'punt' : 'punten'}`;
const winText = (g) => `Punten: ${g.players[g.winner].score}`;
/** Laag is koel, hoog is warm. */
const color = (v) => `hsl(${Math.round(210 - (v / 99) * 210)} 90% 68%)`;

export function RiskSetup({ saved, onBack, onStart }) {
  const [list, setList] = useState(() => Array.from({ length: Math.min(MAX_RISK, Math.max(MIN_RISK, saved?.names?.length || 0)) }, (_, i) => saved?.names?.[i] ?? ''));
  const [busy, setBusy] = useState(false);
  const count = (n) => setList((l) => Array.from({ length: n }, (_, i) => l[i] ?? ''));
  async function start(e) {
    e.preventDefault();
    setBusy(true);
    await onStart({ names: list });
    setBusy(false);
  }
  return (
    <main className="setup">
      <button type="button" className="link" onClick={onBack}>
        ‹ Menu
      </button>
      <form onSubmit={start}>
        <h1>
          {MODES.risk.name} <InfoButton mode="risk" />
        </h1>
        <p className="muted beat-music">Elke kaart die je pakt, moet hoger zijn dan je vorige. Speel je op zeker of draai je een onbekende kaart om? Zonder muziek, 3 rondes.</p>
        <fieldset>
          <legend>
            Spelers of teams ({MIN_RISK} tot {MAX_RISK})
          </legend>
          <p className="muted small">Eén telefoon per speler of team. Namen mag je leeg laten: iedereen vult na het scannen zijn eigen naam in.</p>
          <div className="stepper">
            <button type="button" aria-label="Eén minder" disabled={list.length <= MIN_RISK} onClick={() => count(list.length - 1)}>
              −
            </button>
            <output>{list.length}</output>
            <button type="button" aria-label="Eén erbij" disabled={list.length >= MAX_RISK} onClick={() => count(list.length + 1)}>
              +
            </button>
          </div>
          {list.map((n, i) => (
            <input key={i} type="text" value={n} maxLength={20} placeholder={`Speler of team ${i + 1}`} aria-label={`Naam van speler of team ${i + 1}`} autoComplete="off" onChange={(e) => setList(list.map((x, j) => (j === i ? e.target.value : x)))} />
          ))}
        </fieldset>
        <footer>
          <button type="submit" className="primary" disabled={busy}>
            {busy ? 'Bezig…' : 'Start'}
          </button>
        </footer>
      </form>
    </main>
  );
}

/** Eén kaart; n = kaart, v = waarde die is gekozen bij 19 of 61. */
function Card({ n, v = n, size = '' }) {
  const power = POWERS[n];
  return (
    <span className={`rcard ${size} ${power ? 'power' : ''}`} style={{ '--c': color(v) }}>
      <b>{v}</b>
      {power && <i aria-hidden>{SIGN[power]}</i>}
    </span>
  );
}

/** Iedereen aan tafel: hoogste kaart, kaarten deze ronde en punten. */
const Seats = ({ game }) => (
  <ul className="rseats">
    {game.players.map((p, i) => !isFree(p) && (
      <li key={i} className={game.winner === i ? 'got' : game.winner === null && ['play', 'between'].includes(game.phase) && i === game.turn ? 'on' : ''}>
        <span className="who">{p.name}</span>
        {game.phase === 'play' && game.winner === null && (p.pile.length ? <Card n={p.pile.at(-1).n} v={p.pile.at(-1).v} size="tiny" /> : <span className="rcard tiny none">–</span>)}
        <strong>{p.score}</strong>
      </li>
    ))}
  </ul>
);

function lastText(g) {
  const { last } = g;
  if (!last) return null;
  const who = g.players[last.player].name;
  const as = POWERS[last.n] === 'flip' && last.v !== last.n ? ` als ${last.v}` : '';
  const text = { keep: `${who} houdt de ${last.n}${as}`, take: `${who} pakt de ${last.n}${as} van de aflegstapel`, forced: `${who} moest de ${last.n}${as} nemen`, discard: `${who} legt de ${last.n} weg`, skip: `${who} is overgeslagen` }[last.how];
  return `${text}.${['keep', 'take', 'forced'].includes(last.how) && POWERS[last.n] && POWERS[last.n] !== 'flip' ? ` ${POWER_TEXT[POWERS[last.n]]}` : ''}`;
}

/** Trekstapel en drie aflegstapels. Zonder on... zijn ze alleen om te bekijken. */
function Table({ game, me = null, onFlip, onPile }) {
  const mine = me !== null && game.turn === me;
  const spots = game.flipped !== null && !game.forced ? discardSpots(game) : [];
  return (
    <div className="rtable">
      <button type="button" className={`rdeck ${onFlip ? 'go' : ''}`} disabled={!onFlip} onClick={onFlip} aria-label={`Kaart omdraaien, nog ${cardsLeft(game)} op de stapel`}>
        <span className="rcard back">?</span>
        <small>nog {cardsLeft(game)}</small>
      </button>
      {game.piles.map((pile, i) => {
        const n = pile.at(-1);
        const can = mine && onPile && (game.flipped !== null ? spots.includes(i) : !game.forced && n !== undefined && valuesFor(game.players[me], n).length > 0);
        return (
          <button key={i} type="button" className={`rpile ${can ? 'go' : ''}`} disabled={!can} onClick={() => onPile?.(i)} aria-label={n === undefined ? `Aflegplek ${i + 1}, leeg` : `Aflegplek ${i + 1}, kaart ${n}`}>
            {n === undefined ? <span className="rcard none">leeg</span> : <Card n={n} />}
            <small>{pile.length > 1 ? `${pile.length} kaarten` : ' '}</small>
          </button>
        );
      })}
    </div>
  );
}

function RoundResult({ game }) {
  const list = game.players.map((p, i) => ({ p, i })).filter(({ p }) => !isFree(p)).sort((a, b) => b.p.score - a.p.score);
  return (
    <ol className="rresult">
      {list.map(({ p, i }) => (
        <li key={i}>
          <div>
            <strong>{p.name}</strong>
            <span>
              {p.pile.length} {p.pile.length === 1 ? 'kaart' : 'kaarten'}, totaal {points(p.score)}
            </span>
          </div>
          <div className="rrow">{p.pile.length ? p.pile.map((c, k) => <Card key={k} n={c.n} v={c.v} size="tiny" />) : <span className="muted">geen kaarten</span>}</div>
        </li>
      ))}
    </ol>
  );
}

/** Uitslag van het raden, na afloop. */
function RestCards({ game }) {
  return (
    <div className="rrest">
      <p>De twee kaarten die overbleven:</p>
      <div className="rrow">{game.rest.map((n) => <Card key={n} n={n} />)}</div>
      {Object.keys(game.guesses).map((i) => {
        const good = goodGuesses(game, i);
        return (
          <p key={i} className="beat-hint">
            {game.players[i].name} {game.guesses[i].length ? `raadde ${game.guesses[i].join(' en ')}: ${good.length ? `${good.join(' en ')} goed!` : 'helaas'}` : 'raadde niet'}
          </p>
        );
      })}
    </div>
  );
}

function GuessForm({ busy, onGuess }) {
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const list = [a, b].filter(Boolean).map(Number);
  const wrong = list.some((n) => !validGuess(n)) || (list.length === 2 && list[0] === list[1]);
  return (
    <form
      className="rguess"
      onSubmit={(e) => {
        e.preventDefault();
        if (list.length && !wrong) onGuess(list);
      }}
    >
      <div>
        {[[a, setA, 'Eerste getal'], [b, setB, 'Tweede getal']].map(([v, set, label]) => (
          <input key={label} type="text" inputMode="numeric" maxLength={2} aria-label={label} placeholder="?" autoComplete="off" value={v} onChange={(e) => set(e.target.value.replace(/\D/g, ''))} />
        ))}
      </div>
      <button type="submit" className="primary" disabled={busy || !list.length || wrong}>
        {wrong ? 'Kies twee verschillende oneven getallen' : 'Raad'}
      </button>
      <button type="button" className="secondary" disabled={busy} onClick={() => onGuess([])}>
        Niet raden
      </button>
    </form>
  );
}

export function RiskPhone({ game, player: me, status, party, endParty, invite, onBack, onSwitch }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [sharing, setSharing] = useState(!!invite);
  const [pile, setPile] = useState(null); // aflegstapel met 19 of 61 waarbij je nog moet kiezen
  const player = game.players[me];
  const live = game.winner === null;
  const enough = enoughRisk(game);
  const play = live && game.phase === 'play';
  const myTurn = play && enough && game.turn === me;
  const who = game.players[game.turn].name;
  const { flipped, forced } = game;
  const values = flipped === null ? [] : forced ? [19, 61] : valuesFor(player, flipped);
  const guessing = live && game.phase === 'guess';
  const list = guessing ? guessers(game) : [];
  const open = list.filter((i) => !(i in game.guesses));
  const myGuess = open.includes(me);
  const pileCard = pile === null ? undefined : game.piles[pile].at(-1);

  useEffect(() => {
    setError(null);
    setPile(null);
  }, [game.step, game.id]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [game.phase, game.round]);
  useEffect(() => {
    if (myTurn && flipped === null && !forced) navigator.vibrate?.(80);
  }, [myTurn]);

  /** Alleen als het spel nog op hetzelfde punt is: zo telt dubbel tikken niet dubbel. */
  async function change(fn) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await act(game.code, (g) => (g.mode === 'risk' && g.id === game.id && g.step === game.step ? fn(g) : g));
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  }
  /** Raden mag tegelijk, dus dat hangt niet van de zet af. */
  async function sendGuess(numbers) {
    setBusy(true);
    try {
      await act(game.code, (g) => (g.id === game.id ? guess(g, me, numbers) : g));
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  }
  function tapPile(i) {
    if (flipped !== null) return change((g) => discard(g, i));
    const n = game.piles[i].at(-1);
    if (valuesFor(player, n).length > 1) return setPile(i);
    return change((g) => take(g, i));
  }

  let title;
  if (!live) title = `${game.players[game.winner].name} wint!`;
  else if (!enough) title = 'Wachten op spelers';
  else if (game.phase === 'between') title = `Ronde ${game.round} is klaar`;
  else if (guessing) title = myGuess ? 'Welke twee kaarten zijn over?' : 'Nog één kans';
  else if (!myTurn) title = `${who} is aan de beurt`;
  else if (forced) title = flipped === null ? 'Risico! Draai je volgende kaart om' : 'Kies: 19 of 61?';
  else if (flipped !== null) title = values.length ? 'Houden of wegleggen?' : 'Te laag: leg hem weg';
  else title = 'Jij bent aan de beurt';

  return (
    <main className={`play beat phone risk ${myTurn ? 'leading' : ''}`}>
      {party && !live && <Celebration name={game.players[game.winner].name} detail={winText(game)} onClose={endParty} />}
      {sharing && <Share code={game.code} players onClose={() => setSharing(false)} />}
      <header>
        <button type="button" className="link" onClick={onBack}>
          ‹ Menu
        </button>
        <div>
          <strong>
            {player.name} <InfoButton mode="risk" />
          </strong>
          <span>
            <CodeButton code={game.code} status={status} /> ronde {game.round} van {ROUNDS}
          </span>
        </div>
        <button type="button" className="link" onClick={onSwitch}>
          Wissel
        </button>
      </header>
      <Seats game={game} />
      <div className="center">
        <h1 className="turn" aria-live="polite">
          {title}
          {play && enough && (game.last || flipped === null) && <small className="era-line">{game.last ? lastText(game) : 'Er ligt nog niets open: draai de eerste kaart om.'}</small>}
        </h1>
        {status === 'offline' && <div className="notice">Even geen verbinding. We proberen het vanzelf opnieuw.</div>}
        {error && <div className="notice bad">{error}</div>}
        {live && !enough && <p className="notice">Wacht tot er minstens {MIN_RISK} spelers of teams meedoen. Tik bovenaan op de spelcode om iemand te laten scannen.</p>}

        {play && enough && (
          <>
            {flipped !== null && (
              <div className="rflip">
                <Card n={flipped} size="big" />
                {POWERS[flipped] && <p className="beat-hint">{POWER_TEXT[POWERS[flipped]]}</p>}
              </div>
            )}
            {myTurn && flipped !== null && (
              <div className={values.length > 1 ? 'pair' : 'rkeep'}>
                {values.map((v) => (
                  <button key={v} type="button" className="yes" disabled={busy} onClick={() => change((g) => keep(g, v))}>
                    {POWERS[flipped] === 'flip' ? `Houden als ${v}` : `Houden: daarna alleen hoger dan ${v}`}
                  </button>
                ))}
              </div>
            )}
            {myTurn && pileCard !== undefined && (
              <div className="pair">
                {valuesFor(player, pileCard).map((v) => (
                  <button key={v} type="button" className="yes" disabled={busy} onClick={() => change((g) => take(g, pile, v))}>
                    Pakken als {v}
                  </button>
                ))}
              </div>
            )}
            {myTurn && !forced && flipped !== null && <p className="beat-hint">{game.piles.some((p) => !p.length) ? 'Wegleggen? Tik op een lege plek.' : 'Wegleggen? Tik op een stapel. De kaart eronder is dan geblokkeerd.'}</p>}
            {myTurn && !forced && flipped === null && pile === null && <p className="beat-hint">{topOf(player) ? `Je mag alleen hoger dan ${topOf(player)}. ` : ''}Tik op de stapel met het vraagteken{game.piles.some((p) => p.length && valuesFor(player, p.at(-1)).length) ? ', of pak een oplichtende kaart' : ''}.</p>}
            <Table game={game} me={me} onFlip={myTurn && flipped === null && !busy ? () => change(flip) : null} onPile={myTurn && !busy ? tapPile : null} />
          </>
        )}
        {live && game.phase === 'between' && <RoundResult game={game} />}
        {live && game.phase === 'between' && <p className="beat-hint">{who} mag beginnen: de minste kaarten, of bij gelijk de laagste kaart. Iedereen begint weer laag.</p>}
        {guessing && (
          <>
            <p className="beat-hint">{names(game, list)} {list.length > 1 ? 'hebben' : 'heeft'} de minste kaarten en {list.length > 1 ? 'mogen' : 'mag'} raden welke twee van de 50 kaarten niet voorbij zijn gekomen. Goed geraden is een extra kaart.</p>
            {myGuess ? <GuessForm busy={busy} onGuess={sendGuess} /> : <p className="beat-hint">Wachten op {names(game, open)}…</p>}
            <RoundResult game={game} />
          </>
        )}
        {!live && <RestCards game={game} />}
        {play && enough && (
          <section className="rmine">
            <h2>Jouw kaarten deze ronde: {player.pile.length}</h2>
            <div className="rrow">{player.pile.length ? player.pile.map((c, k) => <Card key={k} n={c.n} v={c.v} size="small" />) : <span className="muted">Nog geen kaarten</span>}</div>
          </section>
        )}
        {live && enough && !myTurn && !myGuess && game.turn !== me && game.phase !== 'guess' && (
          <button type="button" className="link beat-skip" disabled={busy} onClick={() => confirm(`Reageert ${who} niet? Dan gaat het spel zonder deze beurt verder.`) && change(skipRisk)}>
            {who} reageert niet?
          </button>
        )}
        {guessing && !myGuess && (
          <button type="button" className="link beat-skip" disabled={busy} onClick={() => confirm(`Reageert ${names(game, open)} niet? Dan volgt meteen de uitslag.`) && change(skipRisk)}>
            {names(game, open)} {open.length > 1 ? 'reageren' : 'reageert'} niet?
          </button>
        )}
      </div>
      {((live && game.phase === 'between' && game.turn === me) || !live || (live && game.step === 0)) && (
        <footer>
          {live && game.phase === 'between' && (
            <button type="button" className="primary" disabled={busy} onClick={() => change(nextRisk)}>
              Start ronde {game.round + 1}
            </button>
          )}
          {live && game.step === 0 && (game.players.length < MAX_RISK || game.players.some(isFree)) && (
            <button type="button" className="secondary" onClick={() => setSharing(true)}>
              + Speler toevoegen
            </button>
          )}
          {!live && (
            <button type="button" className="primary" disabled={busy} onClick={() => change(againRisk)}>
              Nog een keer spelen
            </button>
          )}
        </footer>
      )}
    </main>
  );
}

/** Tafel op een tv of tablet. */
export function RiskBoard({ game, status, party, endParty, onBack }) {
  const live = game.winner === null;
  const play = live && game.phase === 'play';
  const title = !live ? `${game.players[game.winner].name} wint!` : play ? `${game.players[game.turn].name} is aan de beurt` : game.phase === 'between' ? `Ronde ${game.round} is klaar` : `${names(game, guessers(game))} ${guessers(game).length > 1 ? 'mogen' : 'mag'} raden`;
  return (
    <main className="board beat risk">
      {party && !live && <Celebration name={game.players[game.winner].name} detail={winText(game)} onClose={endParty} />}
      <header>
        <button type="button" className="link" onClick={onBack}>
          ‹ Menu
        </button>
        <div>
          <strong>
            {MODES.risk.name} <InfoButton mode="risk" />
          </strong>
          <CodeButton code={game.code} status={status} />
        </div>
        <span className="muted">
          ronde {game.round} van {ROUNDS}
        </span>
      </header>
      <h1 className="turn">
        {title}
        {play && game.last && <small className="era-line">{lastText(game)}</small>}
      </h1>
      <Seats game={game} />
      {play && game.flipped !== null && (
        <div className="rflip">
          <Card n={game.flipped} size="big" />
        </div>
      )}
      {play && <Table game={game} />}
      {live && !play && <RoundResult game={game} />}
      {!live && <RestCards game={game} />}
    </main>
  );
}

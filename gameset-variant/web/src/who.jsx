// Schermen van Wie ben ik?: instellen, de telefoon van een speler en het grote scherm.
import { useEffect, useState } from 'react';
import { act } from './beat.jsx';
import { Celebration } from './fireworks.jsx';
import { MAX_PLAYERS, MODES } from './game.js';
import { InfoButton } from './rules.jsx';
import { isFree } from './seats.js';
import { CodeButton, Share } from './shared.jsx';
import { LIB, MAX_HINTS, MIN_WHO, againWho, answered, enoughForWho, guessing, hintsFor, judgeWho, lastRound, nextWho, notYet, openAll, parseOwn, seekers, skipWho, startWho, swapCard, takeHint, whoCard } from './who.js';
import { IDEAS, WHO, WHO_CATS } from './whocards.js';

const points = (n) => `${n} ${n === 1 ? 'punt' : 'punten'}`;
const roundText = (g) => (g.round ? `ronde ${g.round}${g.goal ? ` van ${Math.max(g.goal, g.round)}` : ''}` : '');
const cardOf = (g, i) => (g.players[i].card === null ? null : whoCard(g, g.players[i].card));

export function WhoSetup({ saved, onBack, onStart }) {
  const [list, setList] = useState(() => Array.from({ length: Math.min(MAX_PLAYERS, Math.max(3, saved?.names?.length || 0)) }, (_, i) => saved?.names?.[i] ?? ''));
  const [cats, setCats] = useState(() => (saved?.cats?.length ? saved.cats : LIB));
  const [text, setText] = useState(saved?.text || '');
  const [rounds, setRounds] = useState(saved?.rounds === undefined ? 3 : saved.rounds);
  const [busy, setBusy] = useState(false);
  const own = parseOwn(text);
  const count = (n) => setList((l) => Array.from({ length: n }, (_, i) => l[i] ?? ''));
  const toggle = (c) => setCats((l) => (l.includes(c) ? l.filter((x) => x !== c) : [...l, c]));
  const useOwn = cats.includes('own');
  // Alleen eigen kaartjes mag, maar dan wel genoeg voor iedereen.
  const enough = cats.some((c) => c !== 'own') || (useOwn && own.length >= list.length);
  return (
    <main className="setup">
      <button type="button" className="link" onClick={onBack}>
        ‹ Menu
      </button>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          await onStart({ names: list, cats, text, rounds, own: useOwn ? own : [] });
          setBusy(false);
        }}
      >
        <h1>
          {MODES.who.name} <InfoButton mode="who" />
        </h1>
        <p className="muted beat-music">Iedereen ziet op zijn eigen telefoon wie de anderen zijn, maar niet wie hij zelf is. Stel ja/nee-vragen en raad het als eerste.</p>
        <fieldset>
          <legend>Wie of wat kun je zijn? Je mag er meer kiezen</legend>
          {[...LIB, 'own'].map((c) => (
            <label key={c} className={`option ${cats.includes(c) ? 'on' : ''}`}>
              <input type="checkbox" checked={cats.includes(c)} onChange={() => toggle(c)} />
              <span>
                <strong>
                  {WHO_CATS[c].icon} {WHO_CATS[c].name}
                </strong>
                <small>{c === 'own' ? 'Familie, vrienden, collega’s of iets anders dat jullie allemaal kennen.' : `${WHO_CATS[c].question} ${WHO[c].length} kaartjes`}</small>
              </span>
            </label>
          ))}
          {useOwn && (
            <div className="own-add">
              <textarea rows={5} value={text} placeholder={'Eén per regel, bijvoorbeeld:\nOma\nDe buurman\nOnze hond'} aria-label="Eigen kaartjes, één per regel" onChange={(e) => setText(e.target.value)} />
              <p className="muted small">{own.length} eigen kaartjes. Ze blijven op dit toestel bewaard.</p>
            </div>
          )}
        </fieldset>
        <fieldset>
          <legend>
            Spelers ({MIN_WHO} tot {MAX_PLAYERS})
          </legend>
          <p className="muted small">Namen mag je leeg laten: iedereen vult na het scannen zijn eigen naam in.</p>
          <div className="stepper">
            <button type="button" aria-label="Eén minder" disabled={list.length <= MIN_WHO} onClick={() => count(list.length - 1)}>
              −
            </button>
            <output>{list.length}</output>
            <button type="button" aria-label="Eén erbij" disabled={list.length >= MAX_PLAYERS} onClick={() => count(list.length + 1)}>
              +
            </button>
          </div>
          {list.map((n, i) => (
            <input key={i} type="text" value={n} maxLength={20} placeholder={`Speler ${i + 1}`} aria-label={`Naam van speler ${i + 1}`} autoComplete="off" onChange={(e) => setList(list.map((x, j) => (j === i ? e.target.value : x)))} />
          ))}
        </fieldset>
        <fieldset>
          <legend>Hoeveel rondes?</legend>
          <div className="own-goal" role="group" aria-label="Aantal rondes">
            {[1, 3, 5, null].map((n) => (
              <button key={n} type="button" aria-pressed={rounds === n} onClick={() => setRounds(n)}>
                {n ?? 'Geen einde'}
              </button>
            ))}
          </div>
        </fieldset>
        <footer>
          <button type="submit" className="primary" disabled={busy || !enough}>
            {busy ? 'Bezig…' : enough ? 'Start' : useOwn ? 'Vul meer eigen kaartjes in' : 'Kies eerst een soort'}
          </button>
        </footer>
      </form>
    </main>
  );
}

const Scores = ({ game }) => (
  <div className="scores">
    {game.players.map((p, i) => !isFree(p) && (
      <button key={i} type="button" disabled className={game.winner === i || (game.winner === null && p.place) ? 'got' : game.winner === null && ['ask', 'guess'].includes(game.phase) && i === game.turn ? 'on' : ''}>
        <span className="who">{p.name}</span>
        <strong>{p.score}</strong>
      </button>
    ))}
  </div>
);

function lastText(g, me) {
  const { last } = g;
  if (!last) return null;
  const mine = last.player === me;
  const name = mine ? 'Jij' : g.players[last.player].name;
  if (last.skipped) return `${name} ${mine ? 'bent' : 'is'} overgeslagen.`;
  if (last.no) return `Het antwoord voor ${mine ? 'jou' : name} was nee.`;
  if (!last.right) return `${name} raadde mis.`;
  return `${name} ${mine ? 'hebt' : 'heeft'} het geraden: ${points(last.points)}!`;
}

function Identity({ card, name, done }) {
  return (
    <div className="who-card" style={{ '--c': card ? WHO_CATS[card.cat].css : '#bdb6d6' }}>
      <small>{name}</small>
      <strong>{card ? card.name : '?'}</strong>
      {card?.about && <span>{card.about}</span>}
      {done && <em>✓ geraden</em>}
    </div>
  );
}

export function WhoPhone({ game, player: me, status, party, endParty, invite, onBack, onSwitch }) {
  const [sharing, setSharing] = useState(!!invite);
  const [ideas, setIdeas] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const playing = game.winner === null;
  const phase = playing ? game.phase : 'done';
  const going = phase === 'ask' || phase === 'guess';
  const mine = going && game.turn === me;
  const asker = game.players[game.turn];
  const player = game.players[me];
  const card = cardOf(game, me);
  const open = phase === 'result' || phase === 'done' || player.place > 0;
  const others = game.players.flatMap((p, i) => (isFree(p) || i === me || p.card === null ? [] : [i]));
  const sorted = going ? [...others].sort((a, b) => (b === game.turn) - (a === game.turn)) : others;
  const enough = enoughForWho(game);

  useEffect(() => {
    window.scrollTo(0, 0);
    setError(null);
  }, [phase, game.turn, game.round]);
  useEffect(() => {
    if (mine && phase === 'ask') navigator.vibrate?.(80);
  }, [mine, phase]);

  /** Alleen als het spel nog op hetzelfde punt is: zo telt dubbel tikken niet dubbel. */
  async function change(fn) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await act(game.code, (g) => (g.mode === 'who' && g.id === game.id && g.step === game.step ? fn(g) : g));
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  }

  let title;
  if (!playing) title = `${game.players[game.winner].name} wint!`;
  else if (phase === 'lobby') title = enough ? 'Is iedereen er?' : 'Wachten op spelers';
  else if (phase === 'result') title = 'Alle kaartjes open';
  else if (phase === 'guess') title = mine ? 'Zeg hardop wie of wat je bent' : `${asker.name} doet een gok`;
  else title = mine ? 'Jij bent aan de beurt' : `${asker.name} stelt een vraag`;
  const kind = card?.cat;

  return (
    <main className={`play beat phone whoami ${mine ? 'leading' : ''}`}>
      {party && !playing && <Celebration name={game.players[game.winner].name} detail={points(game.players[game.winner].score)} onClose={endParty} />}
      {sharing && <Share code={game.code} players onClose={() => setSharing(false)} />}
      <header>
        <button type="button" className="link" onClick={onBack}>
          ‹ Menu
        </button>
        <div>
          <strong>
            {player.name} <InfoButton mode="who" />
          </strong>
          <span>
            <CodeButton code={game.code} status={status} /> {roundText(game)}
          </span>
        </div>
        <button type="button" className="link" onClick={onSwitch}>
          Wissel
        </button>
      </header>
      <Scores game={game} />
      <div className="center">
        <h1 className="turn" aria-live="polite">
          {title}
          {going && game.last && <small className="era-line">{lastText(game, me)}</small>}
        </h1>
        {status === 'offline' && <div className="notice">Even geen verbinding. We proberen het vanzelf opnieuw.</div>}
        {error && <div className="notice bad">{error}</div>}
        {phase === 'lobby' && <p className="beat-hint">{enough ? 'Tik op Beginnen als iedereen meedoet. Dan krijgt iedereen een kaartje.' : `Je speelt met minstens ${MIN_WHO} spelers, elk op een eigen telefoon.`}</p>}

        {going && !open && card && (
          <div className="who-me">
            <strong>{WHO_CATS[kind].question}</strong>
            <span>
              {WHO_CATS[kind].icon} {WHO_CATS[kind].name}
              {player.asked > 0 && ` · ${player.asked} ${player.asked === 1 ? 'vraag' : 'vragen'} gesteld`}
            </span>
            {hintsFor(game, player.card).slice(0, player.hints).map((h) => (
              <p key={h}>{h}</p>
            ))}
          </div>
        )}
        {(going || phase === 'result') && open && card && <Identity card={card} name="Jij bent" done={player.place > 0} />}

        {mine && phase === 'ask' && (
          <>
            <p className="beat-hint">Stel hardop een vraag waar de anderen ja of nee op zeggen. Wat was het antwoord?</p>
            <div className="pair who-answer">
              <button type="button" className="no" disabled={busy} onClick={() => change((g) => answered(g, false))}>
                Nee
                <small>beurt voorbij</small>
              </button>
              <button type="button" className="yes" disabled={busy} onClick={() => change((g) => answered(g, true))}>
                Ja
                <small>nog een vraag</small>
              </button>
            </div>
            <button type="button" className="primary" disabled={busy} onClick={() => change(guessing)}>
              Ik weet het!
            </button>
          </>
        )}
        {mine && phase === 'guess' && (
          <>
            <p className="beat-hint">De anderen tikken op Goed of Fout.</p>
            <button type="button" className="secondary" disabled={busy} onClick={() => change(notYet)}>
              Toch nog een vraag stellen
            </button>
          </>
        )}
        {going && !open && (mine || player.hints > 0) && player.hints < MAX_HINTS && (
          <button type="button" className="secondary" disabled={busy} onClick={() => change((g) => (g.players[me].hints === player.hints ? takeHint(g, me) : g))}>
            Hint (kost 1 punt)
          </button>
        )}
        {mine && phase === 'ask' && !open && (
          <button type="button" className="link" aria-expanded={ideas} onClick={() => setIdeas(!ideas)}>
            {ideas ? 'Verberg voorbeeldvragen' : 'Weet je geen vraag?'}
          </button>
        )}
        {mine && phase === 'ask' && ideas && (
          <ul className="who-ideas">
            {IDEAS[kind === 'thing' ? 'thing' : 'person'].map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ul>
        )}

        {going && !mine && phase === 'guess' && (
          <>
            <Identity card={cardOf(game, game.turn)} name={`${asker.name} is`} />
            <div className="pair who-answer">
              <button type="button" className="no" disabled={busy} onClick={() => change((g) => judgeWho(g, false))}>
                Fout
              </button>
              <button type="button" className="yes" disabled={busy} onClick={() => change((g) => judgeWho(g, true))}>
                Goed
              </button>
            </div>
          </>
        )}
        {(going || phase === 'result') && (
          <>
            {going && <p className="muted small">Laat je scherm niet aan de anderen zien.</p>}
            <div className="who-others">
              {sorted.filter((i) => !(phase === 'guess' && i === game.turn && !mine)).map((i) => (
                <div key={i} className={going && i === game.turn ? 'now' : ''}>
                  <Identity card={cardOf(game, i)} name={`${game.players[i].name} is`} done={game.players[i].place > 0} />
                  {going && !game.players[i].place && (
                    <button type="button" className="link" disabled={busy} onClick={() => confirm(`Kent ${game.players[i].name} of niemand anders dit kaartje? Dan komt er een nieuw kaartje.`) && change((g) => swapCard(g, i))}>
                      Ander kaartje
                    </button>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
        {going && !mine && (
          <button type="button" className="link beat-skip" disabled={busy} onClick={() => confirm(`Reageert ${asker.name} niet? Dan is de volgende speler aan de beurt.`) && change(skipWho)}>
            {asker.name} reageert niet?
          </button>
        )}
        {going && (
          <button type="button" className="link beat-skip" disabled={busy} onClick={() => confirm('Deze ronde stoppen? Dan gaan alle kaartjes open en krijgt niemand meer punten.') && change(openAll)}>
            Ronde stoppen
          </button>
        )}
      </div>
      {(phase === 'lobby' || phase === 'result' || !playing) && (
        <footer>
          {phase === 'lobby' && (
            <>
              <button type="button" className="primary" disabled={busy || !enough} onClick={() => change((g) => startWho(g))}>
                {enough ? 'Beginnen' : 'Nog een speler nodig'}
              </button>
              <button type="button" className="secondary" onClick={() => setSharing(true)}>
                + Speler toevoegen
              </button>
            </>
          )}
          {phase === 'result' && (
            <button type="button" className="primary" disabled={busy} onClick={() => change(nextWho)}>
              {lastRound(game) ? 'Naar de uitslag' : game.goal !== null && game.round >= game.goal ? 'Gelijke stand: extra ronde' : 'Volgende ronde'}
            </button>
          )}
          {!playing && (
            <button type="button" className="primary" disabled={busy} onClick={() => change(againWho)}>
              Nog een keer spelen
            </button>
          )}
        </footer>
      )}
    </main>
  );
}

/** Groot scherm: iedereen kijkt mee, dus een kaartje staat er pas als het geraden is. */
export function WhoBoard({ game, status, party, endParty, onBack }) {
  const playing = game.winner === null;
  const phase = playing ? game.phase : 'done';
  const going = phase === 'ask' || phase === 'guess';
  const name = game.players[game.turn].name;
  const left = seekers(game).length;
  const title = !playing ? `${game.players[game.winner].name} wint!` : phase === 'lobby' ? MODES.who.name : phase === 'result' ? 'Alle kaartjes open' : phase === 'guess' ? `${name} doet een gok` : `${name} stelt een vraag`;
  return (
    <main className="board beat whoami">
      {party && !playing && <Celebration name={game.players[game.winner].name} detail={points(game.players[game.winner].score)} onClose={endParty} />}
      <header>
        <button type="button" className="link" onClick={onBack}>
          ‹ Menu
        </button>
        <div>
          <strong>
            {MODES.who.name} <InfoButton mode="who" />
          </strong>
          <CodeButton code={game.code} status={status} />
        </div>
        <span className="muted">{roundText(game)}</span>
      </header>
      <h1 className="turn">{title}</h1>
      <p className="who-line">{phase === 'lobby' ? 'Tik op de spelcode om de QR-code te laten zien. Iedereen doet mee op zijn eigen telefoon.' : going ? lastText(game, null) || `Nog ${left} ${left === 1 ? 'speler zoekt' : 'spelers zoeken'} wie of wat ze zijn` : ''}</p>
      <ul className="who-board">
        {game.players.map((p, i) => {
          if (isFree(p)) return null;
          const card = cardOf(game, i);
          const show = card && (p.place > 0 || !going);
          return (
            <li key={i} className={game.winner === i || (playing && p.place) ? 'got' : going && i === game.turn ? 'on' : ''}>
              <Identity card={show ? card : null} name={p.name} done={going && p.place > 0} />
              <p>
                {points(p.score)}
                {going && !p.place && card && ` · ${p.asked} ${p.asked === 1 ? 'vraag' : 'vragen'}`}
              </p>
            </li>
          );
        })}
      </ul>
    </main>
  );
}

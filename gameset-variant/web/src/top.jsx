// Schermen van Top 2000: instellen, op de eigen telefoon en het scorebord.
import { useEffect, useRef, useState } from 'react';
import { api } from './api.js';
import { act } from './beat.jsx';
import { Countdown, useTimeUp } from './bingo.jsx';
import { stopClip } from './clip.js';
import { Celebration } from './fireworks.jsx';
import { MODES } from './game.js';
import { InfoButton } from './rules.jsx';
import { MAX_PLAYERS, isFree } from './seats.js';
import { ClipButton, CodeButton, Cue, Share, Solution, TopNotice, usesClip } from './shared.jsx';
import { FIELDS, MIN_TOP, TOP_DECADES, TOP_SECONDS, againTop, backToCheck, enoughTop, markPoints, nextTop, otherTopSong, revealFact, revealTop, skipTop, startTop, toFact, toggleMark, topGuesses, topPlayers, topRound, topVotes } from './top.js';

const names = (g, list) => list.map((i) => g.players[i].name).join(', ').replace(/, ([^,]*)$/, ' en $1');
const points = (n) => `${n} ${n === 1 ? 'punt' : 'punten'}`;
const goalText = (g) => (g.goal ? `tot ${g.goal}` : '');
const decade = (d) => `Jaren ${String(d).slice(d < 2000 ? 2 : 0)}`;
const winText = (g) => `Punten: ${g.players[g.winner].score}`;

export function TopSetup({ saved, names: last, onBack, onStart }) {
  const [list, setList] = useState(() => {
    const old = saved?.names || last || [];
    return Array.from({ length: Math.min(MAX_PLAYERS, Math.max(MIN_TOP, old.length)) }, (_, i) => old[i] ?? '');
  });
  const [goal, setGoal] = useState(saved?.goal === undefined ? 40 : saved.goal);
  const [busy, setBusy] = useState(false);
  const count = (n) => setList((l) => Array.from({ length: n }, (_, i) => l[i] ?? ''));
  async function start(e) {
    e.preventDefault();
    setBusy(true);
    await onStart({ names: list, goal });
    setBusy(false);
  }
  return (
    <main className="setup">
      <button type="button" className="link" onClick={onBack}>
        ‹ Menu
      </button>
      <form onSubmit={start}>
        <h1>
          {MODES.top.name} <InfoButton mode="top" />
        </h1>
        <p className="muted beat-music">Raad artiest, titel, decennium en of het nummer in de Top 100 staat. Daarna volgt een stelling: waar of niet waar?</p>
        <TopNotice />
        <fieldset>
          <legend>Spelers of teams</legend>
          <p className="muted small">Eén telefoon per speler of team. Namen mag je leeg laten: iedereen vult na het scannen zijn eigen naam in.</p>
          <div className="stepper">
            <button type="button" aria-label="Eén minder" disabled={list.length <= MIN_TOP} onClick={() => count(list.length - 1)}>
              −
            </button>
            <output>{list.length}</output>
            <button type="button" aria-label="Eén erbij" disabled={list.length >= MAX_PLAYERS} onClick={() => count(list.length + 1)}>
              +
            </button>
          </div>
          {list.map((n, i) => (
            <input key={i} type="text" value={n} maxLength={20} placeholder={`Speler of team ${i + 1}`} aria-label={`Naam van speler of team ${i + 1}`} autoComplete="off" onChange={(e) => setList(list.map((x, j) => (j === i ? e.target.value : x)))} />
          ))}
        </fieldset>
        <fieldset>
          <legend>Wie wint? Eerste met zoveel punten</legend>
          <div className="choices">
            {[20, 30, 40, null].map((g) => (
              <button key={g ?? 'geen'} type="button" aria-pressed={goal === g} onClick={() => setGoal(g)}>
                {g ?? 'Geen limiet'}
              </button>
            ))}
          </div>
          <p className="muted small">Tot 20 duurt ongeveer 8 rondes, tot 40 ongeveer 14.</p>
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

/** De vier vragen in één formulier. Is de tijd om, dan gaat mee wat er staat. */
function TopForm({ initial, busy, timeUp, onSend }) {
  const [v, setV] = useState(initial || { a: '', t: '', d: null, h: null });
  const sent = useRef(false);
  const set = (part) => setV((old) => ({ ...old, ...part }));
  const any = !!(v.a.trim() || v.t.trim() || v.d || v.h !== null);
  const missing = [!v.a.trim() && 'artiest', !v.t.trim() && 'titel', !v.d && 'decennium', v.h === null && 'Top 100'].filter(Boolean);
  function send() {
    if (sent.current || !any) return;
    sent.current = true;
    onSend(JSON.stringify({ a: v.a.trim(), t: v.t.trim(), d: v.d, h: v.h })).then((ok) => {
      sent.current = ok;
    });
  }
  useEffect(() => {
    if (timeUp) send();
  }, [timeUp]);
  if (timeUp) return any ? null : <p className="notice">De tijd is om. Je hebt deze ronde niets ingevuld.</p>;
  return (
    <form
      className="top-form"
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      <input type="text" maxLength={80} placeholder="Artiest" aria-label="Artiest" autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="next" value={v.a} onChange={(e) => set({ a: e.target.value })}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return;
          e.preventDefault(); // Enter gaat naar de titel en verstuurt nog niet
          e.currentTarget.nextElementSibling.focus();
        }}
      />
      <input type="text" maxLength={80} placeholder="Titel" aria-label="Titel" autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="done" value={v.t} onChange={(e) => set({ t: e.target.value })}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return;
          e.preventDefault();
          e.currentTarget.blur();
        }}
      />
      <div className="decades" role="group" aria-label="Decennium">
        {TOP_DECADES.map((d) => (
          <button key={d} type="button" aria-pressed={v.d === d} aria-label={decade(d)} onClick={() => set({ d })}>
            {d < 2000 ? `'${String(d).slice(2)}` : d}
          </button>
        ))}
      </div>
      <div className="top-yes" role="group" aria-label="Staat het nummer in de Top 100?">
        <span>In de Top 100?</span>
        <button type="button" aria-pressed={v.h === true} onClick={() => set({ h: true })}>
          Ja
        </button>
        <button type="button" aria-pressed={v.h === false} onClick={() => set({ h: false })}>
          Nee
        </button>
      </div>
      <button type="submit" className="send" disabled={!any || busy}>
        {busy ? 'Bezig…' : !any ? 'Vul minstens één antwoord in' : missing.length ? `Verstuur zonder ${missing.join(', ').replace(/, ([^,]*)$/, ' en $1')}` : 'Verstuur'}
      </button>
    </form>
  );
}

const shown = (key, v) => (key === 'd' ? v.d && decade(v.d) : key === 'h' ? (v.h === null ? '' : v.h ? 'Ja' : 'Nee') : v[key]);

/** Nagekeken antwoorden. Wie de ronde bedient kan artiest en titel nog aanpassen. */
function Marks({ game, me, onToggle }) {
  const list = topPlayers(game).filter((i) => game.guesses[i]);
  if (!list.length) return <p className="beat-hint">Niemand heeft iets ingevuld.</p>;
  const order = [...list].sort((a, b) => (b === me) - (a === me) || markPoints(game, b) - markPoints(game, a));
  return (
    <ol className="marks">
      {order.map((i) => (
        <li key={i}>
          <div>
            <strong>{game.players[i].name}</strong>
            <span>+{markPoints(game, i)}</span>
          </div>
          <ul>
            {Object.entries(FIELDS).map(([key, label]) => {
              const text = shown(key, game.guesses[i]);
              const ok = game.marks[i][key];
              const inner = (
                <>
                  <small>{label}</small>
                  <span>
                    {ok ? '✓' : '✕'} {text || 'niets'}
                  </span>
                </>
              );
              return (
                <li key={key} className={ok ? 'ok' : ''}>
                  {onToggle && text && (key === 'a' || key === 't') ? (
                    <button type="button" aria-label={`${label} van ${game.players[i].name}: ${text}, nu ${ok ? 'goed' : 'fout'}. Tik om te wijzigen`} onClick={() => onToggle(i, key)}>
                      {inner}
                    </button>
                  ) : (
                    <div>{inner}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </li>
      ))}
    </ol>
  );
}

function FactResult({ game }) {
  const { fact, votes } = game;
  const good = Object.keys(votes).filter((i) => votes[i] === fact.truth).map(Number);
  return (
    <>
    <div className="fact">
      <p>{fact.text}</p>
      <strong className={fact.truth ? 'is-true' : 'is-false'}>{fact.truth ? 'Waar' : 'Niet waar'}</strong>
      <span>{good.length ? `Goed: ${names(game, good)}` : 'Niemand had het goed'}</span>
    </div>
    {fact.other && (
      <div className="fact-other">
        <Solution song={{ artist: fact.other.artist, name: fact.other.title }} year={fact.other.year} />
      </div>
    )}
    </>
  );
}

const Place = ({ pos, exact }) => <p className="place-in-list">{exact ? `Plek ${pos} in de Top 2000` : pos <= 100 ? 'Staat in de Top 100' : 'Staat niet in de Top 100'}</p>;

const Scores = ({ game }) => (
  <div className="scores">
    {game.players.map((p, i) => !isFree(p) && (
      <button key={i} type="button" disabled className={game.winner === null && i === game.turn ? 'on' : ''}>
        <span className="who">
          {p.name}
          {game.winner === null && i === game.turn && <small className="jury" role="img" aria-label="speelt de muziek"> ♪</small>}
        </span>
        <strong>{p.score}</strong>
      </button>
    ))}
  </div>
);

export function TopPhone({ game, player: me, sent, status, startedAt, party, endParty, songs, years, loadError, invite, onBack, onSwitch }) {
  const [edit, setEdit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [sharing, setSharing] = useState(!!invite);
  const key = topRound(game);
  const [late, setLate] = useState(null);
  const playing = game.winner === null;
  const phase = playing ? game.phase : null;
  const asking = phase === 'ask';
  const leading = playing && game.turn === me;
  const leader = game.players[game.turn].name;
  const list = topPlayers(game);
  const enough = enoughTop(game);
  const song = playing ? songs?.get(game.deck.order[game.deck.pos]) : null;
  const year = song ? years[song.spotifyId] : undefined;
  const pos = song ? Number(song.cardNumber) : null;
  const timeUp = useTimeUp(asking ? startedAt : null, TOP_SECONDS) || late === key;
  const settled = useTimeUp(asking ? startedAt : null, TOP_SECONDS + 1.5); // halve antwoorden zijn dan binnen
  const guesses = topGuesses(game, sent);
  const votes = topVotes(game, sent);
  const mine = guesses[me];
  const waiting = list.filter((i) => !(i in (phase === 'fact' ? votes : guesses)));
  const last = phase === 'result' && nextTop(game).winner !== null;

  useEffect(() => {
    setEdit(false);
    setError(null);
    window.scrollTo(0, 0);
  }, [key]);
  useEffect(() => {
    if (!leading) stopClip();
  }, [leading]);
  useEffect(() => stopClip, []);

  async function run(work) {
    setBusy(true);
    setError(null);
    let ok = true;
    try {
      await work();
    } catch (e) {
      ok = false;
      setError(e.message);
    }
    setBusy(false);
    return ok;
  }
  /** Alleen als het spel nog op hetzelfde punt is: zo telt dubbel tikken niet dubbel. */
  const change = (fn) => run(() => act(game.code, (g, answers) => (g.mode === 'top' && topRound(g) === key && g.winner === game.winner ? fn(g, answers) : g)));
  const send = (value) =>
    run(async () => {
      try {
        await api.answer(game.code, { player: me, round: key, value });
      } catch (e) {
        if (e.status === 410) setLate(key);
        else if (e.status !== 409) throw e; // 409: de antwoorden staan al in beeld
      }
      setEdit(false);
    });
  const toFacts = () =>
    run(async () => {
      const fact = await api.topFact(pos).catch(() => null); // zonder stelling gaat het spel gewoon door
      await act(game.code, (g) => (topRound(g) === key ? toFact(g, fact) : g));
    });

  let title;
  if (!playing) title = `${game.players[game.winner].name} wint!`;
  else if (asking) title = leading ? 'Speel het nummer af en raad mee' : 'Ken je dit nummer?';
  else if (phase === 'check') title = mine ? `${points(markPoints(game, me))} voor jou` : 'De antwoorden';
  else if (phase === 'fact') title = 'Waar of niet waar?';
  else title = `Deze ronde: ${points(game.points[me] || 0)}`;

  return (
    <main className={`play beat phone top ${leading ? 'leading' : ''}`}>
      {party && !playing && <Celebration name={game.players[game.winner].name} detail={winText(game)} onClose={endParty} />}
      {sharing && <Share code={game.code} players onClose={() => setSharing(false)} />}
      <header>
        <button type="button" className="link" onClick={onBack}>
          ‹ Menu
        </button>
        <div>
          <strong>
            {game.players[me].name} <InfoButton mode="top" />
          </strong>
          <span>
            <CodeButton code={game.code} status={status} /> {goalText(game)}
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
          {asking && !leading && <small className="era-line">♪ {leader} speelt de muziek</small>}
          {playing && game.double && <small className="era-line double">Alle punten tellen dubbel!</small>}
        </h1>
        {status === 'offline' && <div className="notice">Even geen verbinding. We proberen het vanzelf opnieuw.</div>}
        {error && <div className="notice bad">{error}</div>}
        {asking && !enough && <p className="notice">Wacht tot er minstens {MIN_TOP} spelers of teams meedoen. Tik bovenaan op de spelcode om iemand te laten scannen.</p>}
        {leading && !songs && <p className="notice">{loadError ? `De muziek laden lukt nog niet (${loadError}). We blijven het proberen.` : 'De muziek laden…'}</p>}
        {asking && game.startedAt && <Countdown startedAt={startedAt} seconds={TOP_SECONDS} />}
        {leading && asking && song && enough && (
          <div className="stage">
            <Cue song={song} phone onPlay={() => !game.startedAt && change(startTop)} />
          </div>
        )}
        {asking && enough && (!mine || edit) && <TopForm key={key} initial={mine} busy={busy} timeUp={timeUp} onSend={send} />}
        {asking && mine && !edit && (
          <div className="my-top">
            <p>
              <strong>{mine.a || '…'}</strong> met <strong>{mine.t || '…'}</strong>
            </p>
            <p>
              {mine.d ? decade(mine.d) : 'Geen decennium'}, {mine.h === null ? 'Top 100 niet ingevuld' : mine.h ? 'wel in de Top 100' : 'niet in de Top 100'}
            </p>
            {!timeUp && (
              <button type="button" className="link" onClick={() => setEdit(true)}>
                Wijzig
              </button>
            )}
          </div>
        )}
        {(phase === 'check' || phase === 'result') && song && (
          <>
            <Solution song={song} year={year} />
            <Place pos={pos} exact={phase === 'result'} />
          </>
        )}
        {phase === 'check' && leading && <p className="beat-hint">Onterecht fout of goed gerekend? Tik op de artiest of titel om het te wijzigen.</p>}
        {phase === 'check' && <Marks game={game} me={me} onToggle={leading && !busy ? (i, k) => change((g) => toggleMark(g, i, k)) : null} />}
        {phase === 'fact' && (
          <>
            <div className="fact">
              <p>{game.fact.text}</p>
            </div>
            <div className="mic-vote">
              <div className="pair">
                <button type="button" className="no" aria-pressed={votes[me] === false} disabled={busy} onClick={() => send('nee')}>
                  Niet waar
                </button>
                <button type="button" className="yes" aria-pressed={votes[me] === true} disabled={busy} onClick={() => send('ja')}>
                  Waar
                </button>
              </div>
            </div>
          </>
        )}
        {phase === 'result' && game.fact && <FactResult game={game} />}
        {((asking && enough) || phase === 'fact') && <p className="beat-hint">{waiting.length ? `${asking && timeUp ? 'Geen antwoord van' : 'Nog bezig'}: ${names(game, waiting)}` : '✓ Alle antwoorden zijn binnen'}</p>}
        {playing && !leading && (
          <button type="button" className="link beat-skip" onClick={() => confirm(`Reageert ${leader} niet? Dan neemt de volgende speler het over.`) && change(skipTop)}>
            {leader} reageert niet?
          </button>
        )}
      </div>
      {(leading || !playing) && (
        <footer>
          {asking && enough && !game.startedAt && (
            <button type="button" className="secondary" disabled={busy || !song} onClick={() => change(startTop)}>
              Start {TOP_SECONDS} seconden
            </button>
          )}
          {asking && enough && (
            <button type="button" className={!waiting.length || settled ? 'primary' : 'secondary'} disabled={busy || !song || (waiting.length === list.length && !settled) || (timeUp && !settled && waiting.length > 0)} onClick={() => change((g, answers) => revealTop(g, answers, song, year, pos))}>
              {waiting.length && !timeUp ? 'Toon alvast de antwoorden' : 'Toon de antwoorden'}
            </button>
          )}
          {asking && (
            <button type="button" className="secondary" disabled={busy || !songs} onClick={() => change(otherTopSong)}>
              Ander nummer
            </button>
          )}
          {asking && !game.startedAt && (
            <button type="button" className="secondary" onClick={() => setSharing(true)}>
              + Speler of team toevoegen
            </button>
          )}
          {phase === 'check' && (
            <button type="button" className="primary" disabled={busy || !song} onClick={toFacts}>
              Klopt, naar waar of niet waar
            </button>
          )}
          {phase === 'fact' && (
            <>
              <button type="button" className={waiting.length ? 'secondary' : 'primary'} disabled={busy || waiting.length === list.length} onClick={() => change(revealFact)}>
                {waiting.length ? 'Toon alvast het antwoord' : 'Toon het antwoord'}
              </button>
              <button type="button" className="secondary" disabled={busy} onClick={() => change(backToCheck)}>
                Terug naar nakijken
              </button>
            </>
          )}
          {phase === 'result' && (
            <button type="button" className="primary" disabled={busy} onClick={() => change(nextTop)}>
              {last ? 'Naar de uitslag' : 'Volgende ronde'}
            </button>
          )}
          {(phase === 'check' || phase === 'result') && song && usesClip(true) && <ClipButton song={song} />}
          {!playing && (
            <button type="button" className="primary" disabled={busy} onClick={() => run(() => act(game.code, (g) => (g.mode === 'top' ? againTop(g) : g)))}>
              Nog een keer spelen
            </button>
          )}
        </footer>
      )}
    </main>
  );
}

/** Scorebord op een tv of tablet: toont nooit het antwoord voordat het onthuld is. */
export function TopBoard({ game, sent, startedAt, song, years, status, party, endParty, onBack }) {
  const playing = game.winner === null;
  const phase = playing ? game.phase : null;
  const busyWith = phase === 'fact' ? topVotes(game, sent) : phase === 'ask' ? topGuesses(game, sent) : {};
  const title = !playing ? `${game.players[game.winner].name} wint!` : { ask: 'Ken je dit nummer?', check: 'De antwoorden', fact: 'Waar of niet waar?', result: 'De stand' }[phase];
  return (
    <main className="board beat top">
      {party && !playing && <Celebration name={game.players[game.winner].name} detail={winText(game)} onClose={endParty} />}
      <header>
        <button type="button" className="link" onClick={onBack}>
          ‹ Menu
        </button>
        <div>
          <strong>
            {MODES.top.name} <InfoButton mode="top" />
          </strong>
          <CodeButton code={game.code} status={status} />
        </div>
        <span className="muted">{goalText(game)}</span>
      </header>
      <h1 className="turn">
        {title}
        {playing && game.double && <small className="era-line double">Alle punten tellen dubbel!</small>}
      </h1>
      <div className="board-body">
        <div className="board-card">
          {phase === 'ask' && (game.startedAt ? <Countdown startedAt={startedAt} seconds={TOP_SECONDS} /> : <p className="beat-hint">{game.players[game.turn].name} speelt de muziek</p>)}
          {phase === 'ask' && <p className="fact">Artiest, titel, decennium en Top 100: ja of nee?</p>}
          {(phase === 'check' || phase === 'result') && song && (
            <>
              <Solution song={song} year={years[song.spotifyId]} />
              <Place pos={Number(song.cardNumber)} exact={phase === 'result'} />
            </>
          )}
          {phase === 'fact' && <p className="fact">{game.fact.text}</p>}
          {phase === 'result' && game.fact && <FactResult game={game} />}
        </div>
        <ol className="board-players">
          {game.players.map((p, i) => !isFree(p) && (
            <li key={i} className={game.winner === i ? 'got' : playing && i === game.turn ? 'on' : ''}>
              <div>
                <span>
                  {p.name}
                  {playing && <small className="board-answer">{phase === 'check' ? `+${markPoints(game, i)}` : phase === 'result' ? `+${game.points[i] || 0}` : i in busyWith ? '✓ ingevuld' : ''}</small>}
                </span>
                <strong>{p.score}</strong>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </main>
  );
}

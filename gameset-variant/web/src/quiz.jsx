// Schermen van Dichtste bij het jaar en Snelste vinger: op de eigen telefoon en het scorebord.
import { useEffect, useRef, useState } from 'react';
import { api } from './api.js';
import { act } from './beat.jsx';
import { AnswerForm, Countdown, useTimeUp } from './bingo.jsx';
import { SECONDS } from './bingo.js';
import { pauseClip, resumeClip, stopClip } from './clip.js';
import { Celebration } from './fireworks.jsx';
import { MODES } from './game.js';
import { MIN_QUIZ, againQuiz, buzzedBy, enoughPlayers, giveUp, guessesOf, judgeBuzz, nextQuiz, openBuzz, otherQuizSong, quizPlayers, quizRound, revealNear, skipLeader, startNear, undoQuiz } from './quiz.js';
import { InfoButton } from './rules.jsx';
import { isFree } from './seats.js';
import { ClipButton, CodeButton, Cue, Share, Solution, usesClip } from './shared.jsx';

const YEAR = { margin: 0, name: 'Jaartal' };
const names = (g, list) => list.map((i) => g.players[i].name).join(', ').replace(/, ([^,]*)$/, ' en $1');
const points = (n) => `${n} ${n === 1 ? 'punt' : 'punten'}`;
/** Drukt iemand net op dat moment, dan gaat die druk voor. */
const unlessBuzzed = (fn) => (g, answers) => (buzzedBy(g, answers) === null ? fn(g) : g);
const winText = (g) => `Punten: ${g.players[g.winner].score}`;
const goalText = (g) => (g.goal ? `tot ${g.goal}` : '');

/** Dichtste bij het jaar: alle antwoorden, de beste bovenaan. */
function Guesses({ game, year }) {
  const list = Object.entries(game.guesses).sort((a, b) => Math.abs(a[1] - year) - Math.abs(b[1] - year));
  if (!list.length) return <p className="beat-hint">Niemand heeft een jaartal ingevuld.</p>;
  return (
    <ol className="guesses">
      {list.map(([i, y]) => (
        <li key={i} className={game.points[i] ? 'got' : ''}>
          <span>{game.players[i].name}</span>
          <strong>{y}</strong>
          <span>
            {y === year ? 'precies goed' : `${Math.abs(y - year)} jaar ernaast`}
            {game.points[i] && !game.duel ? `, +${game.points[i]}` : ''}
          </span>
        </li>
      ))}
    </ol>
  );
}

const Scores = ({ game }) => (
  <div className="scores">
    {game.players.map((p, i) => !isFree(p) && (
      <button key={i} type="button" disabled className={game.winner === null && game.phase === 'result' && game.points[i] ? 'got' : game.winner === null && i === game.turn ? 'on' : ''}>
        <span className="who">
          {p.name}
          {game.winner === null && i === game.turn && <small className="jury" role="img" aria-label={game.mode === 'buzz' ? 'quizmaster' : 'speelt de muziek'}> ♪</small>}
        </span>
        <strong>{p.score}</strong>
      </button>
    ))}
  </div>
);

function resultLine(g, me) {
  const won = Object.keys(g.points).map(Number);
  if (g.mode === 'buzz') return g.solver === null ? 'Niemand had het goed' : g.solver === me ? `Goed! ${points(g.points[me])}` : `${g.players[g.solver].name} krijgt ${points(g.points[g.solver])}`;
  if (!won.length) return 'Niemand had een antwoord';
  if (won.includes(me)) return g.duel ? 'Jij zat er het dichtst bij!' : `${g.points[me] === 2 ? 'Precies goed' : won.length > 1 ? 'Samen het dichtst bij' : 'Het dichtst bij'}! ${points(g.points[me])}`;
  return `${names(g, won)} ${won.length > 1 ? 'zaten' : 'zat'} er het dichtst bij`;
}

export function QuizPhone({ game, player: me, sent, status, startedAt, party, endParty, songs, years, lookup, loadError, invite, onBack, onSwitch }) {
  const [edit, setEdit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [late, setLate] = useState(null); // ronde waarvoor de server geen antwoord meer aanneemt
  const [sharing, setSharing] = useState(!!invite);
  const pressing = useRef(null); // poging waarvoor deze telefoon al drukte
  const paused = useRef(false);
  const near = game.mode === 'near';
  const player = game.players[me];
  const key = quizRound(game);
  const playing = game.winner === null;
  const asking = playing && game.phase === 'ask';
  const result = playing && game.phase === 'result';
  const leading = playing && game.turn === me;
  const leader = game.players[game.turn].name;
  const list = quizPlayers(game);
  const joins = list.includes(me);
  const enough = enoughPlayers(game);
  const current = playing ? songs?.get(game.deck.order[game.deck.pos]) : null;
  const year = current ? years[current.spotifyId] : undefined;
  const timeUp = useTimeUp(near ? startedAt : null) || late === key;
  const guesses = near ? guessesOf(game, sent) : {};
  const mine = guesses[me];
  const waiting = list.filter((i) => !(i in guesses));
  const buzzed = buzzedBy(game, sent);
  const isOut = game.out.includes(me);
  const noYear = near && asking && year === null;
  const last = result && nextQuiz(game).winner !== null;

  useEffect(() => {
    if (current && (leading || result)) lookup(current);
  }, [current, leading, result]);
  useEffect(() => {
    setEdit(false);
    setError(null);
    pressing.current = null;
  }, [key, game.phase]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [game.round, game.phase]);
  useEffect(() => {
    if (!leading) stopClip();
  }, [leading]);
  useEffect(() => stopClip, []);
  // Zodra iemand drukt, stopt de muziek bij de quizmaster.
  useEffect(() => {
    if (buzzed === null) return;
    if (leading) paused.current = pauseClip();
    if (leading || buzzed === me) navigator.vibrate?.(200);
  }, [buzzed, key]);

  async function run(work) {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  }
  /** Alleen als het spel nog op hetzelfde punt is: zo telt dubbel tikken niet dubbel. */
  const change = (fn) => run(() => act(game.code, (g, answers) => (g.mode === game.mode && quizRound(g) === key && g.phase === game.phase && g.winner === game.winner ? fn(g, answers) : g)));
  const send = (value) =>
    run(async () => {
      try {
        await api.answer(game.code, { player: me, round: key, value });
      } catch (e) {
        if (e.status !== 410) throw e;
        setLate(key);
      }
      setEdit(false);
    });
  async function buzz() {
    if (pressing.current === key || !joins || !game.open || buzzed !== null) return;
    pressing.current = key;
    try {
      await api.answer(game.code, { player: me, round: key, value: 'x' });
    } catch (e) {
      if (e.status === 409) return; // een ander was sneller; dat komt vanzelf in beeld
      pressing.current = null;
      setError(e.message);
    }
  }
  const show = () =>
    run(async () => {
      const y = await lookup(current);
      if (Number.isFinite(y)) await act(game.code, (g, answers) => (quizRound(g) === key ? revealNear(g, answers, y) : g));
    });
  function judge(n) {
    if (!n && list.length > 1 && paused.current) resumeClip(); // de rest hoort het nummer verder
    paused.current = false;
    change((g) => judgeBuzz(g, buzzed, n));
  }

  let title;
  if (!playing) title = `${game.players[game.winner].name} wint!`;
  else if (result) title = resultLine(game, me);
  else if (near) title = leading ? (joins ? 'Speel het nummer af. Uit welk jaar komt het?' : 'Jij speelt de muziek') : joins ? 'Uit welk jaar komt dit nummer?' : 'Deze ronde kijk je even toe';
  else if (leading) title = buzzed !== null ? `${game.players[buzzed].name} was het snelst!` : 'Jij bent de quizmaster';
  else if (buzzed === me) title = 'Jij bent het snelst!';
  else title = buzzed !== null ? `${game.players[buzzed].name} was sneller` : isOut ? 'Helaas, deze ronde doe je niet meer mee' : 'Ken je dit nummer?';

  return (
    <main className={`play beat phone quiz ${leading ? 'leading' : ''}`}>
      {party && !playing && <Celebration name={game.players[game.winner].name} detail={winText(game)} onClose={endParty} />}
      {sharing && <Share code={game.code} players onClose={() => setSharing(false)} />}
      <header>
        <button type="button" className="link" onClick={onBack}>
          ‹ Menu
        </button>
        <div>
          <strong>
            {player.name} <InfoButton mode={game.mode} />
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
          {asking && !leading && <small className="era-line">♪ {leader} {near ? 'speelt de muziek' : 'is de quizmaster'}</small>}
          {playing && game.duel && <small className="era-line">Beslissingsronde: {names(game, game.duel)}</small>}
        </h1>
        {status === 'offline' && <div className="notice">Even geen verbinding. We proberen het vanzelf opnieuw.</div>}
        {error && <div className="notice bad">{error}</div>}
        {asking && !enough && <p className="notice">Wacht tot er minstens {MIN_QUIZ[game.mode]} spelers meedoen. Tik bovenaan op de spelcode om iemand te laten scannen.</p>}
        {leading && !songs && <p className="notice">{loadError ? `De muziek laden lukt nog niet (${loadError}). We blijven het proberen.` : 'De muziek laden…'}</p>}
        {leading && noYear && <p className="notice">Van dit nummer is geen jaartal bekend. Neem een ander nummer.</p>}

        {near && asking && game.startedAt && <Countdown startedAt={startedAt} />}
        {leading && asking && current && enough && !noYear && buzzed === null && (
          <div className="stage">
            <Cue song={current} phone onPlay={() => (near ? !game.startedAt && change(startNear) : !game.open && change(openBuzz))} />
          </div>
        )}

        {near && asking && joins && enough && !timeUp && (mine === undefined || edit) && (
          <AnswerForm key={key} catKey="year" cat={YEAR} initial={mine ? String(mine) : ''} button={busy ? 'Bezig…' : 'Verstuur'} label="Jouw jaartal" onSend={send} busy={busy} />
        )}
        {near && asking && joins && timeUp && mine === undefined && <p className="notice">De tijd is om. Je hebt deze ronde geen jaartal ingevuld.</p>}
        {near && asking && mine !== undefined && (!edit || timeUp) && (
          <p className="my-answer">
            Jouw antwoord: <strong>{mine}</strong>
            {!timeUp && (
              <button type="button" className="link" onClick={() => setEdit(true)}>
                Wijzig
              </button>
            )}
          </p>
        )}
        {near && asking && enough && <p className="beat-hint">{waiting.length ? `${timeUp ? 'Geen antwoord van' : 'Nog bezig'}: ${names(game, waiting)}` : '✓ Alle antwoorden zijn binnen'}</p>}

        {!near && asking && !leading && enough && (
          <>
            <button
              type="button"
              className={`buzzer ${buzzed === me ? 'mine' : ''}`}
              disabled={!game.open || !joins || buzzed !== null}
              onPointerDown={(e) => !e.button && buzz()}
              onClick={buzz}
            >
              {buzzed === me ? 'Zeg het!' : buzzed !== null ? 'Te laat' : isOut ? 'Fout' : game.open ? 'Ik weet het!' : 'Wacht op de muziek'}
            </button>
            <p className="beat-hint">{buzzed === me ? 'Zeg hardop de titel en de artiest.' : buzzed !== null && !isOut ? 'Zegt hij of zij het fout, dan mag je weer drukken.' : isOut ? 'Volgende ronde mag je weer.' : 'Druk zodra je de titel of de artiest weet.'}</p>
          </>
        )}
        {!near && leading && asking && enough && (
          <p className="beat-hint">
            {buzzed !== null ? 'Klopt het antwoord? Hieronder staat het goede.' : game.open ? 'De knoppen staan aan. Wie is het snelst?' : 'Speel het fragment af; dan gaan de knoppen vanzelf aan. Scan je de QR-code? Zet ze hieronder zelf aan.'}
          </p>
        )}
        {!near && leading && asking && buzzed !== null && !usesClip(true) && <p className="beat-hint">Zet zelf de muziek even stil.</p>}
        {!near && leading && asking && buzzed !== null && current && <Solution song={current} year={year} />}
        {!near && asking && game.out.length > 0 && <p className="beat-hint">Al fout: {names(game, game.out)}</p>}

        {result && current && <Solution song={current} year={year} />}
        {near && result && Number.isFinite(year) && <Guesses game={game} year={year} />}
        {playing && !leading && (
          <button type="button" className="link beat-skip" onClick={() => confirm(`Reageert ${leader} niet? Dan neemt de volgende speler het over.`) && change(skipLeader)}>
            {leader} reageert niet?
          </button>
        )}
      </div>
      {(leading || !playing) && (
        <footer>
          {near && asking && !noYear && !game.startedAt && enough && (
            <button type="button" className="secondary" disabled={busy || !current} onClick={() => change(startNear)}>
              Start {SECONDS} seconden
            </button>
          )}
          {near && asking && !noYear && enough && (
            <button type="button" className={!waiting.length || timeUp ? 'primary' : 'secondary'} disabled={busy || !current || (waiting.length === list.length && !timeUp)} onClick={show}>
              {waiting.length && !timeUp ? 'Toon alvast het jaar' : 'Toon het jaar'}
            </button>
          )}
          {!near && asking && buzzed !== null && (
            <>
              <button type="button" className="primary" disabled={busy} onClick={() => judge(2)}>
                Titel én artiest goed: 2 punten
              </button>
              <div className="pair">
                <button type="button" className="no" disabled={busy} onClick={() => judge(0)}>
                  Fout
                </button>
                <button type="button" className="yes" disabled={busy} onClick={() => judge(1)}>
                  Eén goed: 1 punt
                </button>
              </div>
            </>
          )}
          {!near && asking && buzzed === null && enough && !game.open && (
            <button type="button" className="secondary" disabled={busy || !current} onClick={() => change(openBuzz)}>
              Zet de knoppen aan
            </button>
          )}
          {!near && asking && buzzed === null && game.open && (
            <button type="button" className="secondary" disabled={busy} onClick={() => change(unlessBuzzed(giveUp))}>
              Niemand weet het
            </button>
          )}
          {asking && buzzed === null && (
            <button type="button" className={noYear ? 'primary' : 'secondary'} disabled={busy || !songs} onClick={() => change(unlessBuzzed(otherQuizSong))}>
              Ander nummer
            </button>
          )}
          {result && (
            <button type="button" className="primary" disabled={busy} onClick={() => change(nextQuiz)}>
              {last ? 'Naar de uitslag' : 'Volgende ronde'}
            </button>
          )}
          {result && current && usesClip(true) && <ClipButton song={current} />}
          {!near && playing && game.undo && buzzed === null && (
            <button type="button" className="secondary" disabled={busy} onClick={() => change(undoQuiz)}>
              Verkeerd getikt? Ongedaan
            </button>
          )}
          {asking && !game.startedAt && !game.open && (
            <button type="button" className="secondary" onClick={() => setSharing(true)}>
              + Speler toevoegen
            </button>
          )}
          {!playing && (
            <button type="button" className="primary" disabled={busy} onClick={() => run(() => act(game.code, (g) => (g.mode === game.mode ? againQuiz(g) : g)))}>
              Nog een keer spelen
            </button>
          )}
        </footer>
      )}
    </main>
  );
}

/** Scorebord op een tv of tablet: toont nooit het antwoord voordat het onthuld is. */
export function QuizBoard({ game, sent, startedAt, song, years, status, party, endParty, onBack }) {
  const playing = game.winner === null;
  const near = game.mode === 'near';
  const guesses = near ? guessesOf(game, sent) : {};
  const buzzed = buzzedBy(game, sent);
  const year = song ? years[song.spotifyId] : undefined;
  const title = !playing
    ? `${game.players[game.winner].name} wint!`
    : game.phase === 'result'
      ? resultLine(game, null)
      : buzzed !== null
        ? `${game.players[buzzed].name} was het snelst!`
        : near
          ? 'Uit welk jaar komt dit nummer?'
          : 'Wie herkent dit nummer?';
  return (
    <main className="board beat">
      {party && !playing && <Celebration name={game.players[game.winner].name} detail={winText(game)} onClose={endParty} />}
      <header>
        <button type="button" className="link" onClick={onBack}>
          ‹ Menu
        </button>
        <div>
          <strong>
            {MODES[game.mode].name} <InfoButton mode={game.mode} />
          </strong>
          <CodeButton code={game.code} status={status} />
        </div>
        <span className="muted">{goalText(game)}</span>
      </header>
      <h1 className="turn">{title}</h1>
      <div className="board-body">
        <div className="board-card">
          {playing && near && game.phase === 'ask' && game.startedAt && <Countdown startedAt={startedAt} />}
          {playing && game.phase === 'ask' && !game.startedAt && !game.open && <p className="beat-hint">{game.players[game.turn].name} speelt de muziek</p>}
          {playing && game.phase === 'result' && song && <Solution song={song} year={year} />}
          {playing && near && game.phase === 'result' && Number.isFinite(year) && <Guesses game={game} year={year} />}
        </div>
        <ol className="board-players">
          {game.players.map((p, i) => !isFree(p) && (
            <li key={i} className={game.winner === i || (playing && (game.points[i] || buzzed === i)) ? 'got' : playing && i === game.turn ? 'on' : ''}>
              <div>
                <span>
                  {p.name}
                  {playing && <small className="board-answer">{game.out.includes(i) ? '✕ fout' : i in guesses && game.phase === 'ask' ? '✓ ingevuld' : ''}</small>}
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

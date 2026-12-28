// Schermen van Match my Beat: instellen, spelen, op je eigen telefoon en het scorebord.
import { useEffect, useState } from 'react';
import { api } from './api.js';
import { BEAT_CARDS, BEAT_CATS } from './beat-cards.js';
import { MIN_BEAT, OWN, beatRound, isFree, joinBeat, chooseBest, judged, nextRound, otherSong, pickers, picksOf, setPick, showCards } from './beat.js';
import { saveDeck } from './deck.js';
import { Editor } from './edit.jsx';
import { editionName } from './editions.jsx';
import { Celebration, useCelebration } from './fireworks.jsx';
import { MAX_PLAYERS, MODES } from './game.js';
import { InfoButton } from './rules.jsx';
import { CodeButton, Cue, Share, Solution, useCards } from './shared.jsx';
import { CLIENT, useSync } from './sync.js';

const winText = (g) => `Gewonnen rondes: ${g.players[g.winner].score}`;
const goalText = (g) => (g.goal ? `tot ${g.goal}` : '');

/** Kaartje met een uitspraak. Met onClick kun je het kiezen. */
function BeatCard({ id, on, by, won, onClick }) {
  const [cat, text] = BEAT_CARDS[id];
  const body = (
    <>
      <span className="cat" style={{ background: BEAT_CATS[cat].css }}>
        {BEAT_CATS[cat].name}
      </span>
      <strong>{text}</strong>
      {by && (
        <span className="by">
          {won ? '★ ' : ''}
          {by}
        </span>
      )}
    </>
  );
  const cls = `beat-card ${on ? 'on' : ''} ${won ? 'won' : ''}`;
  return onClick ? (
    <button type="button" className={cls} aria-pressed={!!on} onClick={onClick}>
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/** De gespeelde kaartjes; na de keuze van de jury staat erbij van wie ze zijn. */
function Table({ game, on, onPick }) {
  const done = game.phase === 'result';
  return (
    <div className="beat-cards">
      {game.shown.map((i) => (
        <BeatCard key={i} id={game.picks[i]} on={on === i} won={done && game.solver === i} by={done ? game.players[i].name : null} onClick={onPick && (() => onPick(i))} />
      ))}
    </div>
  );
}

/** Kaartjes in de hand: eerst aantikken, dan pas spelen. */
function Hand({ hand, initial = null, button, busy, onPlay }) {
  const [card, setCard] = useState(initial);
  return (
    <>
      <div className="beat-cards">
        {hand.map((id) => (
          <BeatCard key={id} id={id} on={card === id} onClick={() => setCard(id)} />
        ))}
      </div>
      <div className="beat-send">
        <button type="button" className="primary" disabled={card === null || busy} onClick={() => onPlay(card)}>
          {card === null ? 'Tik op een kaartje' : button}
        </button>
      </div>
    </>
  );
}

/** Kiezen op het gedeelde toestel, zonder dat de rest je kaartjes ziet. */
function PassOverlay({ player, pick, onPlay, onClose }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', esc);
      document.body.style.overflow = '';
    };
  }, []);
  return (
    <div className="overlay beat-pass" role="dialog" aria-modal="true" aria-label={`Kaartje kiezen: ${player.name}`}>
      <div>
        {open ? (
          <>
            <h2>{player.name}, welk kaartje past het best?</h2>
            <Hand hand={player.hand} initial={pick} button="Speel dit kaartje" onPlay={onPlay} />
          </>
        ) : (
          <>
            <h2>Geef het toestel aan {player.name}</h2>
            <p className="muted">De rest kijkt even weg.</p>
            <button type="button" className="primary" autoFocus onClick={() => setOpen(true)}>
              Toon mijn kaartjes
            </button>
          </>
        )}
        <button type="button" className="link" onClick={onClose}>
          Terug
        </button>
      </div>
    </div>
  );
}

/** Het nummer: QR-code van de editie, of een seintje om je eigen lijst te starten. */
function Song({ song, open, year }) {
  if (!song)
    return (
      <div className="face beat-own">
        <svg viewBox="0 0 64 64" aria-hidden>
          <path d="M24 47V16l26-6v31M24 25l26-6" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <ellipse cx="17" cy="48" rx="8" ry="6.5" fill="currentColor" />
          <ellipse cx="43" cy="42" rx="8" ry="6.5" fill="currentColor" />
        </svg>
        <strong>Start een willekeurig nummer uit je eigen afspeellijst</strong>
      </div>
    );
  return open ? (
    <Solution song={song} year={year} />
  ) : (
    <Cue song={song} />
  );
}

function headline(game, ready) {
  const jury = game.players[game.turn].name;
  if (game.winner !== null) return `${game.players[game.winner].name} wint!`;
  if (game.phase === 'choose') return ready ? 'Alle kaartjes zijn binnen' : 'Welk kaartje past bij dit nummer?';
  return game.phase === 'judge' ? `${jury} kiest het beste kaartje` : `${game.players[game.solver].name} wint deze ronde!`;
}

export function BeatSetup({ sku, names: last, hasGame, saved, onSave, onBack, onStart }) {
  const old = saved || {};
  const [names, setNames] = useState(() => {
    const list = Array.isArray(old.names) ? old.names : Array.isArray(last) ? last : [];
    return Array.from({ length: Math.min(MAX_PLAYERS, Math.max(MIN_BEAT, list.length)) }, (_, i) => list[i] ?? '');
  });
  const [goal, setGoal] = useState(old.goal === undefined ? 5 : old.goal);
  const [newYear, setNewYear] = useState(old.newYear !== false);
  const count = (n) => setNames((list) => Array.from({ length: n }, (_, i) => list[i] ?? ''));
  function start(e) {
    e.preventDefault();
    if (hasGame && !confirm('Je hebt nog een lopend spel. Een nieuw spel starten?')) return;
    onSave({ names, goal, newYear });
    onStart({ names, goal, newYear });
  }
  return (
    <main className="setup">
      <button type="button" className="link" onClick={onBack}>
        ‹ Andere muziek
      </button>
      <form onSubmit={start}>
        <h1>
          {MODES.beat.name} <InfoButton mode="beat" />
        </h1>
        <p className="muted beat-music">Muziek: {editionName(sku)}</p>
        <fieldset>
          <legend>Spelers (minstens {MIN_BEAT})</legend>
          <div className="stepper">
            <button type="button" aria-label="Speler minder" disabled={names.length <= MIN_BEAT} onClick={() => count(names.length - 1)}>
              −
            </button>
            <output>{names.length}</output>
            <button type="button" aria-label="Speler erbij" disabled={names.length >= MAX_PLAYERS} onClick={() => count(names.length + 1)}>
              +
            </button>
          </div>
          {names.map((n, i) => (
            <input key={i} type="text" value={n} maxLength={20} placeholder={`Speler ${i + 1}`} aria-label={`Naam van speler ${i + 1}`} autoComplete="off" onChange={(e) => setNames(names.map((x, j) => (j === i ? e.target.value : x)))} />
          ))}
        </fieldset>
        <fieldset>
          <legend>Wie wint? Eerste met zoveel gewonnen rondes</legend>
          <div className="choices">
            {[3, 5, 10, null].map((g) => (
              <button key={g ?? 'geen'} type="button" aria-pressed={goal === g} onClick={() => setGoal(g)}>
                {g ?? 'Geen limiet'}
              </button>
            ))}
          </div>
          <label className={`option ${newYear ? 'on' : ''}`}>
            <input type="checkbox" checked={newYear} onChange={(e) => setNewYear(e.target.checked)} />
            <span>
              <strong>Oud en nieuw</strong>
              <small>Speel ook met de 25 kaartjes over de jaarwisseling.</small>
            </span>
          </label>
        </fieldset>
        <footer>
          <button type="submit" className="primary">
            Start
          </button>
        </footer>
      </form>
    </main>
  );
}

/** Naam op de server zetten; wijzigt een ander tegelijk het spel, dan op de nieuwste stand opnieuw. */
async function claim(code, name, seat) {
  let game = await api.getGame(code);
  for (let attempt = 0; ; attempt++) {
    const [state, player] = joinBeat(game.state, name, seat);
    try {
      await api.putGame(code, { rev: game.rev, state, client: CLIENT });
      return player;
    } catch (e) {
      if (e.status !== 409 || attempt > 5) throw e;
      game = e.body;
    }
  }
}

/** Na het scannen van de spelcode: wie ben je? Nieuwe spelers mogen zo aansluiten. */
export function BeatSeat({ initial, onPlayer, onHost, onBack }) {
  const { players } = initial.state;
  const [seat, setSeat] = useState(undefined); // undefined = lijst, null = nieuwe speler, getal = vrije plek
  const [name, setName] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const full = players.length >= MAX_PLAYERS;
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onPlayer(await claim(initial.code, name, seat));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }
  if (seat !== undefined)
    return (
      <main className="picker setup">
        <h1>Hoe heet je?</h1>
        <form onSubmit={submit}>
          <fieldset>
            <input type="text" value={name} maxLength={20} placeholder="Je naam" aria-label="Je naam" autoComplete="off" autoFocus onChange={(e) => setName(e.target.value)} />
            {error && <p className="bad beat-hint">{error}</p>}
            <button type="submit" className="primary" disabled={!name.trim() || busy}>
              {busy ? 'Bezig…' : 'Meedoen'}
            </button>
          </fieldset>
        </form>
        <button type="button" className="link" onClick={() => setSeat(undefined)}>
          ‹ Terug
        </button>
      </main>
    );
  return (
    <main className="picker">
      <h1>Wie ben jij?</h1>
      <p className="muted">Je ziet dan je eigen kaartjes op deze telefoon.</p>
      <div className="bingo-names seats">
        {players.map((p, i) => !isFree(p) && (
          <button key={i} type="button" onClick={() => onPlayer(i)}>
            {p.name}
          </button>
        ))}
        {players.map((p, i) => isFree(p) && (
          <button key={i} type="button" onClick={() => setSeat(i)}>
            {p.name}
            <small>vrije plek</small>
          </button>
        ))}
      </div>
      {!full && (
        <button type="button" className="primary seat-host" onClick={() => setSeat(null)}>
          Ik sta er niet bij
        </button>
      )}
      <button type="button" className="secondary seat-host" onClick={onHost}>
        Ik ben de spelleider (spel bedienen)
      </button>
      <button type="button" className="link" onClick={onBack}>
        ‹ Naar het menu
      </button>
    </main>
  );
}

/** Spel bedienen op het gedeelde toestel. invite: net begonnen, dus eerst de spelers erbij. */
export function BeatPlay({ initial, invite, onBack, onNew, onChange }) {
  const [game, setGame, status, sent] = useSync(initial);
  const [party, endParty] = useCelebration(game.winner);
  const { songs, years, error, lookup } = useCards(game.sku);
  const [passing, setPassing] = useState(null); // speler die nu op dit toestel kiest
  const [sharing, setSharing] = useState(!!invite && !!initial.code);
  const [title, setTitle] = useState(false); // titel en artiest in beeld
  const [admin, setAdmin] = useState(false);
  const [editing, setEditing] = useState(false);
  const beat = game.mode === 'beat';
  const song = beat ? songs?.get(game.deck.order[game.deck.pos]) : null;
  const key = beat ? beatRound(game) : null;
  const best = beat ? judged(game, sent) : null;
  useEffect(() => {
    api.adminStatus().then((s) => setAdmin(!!s.loggedIn)).catch(() => {});
  }, []);
  useEffect(() => {
    onChange(game);
    if (beat && game.sku !== OWN) saveDeck(game.sku, game.deck);
  }, [game]);
  useEffect(() => {
    if (title && song) lookup(song);
  }, [title, song]);
  useEffect(() => {
    setPassing(null);
    window.scrollTo(0, 0);
  }, [key]);
  useEffect(() => setTitle(false), [game.round, song]);
  // De jury koos op de eigen telefoon.
  useEffect(() => {
    if (best !== null) setGame((g) => (g.phase === 'judge' ? chooseBest(g, best) : g));
  }, [best]);
  if (!beat) return null; // een ander toestel begon een Hitster-spel met deze code

  const picks = picksOf(game, sent);
  const list = pickers(game);
  const count = Object.keys(picks).length;
  const ready = count === list.length;
  const playing = game.winner === null;
  const wins = game.phase === 'result' && game.goal !== null && game.players[game.solver].score + 1 >= game.goal;
  return (
    <main className={`play beat ${game.phase}`}>
      {party && !playing && <Celebration name={game.players[game.winner].name} detail={winText(game)} onClose={endParty} />}
      {sharing && <Share code={game.code} players onClose={() => setSharing(false)} />}
      {passing !== null && (
        <PassOverlay
          player={game.players[passing]}
          pick={picks[passing] ?? null}
          onClose={() => setPassing(null)}
          onPlay={(card) => {
            setGame((g) => setPick(g, passing, card));
            setPassing(null);
          }}
        />
      )}
      <header>
        <button type="button" className="link" onClick={onBack}>
          ‹ Menu
        </button>
        <div>
          <strong>
            {MODES.beat.name} <InfoButton mode="beat" />
          </strong>
          <span>
            <CodeButton code={game.code} status={status} /> {goalText(game)}
          </span>
        </div>
        <button type="button" className="link" disabled={!game.undo} onClick={() => setGame(game.undo)}>
          Ongedaan
        </button>
      </header>
      <aside className="side">
        <h2 className="board-title">Scorebord</h2>
        <div className={`scores ${game.players.length > 5 ? 'many' : ''}`}>
          {game.players.map((p, i) => (
            <button key={i} type="button" disabled className={playing && game.phase === 'result' && i === game.solver ? 'got' : playing && i === game.turn ? 'on' : ''}>
              <span className="who">
                {p.name}
                {playing && i === game.turn && <small className="jury"> jury</small>}
              </span>
              <strong>
                {p.score}
                {game.goal && <em> / {game.goal}</em>}
              </strong>
            </button>
          ))}
        </div>
        {admin && (
          <button type="button" className="edit-open" onClick={() => setEditing(!editing)}>
            {editing ? 'Klaar met aanpassen' : 'Stand aanpassen'}
          </button>
        )}
        {editing && <Editor game={game} setGame={setGame} />}
      </aside>
      <div className="center">
        {error && <div className="notice">Editie laden mislukt: {error}</div>}
        <h1 className="turn" aria-live="polite">
          {headline(game, ready)}
          {playing && game.phase === 'choose' && <small className="era-line">{game.players[game.turn].name} is de jury</small>}
        </h1>
        {playing && game.phase === 'choose' && (
          <>
            {!songs && !error ? <p className="muted">Laden…</p> : <div className="stage"><Song song={song} open={title} year={song && years[song.spotifyId]} /></div>}
            <section className="answers" aria-label="Kaartjes kiezen">
              <h2>
                {count} van {list.length} kaartjes gekozen
              </h2>
              {list.map((i) => (
                <div key={i} className="answer-row beat-row">
                  <strong>{game.players[i].name}</strong>
                  {i in picks ? <span className="good">✓ gekozen</span> : <button type="button" onClick={() => setPassing(i)}>Kies hier</button>}
                </div>
              ))}
              {game.code && (
                <button type="button" className="secondary" onClick={() => setSharing(true)}>
                  + Telefoon of speler toevoegen
                </button>
              )}
            </section>
          </>
        )}
        {playing && game.phase !== 'choose' && (
          <>
            {game.phase === 'judge' && <p className="muted beat-hint">Lees de kaartjes voor. {game.players[game.turn].name} tikt het beste aan, hier of op de eigen telefoon.</p>}
            <Table game={game} on={game.phase === 'result' ? game.solver : null} onPick={(i) => setGame((g) => chooseBest(g, i))} />
            {title && song && <Solution song={song} year={years[song.spotifyId]} />}
          </>
        )}
      </div>
      <footer>
        {!playing && (
          <button type="button" className="primary" onClick={onNew}>
            Nieuw spel
          </button>
        )}
        {playing && game.phase === 'choose' && (
          <button type="button" className={ready ? 'primary' : 'secondary'} disabled={!count} onClick={() => setGame((g) => showCards(g, sent))}>
            {ready || !count ? 'Toon de kaartjes' : 'Toon alvast, zonder de rest'}
          </button>
        )}
        {playing && game.phase === 'result' && (
          <button type="button" className="primary" onClick={() => setGame(nextRound)}>
            {wins ? 'Naar de uitslag' : 'Volgende ronde'}
          </button>
        )}
        {playing && song && (
          <div className={game.phase === 'choose' ? 'pair' : ''}>
            <button type="button" className="secondary" onClick={() => setTitle(!title)}>
              {title ? 'Verberg titel' : 'Toon titel'}
            </button>
            {game.phase === 'choose' && (
              <button type="button" className="secondary" onClick={() => setGame(otherSong)}>
                Ander nummer
              </button>
            )}
          </div>
        )}
      </footer>
    </main>
  );
}

/** Je eigen kaartjes op je eigen telefoon. */
export function BeatPhone({ game, player: me, sent, status, party, endParty, onBack, onSwitch }) {
  const [edit, setEdit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [choice, setChoice] = useState(null);
  const key = beatRound(game);
  const jury = game.turn === me;
  const player = game.players[me];
  const mine = picksOf(game, sent)[me];
  const count = Object.keys(picksOf(game, sent)).length;
  const playing = game.winner === null;
  const chosen = judged(game, sent);
  useEffect(() => {
    setEdit(false);
    setError(null);
    setChoice(null);
    window.scrollTo(0, 0);
  }, [key]);
  async function send(value) {
    setBusy(true);
    setError(null);
    try {
      await api.answer(game.code, { player: me, round: key, value: String(value) });
      setEdit(false);
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  }
  const choosing = playing && game.phase === 'choose' && !jury && (mine === undefined || edit);
  const judging = playing && game.phase === 'judge' && jury && chosen === null;
  return (
    <main className="play beat phone">
      {party && !playing && <Celebration name={game.players[game.winner].name} detail={winText(game)} onClose={endParty} />}
      <header>
        <button type="button" className="link" onClick={onBack}>
          ‹ Menu
        </button>
        <div>
          <strong>
            {player.name} · {player.score} {player.score === 1 ? 'punt' : 'punten'}
          </strong>
          <CodeButton code={game.code} status={status} />
        </div>
        <button type="button" className="link" onClick={onSwitch}>
          Wissel
        </button>
      </header>
      <div className="center">
        <h1 className="turn" aria-live="polite">
          {!playing
            ? headline(game)
            : game.phase === 'choose'
              ? jury
                ? 'Jij bent de jury'
                : mine === undefined || edit
                  ? 'Welk kaartje past bij dit nummer?'
                  : 'Je kaartje ligt op tafel'
              : game.phase === 'judge'
                ? jury
                  ? 'Welk kaartje is het beste?'
                  : headline(game)
                : game.solver === me
                  ? 'Jij wint deze ronde!'
                  : headline(game)}
          {playing && game.phase === 'choose' && !jury && <small className="era-line">{game.players[game.turn].name} is de jury</small>}
        </h1>
        {error && <div className="notice bad">{error}</div>}
        {playing && game.phase === 'choose' && jury && (
          <p className="muted beat-hint">
            Luister mee. {count} van {game.players.length - 1} kaartjes gekozen. Straks kies jij hier het beste.
          </p>
        )}
        {choosing && <Hand key={key} hand={player.hand} initial={mine ?? null} busy={busy} button={busy ? 'Bezig…' : 'Speel dit kaartje'} onPlay={send} />}
        {playing && game.phase === 'choose' && !jury && !choosing && (
          <>
            <div className="beat-cards">
              <BeatCard id={mine} on />
            </div>
            <button type="button" className="secondary" onClick={() => setEdit(true)}>
              Toch een ander kaartje
            </button>
          </>
        )}
        {playing && game.phase !== 'choose' && <Table game={game} on={judging ? choice : (chosen ?? null)} onPick={judging ? setChoice : undefined} />}
        {judging && (
          <div className="beat-send">
            <button type="button" className="primary" disabled={choice === null || busy} onClick={() => send(choice)}>
              {choice === null ? 'Tik op het beste kaartje' : 'Dit is de winnaar'}
            </button>
          </div>
        )}
      </div>
    </main>
  );
}

/** Inhoud van het scorebord op een tv of tablet. */
export function BeatBoard({ game, sent, song, status, party, endParty, onBack }) {
  const picks = picksOf(game, sent);
  const playing = game.winner === null;
  return (
    <main className="board beat">
      {party && !playing && <Celebration name={game.players[game.winner].name} detail={winText(game)} onClose={endParty} />}
      <header>
        <button type="button" className="link" onClick={onBack}>
          ‹ Menu
        </button>
        <div>
          <strong>
            {MODES.beat.name} <InfoButton mode="beat" />
          </strong>
          <CodeButton code={game.code} status={status} />
        </div>
        <span className="muted">{goalText(game)}</span>
      </header>
      <h1 className="turn">{headline(game, Object.keys(picks).length === game.players.length - 1)}</h1>
      <div className="board-body">
        <div className="board-card">{playing && (game.phase === 'choose' ? <Song song={song} /> : <Table game={game} on={game.solver} />)}</div>
        <ol className="board-players">
          {game.players.map((p, i) => (
            <li key={i} className={game.winner === i || (playing && game.solver === i) ? 'got' : playing && i === game.turn ? 'on' : ''}>
              <div>
                <span>
                  {p.name}
                  {playing && <small className="board-answer">{i === game.turn ? 'jury' : i in picks ? '✓ gekozen' : ''}</small>}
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


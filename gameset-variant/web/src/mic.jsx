// Flying Mic op de telefoon van een team.
import { useEffect, useState } from 'react';
import { api } from './api.js';
import { MIC_COLORS, activePlayer, scoreOf } from './game.js';
import { showAnswer } from './bingo.js';
import { AnswerForm } from './bingo.jsx';
import { act } from './beat.jsx';
import { micCheck, micOpen, micQuestion, micRound, micVotes, placeFromPhone } from './mic.js';
import { CodeButton, Solution } from './shared.jsx';
import { InfoButton } from './rules.jsx';
import { Celebration } from './fireworks.jsx';

export function MicSeat({ initial, onPlayer, onHost, onBack }) {
  return (
    <main className="picker">
      <h1>Bij welk team hoor je?</h1>
      <p className="muted">Heeft jouw team de microfoon, dan vul je hier het antwoord in. Eén telefoon per team is genoeg.</p>
      <div className="bingo-names seats">
        {initial.state.players.map((p, i) => (
          <button key={i} type="button" onClick={() => onPlayer(i)}>
            {p.name}
          </button>
        ))}
      </div>
      <button type="button" className="secondary seat-host" onClick={onHost}>
        Ik ben de spelleider (spel bedienen)
      </button>
      <button type="button" className="link" onClick={onBack}>
        ‹ Naar het menu
      </button>
    </main>
  );
}

/** Bij de spelleider, onder de opdracht: wat het team invulde of wat de anderen stemmen. */
export function MicInbox({ game, answer, votes, song }) {
  if (!micQuestion(game)) {
    const total = votes.yes.length + votes.no.length;
    return (
      <p className="mic-inbox" aria-live="polite">
        <span>De andere teams stemmen op hun telefoon</span>
        <strong>{total ? `${votes.yes.length} goed, ${votes.no.length} fout` : 'Nog geen stemmen'}</strong>
      </p>
    );
  }
  if (!answer) return <p className="mic-inbox"><span>Hardop antwoorden mag, invullen op de eigen telefoon ook.</span></p>;
  const right = micCheck(game, answer, song);
  return (
    <p className="mic-inbox" aria-live="polite">
      <span>{game.players[activePlayer(game)].name} antwoordt</span>
      <strong>{showAnswer(micQuestion(game).key, answer)}</strong>
      <span className={right ? 'good' : ''}>{right ? '✓ Klopt' : right === false ? '✕ Klopt niet' : 'Niet letterlijk gelijk: kijk zelf of het goed is'}</span>
    </p>
  );
}

export function MicPhone({ game, sent, status, party, endParty, songs, years, lookup, player: me, onBack, onSwitch, PlaceCard, children }) {
  const [slot, setSlot] = useState(null);
  const [edit, setEdit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const player = game.players[me];
  const open = micOpen(game);
  const round = open ? micRound(game) : null;
  const active = activePlayer(game);
  const mine = game.winner === null && !!game.mic && active === me;
  const name = game.players[active].name;
  const placing = mine && game.placing && !game.revealed;
  const question = open ? micQuestion(game) : null;
  const value = open && sent[me]?.round === round ? sent[me].value : null;
  const color = open ? MIC_COLORS[game.mic.color] : null;
  const song = game.winner === null && (game.placing || game.revealed) ? songs?.get(game.deck.order[game.deck.pos]) : null;
  const year = song ? years[song.spotifyId] : undefined;
  useEffect(() => {
    if (song && (game.revealed || placing)) lookup(song);
  }, [song, game.revealed, placing]);
  useEffect(() => {
    setEdit(false);
    setSlot(null);
    setError(null);
    window.scrollTo(0, 0);
  }, [round, game.placing, game.revealed]);

  async function send(v) {
    setBusy(true);
    setError(null);
    try {
      await api.answer(game.code, { player: me, round, value: v });
      setEdit(false);
    } catch (e) {
      // 409: de spelleider heeft net beslist; het nieuwe scherm komt vanzelf.
      if (e.status !== 409) setError(e.message);
    }
    setBusy(false);
  }

  async function place() {
    setBusy(true);
    setError(null);
    try {
      const y = await lookup(song);
      if (Number.isFinite(y)) await act(game.code, (g) => placeFromPhone(g, micRound(game), slot, y));
      else setError('Van dit nummer is geen jaartal gevonden. Vraag de spelleider om een andere kaart.');
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  }

  let title;
  if (game.winner !== null) title = `${game.players[game.winner].name} wint!`;
  else if (game.revealed) title = game.solver === null ? (game.misplaced ? 'Helaas, verkeerd gelegd' : 'Niemand had het goed') : game.solver === me ? 'De kaart is voor jullie!' : `De kaart is voor ${game.players[game.solver].name}`;
  else if (!game.mic) title = 'Herken je het nummer? Vang de microfoon!';
  else if (game.placing) title = mine ? 'Goed! Leg de kaart in jullie tijdlijn' : `${name} mag de kaart leggen`;
  else title = mine ? (game.tries.length ? 'Nu mogen jullie het proberen' : 'Jullie hebben de microfoon!') : game.tries.length ? `${name} mag het nu proberen` : `${name} heeft de microfoon`;
  const votes = micVotes(game, sent);

  return (
    <main className="play bingo phone">
      {party && game.winner !== null && <Celebration name={game.players[game.winner].name} detail={`Kaarten op de tijdlijn: ${scoreOf(game, game.players[game.winner])}`} onClose={endParty} />}
      <header>
        <button type="button" className="link" onClick={onBack}>
          ‹ Menu
        </button>
        <div>
          <strong>
            {player.name} <InfoButton mode="mic" />
          </strong>
          <CodeButton code={game.code} status={status} />
        </div>
        <button type="button" className="link" onClick={onSwitch}>
          Wissel
        </button>
      </header>
      <div className="center">
        <h1 className="turn" aria-live="polite">
          {title}
        </h1>
        {status === 'offline' && <div className="notice">Even geen verbinding. We proberen het vanzelf opnieuw.</div>}
        {error && <div className="notice bad">{error}</div>}
        {color && (
          <div className="task" style={{ background: color.css }}>
            <span>{color.name}</span>
            <strong>{color.task}</strong>
            {color.hint && <small>{color.hint}</small>}
          </div>
        )}
        {open && mine && question && (!value || edit) && (
          <AnswerForm key={round} catKey={question.key} cat={question.cat} initial={value || ''} button={busy ? 'Bezig…' : 'Verstuur'} label="Jullie antwoord" onSend={send} busy={busy} />
        )}
        {open && mine && question && value && !edit && (
          <p className="my-answer">
            Jullie antwoord: <strong>{showAnswer(question.key, value)}</strong>
            <button type="button" className="link" onClick={() => setEdit(true)}>
              Wijzig
            </button>
          </p>
        )}
        {open && mine && question && value && !edit && <p className="beat-hint">De spelleider kijkt het na.</p>}
        {open && mine && !question && <p className="beat-hint">De andere teams stemmen of het goed was: {votes.yes.length} goed, {votes.no.length} fout.</p>}
        {open && !mine && !question && (
          <section className="mic-vote" aria-label="Stemmen">
            <h2>Was het goed?</h2>
            <div className="pair">
              <button type="button" className="no" aria-pressed={value === 'no'} disabled={busy} onClick={() => send('no')}>
                Fout
              </button>
              <button type="button" className="yes" aria-pressed={value === 'yes'} disabled={busy} onClick={() => send('yes')}>
                Goed
              </button>
            </div>
            <p className="beat-hint">{value ? `Jullie stem: ${value === 'yes' ? 'goed' : 'fout'}. Wijzigen kan tot de spelleider beslist.` : 'Luister eerst en stem dan.'}</p>
          </section>
        )}
        {song && <Solution song={song} year={year} hideYear={!game.revealed} />}
        {placing ? <PlaceCard cards={player.timeline} slot={slot} onPlace={setSlot} /> : children}
      </div>
      {placing && (
        <footer>
          <button type="button" className="primary" disabled={slot === null || busy || !song} onClick={place}>
            {busy ? 'Bezig…' : slot === null ? 'Leg eerst je kaartje neer' : 'Klaar, de kaart ligt'}
          </button>
        </footer>
      )}
    </main>
  );
}

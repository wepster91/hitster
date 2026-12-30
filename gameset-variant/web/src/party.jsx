// Schermen van Alles uit de kast: instellen, speelbord op een centraal scherm en de telefoon van een team.
import { useEffect, useRef, useState } from 'react';
import { act } from './beat.jsx';
import { Countdown, useTimeUp } from './bingo.jsx';
import { clearPen, penPoint, startPen, stopPen, useDrawing } from './drawing.js';
import { Celebration } from './fireworks.jsx';
import { MODES } from './game.js';
import { BOARD, CATS, CAT_KEYS, MAX_TEAMS, PARTY_SECONDS, againParty, cardOf, chooseFinal, enoughTeams, isSecret, judge, moveTo, otherCard, roll, skipParty, startParty, startTask, teamsOf } from './party.js';
import { InfoButton } from './rules.jsx';
import { isFree } from './seats.js';
import { CodeButton, Qr, Share, useJoinLink } from './shared.jsx';

const TEAM = ['#ff5fa2', '#3ea6ff', '#ffb02e', '#7be06a'];
const LETTERS = 'ABCDEFGHIJKLMNOP';
const DOTS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const nodeName = (n) => (BOARD[n].kind === 'dice' ? 'Nog een keer gooien' : `${CATS[BOARD[n].cat].name}${BOARD[n].kind === 'main' ? ' (hoofdvakje)' : ''}`);
const answerOf = (cat, card) => (Array.isArray(card) ? (cat === 'quiz' ? card[1] : card[0]) : card);

export function PartySetup({ saved, onBack, onStart }) {
  const [here, setHere] = useState(saved?.here || 'board');
  const [quick, setQuick] = useState(saved?.quick !== false);
  const [busy, setBusy] = useState(false);
  const option = (on, pick, title, text) => (
    <label className={`option ${on ? 'on' : ''}`}>
      <input type="radio" checked={on} onChange={pick} />
      <span>
        <strong>{title}</strong>
        <small>{text}</small>
      </span>
    </label>
  );
  return (
    <main className="setup">
      <button type="button" className="link" onClick={onBack}>
        ‹ Menu
      </button>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          await onStart({ here, quick });
          setBusy(false);
        }}
      >
        <h1>
          {MODES.party.name} <InfoButton mode="party" />
        </h1>
        <p className="muted beat-music">Voor 2 tot {MAX_TEAMS} teams van minstens 2 spelers. Elk team speelt met één telefoon.</p>
        <fieldset>
          <legend>Wat is dit toestel?</legend>
          {option(here === 'board', () => setHere('board'), 'Het speelbord', 'Voor een tv, laptop of tablet die iedereen ziet. Teams scannen de QR-code.')}
          {option(here === 'team', () => setHere('team'), 'De telefoon van een team', 'Het speelbord open je daarna op een ander toestel met de spelcode.')}
        </fieldset>
        <fieldset>
          <legend>Hoe lang wil je spelen?</legend>
          {option(quick, () => setQuick(true), 'Kort', 'Elke goede opdracht levert de kleur van het vakje op.')}
          {option(!quick, () => setQuick(false), 'Lang', 'Een kleur verdien je alleen op een hoofdvakje. Reken op een hele avond.')}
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

// ---------- speelbord ----------
const pentagon = (x, y, r) => Array.from({ length: 5 }, (_, i) => [x + r * Math.sin((i * 72 * Math.PI) / 180), y - r * Math.cos((i * 72 * Math.PI) / 180)].map((n) => n.toFixed(1)).join(',')).join(' ');

function BoardMap({ game, onNode, motion }) {
  const { walking, rolling } = motion;
  const teams = teamsOf(game);
  const options = game.phase === 'move' && game.winner === null && !rolling ? game.options : [];
  return (
    <svg className="pboard" viewBox="0 0 1000 1000" role="img" aria-label={`Speelbord. ${teams.map((i) => `${game.players[i].name}: ${game.players[i].pos ? nodeName(game.players[i].pos) : 'midden'}`).join('. ')}`}>
      <g stroke="#4b4664" strokeWidth="10" strokeLinecap="round">
        {BOARD.flatMap((n, i) => n.next.filter((k) => k > i).map((k) => <line key={`${i}-${k}`} x1={n.x} y1={n.y} x2={BOARD[k].x} y2={BOARD[k].y} strokeDasharray={i ? undefined : '2 18'} />))}
      </g>
      {BOARD.map((n, i) => {
        const pick = options.indexOf(i);
        const css = n.cat ? CATS[n.cat].css : '#f4f1ff';
        return (
          <g key={i} className={pick >= 0 ? 'pick' : options.length ? 'dim' : ''} onClick={pick >= 0 && onNode ? () => onNode(i) : undefined}>
            {n.kind === 'main' ? <polygon points={pentagon(n.x, n.y, 66)} fill={css} stroke="#fff" strokeWidth="7" strokeLinejoin="round" /> : <circle cx={n.x} cy={n.y} r={n.kind === 'mid' ? 62 : 37} fill={n.kind === 'mid' ? '#1d1830' : css} stroke={n.kind === 'mid' ? '#fff' : '#14101f'} strokeWidth="5" />}
            {n.kind === 'dice' ? (
              DOTS[5].map((d) => <circle key={d} cx={n.x - 13 + (d % 3) * 13} cy={n.y - 13 + Math.floor(d / 3) * 13} r="4.6" fill="#14101f" />)
            ) : (
              <text x={n.x} y={n.y} dy=".36em" textAnchor="middle" fontSize={n.kind === 'main' ? 60 : n.kind === 'mid' ? 52 : 36} fontWeight="800" fill={n.kind === 'mid' ? '#fff' : '#14101f'}>
                {n.kind === 'mid' ? '★' : CATS[n.cat].icon}
              </text>
            )}
            {pick >= 0 && (
              <>
                <circle className="ring" cx={n.x} cy={n.y} r={n.kind === 'main' ? 78 : 48} fill="none" stroke="#fff" strokeWidth="9" />
                <circle cx={n.x + (n.kind === 'main' ? 54 : 34)} cy={n.y - (n.kind === 'main' ? 54 : 34)} r="22" fill="#fff" />
                <text x={n.x + (n.kind === 'main' ? 54 : 34)} y={n.y - (n.kind === 'main' ? 54 : 34)} dy=".36em" textAnchor="middle" fontSize="28" fontWeight="800" fill="#14101f">
                  {LETTERS[pick]}
                </text>
              </>
            )}
          </g>
        );
      })}
      {teams.map((i) => {
        const goes = walking?.team === i;
        const pos = goes ? walking.node : game.players[i].pos;
        const n = BOARD[pos];
        const spot = pos ? [0, 0] : [[-38, -38], [38, -38], [-38, 38], [38, 38]][i];
        return (
          <g key={i} className={`pawn ${goes ? 'goes' : ''} ${game.winner === null && game.turn === i ? 'on' : ''}`} style={{ transform: `translate(${n.x + spot[0]}px, ${n.y + spot[1]}px)` }}>
            <g key={goes ? walking.i : 'rust'} className={goes && walking.i && walking.i < game.walk.path.length ? 'hop' : ''}>
              <circle r="31" fill={TEAM[i]} stroke="#fff" strokeWidth="7" />
              <text dy=".36em" textAnchor="middle" fontSize="32" fontWeight="800" fill="#14101f">
                {game.players[i].name[0].toUpperCase()}
              </text>
            </g>
          </g>
        );
      })}
    </svg>
  );
}

// Per getal de stand van de kubus waarbij dat vlak voor ligt.
const TURNED = { 1: [0, 0], 2: [0, -90], 3: [-90, 0], 4: [90, 0], 5: [0, 90], 6: [0, 180] };
const VIEW = 'hitster.speel.party.bord';
const savedView = () => {
  try {
    return localStorage.getItem(VIEW) !== '2d';
  } catch {
    return true;
  }
};

/** Speelbord op het centrale scherm: 3D als het toestel dat kan, anders of op verzoek het platte bord. */
function Stage({ game, motion, onNode }) {
  const [flat, setFlat] = useState(() => !savedView());
  const [failed, setFailed] = useState(false);
  const [board, setBoard] = useState(null);
  const box = useRef(null);
  const pick = useRef(onNode);
  pick.current = onNode;
  const is3d = !flat && !failed;
  useEffect(() => {
    if (!is3d) return undefined;
    let made = null;
    let gone = false;
    (async () => {
      try {
        const [{ createBoard3D }] = await Promise.all([import('./board3d.js'), document.fonts?.load('700 40px Montserrat').catch(() => {})]);
        if (gone) return;
        made = createBoard3D(box.current, { onNode: (n) => pick.current?.(n), onLost: () => setFailed(true) });
        setBoard(made);
      } catch {
        if (!gone) setFailed(true); // geen 3D op dit toestel
      }
    })();
    return () => {
      gone = true;
      setBoard(null);
      made?.destroy();
    };
  }, [is3d]);
  const { walking, rolling, die } = motion;
  const live = game.winner === null;
  const teams = teamsOf(game);
  useEffect(() => {
    board?.update({
      teams: teams.map((i) => ({ i, name: game.players[i].name, color: TEAM[i], node: walking?.team === i ? walking.node : game.players[i].pos, walking: walking?.team === i, on: live && game.phase !== 'lobby' && game.turn === i })),
      options: live && game.phase === 'move' && !rolling ? game.options : [],
      die: live ? die : null,
      rolling,
      canPick: !!onNode,
    });
  });
  function choose(next) {
    setFlat(next);
    setFailed(false);
    try {
      localStorage.setItem(VIEW, next ? '2d' : '3d');
    } catch {
      /* alleen voor dit bezoek */
    }
  }
  return (
    <div className={`pstage ${is3d ? 'deep' : ''}`}>
      {is3d ? (
        <div ref={box} className="pspace" role="img" aria-label={`Speelbord in 3D. ${teams.map((i) => `${game.players[i].name}: ${game.players[i].pos ? nodeName(game.players[i].pos) : 'midden'}`).join('. ')}`}>
          {!board && <p>Speelbord laden…</p>}
        </div>
      ) : (
        <>
          {rolling && (
            <div className="pthrow">
              <Die n={die} rolling />
            </div>
          )}
          <BoardMap game={game} motion={motion} onNode={onNode} />
        </>
      )}
      <div className="pcam">
        {is3d && (
          <>
            <button type="button" aria-label="Draai naar links" onClick={() => board?.turn(-36)}>
              ⟲
            </button>
            <button type="button" aria-label="Draai naar rechts" onClick={() => board?.turn(36)}>
              ⟳
            </button>
            <button type="button" onClick={() => board?.above()}>
              Boven
            </button>
            <button type="button" onClick={() => board?.reset()}>
              Schuin
            </button>
          </>
        )}
        <button type="button" onClick={() => choose(is3d)}>
          {is3d ? '2D' : '3D'}
        </button>
        {failed && <span>3D lukt niet op dit toestel.</span>}
      </div>
    </div>
  );
}

function Die({ n, rolling }) {
  const [x, y] = TURNED[n || 5];
  return (
    <span className={`pdie ${rolling ? 'rolling' : ''}`} role="img" aria-label={rolling ? 'De dobbelsteen rolt' : n ? `${n} gegooid` : 'Dobbelsteen'}>
      <span className="cube" style={{ '--x': `${x}deg`, '--y': `${y}deg` }}>
        {[1, 2, 3, 4, 5, 6].map((f) => (
          <span key={f} className={`pface f${f}`}>
            {Array.from({ length: 9 }, (_, i) => (
              <i key={i} className={DOTS[f].includes(i) ? 'dot' : ''} />
            ))}
          </span>
        ))}
      </span>
    </span>
  );
}

// ---------- animaties ----------
const ROLL_MS = 1500;
const STEP_MS = 380;
const still = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Telt bij een nieuwe key van 0 tot count; daarna, en bij het openen van het scherm, null. */
function useSteps(key, count, ms) {
  const [done, setDone] = useState(key);
  const [at, setAt] = useState({ key, i: 0 });
  const active = key !== null && key !== done && !still();
  useEffect(() => {
    if (!active) return undefined;
    let i = 0;
    const id = setInterval(() => {
      i++;
      if (i >= count) {
        clearInterval(id);
        setDone(key);
      } else setAt({ key, i });
    }, ms);
    return () => clearInterval(id);
  }, [key, active]);
  return active ? (at.key === key ? at.i : 0) : null;
}

/** Wat er nu beweegt. Elk scherm speelt dit zelf af; de spelstand is dan al verder. */
function useMotion(game) {
  const { walk, last } = game;
  const die = last?.stuck ? last.die : game.phase === 'move' ? game.die : null;
  const rolling = useSteps(die ? `${game.id}:${game.step}` : null, 1, ROLL_MS) !== null;
  // Eén tel extra op het eindvakje, voordat de opdracht verschijnt.
  const i = useSteps(walk ? `${game.id}:${walk.key}` : null, walk ? walk.path.length + 1 : 0, STEP_MS);
  const walking = i === null ? null : { team: walk.team, node: walk.path[Math.min(i, walk.path.length - 1)], i };
  const team = game.players[rolling && last?.stuck ? last.team : walking ? walking.team : game.turn].name;
  return { rolling, die, walking, moving: rolling || !!walking, text: rolling ? `${team} gooit…` : walking ? `${team} loopt…` : null };
}

const Teams = ({ game }) => (
  <ul className="pteams">
    {teamsOf(game).map((i) => {
      const p = game.players[i];
      return (
        <li key={i} className={game.winner === i ? 'got' : game.winner === null && game.phase !== 'lobby' && game.turn === i ? 'on' : ''}>
          <span className="who">
            <i style={{ background: TEAM[i] }} />
            {p.name}
          </span>
          <span className="discs" role="img" aria-label={p.discs.length ? `Behaald: ${p.discs.map((c) => CATS[c].name).join(', ')}` : 'Nog geen kleuren'}>
            {CAT_KEYS.map((c) => (
              <i key={c} className={p.discs.includes(c) ? 'has' : ''} style={{ '--c': CATS[c].css }}>
                {CATS[c].icon}
              </i>
            ))}
          </span>
        </li>
      );
    })}
  </ul>
);

const TaskHead = ({ task, children }) => (
  <div className="task" style={{ background: CATS[task.cat].css }}>
    <span>
      {CATS[task.cat].name}
      {task.final ? ' · eindopdracht' : ''}
    </span>
    <strong>{children ?? CATS[task.cat].task}</strong>
    <small>{CATS[task.cat].tip}</small>
  </div>
);

/** De kaart zelf. answer = ook het antwoord van een weetvraag tonen. */
function CardFace({ task, answer }) {
  const card = cardOf(task);
  return (
    <div className="pcard">
      {task.cat === 'quiz' ? (
        <>
          <strong>{card[0]}</strong>
          {card.length > 2 && (
            <ol className="abc">
              {card.slice(2).map((c, i) => (
                <li key={c}>
                  <b>{LETTERS[i]}</b> {c}
                </li>
              ))}
            </ol>
          )}
          {answer && <p className="answer-line">Antwoord: {card[1]}</p>}
        </>
      ) : task.cat === 'ban' ? (
        <>
          <strong>{card[0]}</strong>
          <ul>
            {card[1].map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </>
      ) : (
        <strong>{card}</strong>
      )}
    </div>
  );
}

/** Geheime kaart: alleen te lezen zolang de uitvoerder hem ingedrukt houdt. */
function HoldCard({ task, onSeen }) {
  const [open, setOpen] = useState(false);
  const show = () => {
    setOpen(true);
    onSeen();
  };
  const hide = () => setOpen(false);
  useEffect(() => {
    // Ook dicht als de app naar de achtergrond gaat terwijl er nog een vinger op ligt.
    window.addEventListener('blur', hide);
    document.addEventListener('visibilitychange', hide);
    return () => {
      window.removeEventListener('blur', hide);
      document.removeEventListener('visibilitychange', hide);
    };
  }, []);
  return (
    <div
      className={`phold ${open ? 'open' : ''}`}
      role="button"
      tabIndex={0}
      aria-pressed={open}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        show();
      }}
      onPointerUp={hide}
      onPointerCancel={hide}
      onLostPointerCapture={hide}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key !== ' ' && e.key !== 'Enter') return;
        e.preventDefault();
        show();
      }}
      onKeyUp={hide}
      onBlur={hide}
    >
      {open ? (
        <CardFace task={task} />
      ) : (
        <>
          <strong>Houd ingedrukt om de kaart te zien</strong>
          <small>Alleen voor de uitvoerder. Laat los en hij is weer dicht.</small>
        </>
      )}
    </div>
  );
}

function lastText(g) {
  const { last } = g;
  if (!last) return null;
  const who = g.players[last.team].name;
  if (last.skipped) return `${who} is overgeslagen.`;
  if (last.stuck) return `${who} gooide ${last.die}, maar kan nergens heen.`;
  if (last.again) return `${who} mag nog een keer gooien.`;
  const what = last.cat === 'same' ? '' : ` Het was: ${answerOf(last.cat, cardOf(last)).replace(/\.$/, '')}.`;
  return `${last.ok ? 'Goed!' : 'Helaas, fout.'}${what}${last.all ? ` ${who} heeft alle kleuren!` : last.disc ? ` ${who} verdient de kleur van ${CATS[last.cat].name}.` : ''}`;
}

// ---------- tekenen ----------
const Lines = ({ strokes }) => strokes.map((s, i) => s && (s.length === 2 ? <circle key={i} cx={s[0]} cy={s[1]} r="6" fill="#14101f" /> : <polyline key={i} points={s.join(' ')} />));

export const DrawView = ({ round }) => (
  <svg className="pdraw" viewBox="0 0 1000 1000" role="img" aria-label="Tekening">
    <Lines strokes={useDrawing(round)} />
  </svg>
);

function DrawPad({ code, player, round, locked }) {
  const strokes = useDrawing(round);
  const box = useRef(null);
  const down = useRef(null);
  useEffect(() => {
    startPen(code, player, round);
    return stopPen;
  }, [round]);
  function point(e, first) {
    const r = box.current.getBoundingClientRect();
    penPoint(((e.clientX - r.left) / r.width) * 1000, ((e.clientY - r.top) / r.height) * 1000, first);
  }
  return (
    <div className="ppad">
      <svg
        ref={box}
        className="pdraw"
        viewBox="0 0 1000 1000"
        role="img"
        aria-label="Tekenvlak"
        onPointerDown={(e) => {
          if (locked || down.current !== null) return;
          down.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          point(e, true);
        }}
        onPointerMove={(e) => {
          if (locked || down.current !== e.pointerId) return;
          for (const p of e.nativeEvent.getCoalescedEvents?.().slice(-6) || []) point(p, false);
          if (!e.nativeEvent.getCoalescedEvents?.().length) point(e, false);
        }}
        onPointerUp={() => (down.current = null)}
        onPointerCancel={() => (down.current = null)}
      >
        <Lines strokes={strokes} />
      </svg>
      <button type="button" className="secondary" disabled={locked || !strokes.length} onClick={clearPen}>
        Wissen
      </button>
    </div>
  );
}

/** Zet doorvoeren, alleen als het spel nog op hetzelfde punt is. */
function useMoves(game) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  useEffect(() => setError(null), [game.step]);
  async function change(fn) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await act(game.code, (g) => (g.mode === 'party' && g.id === game.id && g.step === game.step ? fn(g) : g));
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  }
  return { busy, error, change };
}

const Judge = ({ busy, change }) => (
  <div className="pair pjudge">
    <button type="button" className="no" disabled={busy} onClick={() => change((g) => judge(g, false))}>
      Fout
    </button>
    <button type="button" className="yes" disabled={busy} onClick={() => change((g) => judge(g, true))}>
      Goed
    </button>
  </div>
);
const FinalPick = ({ busy, change }) => (
  <div className="pfinal">
    {CAT_KEYS.map((c) => (
      <button key={c} type="button" style={{ background: CATS[c].css }} disabled={busy} onClick={() => change((g) => chooseFinal(g, c))}>
        <b>{CATS[c].icon}</b> {CATS[c].name}
      </button>
    ))}
  </div>
);

// ---------- telefoon van een team ----------
export function PartyPhone({ game, player: me, status, startedAt, party, endParty, invite, onBack, onSwitch }) {
  const { busy, error, change } = useMoves(game);
  const [sharing, setSharing] = useState(!!invite);
  const [seen, setSeen] = useState(null); // opdracht waarvan de kaart op deze telefoon is bekeken
  const player = game.players[me];
  const live = game.winner === null;
  const mine = live && game.turn === me;
  const motion = useMotion(game);
  const { moving } = motion;
  const phase = moving ? 'motion' : game.phase; // eerst de beweging, dan pas de volgende stap
  const task = moving ? null : game.task;
  const who = game.players[game.turn].name;
  const running = live && phase === 'run';
  const timeUp = useTimeUp(running ? startedAt : null, PARTY_SECONDS);
  const secret = task && isSecret(task.cat);
  const enough = enoughTeams(game);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [phase, game.turn]);
  useEffect(() => {
    if (mine && phase === 'roll') navigator.vibrate?.(80);
    if (timeUp) navigator.vibrate?.([200, 100, 200]);
  }, [mine, phase, timeUp]);

  let title;
  if (moving) title = motion.text;
  else if (!live) title = `${game.players[game.winner].name} wint!`;
  else if (phase === 'lobby') title = enough ? 'Is iedereen er?' : 'Wachten op teams';
  else if (phase === 'roll') title = mine ? 'Jullie zijn aan de beurt' : `${who} is aan de beurt`;
  else if (phase === 'move') title = mine ? `${game.die} gegooid. Waar gaan jullie heen?` : `${who} gooide ${game.die}`;
  else if (phase === 'final') title = mine ? 'Jullie staan in het midden!' : `Kies de eindopdracht voor ${who}`;
  else if (timeUp) title = 'De tijd is om!';
  else title = mine ? (phase === 'ready' ? (secret ? 'Geef de telefoon aan de uitvoerder' : 'Wie doet deze opdracht?') : 'Daar gaan jullie!') : `${who} doet deze opdracht`;

  return (
    <main className={`play beat phone party ${mine ? 'leading' : ''}`}>
      {party && !live && <Celebration name={game.players[game.winner].name} detail="Alle kleuren en de eindopdracht!" onClose={endParty} />}
      {sharing && <Share code={game.code} players onClose={() => setSharing(false)} />}
      <header>
        <button type="button" className="link" onClick={onBack}>
          ‹ Menu
        </button>
        <div>
          <strong>
            {player.name} <InfoButton mode="party" />
          </strong>
          <CodeButton code={game.code} status={status} />
        </div>
        <button type="button" className="link" onClick={onSwitch}>
          Wissel
        </button>
      </header>
      <Teams game={game} />
      <div className="center">
        <h1 className="turn" aria-live="polite">
          {title}
          {live && ['roll', 'move', 'final'].includes(phase) && game.last && <small className="era-line">{lastText(game)}</small>}
        </h1>
        {status === 'offline' && <div className="notice">Even geen verbinding. We proberen het vanzelf opnieuw.</div>}
        {error && <div className="notice bad">{error}</div>}
        {live && phase === 'lobby' && <p className="beat-hint">Open het speelbord op een tv, laptop of tablet: ga daar naar deze site, vul code {game.code} in en kies Scorebord.</p>}

        {motion.rolling && (
          <div className="pthrow">
            <Die n={motion.die} rolling />
          </div>
        )}
        {live && phase === 'roll' && (mine ? (
          <button type="button" className="proll" disabled={busy} onClick={() => change((g) => roll(g))}>
            <Die />
            Gooi de dobbelsteen
          </button>
        ) : <p className="beat-hint">Kijk mee op het speelbord.</p>)}

        {live && phase === 'move' && mine && (
          <div className="pmoves">
            {game.options.map((n, k) => (
              <button key={n} type="button" disabled={busy} style={{ '--c': BOARD[n].cat ? CATS[BOARD[n].cat].css : '#f4f1ff' }} onClick={() => change((g) => moveTo(g, n))}>
                <b>{LETTERS[k]}</b>
                <span>{nodeName(n)}</span>
                {BOARD[n].cat && (game.quick || BOARD[n].kind === 'main') && !player.discs.includes(BOARD[n].cat) && <small>nieuwe kleur</small>}
              </button>
            ))}
          </div>
        )}
        {live && ['roll', 'move', 'motion'].includes(phase) && <BoardMap game={game} motion={motion} onNode={mine && !busy && !moving ? (n) => change((g) => moveTo(g, n)) : null} />}

        {running && <Countdown startedAt={startedAt} seconds={PARTY_SECONDS} />}
        {live && task && <TaskHead task={task} />}

        {live && task && mine && secret && <HoldCard key={task.key} task={task} onSeen={() => setSeen(task.key)} />}
        {live && phase === 'ready' && mine && !secret && <p className="beat-hint">{task.cat === 'quiz' ? 'De vraag verschijnt zodra de tijd start.' : 'Het onderwerp verschijnt zodra de tijd start. Spreek niets af!'}</p>}
        {running && mine && !secret && <CardFace task={task} />}
        {running && mine && task.cat === 'draw' && <DrawPad code={game.code} player={me} round={task.key} locked={timeUp} />}

        {live && task && !mine && (task.cat === 'same' && phase === 'ready' ? <p className="beat-hint">Het onderwerp verschijnt zodra de tijd start.</p> : (
          <>
            <p className="beat-hint">{secret || task.cat === 'quiz' ? 'Alleen voor jullie, om te controleren:' : 'Het onderwerp:'}</p>
            <CardFace task={task} answer />
          </>
        ))}
        {running && !mine && task.cat === 'draw' && <DrawView round={task.key} />}
        {running && mine && <p className="beat-hint">De andere teams tikken op Goed of Fout.</p>}
        {live && phase === 'final' && (mine ? <p className="beat-hint">De andere teams kiezen nu jullie eindopdracht. Lukt die, dan hebben jullie gewonnen.</p> : <FinalPick {...{ busy, change }} />)}
        {live && !mine && ['roll', 'move', 'ready'].includes(phase) && (
          <button type="button" className="link beat-skip" disabled={busy} onClick={() => confirm(`Reageert ${who} niet? Dan is het volgende team aan de beurt.`) && change(skipParty)}>
            {who} reageert niet?
          </button>
        )}
      </div>
      {((live && phase === 'lobby') || (live && phase === 'ready' && mine) || (running && !mine) || !live) && (
        <footer>
          {live && phase === 'lobby' && (
            <>
              <button type="button" className="primary" disabled={busy || !enough} onClick={() => change((g) => startParty(g))}>
                {enough ? 'Beginnen' : 'Nog één team nodig'}
              </button>
              <button type="button" className="secondary" onClick={() => setSharing(true)}>
                + Team toevoegen
              </button>
            </>
          )}
          {live && phase === 'ready' && mine && (
            <>
              <button type="button" className="primary" disabled={busy || (secret && seen !== task.key)} onClick={() => change(startTask)}>
                Start {PARTY_SECONDS} seconden
              </button>
              <button type="button" className="secondary" disabled={busy} onClick={() => change(otherCard)}>
                Andere kaart
              </button>
            </>
          )}
          {running && !mine && <Judge {...{ busy, change }} />}
          {!live && (
            <button type="button" className="primary" disabled={busy} onClick={() => change(againParty)}>
              Nog een keer spelen
            </button>
          )}
        </footer>
      )}
    </main>
  );
}

// ---------- centraal scherm ----------
export function PartyBoard({ game, status, startedAt, party, endParty, onBack }) {
  const { busy, error, change } = useMoves(game);
  const { host, link } = useJoinLink(game.code);
  const live = game.winner === null;
  const motion = useMotion(game);
  const { moving } = motion;
  const phase = moving ? 'motion' : game.phase;
  const task = moving ? null : game.task;
  const team = game.players[game.turn];
  const running = live && phase === 'run';
  const timeUp = useTimeUp(running ? startedAt : null, PARTY_SECONDS);
  const free = game.players.length < MAX_TEAMS || game.players.some(isFree);
  const title = moving ? motion.text : !live ? `${game.players[game.winner].name} wint!` : phase === 'lobby' ? MODES.party.name : phase === 'final' ? `Eindopdracht voor ${team.name}` : `${team.name} is aan de beurt`;
  return (
    <main className="board party">
      {party && !live && <Celebration name={game.players[game.winner].name} detail="Alle kleuren en de eindopdracht!" onClose={endParty} />}
      <Stage game={game} motion={motion} onNode={busy || moving ? null : (n) => change((g) => moveTo(g, n))} />
      <aside>
        <header>
          <button type="button" className="link" onClick={onBack}>
            ‹ Menu
          </button>
          <CodeButton code={game.code} status={status} />
          <InfoButton mode="party" />
        </header>
        <h1 className="turn" aria-live="polite">
          {live && phase !== 'lobby' && !(motion.rolling && game.last?.stuck) && <i style={{ background: TEAM[game.turn] }} />}
          {title}
        </h1>
        {error && <div className="notice bad">{error}</div>}
        {live && phase === 'lobby' && (
          <div className="plobby">
            {free ? <Qr link={link} label="QR-code om mee te doen" /> : <p>Alle {MAX_TEAMS} teams zijn er.</p>}
            <p className="big-code">{game.code}</p>
            <p>Scan met de telefoon van je team, of open {host}/speel en vul de code in.</p>
          </div>
        )}
        {live && phase === 'lobby' && (
          <button type="button" className="primary" disabled={busy || !enoughTeams(game)} onClick={() => change((g) => startParty(g))}>
            {enoughTeams(game) ? 'Beginnen' : 'Wachten op minstens 2 teams'}
          </button>
        )}
        {(!live || ['roll', 'move', 'final'].includes(phase)) && game.last && <p className="plast">{lastText(game)}</p>}
        {live && phase === 'roll' && (
          <button type="button" className="proll" disabled={busy} onClick={() => change((g) => roll(g))}>
            <Die />
            Gooien
          </button>
        )}
        {live && phase === 'move' && (
          <div className="pthrown">
            <Die n={game.die} />
            <p>Kies een vakje: {game.options.map((_, k) => LETTERS[k]).join(', ')}</p>
          </div>
        )}
        {running && <Countdown startedAt={startedAt} seconds={PARTY_SECONDS} />}
        {live && task && <TaskHead task={task} />}
        {running && !isSecret(task.cat) && <CardFace task={task} />}
        {running && task.cat === 'draw' && <DrawView round={task.key} />}
        {live && phase === 'ready' && <p className="plast">{isSecret(task.cat) ? 'De uitvoerder bekijkt de kaart op de telefoon.' : 'Klaar? Start de tijd op de telefoon.'}</p>}
        {running && timeUp && <p className="plast">De tijd is om. Was het goed?</p>}
        {running && <Judge {...{ busy, change }} />}
        {live && phase === 'final' && (
          <>
            <p className="plast">De andere teams kiezen de opdracht.</p>
            <FinalPick {...{ busy, change }} />
          </>
        )}
        {!live && (
          <button type="button" className="primary" disabled={busy} onClick={() => change(againParty)}>
            Nog een keer spelen
          </button>
        )}
        <Teams game={game} />
      </aside>
    </main>
  );
}

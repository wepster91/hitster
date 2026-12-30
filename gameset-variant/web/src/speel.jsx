// Mobiele speelpagina: kies een editie, laat de QR-code scannen, toon daarna
// de oplossing. Te openen op /speel.
import { Component, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { api } from './api.js';
import { stopClip } from './clip.js';
import { parseSongsJson } from './gameset.js';
import { OWN, createBeat } from './beat.js';
import { BeatBoard, BeatPhone, BeatPlay, BeatSeat, BeatSetup, act } from './beat.jsx';
import { takesPart } from './seats.js';
import { ClipButton, CodeButton, Cue, Ended, HowToPlay, JoinForm, LeaveDialog, Share, usesClip, Solution, useCards, yearStyle, TopNotice } from './shared.jsx';
import { loadDeck, newDeck, saveDeck } from './deck.js';
import {
  againBingo,
  ERAS,
  MAX_PLAYERS,
  MAX_TEAMS,
  MIC_COLORS,
  MIN_ERA_CARDS,
  CARD_PRICE,
  MAX_TOKENS,
  MODES,
  openSlots,
  running,
  wasEnded,
  activePlayer,
  attempt,
  buyCard,
  canBet,
  catchMic,
  createGame,
  dealEras,
  dealStart,
  dropNext,
  finishBingo,
  finishTurn,
  flip,
  judgeTask,
  placeBet,
  placeMicCard,
  receiver,
  removeBet,
  reopen,
  scoreOf,
  skipCard,
  splitEras,
  throwMic,
  upgrade,
  usesTeams,
  usesTimeline,
  withNext,
} from './game.js';
import { LEVELS, SECONDS, answerText, answering, answersOf, artistTypeText, catsOf, reveal, roundOf, scoreRound, showAnswer, skipSpinner, spin, startClock } from './bingo.js';
import { AnswerForm, AnswerList, BingoCard, BingoLegend, BingoMarks, BingoTask, Countdown, DiscoBall, useTimeUp } from './bingo.jsx';
import { MIN_QUIZ, createQuiz, isQuiz, ownPhones } from './quiz.js';
import { createParty, newCards } from './party.js';
import { PartyBoard, PartyPhone, PartySetup } from './party.jsx';
import { BOX_COUNT, SOUND_COUNT, createSound, soundOrder } from './sound.js';
import { SoundBoard, SoundPhone, SoundSetup } from './sound.jsx';
import { createWho, idsOf, whoOrder } from './who.js';
import { WhoBoard, WhoPhone, WhoSetup } from './who.jsx';
import { createRisk } from './risk.js';
import { RiskBoard, RiskPhone, RiskSetup } from './risk.jsx';
import { TOP_SKU, createTop, topDeck } from './top.js';
import { TopBoard, TopPhone, TopSetup } from './top.jsx';
import { QuizBoard, QuizPhone } from './quiz.jsx';
import { micAnswer, micVotes } from './mic.js';
import { MicInbox, MicPhone, MicSeat } from './mic.jsx';
import { Editor } from './edit.jsx';
import { InfoButton } from './rules.jsx';
import { EditionIcon, EditionTile, editionName } from './editions.jsx';
import { readMeta, useSync, writeMeta } from './sync.js';
import { Celebration, useCelebration } from './fireworks.jsx';
import './speel.css';

const nameOf = editionName;

// ---------- opslag op dit toestel ----------
const VIEW = 'hitster.speel.view'; // welk scherm open stond
const GAME = 'hitster.speel.game'; // lopend spel
const SETUP = 'hitster.speel.setup'; // laatst gekozen spelers en speltype
const BEAT = 'hitster.speel.beat'; // idem voor Match my Beat
const TOP = 'hitster.speel.top2000';
const RISK = 'hitster.speel.risk';
const PARTY = 'hitster.speel.party';
const SOUND = 'hitster.speel.sound';
const WHO = 'hitster.speel.who';
const LAST = 'hitster.speel.last'; // spel waar deze telefoon later weer aan kan meedoen
const OPEN = 'hitster.speel.open'; // deze sessie al geopend? Dan na herladen verder waar je was
function load(k) {
  try {
    return JSON.parse(localStorage.getItem(k));
  } catch {
    return null;
  }
}
function save(k, v) {
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* opslag geblokkeerd: alleen voor nu */
  }
}

/** Waarschuwt als de draaiende server ouder is dan deze pagina. */
function OldServer() {
  const [old, setOld] = useState(false);
  useEffect(() => {
    api.config().then((c) => setOld(!c.end)).catch(() => {});
  }, []);
  if (!old) return null;
  return (
    <div className="notice">
      De app is bijgewerkt, maar draait nog op de oude versie. Sluit op je pc het venster van de app (Hitster-server) en start hem opnieuw. Tot die tijd werken
      nieuwe onderdelen nog niet.
    </div>
  );
}

/** Toont een melding in plaats van een leeg scherm als er iets misgaat. */
class Safety extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error, info) {
    window.reportProblem?.('schermfout', `${error?.stack || error} ${info?.componentStack || ''}`);
  }
  render() {
    if (!this.state.error) return this.props.children;
    const restart = (wipe) => {
      save(VIEW, null);
      if (wipe) save(GAME, null);
      window.location.reload();
    };
    return (
      <main className="picker">
        <h1>Er ging iets mis</h1>
        <p className="muted">{String(this.state.error.message || this.state.error)}</p>
        <button type="button" className="primary" onClick={() => restart(false)}>
          Terug naar het begin
        </button>
        <button type="button" className="link" onClick={() => confirm('Het lopende spel op dit toestel wissen?') && restart(true)}>
          Helpt dat niet? Lopend spel wissen
        </button>
      </main>
    );
  }
}

/** Karaoke draait als eigen app op een andere server. */
const KARAOKE_URL = 'https://deskequip.nl:8101';

/** Startscherm: eerst kiezen welk spel. */
function Home({ game, last, onResume, onEnd, onBack, onForget, onJoin, onPick }) {
  useEffect(stopClip, []);
  return (
    <main className="picker">
      <OldServer />
      {game && (
        <button type="button" className="resume" onClick={onResume}>
          <strong>Verder met je spel</strong>
          <span>
            {game.code && `Code ${game.code} · `}
            {nameOf(game.sku)} · {MODES[game.mode].name} · {game.players.map((p) => `${p.name} ${scoreOf(game, p)}`).join(', ')}
          </span>
        </button>
      )}
      {game && (
        <button type="button" className="link end-link" onClick={onEnd}>
          Spel beëindigen
        </button>
      )}
      {last && (
        <button type="button" className="resume" onClick={onBack}>
          <strong>{last.name === 'board' ? 'Terug naar het scorebord' : 'Weer meedoen op deze telefoon'}</strong>
          <span>Code {last.code}</span>
        </button>
      )}
      {last && (
        <button type="button" className="link end-link" onClick={onForget}>
          {last.lead ? 'Spel beëindigen' : 'Niet meer meedoen'}
        </button>
      )}
      <h1>Wat gaan jullie spelen?</h1>
      <ul className="games">
        <li>
          <button type="button" className="game-tile" style={{ background: 'linear-gradient(135deg, #ff8cc0, #ffc04d)' }} onClick={() => onPick('hitster')}>
            <EditionIcon sku="aaaa0063" />
            <span>
              <strong>Hitster</strong>
              <span className="text">Leg nummers op de juiste plek in de tijd. Ook met Bingo en Flying Mic.</span>
            </span>
          </button>
          <InfoButton mode="hitster" />
        </li>
        <li>
          <button type="button" className="game-tile" style={{ background: 'linear-gradient(135deg, #7fe0d4, #b79bff)' }} onClick={() => onPick('beat')}>
            <EditionIcon sku="aaaa0041" />
            <span>
              <strong>{MODES.beat.name}</strong>
              <span className="text">{MODES.beat.text}</span>
            </span>
          </button>
          <InfoButton mode="beat" />
        </li>
        <li>
          <button type="button" className="game-tile" style={{ background: 'linear-gradient(135deg, #ff9d8a, #ffd36b)' }} onClick={() => onPick('top')}>
            <svg viewBox="0 0 72 72" aria-hidden="true">
              <circle cx="36" cy="36" r="34" fill="#17121f" />
              <circle cx="36" cy="36" r="25" fill="none" stroke="#5a4f66" strokeWidth="1.5" />
              <circle cx="36" cy="36" r="17" fill="#ffd36b" />
              <text x="36" y="40.5" textAnchor="middle" fontSize="12" fontWeight="800" fill="#17121f">2000</text>
            </svg>
            <span>
              <strong>{MODES.top.name}</strong>
              <span className="text">{MODES.top.text}</span>
            </span>
          </button>
          <InfoButton mode="top" />
        </li>
        <li>
          <button type="button" className="game-tile" style={{ background: 'linear-gradient(135deg, #a8e06b, #4dd0c0)' }} onClick={() => onPick('risk')}>
            <svg viewBox="0 0 72 72" aria-hidden="true">
              <rect x="9" y="17" width="32" height="44" rx="6" fill="#fff" stroke="#17121f" strokeWidth="4" transform="rotate(-12 25 39)" />
              <rect x="30" y="12" width="32" height="44" rx="6" fill="#17121f" transform="rotate(10 46 34)" />
              <text x="46" y="42" textAnchor="middle" fontSize="24" fontWeight="800" fill="#ffd36b">?</text>
            </svg>
            <span>
              <strong>{MODES.risk.name}</strong>
              <span className="text">{MODES.risk.text}</span>
            </span>
          </button>
          <InfoButton mode="risk" />
        </li>
        <li>
          <button type="button" className="game-tile" style={{ background: 'linear-gradient(135deg, #c5a3ff, #ff9fcf)' }} onClick={() => onPick('party')}>
            <svg viewBox="0 0 72 72" aria-hidden="true">
              <rect x="8" y="8" width="56" height="56" rx="13" fill="#17121f" />
              {[[22, 22], [50, 22], [36, 36], [22, 50], [50, 50]].map(([x, y], k) => (
                <circle key={k} cx={x} cy={y} r="6.5" fill={['#ffd23f', '#35d6c8', '#ff8a5c', '#9be15d', '#b99bff'][k]} />
              ))}
            </svg>
            <span>
              <strong>{MODES.party.name}</strong>
              <span className="text">{MODES.party.text}</span>
            </span>
          </button>
          <InfoButton mode="party" />
        </li>
        <li>
          <button type="button" className="game-tile" style={{ background: 'linear-gradient(135deg, #ffb36b, #ffd96b)' }} onClick={() => onPick('who')}>
            <svg viewBox="0 0 72 72" aria-hidden="true">
              <circle cx="36" cy="38" r="25" fill="#17121f" />
              <rect x="17" y="10" width="38" height="24" rx="5" fill="#fff" stroke="#17121f" strokeWidth="4" />
              <text x="36" y="29.5" textAnchor="middle" fontSize="21" fontWeight="800" fill="#17121f">
                ?
              </text>
              <circle cx="27" cy="43" r="3.4" fill="#ffd96b" />
              <circle cx="45" cy="43" r="3.4" fill="#ffd96b" />
              <path d="M27 52q9 7 18 0" fill="none" stroke="#ffd96b" strokeWidth="3.6" strokeLinecap="round" />
            </svg>
            <span>
              <strong>{MODES.who.name}</strong>
              <span className="text">{MODES.who.text}</span>
            </span>
          </button>
          <InfoButton mode="who" />
        </li>
        <li>
          <button type="button" className="game-tile" style={{ background: 'linear-gradient(135deg, #8fd3ff, #a8f0c6)' }} onClick={() => onPick('sound')}>
            <svg viewBox="0 0 72 72" aria-hidden="true">
              <circle cx="36" cy="36" r="33" fill="#17121f" />
              {[[17, 12], [25, 26], [33, 40], [41, 20], [49, 32], [57, 10]].map(([x, h]) => (
                <rect key={x} x={x - 2.5} y={36 - h / 2} width="5" height={h} rx="2.5" fill="#8fe6d8" />
              ))}
            </svg>
            <span>
              <strong>{MODES.sound.name}</strong>
              <span className="text">{MODES.sound.text}</span>
            </span>
          </button>
          <InfoButton mode="sound" />
        </li>
        <li>
          <a className="game-tile" style={{ background: 'linear-gradient(135deg, #ffe14d, #ff8f8f)' }} href={KARAOKE_URL} target="_blank" rel="noopener">
            <EditionIcon sku="aaaa0082" />
            <span>
              <strong>Karaoke</strong>
              <span className="text">Zing mee en scoor punten. Telefoons zijn de microfoons.</span>
            </span>
          </a>
          <InfoButton mode="karaoke" />
        </li>
      </ul>
      <JoinForm onJoin={onJoin} />
    </main>
  );
}

function Picker({ kind, onPick, onBack }) {
  const [sets, setSets] = useState(null);
  const [error, setError] = useState(null);
  const load = () => {
    setError(null);
    api.gamesets().then(setSets).catch((e) => setError(e.message));
  };
  useEffect(load, []);
  const beat = kind === 'beat';
  return (
    <main className="picker">
      <button type="button" className="link" onClick={onBack}>
        ‹ Ander spel
      </button>
      <h1>{beat ? 'Kies de muziek' : 'Kies je editie'}</h1>
      {error && (
        <div className="notice">
          Edities laden mislukt ({error}). <button type="button" className="link" onClick={load}>Opnieuw proberen</button>
        </div>
      )}
      {!sets && !error && <p className="muted">Laden…</p>}
      {sets && !sets.length && <p className="muted">Geen edities gevonden in server/gamesets.</p>}
      <ul className="editions">
        {beat && (
          <li>
            <EditionTile sku={OWN} onClick={() => onPick(OWN)} />
          </li>
        )}
        {sets?.map((s) => (
          <li key={s.sku}>
            <EditionTile sku={s.sku} onClick={() => onPick(s.sku)} />
          </li>
        ))}
      </ul>
    </main>
  );
}

/** Kaart op de tijdlijn; op een tablet ook met artiest en titel. */
function YearCard({ card, isNew }) {
  return (
    <span className={`chip year-card ${isNew ? 'new' : ''}`} style={yearStyle(card.year)}>
      <b>{card.year}</b>
      <small>{card.artist}</small>
      <small>{card.name}</small>
    </span>
  );
}

function Setup({ sku, hasGame, onBack, onStart }) {
  const last = useMemo(() => load(SETUP) || {}, []);
  const [mode, setMode] = useState(MODES[last.mode] && last.mode !== 'beat' ? last.mode : 'timeline');
  const [people, setPeople] = useState(Array.isArray(last.names) && last.names.length ? last.names : ['', '']);
  const [teams, setTeams] = useState(Array.isArray(last.teams) && last.teams.length > 1 ? last.teams : ['', '']);
  const [goals, setGoals] = useState({ timeline: last.goal === undefined ? 10 : last.goal, guess: 10, near: 10, buzz: 10, mic: 8, generations: 10, ...last.goals, bingo: 1 });
  const [micType, setMicType] = useState(last.micType || 'virtual');
  const [level, setLevel] = useState(LEVELS[last.level] ? last.level : 'easy');
  const [lead, setLead] = useState(last.lead !== false);
  const isBingo = mode === 'bingo';
  const quiz = isQuiz(mode);
  const phones = quiz || (isBingo && lead);
  const isMic = mode === 'mic';
  const isEras = mode === 'generations';
  const isTeams = usesTeams(mode);
  const [min, max, who] = isTeams ? [2, MAX_TEAMS, 'Team'] : [MIN_QUIZ[mode] ?? 1, MAX_PLAYERS, 'Speler'];
  const [saved, setNames] = isTeams ? [teams, setTeams] : [people, setPeople];
  const names = saved.length < min ? Array.from({ length: min }, (_, i) => saved[i] ?? '') : saved;
  // Aantal kaarten per tijdperk in deze editie (alleen kaarten met een bekend jaartal).
  const [stock, setStock] = useState(null);
  const [chosen, setChosen] = useState(Array.isArray(last.eras) ? last.eras : []);
  useEffect(() => {
    if (!isEras || stock) return;
    api
      .gameset(sku)
      .then((g) => {
        const eras = splitEras(g.cards.map((c) => ({ n: c.card_number, year: g.years[c.spotify] })));
        setStock(Object.fromEntries(Object.entries(eras).map(([k, v]) => [k, v.length])));
      })
      .catch((e) => alert(`Editie laden mislukt: ${e.message}`));
  }, [isEras]);
  const usable = stock ? Object.keys(ERAS).filter((k) => stock[k] >= MIN_ERA_CARDS) : [];
  const eras = names.map((_, i) => (usable.includes(chosen[i]) ? chosen[i] : usable[i % usable.length]));

  const goal = goals[mode];
  const count = (n) => setNames((list) => Array.from({ length: n }, (_, i) => list[i] ?? ''));

  function start(e) {
    e.preventDefault();
    if (mode !== 'free' && !phones && hasGame && !confirm('Je hebt nog een lopend spel. Een nieuw spel starten?')) return;
    save(SETUP, { mode, names: people, teams, goals, micType, level, lead, eras: isEras ? eras : chosen });
    onStart({ mode, names, goal, micType, eras, level, lead: phones });
  }

  return (
    <main className="setup">
      <button type="button" className="link" onClick={onBack}>
        ‹ Edities
      </button>
      <form onSubmit={start}>
        <h1>{nameOf(sku)}</h1>
        {sku === TOP_SKU && <TopNotice />}
          <fieldset>
          <legend>Wat wil je spelen?</legend>
          {Object.entries(MODES).filter(([k]) => !['beat', 'top', 'risk', 'party', 'sound', 'who'].includes(k)).map(([k, m]) => (
            <div key={k} className="option-row">
            <label className={`option ${mode === k ? 'on' : ''}`}>
              <input type="radio" name="mode" checked={mode === k} onChange={() => setMode(k)} />
              <span>
                <strong>{m.name}</strong>
                <small>{m.text}</small>
              </span>
            </label>
            <InfoButton mode={k} />
            </div>
          ))}
        </fieldset>
        {mode !== 'free' && (
          <>
            {isMic && (
              <fieldset>
                <legend>Welke microfoon gebruik je?</legend>
                <div className="choices two">
                  <button type="button" aria-pressed={micType === 'virtual'} onClick={() => setMicType('virtual')}>
                    Virtueel
                  </button>
                  <button type="button" aria-pressed={micType === 'real'} onClick={() => setMicType('real')}>
                    Echte Flying Mic
                  </button>
                </div>
                <p className="muted small">
                  {micType === 'virtual' ? 'De app kiest willekeurig een team en een kleur.' : 'Jullie geven elke keer aan wie hem ving en welke kleur hij kreeg.'} Teams kunnen op hun eigen telefoon antwoorden: tik na de start bovenaan op de spelcode en laat ze scannen.
                </p>
              </fieldset>
            )}
            {quiz && <p className="muted small quiz-note">Iedereen speelt op zijn eigen telefoon, ook wie de muziek afspeelt. {mode === 'buzz' ? 'Elke ronde is iemand anders de quizmaster.' : 'Elke ronde speelt iemand anders de muziek.'}</p>}
            {isBingo && <HowToPlay lead={lead} onChange={setLead} leader="Wie aan de discobal draait" />}
            {isBingo && (
              <fieldset>
                <legend>Hoe moeilijk?</legend>
                <div className="choices two">
                  {Object.entries(LEVELS).map(([k, l]) => (
                    <button key={k} type="button" aria-pressed={level === k} onClick={() => setLevel(k)}>
                      {l.name}
                    </button>
                  ))}
                </div>
                <BingoLegend level={level} />
                <p className="muted small">{lead ? 'Iedereen vult zijn antwoord in op zijn eigen telefoon; de app kijkt het na.' : 'Iedereen vult zijn antwoord in op zijn eigen telefoon of op dit toestel; de app kijkt het na. Op papier kan ook.'} Wie als eerste een volle rij, kolom of diagonaal heeft, wint.</p>
              </fieldset>
            )}
            <fieldset>
              <legend>{isTeams ? 'Teams' : 'Spelers'}</legend>
              {phones && <p className="muted small">Namen mag je leeg laten: iedereen vult na het scannen zijn eigen naam in.</p>}
              {isEras && !stock && <p className="muted small">Kaarten per tijdperk tellen…</p>}
              {isEras && stock && (
                <ul className="eras">
                  {Object.entries(ERAS).map(([k, e]) => (
                    <li key={k}>
                      <i style={{ background: e.css }} />
                      <strong>{e.name}</strong> {e.text} · {stock[k]} kaarten{stock[k] < MIN_ERA_CARDS && ' (te weinig)'}
                    </li>
                  ))}
                </ul>
              )}
              <div className="stepper">
                <button type="button" aria-label={`${who} minder`} disabled={names.length <= min} onClick={() => count(names.length - 1)}>
                  −
                </button>
                <output>{names.length}</output>
                <button type="button" aria-label={`${who} erbij`} disabled={names.length >= max} onClick={() => count(names.length + 1)}>
                  +
                </button>
              </div>
              {names.map((n, i) => (
                <div key={i} className="entry">
                <input
                  type="text"
                  value={n}
                  maxLength={20}
                  placeholder={`${who} ${i + 1}`}
                  aria-label={`Naam van ${who.toLowerCase()} ${i + 1}`}
                  autoComplete="off"
                  onChange={(e) => setNames(names.map((x, j) => (j === i ? e.target.value : x)))}
                />
                {isEras && stock && (
                  <div className="era-pick" role="group" aria-label={`Tijdperk van team ${i + 1}`}>
                    {Object.entries(ERAS).map(([k, e]) => (
                      <button
                        key={k}
                        type="button"
                        aria-pressed={eras[i] === k}
                        disabled={!usable.includes(k)}
                        style={eras[i] === k ? { background: e.css, borderColor: e.css, color: '#000' } : undefined}
                        onClick={() => setChosen(eras.map((x, j) => (j === i ? k : x)))}
                      >
                        {e.short}
                      </button>
                    ))}
                  </div>
                )}
                </div>
              ))}
            </fieldset>
            {!isBingo && (
              <fieldset>
                <legend>{usesTimeline(mode) ? 'Wie wint? Eerste met een tijdlijn van' : 'Wie wint? Eerste met'}</legend>
                <div className="choices">
                  {(isMic ? [5, 8, 10, null] : [5, 10, 15, null]).map((g) => (
                    <button key={g ?? 'geen'} type="button" aria-pressed={goal === g} onClick={() => setGoals({ ...goals, [mode]: g })}>
                      {g ?? 'Geen limiet'}
                    </button>
                  ))}
                </div>
              </fieldset>
            )}
          </>
        )}
        <footer>
          <button type="submit" className="primary" disabled={isEras && !usable.length}>
            {isEras && stock && !usable.length ? 'Te weinig jaartallen bekend in deze editie' : 'Start'}
          </button>
        </footer>
      </form>
    </main>
  );
}

/** De plek in de tijdlijn het dichtst bij (x, y), of null als het kaartje er te ver vandaan is. */
function gapAt(x, y) {
  let best = null;
  let min = 90; // px
  for (const el of document.querySelectorAll('[data-slot]')) {
    const b = el.getBoundingClientRect();
    const dist = Math.hypot(x - (b.left + b.width / 2), y - (b.top + b.height / 2));
    if (dist < min) {
      min = dist;
      best = Number(el.dataset.slot);
    }
  }
  if (best !== null) return best;
  // Midden op een rij kaarten uit hetzelfde jaar is geen plek: dan de dichtstbijzijnde ernaast.
  const at = [...document.querySelectorAll('.place .timeline .year-card')].flatMap((el, i) => {
    const b = el.getBoundingClientRect();
    return x >= b.left - 8 && x <= b.right + 8 && y >= b.top - 8 && y <= b.bottom + 8 ? [i + (x - b.left) / b.width] : [];
  })[0];
  if (at === undefined) return null;
  const slots = [...document.querySelectorAll('[data-slot]')].map((el) => Number(el.dataset.slot));
  return slots.reduce((p, n) => (Math.abs(n - at) < Math.abs(p - at) ? n : p));
}

/**
 * Het onbekende kaartje dat je naar de tijdlijn sleept. Tijdens het slepen
 * zweeft het iets boven je vinger, zodat je de plek eronder blijft zien.
 */
function DragCard({ onHover, onDrop, ...rest }) {
  const [pos, setPos] = useState(null);
  const pointer = useRef(null);
  const frame = useRef(0);

  const update = () => {
    const { x, y } = pointer.current;
    setPos({ x, y });
    onHover(gapAt(x, y));
  };
  // Scroll mee als het kaartje bij de boven- of onderrand komt.
  const autoScroll = () => {
    if (!pointer.current) return;
    const bottom = document.querySelector('.play footer')?.getBoundingClientRect().top ?? window.innerHeight;
    const { y } = pointer.current;
    const step = y < 50 ? -8 : y > bottom - 40 ? 8 : 0;
    if (step) {
      window.scrollBy(0, step);
      update();
    }
    frame.current = requestAnimationFrame(autoScroll);
  };
  const stop = () => {
    cancelAnimationFrame(frame.current);
    pointer.current = null;
    setPos(null);
    onHover(null);
  };
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const at = (e) => ({ x: e.clientX, y: e.clientY - (e.pointerType === 'mouse' ? 0 : 34), x0: pointer.current?.x0 ?? e.clientX, y0: pointer.current?.y0 ?? e.clientY });
  return (
    <>
      <span
        {...rest}
        className={`chip drag ${pos ? 'lifted' : ''}`}
        onPointerDown={(e) => {
          if (e.button) return;
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          pointer.current = at(e);
          frame.current = requestAnimationFrame(autoScroll);
        }}
        onPointerMove={(e) => {
          if (!pointer.current) return;
          const p = at(e);
          // een tik is nog geen sleepbeweging
          if (!pos && Math.hypot(e.clientX - p.x0, e.clientY - p.y0) < 6) return;
          pointer.current = p;
          update();
        }}
        onPointerUp={(e) => {
          if (!pointer.current) return;
          const p = at(e);
          const dragged = !!pos;
          stop();
          if (dragged) onDrop(gapAt(p.x, p.y));
        }}
        onPointerCancel={stop}
      >
        ?
      </span>
      {pos && (
        <span className="chip ghost" style={{ left: pos.x, top: pos.y }} aria-hidden>
          ?
        </span>
      )}
    </>
  );
}

/** Tijdlijn waarin je het kaartje sleept (of een plek aantikt). */
function PlaceCard({ cards, slot, onPlace, children }) {
  const [hover, setHover] = useState(null);
  const drag = { onHover: setHover, onDrop: onPlace };
  const open = openSlots(cards);
  const gap = (i) =>
    slot !== i && !open.includes(i) ? null : slot === i ? (
      <span key={`g${i}`} data-slot={i} className="placed">
        <DragCard {...drag} aria-label={`Je kaartje, ${slotText(cards, i)}`} />
      </span>
    ) : (
      <button
        key={`g${i}`}
        type="button"
        data-slot={i}
        className={`gap ${hover === i ? 'over' : ''}`}
        aria-label={slotText(cards, i)}
        // pointerup naast click: browsers slikken de eerste click na een sleepbeweging soms in
        onPointerUp={(e) => !e.button && onPlace(i)}
        onClick={() => onPlace(i)}
      />
    );
  const target = hover ?? slot;
  return (
    <section className="place">
      <div className="tray">
        {slot === null && <DragCard {...drag} aria-label="Je kaartje" />}
        <h2 aria-live="polite">{target === null ? 'Sleep je kaartje naar de juiste plek' : `Jouw keuze: ${slotText(cards, target)}`}</h2>
      </div>
      <div className="timeline">
        {gap(0)}
        {cards.map((c, i) => [
          <YearCard key={c.n} card={c} />,
          gap(i + 1),
        ])}
      </div>
      {children}
    </section>
  );
}

/** Jaartallen op volgorde. */
function Timeline({ cards, highlight }) {
  return (
    <div className="timeline">
      {cards.map((c) => (
        <YearCard key={c.n} card={c} isNew={c.n === highlight} />
      ))}
    </div>
  );
}

function slotText(cards, slot) {
  if (slot === 0) return `vóór ${cards[0].year}`;
  if (slot === cards.length) return `na ${cards[cards.length - 1].year}`;
  return `tussen ${cards[slot - 1].year} en ${cards[slot].year}`;
}

const Tokens = ({ n }) => (
  <span className="tokens" role="img" aria-label={`${n} token${n === 1 ? '' : 's'}`}>
    {Array.from({ length: MAX_TOKENS }, (_, i) => (
      <i key={i} className={i < n ? 'full' : ''} />
    ))}
  </span>
);

/** Classic: de kaart ligt, nu mogen de anderen HITSTER roepen en een token inzetten. */
function BetCard({ game, setGame }) {
  const [who, setWho] = useState(null);
  const cards = game.players[game.turn].timeline;
  const free = canBet(game);
  const picking = who !== null && free.includes(who);
  const open = openSlots(cards);
  const spot = (i) => {
    const bet = game.bets.find((b) => b.slot === i);
    if (game.slot === i)
      return (
        <span key={`g${i}`} className="chip drag still" title={`Kaart van ${game.players[game.turn].name}`}>
          ?
        </span>
      );
    if (bet)
      return (
        <span key={`g${i}`} className="chip bet" title={`Token van ${game.players[bet.player].name}`}>
          {game.players[bet.player].name.slice(0, 3)}
        </span>
      );
    if (!open.includes(i)) return null;
    return (
      <button
        key={`g${i}`}
        type="button"
        className={`gap ${picking ? 'open' : ''}`}
        disabled={!picking}
        aria-label={slotText(cards, i)}
        onClick={() => {
          setGame((g) => placeBet(g, who, i));
          setWho(null);
        }}
      />
    );
  };
  return (
    <section className="place bets">
      <h2 aria-live="polite">{picking ? `Waar hoort de kaart volgens ${game.players[who].name}?` : 'Ligt hij verkeerd? Roep HITSTER!'}</h2>
      <div className="mic-teams">
        {game.players.map((p, i) => {
          if (i === game.turn) return null;
          const bet = game.bets.find((b) => b.player === i);
          return (
            <button key={i} type="button" disabled={!bet && !p.tokens} aria-pressed={who === i || !!bet} onClick={() => (bet ? setGame((g) => removeBet(g, i)) : setWho(who === i ? null : i))}>
              {p.name}
              <small>{bet ? `${slotText(cards, bet.slot)} (tik om terug te nemen)` : p.tokens ? `${p.tokens} token${p.tokens === 1 ? '' : 's'}` : 'geen tokens'}</small>
            </button>
          );
        })}
      </div>
      <div className="timeline">
        {spot(0)}
        {cards.map((c, i) => [<YearCard key={c.n} card={c} />, spot(i + 1)])}
      </div>
    </section>
  );
}

/** Uitslag nadat de kaart open is: wie krijgt hem, en wat koos iedereen? */
function Result({ game, to, card, adjust, onAdjust, onChoose, onNamed }) {
  const classic = game.mode === 'timeline';
  const owner = game.players[game.turn];
  const attempts =
    game.mode === 'mic' || classic ? game.players.map((_, player) => ({ player })) : [...game.tries, ...(game.solver === null ? [] : [{ player: game.solver, slot: game.slot }])];
  const failed = [...game.tries, ...(game.misplaced ? [game.misplaced] : [])];
  const right = (cards) => slotText(cards, cards.filter((c) => c.year <= card.year).length);
  // Het kaartje wordt pas bij het afronden toegevoegd; toon het alvast.
  const preview = to === null ? null : finishTurn(game, card, to, []).players[to].timeline;
  return (
    <section className="place" aria-live="polite">
      <h2 className={to === null ? 'bad' : 'good'}>
        {classic && to !== null && to !== game.turn ? `HITSTER! ${game.players[to].name} krijgt de kaart van ${owner.name}.` : to !== null ? `Goed! De kaart gaat naar ${game.players[to].name}.` : game.players.length === 1 ? 'Fout.' : 'Niemand krijgt de kaart.'}
      </h2>
      {preview && <Timeline cards={preview} highlight={card.n} />}
      {failed.length > 0 && (
        <ul className="tries">
          {failed.map((t) => {
            const p = game.players[t.player];
            if (t.slot === undefined)
              return (
                <li key={t.player}>
                  <strong>{p.name}</strong> had de opdracht fout.
                </li>
              );
            return (
              <li key={t.player}>
                <strong>{p.name}</strong> koos {slotText(p.timeline, t.slot)}, het hoort {right(p.timeline)}.
              </li>
            );
          })}
        </ul>
      )}
      {classic && game.bets.length > 0 && (
        <ul className="tries">
          {game.bets.map((b) => (
            <li key={b.player}>
              <strong>{game.players[b.player].name}</strong> riep HITSTER en koos {slotText(owner.timeline, b.slot)}: {game.solver === b.player ? 'goed!' : 'token kwijt.'}
            </li>
          ))}
        </ul>
      )}
      {classic && (
        <button type="button" className="named" aria-pressed={game.named} disabled={owner.tokens >= MAX_TOKENS} onClick={onNamed}>
          {owner.tokens >= MAX_TOKENS ? `${owner.name} heeft al ${MAX_TOKENS} tokens` : `${game.named ? '✓ ' : ''}${owner.name} noemde titel én artiest: +1 token`}
        </button>
      )}
      {adjust ? (
        <div className="adjust">
          <p>Wie krijgt de kaart?</p>
          {attempts.map(({ player }) => (
            <button key={player} type="button" aria-pressed={to === player} onClick={() => onChoose(player)}>
              {game.players[player].name}
            </button>
          ))}
          <button type="button" aria-pressed={to === null} onClick={() => onChoose('none')}>
            Niemand
          </button>
        </div>
      ) : (
        <button type="button" className="link" onClick={() => onAdjust(true)}>
          Uitslag aanpassen
        </button>
      )}
    </section>
  );
}

function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen?.().catch(() => {});
}

/** Uitleg van de toetsen; alleen zichtbaar op een laptop of pc (zie CSS). */
function Keys({ list }) {
  return (
    <p className="keys">
      {list.map(([key, text]) => (
        <span key={key}>
          <kbd>{key}</kbd> {text}
        </span>
      ))}
      <button type="button" className="link" onClick={toggleFullscreen}>
        <kbd>F</kbd> Volledig scherm
      </button>
    </p>
  );
}

/** Eigen tekening van een microfoon; de kleur van de voet is de kleur van de opdracht. */
function MicIcon({ color, flying }) {
  return (
    <svg className={`mic-icon ${flying ? 'flying' : ''}`} viewBox="0 0 120 150" aria-hidden>
      <ellipse className="mic-base" cx="60" cy="138" rx="40" ry="9" style={color && { fill: color }} />
      <g className="mic-body">
        <path d="M50 58h20l-5 66a5 5 0 0 1-10 0z" fill="#c9c9d6" />
        <rect x="45" y="50" width="30" height="11" rx="5" fill="#8d8da3" />
        <circle cx="60" cy="30" r="24" fill="#ececf3" />
        <path d="M38 22h44M36 32h48M41 42h38M50 8v44M60 6v48M70 8v44" stroke="#8d8da3" strokeWidth="2" fill="none" />
      </g>
    </svg>
  );
}

/** Flying Mic, stap 1: wie vangt hem, en welke kleur? */
function MicCatch({ game, flying, pick, onPick }) {
  if (game.micType === 'virtual')
    return (
      <section className="place mic-catch" aria-live="polite">
        <MicIcon flying={!!flying} />
        <h2>{flying ? 'De microfoon vliegt…' : 'Herken je het nummer? Gooi de microfoon!'}</h2>
      </section>
    );
  return (
    <section className="place mic-catch">
      <h2>Welk team heeft de microfoon gevangen?</h2>
      <div className="mic-teams">
        {game.players.map((p, i) => (
          <button key={i} type="button" aria-pressed={pick.team === i} onClick={() => onPick({ ...pick, team: i })}>
            {p.name}
          </button>
        ))}
      </div>
      <h2>Welke kleur kreeg hij?</h2>
      <div className="mic-colors">
        {Object.entries(MIC_COLORS).map(([k, c]) => (
          <button key={k} type="button" style={{ background: c.css }} aria-pressed={pick.color === k} onClick={() => onPick({ ...pick, color: k })}>
            {c.name}
          </button>
        ))}
      </div>
    </section>
  );
}

/** Flying Mic, stap 2: de opdracht. Het antwoord is alleen zichtbaar zolang je de knop vasthoudt. */
function MicTask({ game, song, sent }) {
  const [show, setShow] = useState(false);
  const color = MIC_COLORS[game.mic.color];
  const hide = () => setShow(false);
  const space = (e) => e.key === ' ' || e.key === 'Enter';
  return (
    <section className="place mic-task">
      <div className="task" style={{ background: color.css }}>
        <span>{color.name}</span>
        <strong>{color.task}</strong>
        {color.hint && <small>{color.hint}</small>}
      </div>
      <MicInbox game={game} song={song} answer={micAnswer(game, sent)} votes={micVotes(game, sent)} />
      <button
        type="button"
        className={`peek-answer ${show ? 'open' : ''}`}
        onPointerDown={() => setShow(true)}
        onPointerUp={hide}
        onPointerLeave={hide}
        onPointerCancel={hide}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => space(e) && setShow(true)}
        onKeyUp={hide}
        onBlur={hide}
      >
        {show ? (
          <>
            <strong>{song.name}</strong>
            <span>
              {song.artist}
              {game.mic.color === 'green' && artistTypeText(song) && ` (${artistTypeText(song).toLowerCase()})`}
            </span>
          </>
        ) : (
          <>
            <strong>Antwoord bekijken</strong>
            <span>Houd ingedrukt, alleen voor de spelleider</span>
          </>
        )}
      </button>
    </section>
  );
}

const EraTag = ({ era }) => (
  <em className="era-tag" style={{ background: ERAS[era].css }}>
    {ERAS[era].tag}
  </em>
);

const goalText = (game) => (!game.goal ? '' : game.mode === 'bingo' ? '1 volle lijn' : `tot ${game.goal}`);
const names = (game, list) => list.map((i) => game.players[i].name).join(', ').replace(/, ([^,]*)$/, ' en $1');

const winnerDetail = (game) => `${usesTimeline(game.mode) ? 'Kaarten op de tijdlijn' : game.mode === 'bingo' ? 'Bingo! Kruisjes op de kaart' : 'Geraden nummers'}: ${scoreOf(game, game.players[game.winner])}`;

/** Bingo: het scorebord speelt het fragment af, dus start van daaruit de klok voor iedereen. */
async function remoteClock(code) {
  try {
    let game = await api.getGame(code);
    for (let attempt = 0; attempt < 5; attempt++) {
      const state = startClock(game.state);
      if (state === game.state) return;
      try {
        await api.putGame(code, { rev: game.rev, state });
        return;
      } catch (e) {
        if (e.status !== 409) throw e;
        game = e.body;
      }
    }
  } catch {
    /* geen verbinding: de spelleider kan de klok zelf starten */
  }
}

/** Groot scorebord voor een tweede toestel: kijkt live mee, verandert niets. */
function Board({ initial, onBack }) {
  const [game, , status, sent, startedAt] = useSync(initial.state, { readOnly: true, rev: initial.rev });
  const [party, endParty] = useCelebration(game.winner);
  const { songs, years, lookup } = useCards(game.sku);
  const song = game.winner === null && game.dealt ? songs?.get(game.deck.order[game.deck.pos]) : null;
  const open = song && game.revealed;
  useEffect(() => {
    if (open) lookup(song);
  }, [open, song]);
  if (wasEnded(game)) return <Ended onBack={onBack} />;
  if (game.mode === 'who') return <WhoBoard {...{ game, startedAt, status, party, endParty, onBack }} />;
  if (game.mode === 'sound') return <SoundBoard {...{ game, sent, status, party, endParty, onBack }} />;
  if (game.mode === 'party') return <PartyBoard {...{ game, status, startedAt, party, endParty, onBack }} />;
  if (game.mode === 'risk') return <RiskBoard {...{ game, status, party, endParty, onBack }} />;
  if (game.mode === 'top') return <TopBoard {...{ game, sent, startedAt, years, status, party, endParty, onBack }} song={songs?.get(game.deck.order[game.deck.pos])} />;
  if (isQuiz(game.mode)) return <QuizBoard {...{ game, sent, startedAt, years, status, party, endParty, onBack }} song={songs?.get(game.deck.order[game.deck.pos])} />;
  if (game.mode === 'beat') return <BeatBoard {...{ game, sent, status, party, endParty, onBack }} song={songs?.get(game.deck.order[game.deck.pos])} />;
  const year = song ? years[song.spotifyId] : undefined;
  const withTimeline = usesTimeline(game.mode);
  const active = activePlayer(game);
  const bingo = game.mode === 'bingo';
  const waiting = game.mode === 'mic' && !game.mic;
  const answers = bingo && game.cat ? answersOf(game, sent) : {};
  const to = game.revealed && withTimeline ? receiver(game) : null;
  const color = game.mode === 'mic' && game.mic && !game.revealed && !game.placing ? MIC_COLORS[game.mic.color] : null;
  const name = game.players[active].name;
  return (
    <main className="board">
      {party && game.winner !== null && <Celebration name={game.players[game.winner].name} detail={winnerDetail(game)} onClose={endParty} />}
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
      <h1 className="turn">
        {game.winner !== null
          ? `${game.players[game.winner].name} wint!`
          : bingo
            ? game.revealed
              ? 'Wie had het goed?'
              : game.cat
                ? 'Wat denken jullie?'
                : `${name} draait aan de discobal`
          : game.revealed
            ? to !== null
              ? `De kaart gaat naar ${game.players[to].name}`
              : withTimeline
                ? 'Niemand krijgt de kaart'
                : `Heeft ${name} het geraden?`
            : game.betting
              ? 'Ligt hij verkeerd? Roep HITSTER!'
            : waiting
              ? 'Wie herkent dit nummer?'
              : `${name} is aan de beurt`}
      </h1>
      {game.duel && <p className="turn muted">Beslissingsronde: {names(game, game.duel)}</p>}
      <div className="board-body">
        {song && (
          <div className="board-card">
            {game.revealed || game.placing ? (
              <Solution song={song} year={year} hideYear={!game.revealed} />
            ) : bingo && !game.cat ? (
              <DiscoBall />
            ) : (
              <Cue song={song} onPlay={bingo ? () => remoteClock(game.code) : undefined} />
            )}
            {bingo && game.cat && (
              <BingoTask
                cat={catsOf(game)[game.cat]}
                answer={game.revealed && (Number.isFinite(year) || !catsOf(game)[game.cat].year) ? answerText(game.cat, catsOf(game)[game.cat], song, year) : undefined}
              />
            )}
            {bingo && game.startedAt && !game.revealed && <Countdown startedAt={startedAt} />}
            {color && (
              <div className="task" style={{ background: color.css }}>
                <span>{color.name}</span>
                <strong>{color.task}</strong>
              </div>
            )}
          </div>
        )}
        <ol className={`board-players ${bingo ? 'cards' : ''}`}>
          {game.players.map((p, i) => takesPart(game, p) && (
            <li key={i} className={game.winner === i || (game.revealed && (bingo ? i in game.right : i === to)) ? 'got' : game.winner === null && !game.revealed && !waiting && i === active ? 'on' : ''}>
              <div>
                <span>
                  {game.tries.some((t) => t.player === i) && '✕ '}
                  {p.name}
                  {answers[i] && <small className="board-answer">{game.revealed ? showAnswer(game.cat, answers[i]) : '✓ antwoord binnen'}</small>}
                  {p.era && <EraTag era={p.era} />}
                </span>
                <strong>{scoreOf(game, p)}</strong>
              </div>
              {p.tokens !== undefined && (
                <span className="board-tokens">
                  <Tokens n={p.tokens} />
                  {game.bets?.some((b) => b.player === i) && <em>HITSTER!</em>}
                  {p.skips && <small>slaat een beurt over</small>}
                </span>
              )}
              {withTimeline && <Timeline cards={p.timeline} />}
              {bingo && <BingoCard game={game} player={p} chosen={game.right[i] ?? null} />}
            </li>
          ))}
        </ol>
      </div>
    </main>
  );
}

/** Stand aanpassen over het spel heen; alleen op een toestel dat op /admin is aangemeld. */
function EditOverlay({ game, setGame, onClose }) {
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
    <div className="overlay rules-overlay" role="dialog" aria-modal="true" aria-label="Stand aanpassen" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="rules">
        <div className="rules-text">
          <h2>Stand aanpassen</h2>
          <Editor game={game} setGame={setGame} />
        </div>
        <button type="button" className="primary" onClick={onClose} autoFocus>
          Klaar
        </button>
      </div>
    </div>
  );
}

/** Stand aanpassen vanaf /admin, terwijl het spel op andere toestellen loopt. */
function RemoteEdit({ initial, onBack }) {
  const [game, setGame, status] = useSync(initial.state, { remote: true, rev: initial.rev });
  return (
    <main className="picker remote-edit">
      <button type="button" className="link" onClick={onBack}>
        ‹ Beheer
      </button>
      <h1>Stand aanpassen</h1>
      <p className="muted">
        {nameOf(game.sku)} · {MODES[game.mode].name} · code {game.code}
        {status === 'offline' ? ' · geen verbinding' : ' · wijzigingen zijn meteen te zien op de andere toestellen'}
      </p>
      <Editor game={game} setGame={setGame} />
    </main>
  );
}

function Play({ initial, host, onBack, onNew, onChange }) {
  const [game, setGame, status, sent, startedAt] = useSync(initial);
  const timeUp = useTimeUp(startedAt);
  const [party, endParty] = useCelebration(game.winner);
  const [peek, setPeek] = useState(null); // speler waarvan de kaarten openstaan
  const [dealError, setDealError] = useState(false);
  const [checking, setChecking] = useState(false); // wacht op het jaartal
  const [adjust, setAdjust] = useState(false); // uitslag aanpassen
  const [admin, setAdmin] = useState(false); // dit toestel is aangemeld op /admin
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    api.adminStatus().then((s) => setAdmin(!!s.loggedIn)).catch(() => {});
  }, []);
  const { songs, years, error, lookup, forget } = useCards(game.sku);
  const numbers = useMemo(() => (songs ? [...songs.keys()] : []), [songs]);
  const timelineMode = usesTimeline(game.mode);
  const mic = game.mode === 'mic';
  const bingo = game.mode === 'bingo';
  const classic = game.mode === 'timeline';
  const sentNow = useRef(sent);
  sentNow.current = sent;
  const answers = bingo && game.cat ? answersOf(game, sent) : {};
  const cat = bingo && game.cat ? catsOf(game)[game.cat] : null;
  const [flying, setFlying] = useState(null); // worp die nog in de lucht is
  const [pick, setPick] = useState({ team: null, color: null }); // echte microfoon
  const flight = useRef(0);
  useEffect(() => () => clearTimeout(flight.current), []);

  useEffect(() => {
    onChange(game);
    if (game.decks) for (const [era, d] of Object.entries(game.decks)) saveDeck(`${game.sku}-${era}`, d);
    else saveDeck(game.sku, game.deck);
  }, [game]);

  const cardOf = (song, year) => ({ n: song.cardNumber, year, artist: song.artist, name: song.name });

  // Startkaart per speler. Kaarten zonder jaartal gaan ongebruikt opzij.
  async function deal(isOff) {
    setDealError(false);
    const cards = [];
    let deck = game.deck.pos + game.players.length < game.deck.order.length ? game.deck : newDeck(numbers);
    let misses = 0;
    while (cards.length < game.players.length) {
      const song = songs.get(deck.order[deck.pos]);
      const year = song ? await lookup(song) : null;
      if (isOff()) return;
      if (Number.isFinite(year)) {
        cards.push(cardOf(song, year));
        misses = 0;
      } else if (++misses >= 6 || deck.pos + 1 >= deck.order.length) {
        setDealError(true);
        return;
      }
      deck = { ...deck, pos: deck.pos + 1 };
    }
    if (deck.pos >= deck.order.length) deck = newDeck(numbers);
    // kan intussen al door een ander toestel zijn gedaan
    setGame((g) => (g.dealt ? g : dealStart(g, cards, deck)));
  }
  useEffect(() => {
    if (!songs || game.dealt) return undefined;
    // Het toestel dat het spel begint deelt uit; een ander springt pas na een tijdje in.
    let off = false;
    const wait = setTimeout(() => deal(() => off), host || !game.code ? 0 : 10_000);
    return () => {
      off = true;
      clearTimeout(wait);
    };
  }, [songs, game.dealt]);

  const playing = songs && game.dealt && game.winner === null;
  const song = playing ? songs.get(game.deck.order[game.deck.pos]) : null;
  const upcoming = playing ? songs.get(game.deck.order[game.deck.pos + 1]) : null;
  useEffect(() => {
    if (song) lookup(song).then(() => upcoming && lookup(upcoming));
  }, [song]);

  const active = activePlayer(game);
  const player = game.players[active];
  const year = song ? years[song.spotifyId] : undefined;
  const noYear = (timelineMode || !!cat?.year) && !game.revealed && year === null;
  const to = timelineMode ? receiver(game) : null;
  // Flying Mic: vangen -> opdracht -> leggen. Bij Tijdlijn meteen leggen.
  const catching = mic && !game.revealed && !noYear && !game.mic;
  const judging = mic && !game.revealed && !noYear && !!game.mic && !game.placing;
  const betting = classic && game.betting && !game.revealed;
  const canPlace = timelineMode && !betting && !game.revealed && !noYear && (!mic || game.placing);
  const patch = (p) => setGame((g) => ({ ...g, ...p }));

  /** De microfoon of de discobal: eerst de animatie, dan de uitkomst. */
  function toss() {
    const result = bingo ? { cat: spin(game) } : throwMic(game);
    setFlying(result);
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    flight.current = setTimeout(
      () => {
        setFlying(null);
        setGame((g) => (g !== game ? g : bingo ? { ...g, cat: result.cat } : catchMic(g, result.team, result.color)));
      },
      calm ? 600 : 2600,
    );
  }
  function land() {
    setFlying(null);
    clearTimeout(flight.current);
    setPick({ team: null, color: null });
  }
  function judge(ok) {
    setPeek(null);
    setGame(judgeTask(game, ok));
    window.scrollTo(0, 0);
  }

  function finish(player) {
    land();
    setPeek(null);
    setAdjust(false);
    setGame(finishTurn(game, cardOf(song, year), player, numbers));
    forget(song);
    window.scrollTo(0, 0);
  }
  /** Bingo: kaartje open. Bij een vraag over het jaar moet dat eerst bekend zijn. */
  async function openCard() {
    let y = year;
    if (cat.year) {
      setChecking(true);
      y = await lookup(song);
      setChecking(false);
      if (!Number.isFinite(y)) return;
    }
    // Intussen kan er nog een antwoord zijn binnengekomen; de ronde moet wel dezelfde zijn.
    setGame((g) => (g.cat && !g.revealed && roundOf(g) === roundOf(game) ? reveal(g, answersOf(g, sentNow.current), song, y) : g));
    window.scrollTo(0, 0);
  }
  function finishRound() {
    setPeek(null);
    setGame(finishBingo(game, numbers));
    forget(song);
    window.scrollTo(0, 0);
  }
  async function check() {
    setPeek(null);
    setChecking(true);
    const y = await lookup(song);
    setChecking(false);
    if (!Number.isFinite(y)) return; // dan verschijnt de knop voor een andere kaart
    // intussen overgeslagen of ongedaan gemaakt? Dan niets doen.
    setGame((g) => (g === game ? (mic ? placeMicCard(g, y) : classic ? flip(g, y) : attempt(g, y)) : g));
    window.scrollTo(0, 0);
  }
  function skip(free = false) {
    land();
    setGame(skipCard(game, numbers, classic && !noYear && !free));
    forget(song);
  }
  /** Classic: kaart neerleggen. Kan niemand HITSTER roepen, dan gaat hij meteen om. */
  function layDown() {
    setPeek(null);
    if (canBet(game).length) patch({ betting: true });
    else check();
  }
  /** Classic: 3 tokens ruilen voor de volgende kaart van de stapel. */
  async function buy(i) {
    if (!confirm(`${game.players[i].name}: ${CARD_PRICE} tokens ruilen voor een kaart?${game.players.length > 1 ? ' Je slaat daarna je volgende beurt over.' : ''}`)) return;
    setChecking(true);
    let deck = game.deck;
    let card = null;
    for (let t = 0; t < 6 && !card; t++) {
      deck = withNext({ ...game, deck }, numbers);
      const next = songs.get(deck.order[deck.pos + 1]);
      deck = dropNext(deck);
      const y = next ? await lookup(next) : null;
      if (Number.isFinite(y)) card = cardOf(next, y);
    }
    setChecking(false);
    if (!card) return alert('Er is geen kaart met een jaartal gevonden. Probeer het nog eens.');
    setGame((g) => (g === game ? buyCard(g, i, card, deck) : g));
    setPeek(i);
  }

  function undo() {
    if (!game.undo) return;
    land();
    setPeek(null);
    setAdjust(false);
    setGame(game.undo);
  }

  // Bediening met het toetsenbord. De ref houdt de functie actueel.
  const onKey = useRef(null);
  onKey.current = (e) => {
    if (e.target.matches?.('input, select') || (e.repeat && e.key === 'Enter') || document.querySelector('.overlay')) return;
    const placing = song && canPlace && !checking;
    const guessing = song && !timelineMode && !bingo && game.revealed;
    const key = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && key === 'z') undo();
    else if (e.ctrlKey || e.metaKey || e.altKey) return;
    else if (placing && (key === 'arrowleft' || key === 'arrowright')) {
      const spots = openSlots(player.timeline);
      const step = key === 'arrowleft' ? -1 : 1;
      const next = step < 0 ? spots.filter((i) => i < (game.slot ?? 1)).at(-1) : spots.find((i) => i > (game.slot ?? spots.at(-1) - 1));
      patch({ slot: next ?? game.slot });
    } else if (song && judging && key === 'j') judge(true);
    else if (song && judging && key === 'n') judge(false);
    else if (guessing && key === 'j') finish(game.turn);
    else if (guessing && key === 'n') finish(null);
    else if (key === 'f') toggleFullscreen();
    else if (key === 'enter' && song && !document.activeElement?.matches('button:focus-visible, a:focus-visible'))
      document.querySelector('.play footer .primary:not(:disabled)')?.click();
    else return;
    e.preventDefault();
  };
  useEffect(() => {
    const listen = (e) => onKey.current(e);
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, []);

  if (wasEnded(game)) return <Ended onBack={onBack} />;
  if (game.mode === 'beat' || ownPhones(game.mode)) return null; // een ander toestel begon Match my Beat met deze code
  const alone = game.players.length === 1;
  const outcome = cat && game.revealed ? scoreRound(game) : null;
  const wins = to !== null && game.goal !== null && scoreOf(game, game.players[to]) + 1 >= game.goal;
  const tried = game.tries.map((t) => t.player);
  const nameList = tried.map((i) => game.players[i].name).join(', ').replace(/, ([^,]*)$/, ' en $1');
  const peeked = peek === null ? null : game.players[peek];

  return (
    <main className={`play ${mic ? 'timeline mic' : timelineMode ? 'timeline' : game.mode} ${game.revealed ? 'revealed' : ''}`}>
      {party && game.winner !== null && <Celebration name={game.players[game.winner].name} detail={winnerDetail(game)} onClose={endParty} />}
      <header>
        <button type="button" className="link" onClick={onBack}>
          ‹ Menu
        </button>
        <div>
          <strong>
            {MODES[game.mode].name} <InfoButton mode={game.mode} />
          </strong>
          <span>
            <CodeButton code={game.code} status={status} />
            {game.goal ? ` ${goalText(game)}` : ''}
          </span>
        </div>
        <button
          type="button"
          className="link"
          disabled={!game.undo}
          onClick={undo}
        >
          Ongedaan
        </button>
      </header>

      {editing && <EditOverlay game={game} setGame={setGame} onClose={() => setEditing(false)} />}
      <aside className="side">
      <h2 className="board-title">Scorebord</h2>
      <div className={`scores ${game.players.length > 5 ? 'many' : ''}`}>
        {game.players.map((p, i) => (
          <button
            key={i}
            type="button"
            className={game.winner !== null || game.revealed ? ((bingo ? i in game.right : timelineMode && i === to) && game.revealed ? 'got' : '') : i === active && !catching ? 'on' : tried.includes(i) ? 'out' : ''}
            aria-expanded={timelineMode || bingo ? peek === i : undefined}
            disabled={!timelineMode && !bingo}
            onClick={() => setPeek(peek === i ? null : i)}
          >
            <span className="who">
              {tried.includes(i) && '✕ '}
              {p.name}
              {p.era && <EraTag era={p.era} />}
              {p.tokens !== undefined && <Tokens n={p.tokens} />}
            </span>
            <strong>
              {scoreOf(game, p)}
              {game.goal && !bingo && <em> / {game.goal}</em>}
            </strong>
            {timelineMode && (
              <span className="mini" aria-hidden>
                {p.timeline.map((c) => (
                  <i key={c.n} style={yearStyle(c.year)}>
                    {c.year}
                  </i>
                ))}
              </span>
            )}
          </button>
        ))}
      </div>

      {admin && (
        <button type="button" className="edit-open" onClick={() => {
          land();
          setPeek(null);
          setEditing(true);
        }}>
          Stand aanpassen
        </button>
      )}

      {peeked && (
        <section className="peek">
          <h2>{bingo ? 'Bingokaart' : 'Tijdlijn'} van {peeked.name}</h2>
          {bingo && <BingoCard game={game} player={peeked} />}
          <ol>
            {peeked.timeline.map((c) => (
              <li key={c.n}>
                <strong style={yearStyle(c.year)}>{c.year}</strong>
                <span>
                  {c.artist} — {c.name}
                </span>
              </li>
            ))}
          </ol>
          <button type="button" className="link" onClick={() => setPeek(null)}>
            Sluiten
          </button>
        </section>
      )}

      </aside>

      <div className="center">
      {error && <div className="notice">Editie laden mislukt: {error}</div>}
      {!error && !songs && <p className="muted">Laden…</p>}
      {songs && !game.dealt && !dealError && <p className="muted">Startkaarten uitdelen…</p>}
      {dealError && (
        <div className="notice">
          Er zijn geen jaartallen gevonden voor de startkaarten. Controleer de internetverbinding van je pc.{' '}
          <button type="button" className="link" onClick={() => deal(() => false)}>
            Opnieuw proberen
          </button>
        </div>
      )}

      {game.winner !== null && (
        <div className="winner">
          <h2>{game.players[game.winner].name} wint!</h2>
          <p className="muted">
            {winnerDetail(game)}
          </p>
          {bingo && (
            <div className="bingo-cards">
              <BingoCard game={game} player={game.players[game.winner]} />
            </div>
          )}
        </div>
      )}

      {song && (
        <>
          {!(timelineMode && game.revealed) && (
            <h1 className="turn">
              {bingo
                ? game.revealed
                  ? 'Het antwoord'
                  : cat
                    ? 'Wat denken jullie?'
                    : `${player.name} draait aan de discobal`
                : catching
                ? 'Wie herkent dit nummer?'
                : game.placing
                  ? `${player.name} mag de kaart leggen`
                  : tried.length
                    ? `${player.name} mag het proberen`
                    : mic
                      ? `${player.name} heeft de microfoon`
                      : `${player.name} is aan de beurt`}
              {player.era && !tried.length && (
                <small className="era-line">
                  {ERAS[player.era].name}, {ERAS[player.era].text}
                </small>
              )}
              {classic && !betting && player.tokens < MAX_TOKENS && <small className="era-line">Noem ook titel en artiest voor een extra token</small>}
              {mic && game.placing && <small className="era-line">Op de eigen telefoon of hier</small>}
              {game.duel && <small className="era-line">Beslissingsronde: {names(game, game.duel)}</small>}
              {tried.length > 0 && !game.placing && <small>{nameList} had{tried.length > 1 ? 'den' : ''} het fout</small>}
            </h1>
          )}
          <div className="stage">
            {game.revealed || game.placing ? (
              <Solution song={song} year={year} hideYear={!game.revealed} />
            ) : bingo && !cat ? (
              <DiscoBall spinning={!!flying} />
            ) : (
              <Cue song={song} onPlay={bingo && !noYear ? () => setGame(startClock) : undefined} />
            )}
          </div>

          {classic && !game.revealed && !betting && !noYear && (
            <button type="button" className="link broken" disabled={checking} onClick={() => confirm('Werkt het nummer niet? Je krijgt een andere kaart en dat kost geen token.') && skip(true)}>
              Nummer werkt niet?
            </button>
          )}
          {noYear && <div className="notice">Van dit nummer is geen jaartal gevonden. Neem een andere kaart.</div>}
        </>
      )}
      </div>

      {song && (
        <>
          {cat && !game.revealed && !noYear && (
            <section className="place bingo-ask">
              <BingoTask cat={cat} />
              {game.startedAt && <Countdown startedAt={startedAt} />}
              <AnswerList key={roundOf(game)} game={game} answers={answers} closed={timeUp} onType={(i, v) => !timeUp && setGame((g) => ({ ...g, typed: { ...g.typed, [i]: v } }))} />
            </section>
          )}
          {cat && game.revealed && (
            <div className="place bingo-ask bingo-check">
              <BingoTask cat={cat} answer={answerText(game.cat, cat, song, year)} />
              <BingoMarks game={game} setGame={setGame} answers={answers} />
            </div>
          )}
          {catching && <MicCatch game={game} flying={flying} pick={pick} onPick={setPick} />}
          {judging && <MicTask key={active} game={game} song={song} sent={sent} />}
          {canPlace && (
            <PlaceCard key={`${song.cardNumber}-${active}`} cards={player.timeline} slot={game.slot} onPlace={(slot) => patch({ slot })}>
              {classic && game.players.some((p) => p.tokens >= CARD_PRICE) && (
                <div className="shop">
                  <span>{CARD_PRICE} tokens ruilen voor een kaart:</span>
                  {game.players.map((p, i) => p.tokens >= CARD_PRICE && (
                    <button key={i} type="button" disabled={checking} onClick={() => buy(i)}>
                      {p.name}
                    </button>
                  ))}
                </div>
              )}
            </PlaceCard>
          )}
          {betting && <BetCard key={song.cardNumber} game={game} setGame={setGame} />}
          {timelineMode && game.revealed && Number.isFinite(year) && (
            <Result onNamed={() => setGame((g) => ({ ...g, named: !g.named }))} game={game} to={to} card={cardOf(song, year)} adjust={adjust} onAdjust={setAdjust} onChoose={(override) => patch({ override })} />
          )}
        </>
      )}

      <footer>
        {game.winner !== null && (
          <>
            <button type="button" className="primary" onClick={onNew}>
              Nieuw spel
            </button>
            <button type="button" className="secondary" onClick={() => patch({ winner: null, goal: null })}>
              Doorspelen zonder limiet
            </button>
          </>
        )}
        {song && catching && (
          <>
            {game.micType === 'virtual' ? (
              <button type="button" className="primary" disabled={!!flying} onClick={toss}>
                Gooi de microfoon
              </button>
            ) : (
              <button type="button" className="primary" disabled={pick.team === null || !pick.color} onClick={() => setGame(catchMic(game, pick.team, pick.color))}>
                {pick.team === null || !pick.color ? 'Kies team en kleur' : 'Toon opdracht'}
              </button>
            )}
            <button type="button" className="secondary" disabled={!!flying} onClick={() => skip()}>
              Niemand herkent het
            </button>
          </>
        )}
        {song && judging && (
          <div className="pair">
            <button type="button" className="no" onClick={() => judge(false)}>
              Fout
            </button>
            <button type="button" className="yes" onClick={() => judge(true)}>
              Goed
            </button>
          </div>
        )}
        {song && bingo && !game.revealed && !cat && (
          <button type="button" className="primary" disabled={!!flying} onClick={toss}>
            {flying ? 'De discobal draait…' : 'Draai aan de discobal'}
          </button>
        )}
        {song && cat && !game.revealed && (
          <>
            {!noYear && !game.startedAt && (
              <button type="button" className="primary" onClick={() => setGame(startClock)}>
                Start {SECONDS} seconden
              </button>
            )}
            {!noYear && (
              <button type="button" className={game.startedAt ? 'primary' : 'secondary'} disabled={checking} onClick={openCard}>
                {checking ? 'Jaartal wordt opgezocht…' : 'Toon antwoord'}
              </button>
            )}
            <button type="button" className={noYear ? 'primary' : 'secondary'} disabled={checking} onClick={() => skip()}>
              Andere kaart
            </button>
          </>
        )}
        {song && cat && game.revealed && (
          <button type="button" className="primary" onClick={finishRound}>
            {outcome.winner !== null ? 'Naar de uitslag' : outcome.duel ? 'Beslissingsronde' : alone ? 'Volgende kaart' : 'Volgende speler'}
          </button>
        )}
        {song && !bingo && !game.revealed && !catching && !judging && (
          <>
            {!noYear && (
              <button
                type="button"
                className="primary"
                disabled={timelineMode && (game.slot === null || checking)}
                onClick={() => (classic && !betting ? layDown() : timelineMode ? check() : patch({ revealed: true }))}
              >
                {!timelineMode ? 'Toon kaartje' : checking ? 'Jaartal wordt opgezocht…' : game.slot === null ? 'Leg eerst je kaartje neer' : betting ? 'Draai de kaart om' : classic ? 'Klaar, de kaart ligt' : 'Controleer'}
              </button>
            )}
            {betting && (
              <button type="button" className="secondary" disabled={checking} onClick={() => setGame(reopen(game))}>
                Toch verplaatsen
              </button>
            )}
            {!betting && (noYear || (!tried.length && !mic)) && (
              <button type="button" className={noYear ? 'primary' : 'secondary'} disabled={checking || (classic && !noYear && !player.tokens)} onClick={() => skip()}>
                {classic && !noYear ? 'Overslaan (1 token)' : 'Andere kaart'}
              </button>
            )}
          </>
        )}
        {song && game.revealed && !timelineMode && !bingo && (
          <div className="pair">
            <button type="button" className="no" onClick={() => finish(null)}>
              Niet geraden
            </button>
            <button type="button" className="yes" onClick={() => finish(game.turn)}>
              Geraden
            </button>
          </div>
        )}
        {song && game.revealed && timelineMode && year !== undefined && (
          <button type="button" className="primary" onClick={() => finish(to)}>
            {wins ? 'Naar de uitslag' : mic ? 'Volgend nummer' : alone ? 'Volgende kaart' : 'Volgende speler'}
          </button>
        )}
        {song && (
          <Keys
            list={[
              ...(canPlace ? [['← →', 'kaartje verplaatsen']] : []),
              ...(bingo ? [['Enter', 'verder']] : judging
                ? [['J', 'goed'], ['N', 'fout']]
                : !timelineMode && game.revealed
                  ? [['J', 'geraden'], ['N', 'niet geraden']]
                  : [['Enter', catching ? (game.micType === 'virtual' ? 'gooien' : 'toon opdracht') : game.revealed || noYear ? 'verder' : timelineMode ? 'controleren' : 'toon kaartje']]),
              ['Ctrl Z', 'ongedaan'],
            ]}
          />
        )}
      </footer>
    </main>
  );
}

/** Bingo op je eigen telefoon: kies eerst wie je bent. */
function Seat({ initial, onPlayer, onHost, onBack }) {
  return (
    <main className="picker">
      <h1>Wie ben jij?</h1>
      <p className="muted">Je ziet dan je eigen bingokaart en vult hier je antwoorden in.</p>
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

function Phone({ initial, player: me, invite, onBack, onSwitch }) {
  const [game, , status, sent, startedAt] = useSync(initial.state, { readOnly: true, rev: initial.rev });
  const [refused, setRefused] = useState(null); // ronde waarvoor de server geen antwoord meer aanneemt
  const clockDone = useTimeUp(startedAt);
  const [party, endParty] = useCelebration(game.winner);
  const { songs, years, lookup, error: cardError } = useCards(game.sku);
  const [edit, setEdit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const player = game.players[me];
  const bingo = game.mode === 'bingo' && !!player;
  const cat = bingo && game.winner === null && game.cat ? catsOf(game)[game.cat] : null;
  const round = cat ? roundOf(game) : null;
  const timeUp = clockDone || (!!round && refused === `${round} ${game.startedAt}`);
  const current = bingo && game.winner === null ? songs?.get(game.deck.order[game.deck.pos]) : null;
  const song = cat && game.revealed ? current : null;
  // Met game.lead bedient wie aan de beurt is de ronde vanaf zijn eigen telefoon.
  const leading = bingo && !!game.lead && game.turn === me && game.winner === null;
  const [sharing, setSharing] = useState(!!invite && initial.state.mode === 'bingo');
  const [flying, setFlying] = useState(false);
  const flight = useRef(0);
  useEffect(() => {
    if (leading && current) lookup(current);
  }, [leading, current]);
  useEffect(() => {
    if (!bingo) return undefined;
    clearTimeout(flight.current);
    setFlying(false);
    if (!leading) stopClip();
    return undefined;
  }, [leading, bingo]);
  useEffect(() => () => {
    clearTimeout(flight.current);
    stopClip();
  }, []);
  useEffect(() => {
    if (song) lookup(song);
  }, [song]);
  useEffect(() => {
    setEdit(false);
    setError(null);
    window.scrollTo(0, 0);
  }, [round, game.revealed]);
  const leave = () => onBack(game);
  if (wasEnded(game)) return <Ended onBack={leave} />;
  if (game.mode === 'beat' && player) return <BeatPhone {...{ game, sent, status, party, endParty, songs, years, lookup, invite, onSwitch }} loadError={cardError} onBack={leave} player={me} />;
  if (game.mode === 'who' && player) return <WhoPhone {...{ game, startedAt, status, party, endParty, invite, onSwitch }} onBack={leave} player={me} />;
  if (game.mode === 'sound' && player) return <SoundPhone {...{ game, sent, status, party, endParty, invite, onSwitch }} onBack={leave} player={me} />;
  if (game.mode === 'party' && player) return <PartyPhone {...{ game, status, startedAt, party, endParty, invite, onSwitch }} onBack={leave} player={me} />;
  if (game.mode === 'risk' && player) return <RiskPhone {...{ game, status, party, endParty, invite, onSwitch }} onBack={leave} player={me} />;
  if (game.mode === 'top' && player) return <TopPhone {...{ game, sent, status, startedAt, party, endParty, songs, years, invite, onSwitch }} loadError={cardError} onBack={leave} player={me} />;
  if (isQuiz(game.mode) && player) return <QuizPhone {...{ game, sent, status, startedAt, party, endParty, songs, years, lookup, invite, onSwitch }} loadError={cardError} onBack={leave} player={me} />;
  if (game.mode === 'mic' && player)
    return (
      <MicPhone {...{ game, sent, status, party, endParty, songs, years, lookup, onSwitch, PlaceCard }} onBack={leave} player={me}>
        <section className="mic-own">
          <h2>
            Jullie tijdlijn: {scoreOf(game, player)}
            {game.goal ? ` van ${game.goal}` : ''}
          </h2>
          <Timeline cards={player.timeline} />
        </section>
      </MicPhone>
    );
  if (!bingo)
    return (
      <main className="picker">
        <h1>Even wachten</h1>
        <p className="muted">Zodra de spelleider een nieuw spel begint waarbij je op je telefoon meespeelt, doe je weer mee.</p>
        <button type="button" className="link" onClick={leave}>
          ‹ Naar het menu
        </button>
      </main>
    );
  const answers = cat ? answersOf(game, sent) : {};
  const mine = answers[me] ?? null;
  const list = answering(game);
  const joins = list.includes(me);
  const waiting = list.filter((i) => !(i in answers)).map((i) => game.players[i].name);
  const spinner = game.players[game.turn].name;
  const noYear = !!cat?.year && !game.revealed && !!current && years[current.spotifyId] === null;
  const outcome = cat && game.revealed ? scoreRound(game) : null;
  const numbers = songs ? [...songs.keys()] : [];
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
  const send = (value) =>
    run(async () => {
      try {
        await api.answer(game.code, { player: me, round, value });
      } catch (e) {
        if (e.status !== 410) throw e;
        setRefused(`${round} ${game.startedAt}`);
      }
      setEdit(false);
    });
  /** Het spel bedienen vanaf deze telefoon; alleen als het nog op hetzelfde punt is. */
  const change = (fn) => run(() => act(game.code, (g, sentNow) => (g.mode === 'bingo' && roundOf(g) === roundOf(game) && g.revealed === game.revealed && g.winner === game.winner ? fn(g, sentNow) : g)));
  function toss() {
    setFlying(true);
    const key = spin(game);
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    flight.current = setTimeout(
      () => {
        setFlying(false);
        change((g) => (g.cat ? g : { ...g, cat: key }));
      },
      calm ? 600 : 2600,
    );
  }
  const show = () =>
    run(async () => {
      const y = cat.year ? await lookup(current) : years[current.spotifyId];
      if (cat.year && !Number.isFinite(y)) return; // dan verschijnt de knop voor een andere kaart
      await act(game.code, (g, sentNow) => (g.mode === 'bingo' && g.cat && !g.revealed && roundOf(g) === round ? reveal(g, answersOf(g, sentNow), current, y) : g));
    });
  const finish = () => change((g) => (g.cat && g.revealed ? finishBingo(g, numbers) : g));
  const form = cat && joins && !game.revealed && !timeUp && (!mine || edit) && (
    <AnswerForm key={round} catKey={game.cat} cat={cat} initial={mine || ''} button={busy ? 'Bezig…' : 'Verstuur'} label="Jouw antwoord" onSend={send} busy={busy} />
  );
  return (
    <main className={`play bingo phone ${leading ? 'leading' : ''}`}>
      {party && game.winner !== null && <Celebration name={game.players[game.winner].name} detail={winnerDetail(game)} onClose={endParty} />}
      {sharing && <Share code={game.code} players onClose={() => setSharing(false)} />}
      <header>
        <button type="button" className="link" onClick={leave}>
          ‹ Menu
        </button>
        <div>
          <strong>
            {player.name} <InfoButton mode="bingo" />
          </strong>
          <CodeButton code={game.code} status={status} />
        </div>
        <button type="button" className="link" onClick={onSwitch}>
          Wissel
        </button>
      </header>
      <div className="center">
        <h1 className="turn" aria-live="polite">
          {game.winner !== null
            ? `${game.players[game.winner].name} wint!`
            : !cat
              ? game.turn === me
                ? 'Jij mag aan de discobal draaien'
                : `${spinner} draait aan de discobal`
              : !game.revealed
                ? joins
                  ? leading ? 'Speel het nummer af. Wat denk jij?' : 'Wat denk jij?'
                  : 'Beslissingsronde'
                : !joins
                  ? 'Beslissingsronde'
                  : me in game.right
                    ? 'Goed!'
                    : 'Geen kruisje deze ronde'}
          {game.lead && !leading && cat && !game.revealed && <small className="era-line">{spinner} speelt de muziek</small>}
          {game.duel && <small className="era-line">Beslissingsronde: {names(game, game.duel)}</small>}
        </h1>
        {status === 'offline' && <div className="notice">Even geen verbinding. We proberen het vanzelf opnieuw.</div>}
        {error && <div className="notice bad">{error}</div>}
        {leading && !songs && <p className="notice">{cardError ? `De muziek laden lukt nog niet (${cardError}). We blijven het proberen.` : 'De muziek laden…'}</p>}
        {game.lead && !cat && game.winner === null && (
          <div className="stage">
            <DiscoBall spinning={flying} />
          </div>
        )}
        {cat && <BingoTask cat={cat} answer={song && (Number.isFinite(years[song.spotifyId]) || !cat.year) ? answerText(game.cat, cat, song, years[song.spotifyId]) : undefined} />}
        {song && <Solution song={song} year={years[song.spotifyId]} />}
        {cat && !game.revealed && game.startedAt && <Countdown startedAt={startedAt} />}
        {leading && cat && !game.revealed && current && !noYear && (
          <div className="stage">
            <Cue song={current} phone onPlay={() => change(startClock)} />
          </div>
        )}
        {leading && noYear && <p className="notice">Van dit nummer is geen jaartal bekend. Neem een andere kaart.</p>}
        {form}
        {cat && joins && timeUp && !mine && !game.revealed && <p className="notice">De tijd is om. Je hebt deze ronde geen antwoord gegeven.</p>}
        {cat && mine && (!edit || timeUp) && (
          <p className="my-answer">
            Jouw antwoord: <strong>{showAnswer(game.cat, mine)}</strong>
            {!game.revealed && !timeUp && (
              <button type="button" className="link" onClick={() => setEdit(true)}>
                Wijzig
              </button>
            )}
          </p>
        )}
        {leading && cat && !game.revealed && <p className="beat-hint">{!waiting.length ? '✓ Alle antwoorden zijn binnen' : timeUp ? `Geen antwoord van: ${waiting.join(', ')}. Tik op Toon antwoord.` : `Nog geen antwoord van: ${waiting.join(', ')}`}</p>}
        {leading && game.revealed && <BingoMarks game={game} setGame={(fn) => change(fn)} answers={answers} />}
        <div className="bingo-cards">
          <BingoCard game={game} player={player} chosen={game.right?.[me] ?? null} label="Jouw bingokaart" />
        </div>
        {game.lead && !leading && game.winner === null && (
          <button
            type="button"
            className="link beat-skip"
            onClick={() => confirm(`Reageert ${spinner} niet? Dan gaat het spel verder met de volgende speler.`) && (game.revealed ? finish() : change(skipSpinner))}
          >
            {spinner} reageert niet?
          </button>
        )}
      </div>
      {game.lead && (leading || game.winner !== null) && (
        <footer>
          {leading && !cat && (
            <>
              <button type="button" className="primary" disabled={flying || busy || !songs} onClick={toss}>
                {flying ? 'De discobal draait…' : 'Draai aan de discobal'}
              </button>
              <button type="button" className="secondary" onClick={() => setSharing(true)}>
                + Speler toevoegen
              </button>
            </>
          )}
          {leading && cat && !game.revealed && (
            <>
              {!noYear && (
                <button type="button" className={game.startedAt || !waiting.length ? 'primary' : 'secondary'} disabled={busy || !current} onClick={show}>
                  Toon antwoord
                </button>
              )}
              <div className={noYear || game.startedAt ? '' : 'pair'}>
                {!noYear && !game.startedAt && (
                  <button type="button" className="secondary" disabled={busy} onClick={() => change(startClock)}>
                    Start {SECONDS} seconden
                  </button>
                )}
                <button type="button" className={noYear ? 'primary' : 'secondary'} disabled={busy || !songs} onClick={() => change((g) => skipCard(g, numbers))}>
                  Andere kaart
                </button>
              </div>
            </>
          )}
          {leading && game.revealed && (
            <>
              <button type="button" className="primary" disabled={busy || !songs} onClick={finish}>
                {outcome.winner !== null ? 'Naar de uitslag' : outcome.duel ? 'Beslissingsronde' : 'Volgende speler'}
              </button>
              {current && usesClip(true) && <ClipButton song={current} />}
            </>
          )}
          {game.winner !== null && (
            <button type="button" className="primary" disabled={busy} onClick={() => run(() => act(game.code, (g) => (g.mode === 'bingo' ? againBingo(g) : g)))}>
              Nog een keer spelen
            </button>
          )}
        </footer>
      )}
    </main>
  );
}

function Free({ sku, onBack }) {
  const { songs, years, error, lookup, forget } = useCards(sku);
  const [deck, setDeck] = useState(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (songs) setDeck(loadDeck(sku, [...songs.keys()]));
  }, [songs]);

  useEffect(() => {
    if (deck) saveDeck(sku, deck);
  }, [sku, deck]);

  const total = deck?.order.length ?? 0;
  const done = deck && deck.pos >= total;
  const song = deck && !done ? songs.get(deck.order[deck.pos]) : null;

  // Zoek het jaartal alvast op terwijl de QR-code in beeld staat.
  useEffect(() => {
    if (song) lookup(song);
  }, [song]);

  function next() {
    setShown(false);
    forget(song);
    setDeck((d) => ({ ...d, pos: d.pos + 1 }));
  }
  function reshuffle() {
    setShown(false);
    setDeck(newDeck([...songs.keys()]));
  }

  return (
    <main className="game">
      <header>
        <button type="button" className="link" onClick={onBack}>
          ‹ Edities
        </button>
        <div>
          <strong>{nameOf(sku)}</strong>
          <span>{total ? (done ? `${total} kaarten gespeeld` : `Kaart ${deck.pos + 1} van ${total}`) : sku}</span>
        </div>
        <button type="button" className="link" disabled={!deck} onClick={() => confirm('Alle kaarten opnieuw schudden?') && reshuffle()}>
          Schudden
        </button>
      </header>

      <div className="stage">
        {error && <div className="notice">Editie laden mislukt: {error}</div>}
        {!error && !deck && <p className="muted">Laden…</p>}
        {done && <p className="finished">Je hebt alle kaarten gehad.</p>}
        {song &&
          (shown ? (
            <Solution song={song} year={years[song.spotifyId]} />
          ) : (
            <Cue song={song} />
          ))}
      </div>

      <footer>
        {done && (
          <button type="button" className="primary" onClick={reshuffle}>
            Opnieuw schudden
          </button>
        )}
        {song && (
          <>
            <button type="button" className={shown ? 'secondary' : 'primary'} onClick={() => setShown(!shown)}>
              {shown ? 'Terug' : 'Toon kaartje'}
            </button>
            <button type="button" className={shown ? 'primary' : 'secondary'} onClick={next}>
              {shown ? 'Volgende kaart' : 'Overslaan'}
            </button>
          </>
        )}
      </footer>
    </main>
  );
}

/** ?spel=CODE uit een gedeelde link; daarna uit de adresbalk halen. */
function codeFromLink() {
  const code = new URLSearchParams(window.location.search).get('spel');
  if (!code) return null;
  window.history.replaceState(null, '', window.location.pathname);
  return code.toUpperCase().slice(0, 4);
}

/** Nieuw geopend, of alleen herladen? sessionStorage overleeft herladen, maar niet afsluiten. */
function openedBefore() {
  try {
    const seen = sessionStorage.getItem(OPEN);
    sessionStorage.setItem(OPEN, '1');
    return !!seen;
  } catch {
    return false;
  }
}

function Speel() {
  // Een telefoon of scorebord dat al meedeed, kan vanaf het startscherm terug.
  const [last, setLast] = useState(() => {
    const v = load(VIEW);
    return v?.code && ['phone', 'board'].includes(v.name) ? v : load(LAST);
  });
  useEffect(() => save(LAST, last), [last]);
  const [seen] = useState(openedBefore);
  const [game, setGame] = useState(() => upgrade(load(GAME)));
  const [view, setView] = useState(() => {
    const query = new URLSearchParams(window.location.search);
    const toBoard = query.has('bord'); // links vanaf /admin
    const toEdit = query.has('beheer');
    const code = codeFromLink();
    if (code) return { name: toBoard || toEdit ? 'reopen' : 'join', code, ...(toEdit ? { as: 'edit' } : {}) };
    const v = load(VIEW);
    if (!seen || !v || ['home', 'picker', 'setup', 'beat', 'top', 'risk', 'party', 'sound', 'who'].includes(v.name)) return { name: 'home' };
    // Een scorebord moet eerst de actuele stand ophalen.
    if (v?.name === 'edit') return { name: 'reopen', code: v.code, as: 'edit' };
    if (v?.name === 'phone' || v?.name === 'seat') return { name: 'reopen', code: v.code, as: 'phone', player: v.player };
    return v.name === 'board' ? { name: 'reopen', code: v.code } : v;
  });
  const go = (v, keepInitial) => {
    save(VIEW, v);
    setView({ ...v, ...keepInitial });
    window.scrollTo(0, 0);
  };
  const keep = (g) => {
    save(GAME, g);
    setGame(g);
  };
  const toHome = () => go({ name: 'home' });
  const [leaving, setLeaving] = useState(null); // spel waarvan je wilt stoppen
  const [ending, setEnding] = useState(false);
  /** Spel van dit toestel halen: gewonnen, beëindigd of niet meer op de server. */
  const forget = (code) => {
    const mine = load(GAME);
    if (mine && (mine.code ?? null) === (code ?? null)) keep(null);
    setLast((l) => (l?.code === code ? null : l));
  };
  /** Een telefoon kan vanaf het startscherm weer meedoen. */
  const remember = () => view.name === 'phone' && setLast({ name: 'phone', code: view.code, player: view.player });
  /** Menu gekozen. all = dit toestel bedient het spel en mag het dus beëindigen. */
  function leave(g, all) {
    if (g && !running(g)) forget(g.code);
    else if (g && all) return setLeaving(g);
    else remember();
    return toHome();
  }
  async function end(g) {
    setEnding(true);
    try {
      if (g.code) await api.endGame(g.code).catch((e) => {
        if (e.status !== 404) throw e; // bestaat al niet meer
      });
      forget(g.code);
      setLeaving(null);
      toHome();
    } catch (e) {
      alert(`Beëindigen lukt niet: ${e.message}`);
    }
    setEnding(false);
  }
  const toPicker = (kind = 'hitster') => go({ name: 'picker', kind });
  const play = (host = false, once) => go({ name: 'play', id: Date.now(), host }, once);

  async function start(sku, { mode, names, goal, micType, eras, level, lead }, code) {
    if (mode === 'free') return go({ name: 'free', sku });
    try {
      const { cards, years } = await api.gameset(sku);
      const songs = parseSongsJson(JSON.stringify(cards), sku).songs.filter((s) => s.cardNumber);
      const numbers = songs.map((s) => s.cardNumber);
      let deck = loadDeck(sku, numbers);
      if (deck.pos >= deck.order.length) deck = newDeck(numbers);
      const fresh = mode === 'generations' ? startEras({ sku, mode, goal, names, eras }, songs, years) : isQuiz(mode) ? createQuiz({ sku, mode, goal, names, deck }) : createGame({ sku, mode, goal, names, deck, micType, level, lead });
      if (lead) return await beginPhones(fresh, code);
      await begin(fresh, code);
    } catch (e) {
      alert(`Spel starten mislukt: ${e.message}`);
    }
  }

  async function begin(fresh, code) {
    if (code) {
      // Zelfde code houden, zodat de andere toestellen vanzelf meegaan.
      writeMeta({ ...readMeta(code), dirty: true });
      keep({ ...fresh, code });
    } else keep(await share(fresh));
    play(true, { invite: !code });
  }

  /** Bingo of Match my Beat zonder gedeeld toestel: ook wie het spel start, speelt mee op zijn telefoon. */
  async function beginPhones(fresh, code) {
    let game;
    if (code) {
      await act(code, () => ({ ...fresh, code }));
      keep(null); // dit toestel was de spelleider en wordt nu een speler
      game = await api.getGame(code);
    } else game = await api.newGame(fresh);
    if (game.state.sku !== OWN) saveDeck(game.state.sku, { ...fresh.deck, pos: Math.min(fresh.deck.pos + 15, fresh.deck.order.length) }); // volgende keer andere nummers
    go({ name: 'seat', code: game.code }, { initial: game, invite: true });
  }

  async function startBeat(sku, options, code) {
    try {
      let deck = { order: [OWN], pos: 0 };
      if (sku !== OWN) {
        const { cards } = await api.gameset(sku);
        const numbers = parseSongsJson(JSON.stringify(cards), sku).songs.flatMap((s) => (s.cardNumber ? [s.cardNumber] : []));
        deck = loadDeck(sku, numbers);
        if (deck.pos >= deck.order.length) deck = newDeck(numbers);
      }
      const fresh = createBeat({ sku, deck, ...options });
      if (options.lead) return await beginPhones(fresh, code);
      await begin(fresh, code);
    } catch (e) {
      alert(`Spel starten mislukt: ${e.message}`);
    }
  }

  async function startTop2000(options) {
    save(TOP, options);
    try {
      const { cards } = await api.gameset(TOP_SKU);
      const fresh = createTop({ ...options, deck: topDeck(cards.map((c) => c.card_number)) });
      const made = await api.newGame(fresh);
      go({ name: 'seat', code: made.code }, { initial: made, invite: true });
    } catch (e) {
      alert(`Spel starten mislukt: ${e.message}`);
    }
  }

  async function startParty({ here, quick }) {
    save(PARTY, { here, quick });
    try {
      // Per soort verder in de stapel van vorige keer, zodat je andere kaartjes krijgt.
      const cards = newCards((n, cat) => {
        const key = `party-${cat}`;
        const list = Array.from({ length: n }, (_, i) => i);
        let d = loadDeck(key, list);
        if (d.pos >= d.order.length) d = newDeck(list);
        saveDeck(key, { ...d, pos: Math.min(d.pos + 10, d.order.length) });
        return [...d.order.slice(d.pos), ...d.order.slice(0, d.pos)];
      });
      const made = await api.newGame(createParty({ quick, cards }));
      if (here === 'board') go({ name: 'board', code: made.code }, { initial: made });
      else go({ name: 'seat', code: made.code }, { initial: made, invite: true });
    } catch (e) {
      alert(`Spel starten mislukt: ${e.message}`);
    }
  }

  async function startWho({ own, ...options }) {
    save(WHO, options);
    try {
      // Per soort verder in de stapel van vorige keer, zodat je andere kaartjes krijgt.
      const lists = options.cats.filter((c) => c !== 'own').map((c) => {
        const ids = idsOf(c);
        let d = loadDeck(`who-${c}`, ids);
        if (d.pos >= d.order.length) d = newDeck(ids);
        saveDeck(`who-${c}`, { ...d, pos: Math.min(d.pos + (options.race ? 30 : 10), d.order.length) });
        return [...d.order.slice(d.pos), ...d.order.slice(0, d.pos)];
      });
      const made = await api.newGame(createWho({ names: options.names, rounds: options.rounds, race: options.race, own, order: whoOrder(lists, own.length) }));
      go({ name: 'seat', code: made.code }, { initial: made, invite: true });
    } catch (e) {
      alert(`Spel starten mislukt: ${e.message}`);
    }
  }

  async function startSound({ own, ...options }) {
    save(SOUND, options);
    try {
      // Verder waar de vorige keer gebleven was, zodat je niet steeds dezelfde geluiden hoort.
      const { box } = options;
      const key = box ? 'sound-box' : 'sound';
      const all = Array.from({ length: box ? BOX_COUNT : SOUND_COUNT }, (_, i) => (box ? i + 1 : i));
      let d = loadDeck(key, all);
      if (d.pos >= d.order.length) d = newDeck(all);
      saveDeck(key, { ...d, pos: Math.min(d.pos + 15, d.order.length) });
      const order = [...d.order.slice(d.pos), ...d.order.slice(0, d.pos)];
      const made = await api.newGame(createSound({ ...options, own, order: box ? order : soundOrder(order, own.length) }));
      go({ name: 'seat', code: made.code }, { initial: made, invite: true });
    } catch (e) {
      alert(`Spel starten mislukt: ${e.message}`);
    }
  }

  async function startRisk(options) {
    save(RISK, options);
    try {
      const made = await api.newGame(createRisk(options));
      go({ name: 'seat', code: made.code }, { initial: made, invite: true });
    } catch (e) {
      alert(`Spel starten mislukt: ${e.message}`);
    }
  }

  /** Per tijdperk een eigen stapel; alle jaartallen zijn hier al bekend. */
  function startEras(options, songs, years) {
    const byNumber = new Map(songs.map((s) => [s.cardNumber, { n: s.cardNumber, year: years[s.spotifyId], artist: s.artist, name: s.name }]));
    const decks = Object.fromEntries(
      Object.entries(splitEras([...byNumber.values()])).map(([era, list]) => {
        const d = loadDeck(`${options.sku}-${era}`, list);
        return [era, d.pos + options.names.length + 1 < list.length ? d : newDeck(list)];
      }),
    );
    return dealEras(createGame({ ...options, decks }), (n) => byNumber.get(n));
  }

  /** Spel op de server zetten; lukt dat niet, dan speel je alleen op dit toestel. */
  async function share(g) {
    try {
      const r = await api.newGame(g);
      writeMeta({ code: r.code, rev: r.rev, dirty: false });
      return r.state;
    } catch {
      return g;
    }
  }

  async function resume() {
    if (!game.code) keep(await share(game)); // spel van vóór het delen
    play(true);
  }

  async function join(code, as, player, invite) {
    const r = await api.getGame(code);
    if ((as === 'play' || as === 'phone') && (['bingo', 'beat', 'mic'].includes(r.state.mode) || ownPhones(r.state.mode)) && !(as === 'play' && game?.code === r.code)) {
      if (r.state.players[player]) return go({ name: 'phone', code: r.code, player }, { initial: r, invite });
      return go({ name: 'seat', code: r.code }, { initial: r });
    }
    if (as === 'edit') {
      const { loggedIn } = await api.adminStatus();
      if (!loggedIn) return window.location.replace('/admin');
      return go({ name: 'edit', code: r.code }, { initial: { ...r, state: upgrade(r.state) } });
    }
    if (as === 'phone') return toHome();
    if (as === 'board' || (as === 'host' && ownPhones(r.state.mode))) return go({ name: 'board', code: r.code }, { initial: r });
    if (running(game) && game.code !== r.code && !confirm('Op dit toestel loopt nog een ander spel. Toch meedoen met dit spel?')) return undefined;
    writeMeta({ code: r.code, rev: r.rev, dirty: false });
    keep(upgrade(r.state));
    return play(false);
  }

  // Een ander toestel begon met deze code een spel dat je op je eigen telefoon speelt.
  useEffect(() => {
    if (view.name === 'play' && game?.code && ownPhones(game.mode)) {
      const { code } = game;
      keep(null);
      join(code, 'phone').catch(toHome);
    }
  }, [view.name, game?.mode]);

  // Op het startscherm: spellen die elders gewonnen of beëindigd zijn, niet meer aanbieden.
  useEffect(() => {
    if (view.name !== 'home') return;
    if (game && !running(game)) forget(game.code);
    for (const code of new Set([running(game) && game.code, last?.code].filter(Boolean)))
      api
        .getGame(code)
        .then((r) => {
          if (!running(r.state)) forget(code);
          else setLast((l) => (l?.code === code && l.name === 'phone' && r.state.lead ? { ...l, lead: true } : l));
        })
        .catch((e) => e.status === 404 && forget(code));
  }, [view.name]);

  useEffect(() => {
    if (view.name !== 'reopen') return undefined;
    let timer;
    // Zonder verbinding (net ontgrendeld) blijven proberen; alleen een verdwenen spel gaat naar het menu.
    const reopen = () => join(view.code, view.as || 'board', view.player).catch((e) => (e.status ? toHome() : (timer = setTimeout(reopen, 2000))));
    reopen();
    return () => clearTimeout(timer);
  }, []);

  const dialog = leaving && (
    <LeaveDialog shared={!!leaving.code} busy={ending} onStay={() => setLeaving(null)} onPause={() => {
          setLeaving(null);
          remember();
          toHome();
        }} onEnd={() => end(leaving)} />
  );
  if (view.name === 'reopen')
    return (
      <main className="picker">
        <p className="muted">Verbinden met je spel…</p>
        <button type="button" className="link" onClick={toHome}>
          ‹ Naar het menu
        </button>
      </main>
    );
  if (view.name === 'join')
    return (
      <main className="picker">
        <h1>Meedoen met een spel</h1>
        <JoinForm initial={view.code} onJoin={join} />
        <button type="button" className="link" onClick={toHome}>
          ‹ Naar het menu
        </button>
      </main>
    );
  if (view.name === 'board') return <Board key={view.code} initial={view.initial} onBack={toHome} />;
  if (view.name === 'edit')
    return (
      <RemoteEdit
        key={view.code}
        initial={view.initial}
        onBack={() => {
          save(VIEW, null);
          window.location.href = '/admin';
        }}
      />
    );
  const SeatView = view.initial?.state.mode === 'mic' ? MicSeat : view.initial?.state.mode === 'beat' || view.initial?.state.lead ? BeatSeat : Seat;
  if (view.name === 'seat')
    return (
      <SeatView
        initial={view.initial}
        onPlayer={(player) => join(view.code, 'phone', player, view.invite).catch((e) => alert(e.message))}
        onHost={() => join(view.code, 'host').catch((e) => alert(e.message))}
        onBack={toHome}
      />
    );
  if (view.name === 'phone')
    return (
      <>
        <Phone key={`${view.code}-${view.player}`} initial={view.initial} player={view.player} invite={view.invite} onBack={(g) => leave(g, !!g.lead)} onSwitch={() => join(view.code, 'phone').catch(toHome)} />
        {dialog}
      </>
    );
  if (view.name === 'setup')
    return <Setup sku={view.sku} hasGame={running(game)} onBack={() => toPicker()} onStart={(o) => start(view.sku, o, view.code)} />;
  if (view.name === 'who') return <WhoSetup saved={load(WHO) || { names: load(SETUP)?.names }} onBack={toHome} onStart={startWho} />;
  if (view.name === 'sound') return <SoundSetup saved={load(SOUND) || { names: load(SETUP)?.names }} onBack={toHome} onStart={startSound} />;
  if (view.name === 'party') return <PartySetup saved={load(PARTY)} onBack={toHome} onStart={startParty} />;
  if (view.name === 'risk') return <RiskSetup saved={load(RISK) || { names: load(SETUP)?.names }} onBack={toHome} onStart={startRisk} />;
  if (view.name === 'top') return <TopSetup saved={load(TOP)} names={load(SETUP)?.names} onBack={toHome} onStart={startTop2000} />;
  if (view.name === 'free') return <Free sku={view.sku} onBack={() => toPicker()} />;
  if (view.name === 'beat')
    return (
      <BeatSetup
        sku={view.sku}
        names={load(SETUP)?.names}
        saved={load(BEAT)}
        onSave={(v) => save(BEAT, v)}
        hasGame={running(game)}
        onBack={() => toPicker('beat')}
        onStart={(o) => startBeat(view.sku, o, view.code)}
      />
    );
  if (view.name === 'play' && game?.mode === 'beat')
    return (
      <>
        <BeatPlay key={`beat-${view.id}`} initial={game} invite={view.invite} onBack={() => leave(game, true)} onChange={keep} onNew={() => go({ name: 'beat', sku: game.sku, code: game.code })} />
        {dialog}
      </>
    );
  if (view.name === 'play' && game)
    return (
      <>
        <Play key={view.id} initial={game} host={view.host} onBack={() => leave(game, true)} onChange={keep} onNew={() => go({ name: 'setup', sku: game.sku, code: game.code })} />
        {dialog}
      </>
    );
  if (view.name === 'picker') return <Picker kind={view.kind} onBack={toHome} onPick={(sku) => go({ name: view.kind === 'beat' ? 'beat' : 'setup', sku })} />;
  return (
    <Home
      game={running(game) ? game : null}
      last={last && last.code !== game?.code ? last : null}
      onResume={resume}
      onEnd={() => confirm('Dit spel beëindigen en verwijderen? Het stopt dan voor iedereen.') && end(game)}
      onForget={() => (last.lead ? confirm('Dit spel beëindigen en verwijderen? Het stopt dan voor iedereen.') && end(last) : setLast(null))}
      onBack={() =>
        join(last.code, last.name, last.player).catch(() => {
          alert('Dit spel bestaat niet meer.');
          setLast(null);
        })
      }
      onJoin={join}
      onPick={(kind) => (['top', 'risk', 'party', 'sound', 'who'].includes(kind) ? go({ name: kind }) : toPicker(kind))}
    />
  );
}

createRoot(document.getElementById('root')).render(
  <Safety>
    <Speel />
  </Safety>,
);

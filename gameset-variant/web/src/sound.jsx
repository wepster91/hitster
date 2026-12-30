// Schermen van Wat hoor je?: instellen (met eigen geluiden), de telefoon van een speler en het grote scherm.
import { useEffect, useRef, useState } from 'react';
import { api } from './api.js';
import { act } from './beat.jsx';
import { Celebration } from './fireworks.jsx';
import { MAX_PLAYERS, MODES } from './game.js';
import { InfoButton } from './rules.jsx';
import { isFree } from './seats.js';
import { CodeButton, Qr, Share } from './shared.jsx';
import { BOX_COUNT, MIN_SOUND, PASS, againSound, answersOf, boxText, checkSound, enoughForSound, guessers, hintsOf, judgeSound, keywords, levelsOf, looksRight, nextSound, otherSound, parseBox, played, skipSound, soundOf, soundRound } from './sound.js';
import { MAKERS } from './soundcards.js';
import { playSound, preload, stopSound, toWav, unlockSound } from './soundplay.js';

const names = (g, list) => list.map((i) => g.players[i].name).join(', ').replace(/, ([^,]*)$/, ' en $1');
const points = (n) => `${n} ${n === 1 ? 'punt' : 'punten'}`;
const winText = (g) => `Punten: ${g.players[g.winner].score}`;
const goalText = (g) => (g.goal ? `tot ${g.goal}` : '');
const LONG = ['1 seconde', '2,5 seconde', 'alles, met een hint', 'alles, met twee hints'];

// ---------- eigen geluiden ----------
const base64 = (blob) =>
  new Promise((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(r.result.split(',')[1]);
    r.onerror = () => no(new Error('Het bestand lezen lukt niet.'));
    r.readAsDataURL(blob);
  });

/** Opnemen in de browser; dat mag alleen op een beveiligde pagina (https of deze computer zelf). */
function Recorder({ onSound, onError }) {
  const [rec, setRec] = useState(null);
  const stop = useRef(null);
  useEffect(() => () => stop.current?.(), []);
  async function start() {
    onError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      const r = new MediaRecorder(stream);
      const parts = [];
      let keep = true;
      const timer = setTimeout(() => r.state === 'recording' && r.stop(), 10_000);
      stop.current = () => {
        keep = false;
        if (r.state === 'recording') r.stop();
      };
      r.ondataavailable = (e) => parts.push(e.data);
      r.onstop = () => {
        clearTimeout(timer);
        stream.getTracks().forEach((t) => t.stop());
        stop.current = null;
        if (!keep) return;
        setRec(null);
        onSound(new Blob(parts, { type: r.mimeType }));
      };
      r.start();
      setRec(r);
    } catch (e) {
      onError(e.name === 'NotAllowedError' ? 'De microfoon mag niet gebruikt worden. Sta dat toe in je browser, of kies een bestand.' : 'Opnemen lukt hier niet. Kies een bestand.');
    }
  }
  return (
    <button type="button" className={rec ? 'primary' : 'secondary'} onClick={() => (rec ? rec.stop() : start())}>
      {rec ? '■ Stop de opname' : '● Neem op'}
    </button>
  );
}

function AddSound({ onAdded, onClose }) {
  const [clip, setClip] = useState(null); // { blob, url }
  const [answer, setAnswer] = useState('');
  const [hints, setHints] = useState(['', '']);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const canRecord = !!(window.isSecureContext && navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
  useEffect(() => () => clip && URL.revokeObjectURL(clip.url), [clip]);
  async function work(fn) {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  }
  const take = (file) =>
    file &&
    work(async () => {
      const blob = await toWav(file);
      setClip({ blob, url: URL.createObjectURL(blob) });
    });
  const save = () => work(async () => onAdded((await api.addSound({ answer, hints, audio: await base64(clip.blob) })).sounds));
  return (
    <div className="own-add">
      <p className="muted small">{canRecord ? 'Neem een geluid op of kies een bestand.' : 'Neem het geluid op met de opname-app van je telefoon (bij een iPhone: Dictafoon, en bewaar het in Bestanden). Kies het daarna hier. Een filmpje met het geluid mag ook.'} Van een lange opname blijven de eerste 8 seconden over.</p>
      <div className="own-take">
        {canRecord && <Recorder onSound={take} onError={setError} />}
        <label className="secondary file">
          Kies een bestand
          <input type="file" accept="audio/*,video/*,.m4a,.mp3,.wav" onChange={(e) => take(e.target.files[0])} />
        </label>
      </div>
      {clip && <audio controls src={clip.url} aria-label="Beluister je geluid" />}
      <input type="text" maxLength={60} value={answer} placeholder="Wat is het? Bijvoorbeeld: de kliko" aria-label="Wat is het geluid?" autoComplete="off" onChange={(e) => setAnswer(e.target.value)} />
      {hints.map((h, i) => (
        <input key={i} type="text" maxLength={140} value={h} placeholder={i ? 'Duidelijke hint (mag leeg)' : 'Vage hint (mag leeg)'} aria-label={i ? 'Duidelijke hint' : 'Vage hint'} autoComplete="off" onChange={(e) => setHints(hints.map((x, j) => (j === i ? e.target.value : x)))} />
      ))}
      {error && <p className="notice bad">{error}</p>}
      <div className="own-take">
        <button type="button" className="secondary" onClick={onClose}>
          Annuleer
        </button>
        <button type="button" className="primary" disabled={busy || !clip || !answer.trim()} onClick={save}>
          {busy ? 'Bezig…' : 'Bewaar'}
        </button>
      </div>
    </div>
  );
}

/** Alleen voor de beheerder, want de site is openbaar: kijkt of je bent aangemeld en haalt dan de gegevens op. */
function useAdmin(load) {
  const [state, setState] = useState('load'); // load | login | setup | ok | error
  const [error, setError] = useState(null);
  async function open() {
    setError(null);
    try {
      const s = await api.adminStatus();
      if (!s.loggedIn) return setState(s.configured ? 'login' : 'setup');
      await load();
      return setState('ok');
    } catch (e) {
      setError(e.message);
      return setState('error');
    }
  }
  useEffect(() => {
    open();
  }, []);
  return { state, error, setError, open };
}

function Login({ admin: { state, open, setError }, children }) {
  const [password, setPassword] = useState('');
  async function login() {
    setError(null);
    try {
      await api.adminLogin(password);
      setPassword('');
      await open();
    } catch (e) {
      setError(e.message);
    }
  }
  if (state === 'setup') return <p className="muted small">Kies eerst een beheerwachtwoord op de pagina /admin. {children}</p>;
  if (state !== 'login') return null;
  return (
    <>
      <p className="muted small">Meld je aan met je beheerwachtwoord. {children}</p>
      <div className="own-take">
        <input type="password" value={password} placeholder="Beheerwachtwoord" aria-label="Beheerwachtwoord" autoComplete="current-password" onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), password && login())} />
        <button type="button" className="secondary" disabled={!password} onClick={login}>
          Aanmelden
        </button>
      </div>
    </>
  );
}

/** Eigen antwoorden en hints bij de thuiseditie; ze staan alleen op de eigen server. */
function BoxAnswers() {
  const [text, setText] = useState('');
  const [saved, setSaved] = useState('');
  const [edit, setEdit] = useState(false);
  const [done, setDone] = useState(false);
  const take = ({ cards }) => {
    const t = boxText(cards);
    setText(t);
    setSaved(t);
  };
  const admin = useAdmin(async () => take(await api.boxCards()));
  const { cards, bad } = parseBox(text);
  const count = Object.keys(parseBox(saved).cards).length;
  async function save() {
    admin.setError(null);
    try {
      take(await api.saveBoxCards(cards));
      setEdit(false);
      setDone(true);
    } catch (e) {
      admin.setError(e.message);
    }
  }
  return (
    <fieldset className="own-sounds">
      <legend>Antwoorden en hints van je kaartjes</legend>
      <Login admin={admin}>Dan onthoudt de app de antwoorden die jullie intypen, en kun je ze hier vooraf invullen.</Login>
      {admin.state === 'ok' && !edit && (
        <>
          <p className="muted small">
            {done ? 'Bewaard. ' : ''}
            {count} van de {BOX_COUNT} kaartjes ingevuld. Typt de spelleider tijdens het spel een antwoord, dan komt dat er vanzelf bij. De lijst staat alleen op je eigen server.
          </p>
          <button type="button" className="secondary" onClick={() => (setEdit(true), setDone(false))}>
            Antwoorden en hints invullen
          </button>
        </>
      )}
      {edit && (
        <div className="own-add">
          <p className="muted small">Eén kaartje per regel: nummer | antwoord | hint 1 | hint 2. De hints mag je weglaten.</p>
          <textarea rows={10} value={text} spellCheck={false} placeholder={'12 | De kliko buiten zetten | Dit doe je elke week | Hij is grijs of groen'} aria-label="Antwoorden en hints, één kaartje per regel" onChange={(e) => setText(e.target.value)} />
          {bad.length > 0 && <p className="notice bad">Deze {bad.length === 1 ? 'regel klopt' : 'regels kloppen'} niet of het nummer staat er dubbel: {bad.slice(0, 8).join(', ')}. Begin elke regel met een nummer van 1 tot en met {BOX_COUNT}.</p>}
          <div className="own-take">
            <button type="button" className="secondary" onClick={() => (setText(saved), setEdit(false))}>
              Annuleer
            </button>
            <button type="button" className="primary" disabled={bad.length > 0 || text === saved} onClick={save}>
              Bewaar
            </button>
          </div>
        </div>
      )}
      {admin.error && <p className="notice bad">{admin.error}</p>}
    </fieldset>
  );
}

/** Eigen geluiden bekijken, toevoegen en verwijderen. */
function OwnSounds({ list, setList, use, setUse }) {
  const [adding, setAdding] = useState(false);
  const admin = useAdmin(async () => setList((await api.ownSounds()).sounds));
  const { state, error, setError } = admin;
  useEffect(() => stopSound, []);
  const remove = async (s) => {
    if (!confirm(`"${s.answer}" verwijderen?`)) return;
    try {
      setList((await api.removeSound(s.id)).sounds);
    } catch (e) {
      setError(e.message);
    }
  };
  return (
    <fieldset className="own-sounds">
      <legend>Eigen geluiden</legend>
      <Login admin={admin}>Dan kun je eigen geluiden toevoegen en mee laten spelen. Zonder aanmelden speel je met de geluiden uit de app.</Login>
      {state === 'ok' && (
        <>
          {list.length > 0 && (
            <label className="own-use">
              <input type="checkbox" checked={use} onChange={(e) => setUse(e.target.checked)} /> Speel mee met {list.length === 1 ? 'dit eigen geluid' : `deze ${list.length} eigen geluiden`}
            </label>
          )}
          <ul>
            {list.map((s) => (
              <li key={s.id}>
                <button type="button" aria-label={`Beluister ${s.answer}`} onClick={() => playSound(`/api/sounds/${s.id}.wav`).catch((e) => setError(e.message))}>
                  ▶
                </button>
                <span>{s.answer}</span>
                <button type="button" aria-label={`Verwijder ${s.answer}`} onClick={() => remove(s)}>
                  ✕
                </button>
              </li>
            ))}
          </ul>
          {adding ? (
            <AddSound
              onClose={() => setAdding(false)}
              onAdded={(l) => {
                setList(l);
                setUse(true);
                setAdding(false);
              }}
            />
          ) : (
            <button type="button" className="secondary" onClick={() => setAdding(true)}>
              + Geluid toevoegen
            </button>
          )}
        </>
      )}
      {error && <p className="notice bad">{error}</p>}
    </fieldset>
  );
}

export function SoundSetup({ saved, onBack, onStart }) {
  const [list, setList] = useState(() => Array.from({ length: Math.min(MAX_PLAYERS, Math.max(3, saved?.names?.length || 0)) }, (_, i) => saved?.names?.[i] ?? ''));
  const [goal, setGoal] = useState(saved?.goal === undefined ? 15 : saved.goal);
  const [own, setOwn] = useState([]);
  const [use, setUse] = useState(true);
  const [box, setBox] = useState(!!saved?.box);
  const [busy, setBusy] = useState(false);
  const count = (n) => setList((l) => Array.from({ length: n }, (_, i) => l[i] ?? ''));
  return (
    <main className="setup">
      <button type="button" className="link" onClick={onBack}>
        ‹ Menu
      </button>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          stopSound();
          await onStart({ names: list, goal, box, own: use && !box ? own : [] });
          setBusy(false);
        }}
      >
        <h1>
          {MODES.sound.name} <InfoButton mode="sound" />
        </h1>
        <p className="muted beat-music">Raad het geluid na één seconde. Weet niemand het, dan komen er een langer stuk en hints. Iedereen typt op zijn eigen telefoon.</p>
        <fieldset>
          <legend>
            Spelers ({MIN_SOUND} tot {MAX_PLAYERS})
          </legend>
          <p className="muted small">Namen mag je leeg laten: iedereen vult na het scannen zijn eigen naam in.</p>
          <div className="stepper">
            <button type="button" aria-label="Eén minder" disabled={list.length <= MIN_SOUND} onClick={() => count(list.length - 1)}>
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
          <legend>Hoeveel punten om te winnen?</legend>
          <div className="own-goal" role="group" aria-label="Punten om te winnen">
            {[10, 15, 25, null].map((n) => (
              <button key={n} type="button" aria-pressed={goal === n} onClick={() => setGoal(n)}>
                {n ?? 'Geen einde'}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Welke geluiden?</legend>
          <label className={`option ${box ? '' : 'on'}`}>
            <input type="radio" checked={!box} onChange={() => setBox(false)} />
            <span>
              <strong>Geluiden uit de app</strong>
              <small>100 geluiden met hints, en je eigen opnames. Begint met 1 seconde.</small>
            </span>
          </label>
          <label className={`option ${box ? 'on' : ''}`}>
            <input type="radio" checked={box} onChange={() => setBox(true)} />
            <span>
              <strong>Het Geluid thuiseditie</strong>
              <small>{BOX_COUNT} geluiden via een QR-code, zoals op de kaartjes uit de doos. Geluid en antwoord komen van de site van Qmusic.</small>
            </span>
          </label>
        </fieldset>
        {box && <BoxAnswers />}
        {!box && <OwnSounds {...{ list: own, setList: setOwn, use, setUse }} />}
        <footer>
          <button type="submit" className="primary" disabled={busy}>
            {busy ? 'Bezig…' : 'Start'}
          </button>
        </footer>
      </form>
    </main>
  );
}

// ---------- spelen ----------
/** Hoe ver zijn we: vier stappen met hun punten. */
const Steps = ({ game }) => (
  <ol className="sound-steps" style={{ gridTemplateColumns: `repeat(${levelsOf(game).length}, 1fr)` }} aria-label={`${game.box ? '' : `Je hoort ${LONG[game.level]}, `}goed is ${points(levelsOf(game)[game.level].points)}`}>
    {levelsOf(game).map((l, i) => (
      <li key={i} className={i === game.level ? 'on' : i < game.level ? 'past' : ''}>
        <strong>{l.points}</strong>
        <small>{(game.box ? ['geluid', 'hint 1', 'hint 2'] : ['1 sec', '2,5 sec', 'hint 1', 'hint 2'])[i]}</small>
      </li>
    ))}
  </ol>
);
const Hints = ({ game }) => hintsOf(game).map((h, i) => (
  <p key={i} className="sound-hint">
    <small>Hint {i + 1}</small>
    {h}
  </p>
));
const Tried = ({ game }) => game.tried.length > 0 && (
  <div className="sound-tried">
    <small>Niet goed:</small>
    {game.tried.map((t) => (
      <span key={t}>{t}</span>
    ))}
  </div>
);
const Wave = ({ on }) => (
  <span className={`sound-wave ${on ? 'on' : ''}`} aria-hidden="true">
    {Array.from({ length: 9 }, (_, i) => (
      <i key={i} style={{ '--h': [0.3, 0.6, 0.9, 0.5, 1, 0.6, 0.8, 0.5, 0.3][i], animationDelay: `${i * -0.13}s` }} />
    ))}
  </span>
);
function Answer({ game }) {
  const s = soundOf(game);
  const by = s.n === undefined ? null : MAKERS[s.n];
  if (s.link)
    return (
      <div className="sound-answer">
        <small>{s.answer ? 'Het was' : 'Het antwoord zie je bij'}</small>
        <strong>{s.answer || `Geluid ${s.nr}`}</strong>
        <a href={s.link} target="_blank" rel="noopener">
          Bekijk het filmpje bij Het Geluid
        </a>
      </div>
    );
  return (
    <div className="sound-answer">
      <small>Het was</small>
      <strong>{s.answer}</strong>
      {by && <small>Opname: {by[0]} via Freesound ({by[1]})</small>}
    </div>
  );
}
const Scores = ({ game }) => (
  <div className="scores">
    {game.players.map((p, i) => !isFree(p) && (
      <button key={i} type="button" disabled className={game.winner === i || (game.winner === null && game.points[i]) ? 'got' : game.winner === null && i === game.turn ? 'on' : ''}>
        <span className="who">
          {p.name}
          {game.winner === null && i === game.turn && <small className="jury" role="img" aria-label="spelleider"> ★</small>}
        </span>
        <strong>{p.score}</strong>
      </button>
    ))}
  </div>
);
function resultLine(g, me) {
  const won = Object.keys(g.points).map(Number);
  if (!won.length) return 'Niemand heeft het geraden';
  const p = points(levelsOf(g)[g.level].points);
  return won.includes(me) ? `Goed! ${p}` : `${names(g, won)} ${won.length > 1 ? 'hebben' : 'heeft'} het goed: ${p}`;
}

/** Speelt het geluid op dit toestel en houdt bij of het klinkt. */
function usePlayer(url) {
  const [on, setOn] = useState(false);
  const [error, setError] = useState(null);
  useEffect(() => {
    setError(null);
    if (url) preload(url).catch((e) => setError(e.message));
  }, [url]);
  useEffect(() => stopSound, []);
  async function play(secs) {
    setOn(true);
    setError(null);
    try {
      await playSound(url, secs);
    } catch (e) {
      if (e.name !== 'AbortError') setError(e.name === 'NotAllowedError' ? 'Tik nog een keer om het geluid te horen.' : e.message);
    }
    setOn(false);
  }
  return { on, error, play };
}

export function SoundPhone({ game, player: me, sent, status, party, endParty, invite, onBack, onSwitch }) {
  const [sharing, setSharing] = useState(!!invite);
  const [text, setText] = useState('');
  const [edit, setEdit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [marks, setMarks] = useState({}); // spelleider: zelf aangetikt goed of fout
  const sound = soundOf(game);
  const { on, error: playError, play } = usePlayer(sound.url);
  const key = soundRound(game);
  const playing = game.winner === null;
  const phase = playing ? game.phase : 'done';
  const leading = playing && game.turn === me;
  const leader = game.players[game.turn].name;
  const level = levelsOf(game)[game.level];
  const list = guessers(game);
  const given = answersOf(game, sent);
  const mine = given[me];
  const waiting = list.filter((i) => !(i in given));
  const enough = enoughForSound(game);
  const [known, setKnown] = useState({}); // uit de eigen lijst op de server
  const [typed, setTyped] = useState(null); // thuiseditie: antwoord en hint die de spelleider typt
  const [hintText, setHint] = useState(null);
  const hint = hintText ?? known.hints?.[game.level] ?? '';
  const typing = typed ?? (game.answer || known.answer || '');
  const judging = game.box ? { ...sound, ok: keywords(typing) } : sound;
  const isRight = (i) => marks[i] ?? looksRight(judging, given[i]);
  const right = phase === 'check' ? list.filter((i) => i in given && given[i] !== PASS && isRight(i)) : [];
  const lastStep = game.level + 1 >= levelsOf(game).length;

  useEffect(() => {
    setTyped(null);
    setKnown({});
    if (!game.box || !leading) return undefined;
    let on = true;
    api.boxCard(game.code).then((c) => on && setKnown(c)).catch(() => {}); // zonder lijst typt de spelleider het zelf
    return () => (on = false);
  }, [game.round, game.deck.pos, leading]);
  useEffect(() => {
    setHint(null);
    setText('');
    setEdit(false);
    setMarks({});
    setError(null);
  }, [key]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [key, phase]);
  useEffect(() => {
    if (phase !== 'ask') stopSound();
  }, [phase, key]);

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
  const change = (fn) => run(() => act(game.code, (g, answers) => (g.mode === 'sound' && soundRound(g) === key && g.phase === game.phase && g.winner === game.winner ? fn(g, answers) : g)));
  const send = (value) =>
    run(async () => {
      await api.answer(game.code, { player: me, round: key, value });
      setEdit(false);
    });
  function hear(here) {
    if (here) play(level.secs); // meteen op de tik, anders mag het niet van iOS
    if (!here || !game.plays) change(played);
  }

  let title;
  if (!playing) title = `${game.players[game.winner].name} wint!`;
  else if (phase === 'result') title = resultLine(game, me);
  else if (phase === 'check') title = leading ? 'Wie heeft het goed?' : `${leader} kijkt de antwoorden na`;
  else if (leading) title = 'Jij bent de spelleider';
  else title = game.plays ? 'Wat hoor je?' : 'Luister goed…';

  return (
    <main className={`play beat phone sound ${leading ? 'leading' : ''}`}>
      {party && !playing && <Celebration name={game.players[game.winner].name} detail={winText(game)} onClose={endParty} />}
      {sharing && <Share code={game.code} players onClose={() => setSharing(false)} />}
      <header>
        <button type="button" className="link" onClick={onBack}>
          ‹ Menu
        </button>
        <div>
          <strong>
            {game.players[me].name} <InfoButton mode="sound" />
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
          {phase === 'ask' && !leading && <small className="era-line">★ {leader} is de spelleider</small>}
        </h1>
        {status === 'offline' && <div className="notice">Even geen verbinding. We proberen het vanzelf opnieuw.</div>}
        {(error || (leading && playError)) && <div className="notice bad">{error || playError}</div>}
        {phase === 'ask' && !enough && <p className="notice">Wacht tot er minstens {MIN_SOUND} spelers meedoen. Tik bovenaan op de spelcode om iemand te laten scannen.</p>}
        {(phase === 'ask' || phase === 'check') && <Steps game={game} />}

        {leading && game.box && (phase === 'ask' || phase === 'check') && enough && (
          <>
            {phase === 'ask' && (
              <>
                <a className="sound-play" href={sound.link} target="_blank" rel="noopener">
                  <Wave on={false} />
                  Open geluid {sound.nr}
                </a>
                <p className="beat-hint">Speel daar het geluid af. Tik er op Toon antwoord om het antwoord zelf te zien, en laat je scherm aan niemand zien. Kom daarna hier terug.</p>
              </>
            )}
            <input className="sound-type" type="text" maxLength={80} value={typing} placeholder="Typ het antwoord (mag leeg)" aria-label="Het antwoord, alleen voor jou" autoComplete="off" onChange={(e) => setTyped(e.target.value)} />
            <p className="muted small">{known.answer ? 'Dit antwoord komt uit jullie eigen lijst. Alleen jij ziet het.' : 'Typ je het antwoord, dan helpt de app met nakijken en hints, en ziet iedereen het aan het eind.'}</p>
          </>
        )}
        {leading && !game.box && phase === 'ask' && enough && (
          <>
            <div className="sound-answer secret">
              <small>Alleen voor jou: het is</small>
              <strong>{sound.answer}</strong>
            </div>
            <button type="button" className="sound-play" disabled={on || busy} onClick={() => hear(!game.speaker)}>
              <Wave on={on} />
              {game.plays ? 'Speel nog een keer' : 'Speel het geluid'} ({game.level < 2 ? LONG[game.level] : 'alles'})
            </button>
            {game.speaker ? (
              <button type="button" className="link" disabled={on} onClick={() => hear(true)}>
                Klinkt het niet op het grote scherm? Speel het hier
              </button>
            ) : (
              <p className="beat-hint">Het geluid komt uit deze telefoon. Zet hem hard. Of open het scorebord op een tv en tik daar op "Geluid via dit scherm".</p>
            )}
          </>
        )}
        {(phase === 'ask' || phase === 'check') && <Hints game={game} />}

        {phase === 'ask' && !leading && enough && (game.plays === 0 ? (
          <Wave on />
        ) : mine === undefined || edit ? (
          <form
            className="answer text"
            onSubmit={(e) => {
              e.preventDefault();
              if (text.trim() && !busy) send(text.trim());
            }}
          >
            <input type="text" maxLength={60} value={text} placeholder="Ik hoor…" aria-label="Wat hoor je?" autoComplete="off" onChange={(e) => setText(e.target.value)} />
            <button type="submit" className="send" disabled={!text.trim() || busy}>
              {text.trim() ? 'Verstuur' : 'Vul eerst je antwoord in'}
            </button>
            <button type="button" className="secondary" disabled={busy} onClick={() => send(PASS)}>
              Geen idee
            </button>
          </form>
        ) : (
          <p className="my-answer">
            Jouw antwoord: <strong>{mine === PASS ? 'geen idee' : mine}</strong>
            <button type="button" className="link" onClick={() => (setText(mine === PASS ? '' : mine), setEdit(true))}>
              Wijzig
            </button>
          </p>
        ))}
        {phase === 'ask' && enough && game.plays > 0 && <p className="beat-hint">{waiting.length ? `Nog bezig: ${names(game, waiting)}` : '✓ Alle antwoorden zijn binnen'}</p>}

        {phase === 'check' && (
          <>
            {leading && !game.box && (
              <div className="sound-answer secret">
                <small>Alleen voor jou: het is</small>
                <strong>{sound.answer}</strong>
              </div>
            )}
            <ul className="sound-check">
              {list.map((i) => {
                const none = !(i in given) || given[i] === PASS;
                return (
                  <li key={i}>
                    <span>
                      <small>{game.players[i].name}</small>
                      <strong>{none ? (i in given ? 'geen idee' : 'geen antwoord') : given[i]}</strong>
                    </span>
                    {leading && !none && (
                      <button type="button" aria-pressed={isRight(i)} className={isRight(i) ? 'yes' : 'no'} onClick={() => setMarks({ ...marks, [i]: !isRight(i) })}>
                        {isRight(i) ? '✓ Goed' : '✕ Fout'}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
            {leading && list.some((i) => given[i] && given[i] !== PASS) && <p className="beat-hint">{game.box && !typing ? 'Tik op Fout als iemand het toch goed heeft.' : 'De app doet een voorstel. Tik op Goed of Fout om het te wijzigen.'}</p>}
            {leading && game.box && !right.length && !lastStep && <input className="sound-type" type="text" maxLength={140} value={hint} placeholder={`Hint ${game.level + 1} voor iedereen (mag leeg)`} aria-label={`Hint ${game.level + 1} voor iedereen`} autoComplete="off" onChange={(e) => setHint(e.target.value)} />}
          </>
        )}
        {phase === 'result' && <Answer game={game} />}
        {(phase === 'ask' || phase === 'check' || phase === 'result') && <Tried game={game} />}
        {playing && !leading && (
          <button type="button" className="link beat-skip" onClick={() => confirm(`Reageert ${leader} niet? Dan neemt de volgende speler het over.`) && change(skipSound)}>
            {leader} reageert niet?
          </button>
        )}
      </div>
      {(leading || !playing) && (
        <footer>
          {phase === 'ask' && enough && game.plays > 0 && (
            <button type="button" className={waiting.length ? 'secondary' : 'primary'} disabled={busy} onClick={() => change((g, answers) => checkSound(g, answers, game.box ? typing : undefined))}>
              {waiting.length ? 'Niet langer wachten: nakijken' : 'Antwoorden nakijken'}
            </button>
          )}
          {phase === 'ask' && enough && (
            <button type="button" className="secondary" disabled={busy} onClick={() => change(otherSound)}>
              Ander geluid
            </button>
          )}
          {phase === 'ask' && (!game.plays || (game.box && game.level === 0)) && (
            <button type="button" className="secondary" onClick={() => setSharing(true)}>
              + Speler toevoegen
            </button>
          )}
          {phase === 'check' && (
            <button type="button" className="primary" disabled={busy} onClick={() => change((g) => judgeSound(g, right, game.box ? { answer: typing, hint } : undefined))}>
              {right.length ? `${names(game, right)}: ${points(level.points)}` : lastStep ? 'Niemand goed: toon het antwoord' : `Niemand goed: ${(game.box ? ['geef een hint', 'geef nog een hint'] : ['langer stuk laten horen', 'alles met een hint', 'nog een hint'])[game.level]}`}
            </button>
          )}
          {phase === 'result' && (
            <>
              <button type="button" className="primary" disabled={busy} onClick={() => change(nextSound)}>
                {nextSound(game).winner !== null ? 'Naar de uitslag' : 'Volgende ronde'}
              </button>
              {!game.box && (
                <button type="button" className="secondary" disabled={on} onClick={() => play(null)}>
                  Luister nog een keer
                </button>
              )}
            </>
          )}
          {!playing && (
            <button type="button" className="primary" disabled={busy} onClick={() => run(() => act(game.code, (g) => (g.mode === 'sound' ? againSound(g) : g)))}>
              Nog een keer spelen
            </button>
          )}
        </footer>
      )}
    </main>
  );
}

/** Groot scherm: speelt het geluid zodra de spelleider dat vraagt; toont nooit het antwoord te vroeg. */
export function SoundBoard({ game, sent, status, party, endParty, onBack }) {
  const [speaker, setSpeaker] = useState(false); // speelt dit scherm het geluid?
  const [error, setError] = useState(null);
  const { on, error: playError, play } = usePlayer(soundOf(game).url);
  const playing = game.winner === null;
  const phase = playing ? game.phase : 'done';
  const given = answersOf(game, sent);
  const list = guessers(game);
  const ask = `${game.id}:${game.round}:${game.deck.pos}:${game.plays}`;
  const heard = useRef(ask);
  useEffect(() => {
    if (heard.current === ask) return;
    heard.current = ask;
    if (speaker && !game.box && game.plays && phase === 'ask') play(levelsOf(game)[game.level].secs);
  }, [ask]);
  useEffect(() => {
    if (phase === 'check' || phase === 'done') stopSound();
  }, [phase]);
  async function toggle() {
    setError(null);
    try {
      if (!speaker) await unlockSound();
      await act(game.code, (g) => (g.mode === 'sound' ? { ...g, speaker: !speaker } : g));
      setSpeaker(!speaker);
    } catch (e) {
      setError(e.name === 'NotAllowedError' ? 'Dit scherm mag nog geen geluid maken. Tik nog een keer.' : e.message);
    }
  }
  const title = !playing ? `${game.players[game.winner].name} wint!` : phase === 'result' ? resultLine(game, null) : phase === 'check' ? 'Wie heeft het goed?' : 'Wat hoor je?';
  return (
    <main className="board beat sound">
      {party && !playing && <Celebration name={game.players[game.winner].name} detail={winText(game)} onClose={endParty} />}
      <header>
        <button type="button" className="link" onClick={onBack}>
          ‹ Menu
        </button>
        <div>
          <strong>
            {MODES.sound.name} <InfoButton mode="sound" />
          </strong>
          <CodeButton code={game.code} status={status} />
        </div>
        <span className="muted">{goalText(game)}</span>
      </header>
      <h1 className="turn">{title}</h1>
      <div className="board-body">
        <div className="board-card">
          {(phase === 'ask' || phase === 'check') && <Steps game={game} />}
          {game.box && phase === 'ask' && (
            <div className="sound-qr">
              <Qr link={soundOf(game).link} label={`QR-code van geluid ${soundOf(game).nr}`} />
              <p>
                <strong>Geluid {soundOf(game).nr}</strong>
                {game.players[game.turn].name} is de spelleider en scant de code. De rest scant niet: op die pagina staat ook het antwoord.
              </p>
            </div>
          )}
          {game.box && (phase === 'ask' || phase === 'result') && (
            <a className="sound-open" href={soundOf(game).link} target="_blank" rel="noopener">
              {phase === 'ask' ? '♪ Speel het geluid af op dit scherm' : 'Toon het antwoord op dit scherm'}
            </a>
          )}
          {phase === 'ask' && !game.box && <Wave on={on} />}
          {phase === 'ask' && !game.plays && <p className="beat-hint">{game.players[game.turn].name} is de spelleider en start het geluid</p>}
          {(phase === 'ask' || phase === 'check') && <Hints game={game} />}
          {phase === 'result' && <Answer game={game} />}
          {phase !== 'done' && <Tried game={game} />}
          {(error || playError) && <p className="notice bad">{error || playError}</p>}
          {!game.box && (
            <button type="button" className={speaker ? 'secondary' : 'primary'} onClick={toggle}>
              {speaker ? '♪ Geluid komt uit dit scherm. Uitzetten' : '♪ Geluid via dit scherm'}
            </button>
          )}
        </div>
        <ol className="board-players">
          {game.players.map((p, i) => !isFree(p) && (
            <li key={i} className={game.winner === i || (playing && game.points[i]) ? 'got' : playing && i === game.turn ? 'on' : ''}>
              <div>
                <span>
                  {p.name}
                  {playing && <small className="board-answer">{i === game.turn ? '★ spelleider' : !list.includes(i) || !(i in given) ? '' : phase === 'ask' ? '✓ ingevuld' : given[i] === PASS ? 'geen idee' : given[i]}</small>}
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

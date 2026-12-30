// Houdt een spel gelijk tussen toestellen via de server. De server bewaart de
// laatste versie; bij gelijktijdige wijzigingen wint wie het eerst was.
import { useEffect, useRef, useState } from 'react';
import { api } from './api.js';
import { receiveDrawing } from './drawing.js';

const META = 'hitster.speel.sync'; // { code, rev, dirty } van het spel op dit toestel
const LOST_MS = 20_000; // de server laat elke 8 seconden iets horen
export const CLIENT = Math.random().toString(36).slice(2);

export function readMeta(code) {
  try {
    const m = JSON.parse(localStorage.getItem(META));
    return m && m.code === code ? m : { code, rev: 0, dirty: true };
  } catch {
    return { code, rev: 0, dirty: true };
  }
}
export function writeMeta(meta) {
  try {
    localStorage.setItem(META, JSON.stringify(meta));
  } catch {
    /* opslag geblokkeerd */
  }
}

/** Is de app op de server bijgewerkt, dan deze pagina verversen; één keer per versie. */
function refreshIfOld(build) {
  const own = document.querySelector('script[type="module"][src]')?.getAttribute('src');
  if (!build || !own || own === build || document.activeElement?.matches('input, select, textarea')) return;
  try {
    if (sessionStorage.getItem('hitster.speel.versie') === build) return;
    sessionStorage.setItem('hitster.speel.versie', build);
  } catch {
    return;
  }
  window.location.reload();
}

/**
 * remote: het spel van een ander toestel bijwerken, zonder het eigen spel op dit toestel te raken.
 * @returns {[object, Function, 'local'|'ok'|'offline', object]} spel, setter, verbinding en
 *   antwoorden die spelers op hun eigen telefoon gaven (Bingo)
 */
export function useSync(initial, { readOnly = false, remote = false, rev: startRev } = {}) {
  const [game, setGame] = useState(initial);
  const [status, setStatus] = useState(initial.code ? 'ok' : 'local');
  const [answers, setAnswers] = useState({});
  const [clock, setClock] = useState(null); // Bingo-klok: { startedAt uit de stand, at: begin op de klok van dit toestel }
  const code = initial.code;
  const meta = useRef(null);
  if (!meta.current) meta.current = readOnly || remote ? { rev: startRev, dirty: false } : readMeta(code);
  const rev = useRef(meta.current.rev);
  const synced = useRef(meta.current.dirty ? null : initial); // laatste versie die de server ook heeft
  const latest = useRef(game);
  latest.current = game;
  const busy = useRef(false);
  const retry = useRef(0);
  const dead = useRef(false);

  const dirty = () => !readOnly && latest.current !== synced.current;
  const note = () => !readOnly && !remote && writeMeta({ code, rev: rev.current, dirty: dirty() });

  function accept(remote) {
    rev.current = remote.rev;
    synced.current = remote.state;
    latest.current = remote.state;
    setGame(remote.state);
    note();
  }

  async function push() {
    if (!code || busy.current || dead.current || !dirty()) return;
    busy.current = true;
    clearTimeout(retry.current);
    const sent = latest.current;
    try {
      const r = await api.putGame(code, { rev: rev.current, state: sent, client: CLIENT });
      rev.current = r.rev;
      synced.current = sent;
      setStatus('ok');
      note();
    } catch (e) {
      if (e.status === 409) {
        setStatus('ok');
        accept(e.body);
      } else {
        setStatus('offline');
        retry.current = setTimeout(push, 3000);
      }
    }
    busy.current = false;
    if (dirty() && !retry.current) push();
    else if (dirty() && synced.current === sent) push();
  }

  function receive(remote) {
    if (!dirty() && !busy.current) refreshIfOld(remote.build);
    const { startedAt } = remote.state;
    if (startedAt && Number.isFinite(remote.clock)) setClock((c) => (c?.startedAt === startedAt ? c : { startedAt, at: Date.now() - remote.clock }));
    setAnswers(remote.answers || {});
    setStatus('ok');
    if (remote.rev <= rev.current) return dirty() && push();
    if (busy.current) return undefined; // het lopende verzoek lost dit op
    if (dirty()) return push(); // server antwoordt met de nieuwste versie
    return accept(remote);
  }

  // Eigen wijzigingen versturen.
  useEffect(() => {
    if (!code) return;
    note();
    push();
  }, [game]);

  // Wijzigingen van anderen ontvangen.
  useEffect(() => {
    if (!code) return undefined;
    dead.current = false;
    let source;
    let heard = Date.now(); // laatste levensteken van de server
    let tried = 0; // laatste poging om te verbinden
    let ticked = Date.now();
    const connect = () => {
      source?.close();
      tried = heard = Date.now();
      const mine = new EventSource(`/api/games/${code}/events?client=${CLIENT}`);
      source = mine;
      mine.onmessage = (e) => {
        if (source !== mine) return;
        heard = Date.now();
        receive(JSON.parse(e.data));
      };
      mine.addEventListener('beat', (e) => {
        if (source !== mine) return;
        heard = Date.now();
        setStatus('ok');
        if (Number(e.data) > rev.current && !busy.current) connect(); // iets gemist
      });
      mine.addEventListener('draw', (e) => source === mine && receiveDrawing(JSON.parse(e.data)));
      mine.onerror = () => source === mine && setStatus('offline');
    };
    connect();
    // Een vergrendelde telefoon of iPad verliest de verbinding, soms zonder melding, en Safari
    // probeert het niet altijd zelf opnieuw. Daarom elke seconde kijken of er nog leven in zit.
    const guard = setInterval(() => {
      const now = Date.now();
      const slept = now - ticked > 4000; // de klok stond stil: het toestel sliep
      ticked = now;
      if (document.visibilityState !== 'visible') return;
      const lost = source.readyState === 2 && now - tried > 2000;
      if (slept || lost || now - heard > LOST_MS) connect();
    }, 1000);
    const wake = () => document.visibilityState === 'visible' && Date.now() - tried > 500 && connect();
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('pageshow', wake);
    window.addEventListener('online', connect);
    return () => {
      dead.current = true;
      clearTimeout(retry.current);
      clearInterval(guard);
      source.close();
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('pageshow', wake);
      window.removeEventListener('online', connect);
    };
  }, []);

  // Zelf gestart, of nog niets van de server gehoord: dan de tijd uit de stand.
  const startedAt = game.startedAt ? (clock?.startedAt === game.startedAt ? clock.at : game.startedAt) : null;
  return [game, setGame, status, answers, startedAt];
}

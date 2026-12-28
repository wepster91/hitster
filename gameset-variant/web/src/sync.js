// Houdt een spel gelijk tussen toestellen via de server. De server bewaart de
// laatste versie; bij gelijktijdige wijzigingen wint wie het eerst was.
import { useEffect, useRef, useState } from 'react';
import { api } from './api.js';

const META = 'hitster.speel.sync'; // { code, rev, dirty } van het spel op dit toestel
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

/**
 * remote: het spel van een ander toestel bijwerken, zonder het eigen spel op dit toestel te raken.
 * @returns {[object, Function, 'local'|'ok'|'offline', object]} spel, setter, verbinding en
 *   antwoorden die spelers op hun eigen telefoon gaven (Bingo)
 */
export function useSync(initial, { readOnly = false, remote = false, rev: startRev } = {}) {
  const [game, setGame] = useState(initial);
  const [status, setStatus] = useState(initial.code ? 'ok' : 'local');
  const [answers, setAnswers] = useState({});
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
    const connect = () => {
      source?.close();
      source = new EventSource(`/api/games/${code}/events?client=${CLIENT}`);
      source.onmessage = (e) => receive(JSON.parse(e.data));
      source.onerror = () => setStatus('offline');
    };
    connect();
    // Telefoons verbreken de verbinding als het scherm uitgaat.
    const wake = () => document.visibilityState === 'visible' && connect();
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', connect);
    return () => {
      dead.current = true;
      clearTimeout(retry.current);
      source.close();
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('online', connect);
    };
  }, []);

  return [game, setGame, status, answers];
}

// Speelt muziekfragmenten af. Er is één speler voor de hele pagina: zo speelt er nooit
// iets dubbel, en loopt het fragment door als de kaart omgaat.
import { useEffect, useSyncExternalStore } from 'react';
import { api } from './api.js';

let state = { id: null, status: 'idle', at: 0 }; // idle | loading | ready | playing | none | error
let audio = null;
let loadedAt = 0;
const listeners = new Set();
const set = (patch) => {
  state = { ...state, ...patch };
  for (const l of listeners) l();
};
const FRESH = 10 * 60_000; // links van Deezer verlopen

function player() {
  if (audio) return audio;
  audio = new Audio();
  audio.preload = 'auto';
  audio.addEventListener('playing', () => set({ status: 'playing' }));
  audio.addEventListener('pause', () => state.status === 'playing' && set({ status: 'ready' }));
  audio.addEventListener('timeupdate', () => set({ at: audio.duration ? audio.currentTime / audio.duration : 0 }));
  audio.addEventListener('ended', () => set({ status: 'ready', at: 0 }));
  audio.addEventListener('error', () => audio.getAttribute('src') && set({ status: 'error' }));
  return audio;
}

/** Link alvast ophalen, zodat afspelen direct op de tik begint (dat eist iOS). */
async function prepare(id) {
  if (state.id === id && ['loading', 'ready', 'playing', 'none'].includes(state.status)) return;
  stopClip();
  set({ id, status: 'loading', at: 0 });
  try {
    const { url } = await api.preview(id);
    if (state.id !== id) return;
    player().src = url;
    loadedAt = Date.now();
    set({ status: 'ready' });
  } catch (e) {
    if (state.id === id) set({ status: e.status === 404 ? 'none' : 'error' });
  }
}

export function stopClip() {
  if (audio) {
    audio.pause();
    audio.removeAttribute('src');
  }
  set({ id: null, status: 'idle', at: 0 });
}

/** onPlay: het geluid begint echt (dus na het laden, niet bij pauze). */
async function toggle(id, onPlay) {
  if (state.status === 'playing') return player().pause();
  if (state.status === 'error' || Date.now() - loadedAt > FRESH) {
    set({ status: 'error' });
    await prepare(id);
  }
  if (state.id !== id || state.status !== 'ready') return undefined;
  return player()
    .play()
    .then(() => onPlay?.())
    .catch((e) => e.name !== 'AbortError' && set({ status: e.name === 'NotAllowedError' ? 'ready' : 'error' })); // NotAllowed: nog een keer tikken
}

export function useClip(id, onPlay) {
  const now = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
  useEffect(() => {
    prepare(id);
  }, [id]);
  return { ...(now.id === id ? now : { status: 'loading', at: 0 }), toggle: () => toggle(id, onPlay) };
}

/** Even stil, bijvoorbeeld als iemand bij Snelste vinger drukt. Geeft terug of er iets speelde. */
export function pauseClip() {
  if (state.status !== 'playing') return false;
  player().pause();
  return true;
}
/** Verder waar het fragment gebleven was. */
export function resumeClip() {
  if (audio?.getAttribute('src')) audio.play().catch(() => {}); // lukt het niet, dan staat de afspeelknop er nog
}

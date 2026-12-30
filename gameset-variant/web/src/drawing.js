// De tekening die nu wordt gemaakt, op elk scherm gelijk. Komt los van de spelstand binnen via sync.js.
import { useEffect, useState } from 'react';
import { api } from './api.js';

const empty = { round: null, strokes: [] };
let current = empty;
const watchers = new Set();
const show = (next) => {
  current = next;
  for (const w of watchers) w(next);
};
const addTo = (d, round, stroke, points) => {
  const strokes = d.round === round ? [...d.strokes] : [];
  strokes[stroke] = [...(strokes[stroke] || []), ...points];
  return { round, strokes };
};

/** Bericht van de server: hele tekening, een stukje lijn of wissen. */
export function receiveDrawing({ round, strokes, stroke, points, clear }) {
  if (pen.round === round) {
    // Eigen tekening staat er al, behalve na het herladen van de pagina: dan verder waar je was.
    if (strokes?.length && !current.strokes.length && !pen.queue.length && !pen.sending) {
      pen.stroke = strokes.length - 1;
      show({ round, strokes });
    }
    return;
  }
  if (strokes) show({ round, strokes });
  else show(clear ? { round, strokes: [] } : addTo(current, round, stroke, points));
}

export function useDrawing(round) {
  const [d, setD] = useState(current);
  useEffect(() => {
    watchers.add(setD);
    setD(current);
    return () => watchers.delete(setD);
  }, []);
  return d.round === round ? d.strokes : [];
}

// ---------- zelf tekenen ----------
const pen = { round: null, stroke: -1, queue: [], sending: false, code: null, player: null };

async function flush() {
  if (pen.sending || !pen.queue.length) return;
  pen.sending = true;
  // Stukjes van dezelfde lijn samen versturen; de volgorde blijft gelijk.
  const first = pen.queue.shift();
  while (!first.clear && pen.queue[0]?.stroke === first.stroke && first.points.length + pen.queue[0].points.length < 1500) first.points.push(...pen.queue.shift().points);
  try {
    await api.draw(pen.code, { player: pen.player, ...first });
  } catch (e) {
    // Even geen verbinding: opnieuw. Mag tekenen niet meer (tijd voorbij), dan stoppen.
    if (!e.status) pen.queue.unshift(first);
    else if (e.status !== 429) pen.queue = [];
    await new Promise((r) => setTimeout(r, 400));
  }
  pen.sending = false;
  setTimeout(flush, 80);
}

export function startPen(code, player, round) {
  if (pen.round === round) return;
  Object.assign(pen, { round, code, player, stroke: current.round === round ? current.strokes.length - 1 : -1, queue: [] });
  if (current.round !== round) show({ round, strokes: [] });
}
export const stopPen = () => Object.assign(pen, { round: null, queue: [] });
export function penPoint(x, y, down) {
  if (down) pen.stroke++;
  const points = [x, y].map((n) => Math.max(0, Math.min(1000, Math.round(n))));
  show(addTo(current, pen.round, pen.stroke, points));
  pen.queue.push({ round: pen.round, stroke: pen.stroke, points });
  flush();
}
export function clearPen() {
  pen.stroke = -1;
  show({ round: pen.round, strokes: [] });
  pen.queue = [{ round: pen.round, clear: true }];
  flush();
}

// Speelt een geluid of alleen de eerste seconden ervan. Eén speler voor de hele pagina: is die één keer na een
// tik gestart, dan mag hij daarna ook zonder tik (nodig op het grote scherm).
const SILENT = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==';
let audio = null;
let timer = 0;
let current = 0;
const ready = new Map(); // adres -> belofte van een lokaal adres

const player = () => (audio ??= Object.assign(new Audio(), { preload: 'auto' }));

/** Alvast ophalen, zodat het geluid direct op de tik begint. */
export function preload(url) {
  if (ready.has(url)) return ready.get(url).promise;
  const entry = { src: null };
  entry.promise = fetch(url)
    .then((r) => (r.ok ? r.blob() : Promise.reject(new Error('Het geluid laden lukt niet. Probeer het nog eens.'))))
    .then((b) => (entry.src = URL.createObjectURL(b)));
  entry.promise.catch(() => ready.delete(url));
  ready.set(url, entry);
  if (ready.size > 4) {
    const [old, e] = ready.entries().next().value;
    ready.delete(old);
    if (e.src && e.src !== audio?.src) URL.revokeObjectURL(e.src);
  }
  return entry.promise;
}

export function stopSound() {
  current++;
  clearInterval(timer);
  audio?.pause();
}

/** Speelt af; secs = null is het hele geluid. Klaar als het stil is. */
export async function playSound(url, secs = null) {
  stopSound();
  const me = current;
  const a = player();
  const src = ready.get(url)?.src ?? (await preload(url));
  if (me !== current) return;
  a.src = src;
  a.muted = false;
  await a.play();
  if (me !== current) return;
  await new Promise((done) => {
    timer = setInterval(() => {
      if (me === current && !a.ended && !a.paused && (secs === null || a.currentTime < secs)) return;
      if (me === current) {
        clearInterval(timer);
        a.pause();
      }
      done();
    }, 15);
  });
}

/** Na een tik: dit scherm mag voortaan zelf geluid maken. */
export async function unlockSound() {
  stopSound();
  const a = player();
  a.src = SILENT;
  await a.play();
}

/** Opname of bestand omzetten naar een kort wav-bestand dat elk toestel kan afspelen. */
export async function toWav(file, max = 8) {
  if (file.size > 40e6) throw new Error('Dit bestand is te groot. Neem een korter stukje op.');
  const Ctx = window.AudioContext || window.webkitAudioContext;
  const ctx = new Ctx();
  let buf;
  try {
    const data = await file.arrayBuffer();
    buf = await new Promise((ok, no) => ctx.decodeAudioData(data, ok, no)?.catch?.(no));
  } catch {
    throw new Error('Hier kan ik geen geluid uit halen. Probeer een geluidsopname (m4a, mp3 of wav).');
  } finally {
    ctx.close?.();
  }
  const mono = new Float32Array(buf.length);
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i++) mono[i] += d[i] / buf.numberOfChannels;
  }
  const [from, to, peak] = soundPart(mono, buf.sampleRate, max);
  if (peak < 0.002) throw new Error('Deze opname is stil.');
  // Terug naar 22 kHz: gemiddelde per stapje is hier goed genoeg en werkt overal.
  const rate = 22050;
  const ratio = buf.sampleRate / rate;
  const out = new Int16Array(Math.floor((to - from) / ratio));
  for (let i = 0; i < out.length; i++) {
    const a = from + i * ratio;
    const b = Math.max(a + 1, Math.min(to, a + ratio));
    let sum = 0;
    let n = 0;
    for (let k = Math.floor(a); k < b; k++, n++) sum += mono[k] || 0;
    out[i] = Math.max(-1, Math.min(1, ((sum / n) * 0.9) / peak)) * 32767;
  }
  return wavOf(out, rate);
}

/** Waar het geluid begint en eindigt: stilte vooraan en achteraan gaat eraf. */
export function soundPart(x, rate, max) {
  const n = Math.round(rate / 50);
  const loud = [];
  let peak = 0;
  for (let i = 0; i < x.length; i += n) {
    let m = 0;
    for (let k = i; k < Math.min(i + n, x.length); k++) m = Math.max(m, Math.abs(x[k]));
    loud.push(m);
    peak = Math.max(peak, m);
  }
  const first = Math.max(0, loud.findIndex((m) => m >= peak * 0.12));
  let last = loud.length - 1;
  while (last > first && loud[last] < peak * 0.03) last--;
  const from = Math.max(0, first * n - Math.round(rate * 0.03));
  return [from, Math.min(x.length, (last + 1) * n, from + Math.round(rate * max)), peak];
}

export function wavOf(samples, rate) {
  const b = new ArrayBuffer(44 + samples.length * 2);
  const v = new DataView(b);
  const text = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  v.setUint32(4, 36 + samples.length * 2, true);
  text(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  text(36, 'data');
  v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) v.setInt16(44 + i * 2, samples[i], true);
  return new Blob([b], { type: 'audio/wav' });
}

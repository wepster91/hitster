// Feestelijk eindscherm: vuurwerk met de naam van de winnaar.
import { useEffect, useRef, useState } from 'react';

const COLORS = ['#ff2d7a', '#ffd23f', '#22e08a', '#3fb8ff', '#b07cff', '#ff8a3d', '#ffffff'];
const SHOW_MS = 15_000; // daarna verdwijnt het vanzelf, ook op een scorebord zonder bediening
const LAST_LAUNCH_MS = 12_500;
const MAX_SPARKS = 900;
const rand = (a, b) => a + Math.random() * (b - a);

/** True vanaf het moment dat iemand wint; niet bij het heropenen van een afgelopen spel. */
export function useCelebration(winner) {
  const [show, setShow] = useState(false);
  const before = useRef(winner);
  useEffect(() => {
    if (winner === null) setShow(false);
    else if (before.current === null) setShow(true);
    before.current = winner;
  }, [winner]);
  return [show, () => setShow(false)];
}

function runFireworks(canvas) {
  const ctx = canvas.getContext('2d');
  let w, h, size;
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    size = Math.min(1.6, Math.max(0.8, Math.min(w, h) / 600)); // groter scherm, groter vuurwerk
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener('resize', resize);

  const rockets = [];
  let sparks = [];
  const gravity = 170;

  function launch() {
    const top = rand(h * 0.12, h * 0.42);
    const vy = -Math.sqrt(2 * gravity * (h - top));
    rockets.push({ x: rand(w * 0.12, w * 0.88), y: h, vx: rand(-25, 25), vy, color: COLORS[Math.floor(Math.random() * COLORS.length)] });
  }
  function burst({ x, y, color }) {
    const second = Math.random() < 0.4 ? COLORS[Math.floor(Math.random() * COLORS.length)] : color;
    const ring = Math.random() < 0.3;
    const n = Math.min(85, MAX_SPARKS - sparks.length);
    const speed = rand(170, 250) * size;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rand(-0.05, 0.05);
      const v = speed * (ring ? rand(0.92, 1) : Math.sqrt(Math.random()));
      sparks.push({ x, y, px: x, py: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, life: rand(1.1, 1.9), color: i % 2 ? color : second });
    }
  }

  let frame = 0;
  let last = performance.now();
  const start = last;
  let next = 0;
  function draw(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = now - start;
    if (t >= next && t < LAST_LAUNCH_MS) {
      launch();
      if (t < 1200 || Math.random() < 0.35) launch(); // begint met een salvo
      next = t + rand(350, 800);
    }
    // Vorige beeld laten uitdoven geeft de sporen.
    ctx.globalCompositeOperation = 'destination-out';
    ctx.globalAlpha = 1 - Math.pow(0.0025, dt);
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      const { x, y } = r;
      r.vy += gravity * dt;
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = '#ffe9b0';
      ctx.lineWidth = 2.5 * size;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(r.x, r.y);
      ctx.stroke();
      if (r.vy > -30) {
        rockets.splice(i, 1);
        burst(r);
      }
    }
    const drag = Math.pow(0.28, dt);
    ctx.lineWidth = 2.4 * size;
    sparks = sparks.filter((s) => (s.age += dt) < s.life);
    for (const s of sparks) {
      s.px = s.x;
      s.py = s.y;
      s.vx *= drag;
      s.vy = s.vy * drag + 70 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      ctx.globalAlpha = Math.min(1, (1 - s.age / s.life) * 1.6);
      ctx.strokeStyle = s.color;
      ctx.beginPath();
      ctx.moveTo(s.px, s.py);
      ctx.lineTo(s.x, s.y);
      ctx.stroke();
    }
    frame = requestAnimationFrame(draw);
  }
  frame = requestAnimationFrame(draw);
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('resize', resize);
  };
}

export function Celebration({ name, detail, onClose }) {
  const canvas = useRef(null);
  const opened = useRef(Date.now());
  const close = useRef(onClose);
  close.current = onClose;
  // De tik waarmee het spel eindigde mag het feest niet meteen wegtikken.
  const dismiss = () => Date.now() - opened.current > 700 && close.current();
  useEffect(() => {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const stop = calm ? null : runFireworks(canvas.current);
    const timer = setTimeout(() => close.current(), SHOW_MS);
    const esc = (e) => e.key === 'Escape' && close.current();
    window.addEventListener('keydown', esc);
    return () => {
      stop?.();
      clearTimeout(timer);
      window.removeEventListener('keydown', esc);
    };
  }, []);
  return (
    <div className="overlay celebration" role="dialog" aria-modal="true" aria-label={`${name} wint!`} onClick={dismiss}>
      <canvas ref={canvas} aria-hidden="true" />
      <div className="celebration-text">
        <p>De winnaar is</p>
        <h2 className={name.length > 14 ? 'long' : ''}>{name}</h2>
        <p>{detail}</p>
        <button type="button" className="secondary" autoFocus>
          Toon de eindstand
        </button>
      </div>
    </div>
  );
}

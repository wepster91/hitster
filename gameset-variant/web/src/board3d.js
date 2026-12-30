// Speelbord van Alles uit de kast in 3D. Wordt pas geladen als een groot scherm het 3D-bord toont.
// Zonder React: maak met createBoard3D, geef elke nieuwe stand door met update().
import * as T from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { BOARD, CATS } from './party.js';

const TOP = { mid: 0.2, main: 0.4, cat: 0.17, dice: 0.17 };
const at = (n) => new T.Vector3((BOARD[n].x - 500) / 100, TOP[BOARD[n].kind], (BOARD[n].y - 500) / 100);
const LETTERS = 'ABCDEFGHIJKLMNOP';
const PIPS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
const SIDES = [2, 5, 1, 6, 3, 4]; // vlakken in de volgorde +x -x +y -y +z -z
const NORMAL = { 2: [1, 0, 0], 5: [-1, 0, 0], 1: [0, 1, 0], 6: [0, -1, 0], 3: [0, 0, 1], 4: [0, 0, -1] };
const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2);

function picture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'));
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const font = (px) => `700 ${px}px Montserrat, system-ui, sans-serif`;
function text(ctx, s, x, y, px, color) {
  Object.assign(ctx, { font: font(px), fillStyle: color, textAlign: 'center', textBaseline: 'middle' });
  ctx.fillText(s, x, y + px * 0.04);
}

export function createBoard3D(el, { onNode, onLost }) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const canvas = renderer.domElement;
  el.append(canvas);

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(36, 1, 0.5, 80);
  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.08, enablePan: false, minPolarAngle: 0.02, maxPolarAngle: 1.32, rotateSpeed: 0.7 });

  scene.add(new T.HemisphereLight('#ffffff', '#4a3f78', 1.9));
  const sun = new T.DirectionalLight('#fff3df', 2.3);
  sun.position.set(-5, 10, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, { left: -6.5, right: 6.5, top: 6.5, bottom: -6.5, near: 1, far: 24 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);

  const mat = (color, more) => new T.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.05, ...more });
  const add = (geo, material, { cast = true, receive = true, parent = scene } = {}) => {
    const m = new T.Mesh(geo, material);
    m.castShadow = cast;
    m.receiveShadow = receive;
    parent.add(m);
    return m;
  };

  // ---------- plank en paden ----------
  add(new T.CylinderGeometry(5.15, 5.3, 0.36, 96), [mat('#d9a441', { metalness: 0.5, roughness: 0.35 }), mat('#2b2350', { roughness: 0.8 }), mat('#1a1530')]).position.y = -0.18;
  const pathMat = mat('#7a70a6', { roughness: 0.8 });
  BOARD.forEach((n, i) => {
    for (const k of n.next) {
      if (k < i) continue;
      const [a, b] = [at(i), at(k)];
      a.y = b.y = 0.02;
      const m = add(new T.BoxGeometry(i ? 0.12 : 0.05, 0.05, a.distanceTo(b)), pathMat, { cast: false });
      m.position.lerpVectors(a, b, 0.5);
      m.lookAt(b);
    }
  });

  // ---------- vakjes ----------
  const flat = []; // plaatjes die plat liggen en met de camera meedraaien, zodat ze leesbaar blijven
  const label = (map, size, pos) => {
    const m = new T.Mesh(new T.PlaneGeometry(size, size), new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
    m.rotation.order = 'YXZ';
    m.rotation.x = -Math.PI / 2;
    m.position.copy(pos);
    m.position.y += 0.012;
    scene.add(m);
    flat.push(m);
    return m;
  };
  const icons = Object.fromEntries(Object.entries(CATS).map(([k, c]) => [k, picture(160, 160, (x) => text(x, c.icon, 80, 80, 118, '#14101f'))]));
  const star = picture(160, 160, (x) => text(x, '★', 80, 80, 128, '#ffd23f'));
  const five = picture(160, 160, (x) => {
    x.fillStyle = '#14101f';
    for (const [a, b] of PIPS[5]) {
      x.beginPath();
      x.arc(80 + a * 38, 80 + b * 38, 15, 0, 7);
      x.fill();
    }
  });
  const shapes = { cat: new T.CylinderGeometry(0.37, 0.41, 0.17, 40), mid: new T.CylinderGeometry(0.68, 0.76, 0.2, 48), main: new T.CylinderGeometry(0.68, 0.76, 0.4, 5) };
  const tiles = BOARD.map((n, i) => {
    const m = add(shapes[n.kind] || shapes.cat, mat(n.cat ? CATS[n.cat].css : n.kind === 'mid' ? '#3a2f6b' : '#f7f4ff', { flatShading: n.kind === 'main' }));
    m.position.copy(at(i));
    m.position.y /= 2;
    if (n.kind === 'main') m.rotation.y = Math.PI;
    m.userData.node = i;
    label(n.cat ? icons[n.cat] : n.kind === 'mid' ? star : five, n.kind === 'main' ? 0.86 : n.kind === 'mid' ? 0.95 : 0.5, at(i));
    return m;
  });

  // ---------- keuzes ----------
  const ringGeo = new T.TorusGeometry(1, 0.055, 12, 48);
  const ringMat = new T.MeshBasicMaterial({ color: '#ffffff' });
  const letterMaps = {};
  let picks = [];
  function showOptions(options) {
    for (const p of picks) {
      scene.remove(p.ring, p.sign);
      p.sign.material.dispose();
    }
    picks = options.map((n, k) => {
      const ring = new T.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.copy(at(n));
      ring.userData.size = BOARD[n].kind === 'main' ? 0.86 : 0.5;
      ring.scale.setScalar(ring.userData.size);
      const map = (letterMaps[k] ??= picture(128, 128, (x) => {
        x.fillStyle = '#ffffff';
        x.beginPath();
        x.arc(64, 64, 60, 0, 7);
        x.fill();
        text(x, LETTERS[k], 64, 64, 82, '#14101f');
      }));
      const sign = new T.Sprite(new T.SpriteMaterial({ map, depthTest: false }));
      sign.scale.setScalar(0.62);
      sign.position.copy(at(n)).add(new T.Vector3(0, 0.75, 0));
      sign.renderOrder = 5;
      sign.userData.node = n;
      scene.add(ring, sign);
      return { ring, sign };
    });
    tiles.forEach((m, i) => {
      const dim = options.length && !options.includes(i);
      m.material.color.set(BOARD[i].cat ? CATS[BOARD[i].cat].css : BOARD[i].kind === 'mid' ? '#3a2f6b' : '#f7f4ff').multiplyScalar(dim ? 0.35 : 1);
    });
  }

  // ---------- pionnen ----------
  const body = new T.LatheGeometry([[0, 0], [0.27, 0], [0.28, 0.05], [0.25, 0.12], [0.17, 0.19], [0.12, 0.36], [0.1, 0.52], [0.18, 0.56], [0.18, 0.6], [0.08, 0.63]].map(([x, y]) => new T.Vector2(x, y)), 36);
  const head = new T.SphereGeometry(0.19, 32, 24);
  const halo = new T.RingGeometry(0.3, 0.4, 40);
  const pawns = new Map();
  function makePawn({ name, color }) {
    const g = new T.Group();
    const m = mat(color, { roughness: 0.25, metalness: 0.1 });
    add(body, m, { parent: g });
    add(head, m, { parent: g }).position.y = 0.77;
    const glow = new T.Mesh(halo, new T.MeshBasicMaterial({ color: '#ffd23f', side: T.DoubleSide }));
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.02;
    const short = name.length > 14 ? `${name.slice(0, 13)}…` : name;
    const probe = document.createElement('canvas').getContext('2d');
    probe.font = font(44);
    const w = Math.ceil(probe.measureText(short).width) + 48;
    const map = picture(w, 72, (x) => {
      x.fillStyle = 'rgba(16, 12, 28, .85)';
      x.beginPath();
      if (x.roundRect) x.roundRect(2, 2, w - 4, 68, 34);
      else x.rect(2, 2, w - 4, 68);
      x.fill();
      x.lineWidth = 4;
      x.strokeStyle = color;
      x.stroke();
      text(x, short, w / 2, 36, 44, '#ffffff');
    });
    const tag = new T.Sprite(new T.SpriteMaterial({ map, depthTest: false }));
    tag.scale.set((0.4 * w) / 72, 0.4, 1);
    tag.position.y = 1.3;
    tag.renderOrder = 4;
    g.add(glow, tag);
    scene.add(g);
    return { g, glow, tag, name, color, map };
  }
  const spot = (i, node) => at(node).add(node ? new T.Vector3() : new T.Vector3([-0.33, 0.33, -0.33, 0.33][i], 0, [-0.33, -0.33, 0.33, 0.33][i]));

  // ---------- dobbelsteen ----------
  const dieGeo = new RoundedBoxGeometry(0.95, 0.95, 0.95, 4, 0.13);
  const die = add(dieGeo, SIDES.map((f) => new T.MeshStandardMaterial({ roughness: 0.3, map: picture(256, 256, (x) => {
    x.fillStyle = '#ffffff';
    x.fillRect(0, 0, 256, 256);
    x.fillStyle = f === 1 ? '#e0245e' : '#14101f';
    for (const [a, b] of PIPS[f]) {
      x.beginPath();
      x.arc(128 + a * 60, 128 + b * 60, f === 1 ? 34 : 23, 0, 7);
      x.fill();
    }
  }) })));
  die.visible = false;

  // ---------- bewegen ----------
  let moves = []; // { start, ms, run(k), end() }
  let frame = 0;
  let dead = false;
  const wake = () => {
    if (!frame && !dead) frame = requestAnimationFrame(draw);
  };
  const animate = (key, ms, run) => {
    moves = moves.filter((m) => m.key !== key);
    moves.push({ key, ms, run, start: performance.now() });
    wake();
  };
  function draw(now) {
    frame = 0;
    moves = moves.filter((m) => {
      const k = Math.max(0, Math.min(1, (now - m.start) / m.ms));
      m.run(k);
      return k < 1;
    });
    for (const p of picks) p.ring.scale.setScalar(p.ring.userData.size * (1 + 0.07 * Math.sin(now / 190)));
    const moving = controls.update();
    const turn = controls.getAzimuthalAngle();
    for (const m of flat) m.rotation.y = turn;
    renderer.render(scene, camera);
    if (moves.length || picks.length || moving) wake();
  }
  controls.addEventListener('start', wake);
  controls.addEventListener('change', wake);

  // ---------- camera ----------
  let far = 16;
  controls.target.set(0, -0.5, 0); // zet het bord midden in beeld
  const place = (az, polar, r = far) => camera.position.setFromSphericalCoords(r, polar, az).add(controls.target);
  function swing(az, polar, r = far) {
    const [a0, p0, r0] = [controls.getAzimuthalAngle(), controls.getPolarAngle(), controls.getDistance()];
    animate('camera', 600, (k) => place(a0 + (az - a0) * ease(k), p0 + (polar - p0) * ease(k), r0 + (r - r0) * ease(k)));
  }
  let sized = false;
  const watch = new ResizeObserver(() => {
    const [w, h] = [el.clientWidth, el.clientHeight];
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const half = Math.tan((camera.fov * Math.PI) / 360);
    const old = far;
    far = Math.max(5.05 / half, 5.55 / (half * camera.aspect)) * 1.03;
    Object.assign(controls, { minDistance: far * 0.35, maxDistance: far * 1.3 });
    if (sized) place(controls.getAzimuthalAngle(), controls.getPolarAngle(), (controls.getDistance() * far) / old);
    else place(0, 0.78);
    sized = true;
    wake();
  });
  watch.observe(el);

  // ---------- tikken op een vakje ----------
  const ray = new T.Raycaster();
  let options = [];
  let allowed = false;
  let down = null;
  const hit = (e) => {
    if (!allowed || !options.length) return null;
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera);
    const found = ray.intersectObjects([...picks.map((p) => p.sign), ...tiles]).find((h) => options.includes(h.object.userData.node));
    return found ? found.object.userData.node : null;
  };
  canvas.addEventListener('pointerdown', (e) => (down = [e.clientX, e.clientY]));
  canvas.addEventListener('pointermove', (e) => e.pointerType === 'mouse' && !e.buttons && (canvas.style.cursor = hit(e) === null ? 'grab' : 'pointer'));
  canvas.addEventListener('pointerup', (e) => {
    // Slepen is draaien, alleen een tik kiest een vakje.
    const tap = down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 9;
    down = null;
    const n = tap ? hit(e) : null;
    if (n !== null) onNode(n);
  });
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    if (!dead) onLost();
  });

  let shownDie = null;
  function rollDie(n) {
    // Landt op een leeg stuk van het bord aan de kant van de kijker.
    const side = Math.round(controls.getAzimuthalAngle() / ((2 * Math.PI) / 5)) * ((2 * Math.PI) / 5);
    const up = new T.Vector3(0, 1, 0);
    const end = new T.Vector3(0, 0.48, 2.65).applyAxisAngle(up, side);
    const from = new T.Vector3(-5.5, 3.4, 4.2).applyAxisAngle(up, side);
    const rest = new T.Quaternion().setFromAxisAngle(up, side + 0.25).multiply(new T.Quaternion().setFromUnitVectors(new T.Vector3(...NORMAL[n]), up));
    const axis = new T.Vector3(0.75, 0.25, -0.65).applyAxisAngle(up, side).normalize();
    die.visible = true;
    animate('die', 1250, (k) => {
      const out = 1 - (1 - k) ** 2.2;
      die.position.lerpVectors(from, end, out);
      // Vallen en dan twee steeds kleinere stuiters.
      const hop = k < 0.36 ? 3 * (1 - (k / 0.36) ** 2) : k < 0.68 ? 1.25 * Math.sin(((k - 0.36) / 0.32) * Math.PI) : k < 0.9 ? 0.4 * Math.sin(((k - 0.68) / 0.22) * Math.PI) : 0;
      die.position.y = end.y + hop;
      const spin = k < 0.9 ? (1 - k / 0.9) ** 1.4 * -15 : 0;
      die.quaternion.setFromAxisAngle(axis, spin).multiply(rest);
      // Schuin steekt een punt omlaag: optillen zodat hij niet door het bord zakt.
      die.position.y += Math.min(0.3, Math.abs(Math.sin(spin * 2)) * 0.3);
    });
  }

  let shown = '';
  return {
    update({ teams, options: next, die: n, rolling, canPick }) {
      allowed = canPick;
      if (next.join() !== options.join()) {
        options = next;
        showOptions(next);
      }
      const want = n ? `${n}:${rolling}` : null;
      if (want !== shownDie) {
        if (n && rolling) rollDie(n);
        else if (!n) die.visible = false;
        else if (!die.visible) {
          rollDie(n); // scherm net geopend: meteen op zijn plek
          moves.find((m) => m.key === 'die').start -= 5000;
        }
        shownDie = want;
      }
      const live = new Set(teams.map((t) => t.i));
      for (const [i, p] of pawns) {
        const t = teams.find((x) => x.i === i);
        if (live.has(i) && t.name === p.name) continue;
        scene.remove(p.g);
        p.map.dispose();
        pawns.delete(i);
      }
      for (const t of teams) {
        let p = pawns.get(t.i);
        const to = spot(t.i, t.node);
        if (!p) {
          p = makePawn(t);
          pawns.set(t.i, p);
          p.g.position.copy(to);
        } else if (p.node !== t.node) {
          const from = p.g.position.clone();
          from.y = at(p.node).y;
          const high = t.walking ? 0.55 : 1.4;
          animate(`pawn${t.i}`, t.walking ? 330 : 800, (k) => {
            p.g.position.lerpVectors(from, to, ease(k));
            p.g.position.y += high * Math.sin(k * Math.PI);
          });
        }
        p.node = t.node;
        p.glow.visible = t.on;
        p.tag.position.y = 1.3 + (t.node ? 0 : t.i * 0.44); // in het midden staan de namen boven elkaar
      }
      const now = JSON.stringify([teams, next, n]);
      if (now !== shown) wake();
      shown = now;
    },
    turn: (deg) => swing(controls.getAzimuthalAngle() + (deg * Math.PI) / 180, controls.getPolarAngle(), controls.getDistance()),
    above: () => swing(0, 0.03),
    reset: () => swing(0, 0.78),
    destroy() {
      dead = true;
      cancelAnimationFrame(frame);
      watch.disconnect();
      controls.dispose();
      scene.traverse((o) => {
        o.geometry?.dispose();
        for (const m of [o.material].flat()) {
          m?.map?.dispose();
          m?.dispose();
        }
      });
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}

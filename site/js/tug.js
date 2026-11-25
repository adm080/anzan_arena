// Tug of war (v10): two players on one screen, one problem at a time. The first right answer
// pulls the rope one step toward that player. Pull the ribbon to your own flag to win; when the
// time runs out, the side the ribbon is on wins. The problems are the interview sprint's.
//
// The scene is one SVG redrawn on every frame. Each stick figure is a few joints worked out from
// its lean, hip height and feet (two-bone arms and legs), all moved by springs, plus dust, mud
// and confetti particles. With reduced motion every change jumps straight to its end pose.
import { openStage, countdown } from './stage.js';
import * as audio from './audio.js';
import { addSession, recordAnswer } from './storage.js';
import { mmss, fmtSec, esc, clamp } from './util.js';
import { icon } from './icons.js';
import { replay } from './fx.js';
import { t, tn } from './i18n.js';

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const NS = 'http://www.w3.org/2000/svg';

/* ---------- the scene ---------- */

const W = 900;
const H = 280;
const G = 236; // the ground line
const CX = W / 2; // the centre: the mud pit, where the ribbon starts
const D = 230; // how far each player's hips start from the centre
const REACH = 136; // how far the ribbon travels to a flag; the loser then lands in the mud
const ROPE_Y = G - 92; // the rope, at hand height
const BONE = { thigh: 50, shin: 50, torso: 64, neck: 9, head: 15, upper: 36, fore: 36 };
/** Body shapes: lean back (radians), hip height, feet ahead of the hips (front, back), hips moved forward. */
const STANCE = {
  pull: { lean: 0.55, hip: 84, feet: [48, -8], shift: 0 },
  cheer: { lean: -0.04, hip: 97, feet: [13, -11], shift: 0 },
  fall: { lean: -1.42, hip: 15, feet: [-62, -92], shift: 42 },
  stand: { lean: 0.03, hip: 97, feet: [11, -11], shift: 0 },
};
const MODE_FACE = { pull: 'strain', cheer: 'happy', fall: 'dizzy', stand: 'meh' };
const dot = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
/** Faces, drawn facing right (a figure facing left is mirrored). */
const FACES = {
  strain: { eye: dot(6.5, 0.6, 2.3), fill: true, brow: 'M1.6 -4.8L11 -2.3', mouth: 'M3.6 7.6L11.8 6.2' },
  oops: { eye: dot(6.5, 0.2, 2.6), fill: true, brow: 'M2 -6.8L10.6 -7.2', mouth: dot(8.4, 7.6, 2.6) },
  happy: { eye: 'M3.8 1.8Q6.5 -1.8 9.2 1.8', fill: false, brow: 'M2.2 -5.4Q6.4 -7.8 10.6 -5.8', mouth: 'M2.6 5.2Q7.6 11.6 12.6 4.8' },
  meh: { eye: dot(6.5, 0.6, 2.3), fill: true, brow: 'M2 -4.6L10.6 -4.6', mouth: 'M4 7.4L11 7.4' },
  dizzy: { eye: 'M4.4 -1.6L8.6 2.6M8.6 -1.6L4.4 2.6', fill: false, brow: 'M2 -5.6L10 -5.2', mouth: 'M3 8q2 -2.2 4 0t4 0' },
};
/** Mud on the loser's face. */
const SPLAT = 'M-2 1C-2 -4 3 -6 7 -5S13 0 12 5 7 11 3 10-2 6-2 1z';

const spring = (v, k, z) => ({ v, vel: 0, to: v, k, z });
function advance(s, h) {
  s.vel += (s.k * (s.to - s.v) - 2 * Math.sqrt(s.k) * s.z * s.vel) * h;
  s.v += s.vel * h;
}
const settle = s => { s.v = s.to; s.vel = 0; };
const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
const r1 = v => Math.round(v * 10) / 10;
const pt = p => `${r1(p[0])} ${r1(p[1])}`;
const rand = (a, b) => a + Math.random() * (b - a);

/** The elbow or knee of a two-bone limb from a to b; `bend` picks the side it points to. */
function joint(a, b, l1, l2, bend) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const d = Math.max(Math.hypot(dx, dy), 0.001);
  if (d >= l1 + l2) return [a[0] + (dx * l1) / d, a[1] + (dy * l1) / d];
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const off = Math.sqrt(Math.max(0, l1 * l1 - along * along)) * bend;
  return [a[0] + (dx * along - dy * off) / d, a[1] + (dy * along + dx * off) / d];
}

/** One stick figure: side 0 stands on the left facing right, side 1 on the right facing left. */
function makeMan(side, d) {
  const f = side ? -1 : 1;
  const home = CX - f * d;
  const st = STANCE.pull;
  return {
    side,
    f,
    home,
    lean: spring(st.lean, 90, 0.42),
    hip: spring(st.hip, 140, 0.6),
    shift: spring(0, 55, 0.75),
    grip: spring(1, 60, 1),
    up: spring(0, 70, 0.5),
    feet: st.feet.map(x => home + f * x),
    lift: [0, 0],
    rope: null, // where the hands hold the rope (front, back); it falls when they let go
    mode: 'pull',
    face: '',
    faceUntil: 0,
    drag: 0,
    dustT: 0,
    phase: Math.random() * 9,
  };
}
const springsOf = m => [m.lean, m.hip, m.shift, m.grip, m.up];

function setMode(m, mode) {
  const st = STANCE[mode];
  m.mode = mode;
  m.lean.to = st.lean;
  m.hip.to = st.hip;
  m.shift.to = st.shift;
  m.grip.to = mode === 'pull' ? 1 : 0;
  m.up.to = mode === 'cheer' || mode === 'fall' ? 1 : 0;
}

/** Every joint of one figure at this moment. */
function poseOf(m, pos, time) {
  const { f } = m;
  const hx = m.home + pos + f * m.shift.v;
  const hop = m.mode === 'cheer' ? Math.abs(Math.sin(time * 7 + m.phase)) * 16 * m.up.v : 0;
  const hy = G - m.hip.v - hop;
  const lean = m.lean.v + (m.mode === 'pull' ? 0.022 * Math.sin(time * 19 + m.phase) : 0);
  const ux = -f * Math.sin(lean);
  const uy = -Math.cos(lean);
  const along = len => [hx + ux * len, hy + uy * len];
  const hip = [hx, hy];
  const sh = along(BONE.torso);
  // On the rope: as far along it as the arm reaches (the front arm nearly straight, the back one bent).
  const hold = r => [sh[0] + f * Math.sqrt(Math.max(0, r * r - (ROPE_Y - sh[1]) ** 2)), ROPE_Y];
  // Let go: the arms hang by the body, or rise in a V along it (overhead when cheering, ahead when lying in the mud).
  const hang = x => [sh[0] - ux * 58 + f * x, sh[1] - uy * 58];
  const raise = a => [sh[0] + (ux * Math.cos(a) - uy * Math.sin(a)) * 64, sh[1] + (ux * Math.sin(a) + uy * Math.cos(a)) * 64];
  const holdF = hold(70);
  const holdB = hold(50);
  const handF = mix(mix(hang(9), raise(0.45 * f), m.up.v), holdF, m.grip.v);
  const handB = mix(mix(hang(-4), raise(-0.45 * f), m.up.v), holdB, m.grip.v);
  const feet = m.feet.map((x, i) => [x, G - 4 - m.lift[i] - hop]);
  const bend = m.mode === 'fall' ? f : -f;
  return {
    hx,
    hop,
    lean,
    hip,
    sh,
    holdF,
    holdB,
    handF,
    handB,
    feet,
    neck: along(BONE.torso + 3),
    head: along(BONE.torso + BONE.neck + BONE.head),
    elbowF: joint(sh, handF, BONE.upper, BONE.fore, f),
    elbowB: joint(sh, handB, BONE.upper, BONE.fore, f),
    knees: feet.map(a => joint(hip, a, BONE.thigh, BONE.shin, bend)),
  };
}

/** The toes: the front heel digs in while pulling, a lifted foot points down, a fallen one lies flat. */
function toe(m, i) {
  if (m.mode === 'fall') return [-m.f * 3, 3];
  if (m.lift[i] > 2) return [m.f * 8, 3];
  return i === 0 && m.mode === 'pull' ? [m.f * 8, -6] : [m.f * 9.5, 0];
}

/** SVG attributes for every part of one figure. */
function partsOf(m, p, time, face) {
  const { f } = m;
  const speed = m.mode === 'pull' ? 13 : 20;
  const a = 2.2 * Math.sin(time * speed + m.phase);
  const b = 2.6 * Math.sin(time * (speed - 2) + m.phase + 1);
  const c = 3 * Math.sin(time * (speed + 2) + m.phase + 2);
  const fc = FACES[face];
  const leg = i => `M${pt(p.hip)}L${pt(p.knees[i])}L${pt(p.feet[i])}l${pt(toe(m, i))}`;
  return {
    shadow: { cx: r1(p.hx), rx: r1(30 - p.hop * 0.7) },
    legB: { d: leg(1) },
    legF: { d: leg(0) },
    armB: { d: `M${pt(p.sh)}L${pt(p.elbowB)}L${pt(p.handB)}` },
    armF: { d: `M${pt(p.sh)}L${pt(p.elbowF)}L${pt(p.handF)}` },
    fistB: { cx: r1(p.handB[0]), cy: r1(p.handB[1]) },
    fistF: { cx: r1(p.handF[0]), cy: r1(p.handF[1]) },
    torso: { d: `M${pt(p.hip)}L${pt(p.neck)}` },
    head: { transform: `translate(${pt(p.head)}) rotate(${r1((-f * p.lean * 180) / Math.PI)}) scale(${f} 1)` },
    tails: { d: `M-12.5 -9.5C-19 ${r1(-12 + a)} -23 ${r1(-7 + b)} -30 ${r1(-10 + c)}M-12.5 -8C-18 ${r1(-3 + b)} -22 ${r1(-2 + c)} -28 ${r1(1 + a)}` },
    eye: { d: fc.eye, fill: fc.fill ? 'currentColor' : 'none' },
    brow: { d: fc.brow },
    mouth: { d: fc.mouth },
    splat: { opacity: face === 'dizzy' ? 1 : 0 },
  };
}

/** The rope: a tail on the ground behind each player, the hands, and the span between them. */
function ropeOf(men, time, pull) {
  const [L, R] = men;
  const [lf, lb] = L.rope;
  const [rf, rb] = R.rope;
  const both = L.mode === 'pull' && R.mode === 'pull';
  const sag = Math.min(L.grip.v, R.grip.v) * (3 + (both ? 0.7 * Math.sin(time * 29) : 0));
  const mid = [(lf[0] + rf[0]) / 2, (lf[1] + rf[1]) / 2 + 2 * sag];
  const age = pull ? (time - pull.at) / 0.5 : 1;
  const rope = { lf, rf, sag };
  let span = `Q${pt(mid)} ${pt(rf)}`;
  if (age < 1) {
    // A single wave runs from the scorer's grip to the other player's hands.
    rope.wave = { u: pull.side === 0 ? age : 1 - age, amplitude: 12 * (1 - age) };
    span = Array.from({ length: 24 }, (_, i) => `L${pt(onSpan(rope, (i + 1) / 24))}`).join('');
  }
  rope.d = `M${r1(lb[0] - 64)} ${G - 3}C${r1(lb[0] - 30)} ${G - 3} ${r1(lb[0] - 26)} ${r1(lb[1] + 5)} ${pt(lb)}`
    + `L${pt(lf)}${span}L${pt(rb)}`
    + `C${r1(rb[0] + 26)} ${r1(rb[1] + 5)} ${r1(rb[0] + 30)} ${G - 3} ${r1(rb[0] + 64)} ${G - 3}`;
  return rope;
}

/** The rope and its ribbon share the same curve, even during a pull. */
function onSpan({ lf, rf, sag, wave }, u) {
  const p = mix(lf, rf, u);
  p[1] += 4 * sag * u * (1 - u);
  if (wave) {
    const phase = (u - wave.u) * 4;
    if (Math.abs(phase) < 1) p[1] += wave.amplitude * Math.sin(phase * Math.PI) * (1 - phase * phase) * 4 * u * (1 - u);
  }
  return p;
}

function ribbonAt(rope, x) {
  return onSpan(rope, clamp((x - rope.lf[0]) / Math.max(1, rope.rf[0] - rope.lf[0]), 0, 1));
}

const flagX = i => CX + (i ? REACH : -REACH);
function pennant(i, time) {
  const x = flagX(i);
  const dir = i ? 1 : -1;
  const w = 2.2 * Math.sin(time * 5 + i * 2);
  return `M${x} ${G - 64}L${r1(x + dir * 30)} ${r1(G - 56 + w)}L${x} ${G - 47}Z`;
}
/** A tick on the ground for every step between the centre and each flag. */
const ticks = n => Array.from({ length: n - 1 }, (_, k) => [-1, 1].map(s => `M${r1(CX + s * (k + 1) * (REACH / n))} ${G + 4}v6`).join('')).join('') || 'M0 0';
const attrs = a => Object.entries(a).map(([k, v]) => `${k}="${v}"`).join(' ');
const faceOf = (m, time) => (time < m.faceUntil ? m.face : MODE_FACE[m.mode]);

/** The whole scene as SVG markup, in the pose the figures have now. */
function sceneMarkup({ men, pos, time, steps, flags, viewBox, cls }) {
  const P = men.map(m => poseOf(m, pos, time));
  men.forEach((m, i) => { m.rope = [P[i].holdF, P[i].holdB]; });
  const A = men.map((m, i) => partsOf(m, P[i], time, faceOf(m, time)));
  const rope = ropeOf(men, time);
  const rib = ribbonAt(rope, CX + pos);
  const back = i => `<g class="tug-man p${i + 1}">`
    + `<path class="tug-limb" data-r="${i}legB" ${attrs(A[i].legB)}/>`
    + `<path class="tug-limb tug-arm" data-r="${i}armB" ${attrs(A[i].armB)}/>`
    + `<circle class="tug-fist" r="4.6" data-r="${i}fistB" ${attrs(A[i].fistB)}/>`
    + `<path class="tug-limb" data-r="${i}legF" ${attrs(A[i].legF)}/>`
    + `<path class="tug-limb" data-r="${i}torso" ${attrs(A[i].torso)}/>`
    + `<g data-r="${i}head" ${attrs(A[i].head)}>`
    + `<path class="tug-tails" data-r="${i}tails" ${attrs(A[i].tails)}/>`
    + `<circle class="tug-skull" r="${BONE.head}"/>`
    + '<path class="tug-band" d="M-12.5 -9.2Q0 -12.6 12.5 -8.4"/>'
    + `<path class="tug-splat" d="${SPLAT}" data-r="${i}splat" ${attrs(A[i].splat)}/>`
    + `<path class="tug-eye" data-r="${i}eye" ${attrs(A[i].eye)}/>`
    + `<path class="tug-face" data-r="${i}brow" ${attrs(A[i].brow)}/>`
    + `<path class="tug-face" data-r="${i}mouth" ${attrs(A[i].mouth)}/>`
    + '</g></g>';
  const front = i => `<g class="tug-man p${i + 1}"><path class="tug-limb tug-arm" data-r="${i}armF" ${attrs(A[i].armF)}/><circle class="tug-fist" r="4.6" data-r="${i}fistF" ${attrs(A[i].fistF)}/></g>`;
  const flag = i => `<g class="tug-flag p${i + 1}" data-r="flag${i}"><path class="tug-pole" d="M${flagX(i)} ${G + 2}V${G - 64}"/><path class="tug-pennant" data-r="pennant${i}" d="${pennant(i, time)}"/></g>`;
  return `<svg class="${cls}" viewBox="${viewBox}" preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false">`
    + `<rect class="tug-earth" x="-1600" y="${G}" width="${W + 3200}" height="${H}"/>`
    + `<path class="tug-ground" d="M-1600 ${G}H${W + 1600}"/>`
    + `<path class="tug-ticks" data-r="ticks" d="${ticks(steps)}"/>`
    + (flags ? `<path class="tug-center" d="M${CX} ${ROPE_Y - 22}V${G - 8}"/>` : '')
    + `<ellipse class="tug-mud" data-r="mud" cx="${CX}" cy="${G + 1}" rx="50" ry="7"/>`
    + `<ellipse class="tug-mud-shine" cx="${CX - 14}" cy="${G - 1.5}" rx="15" ry="1.8"/>`
    + `${flags ? flag(0) + flag(1) : ''}`
    + [0, 1].map(i => `<ellipse class="tug-shadow" data-r="${i}shadow" cy="${G + 1}" ry="4.5" ${attrs(A[i].shadow)}/>`).join('')
    + back(0) + back(1)
    + `<path class="tug-rope" data-r="rope" d="${rope.d}"/><path class="tug-braid" data-r="braid" d="${rope.d}"/>`
    + `<g class="tug-ribbon" data-r="ribbon" transform="translate(${pt(rib)})"><path d="M0 1L-6.5 21L0 16.5L6.5 21Z"/><circle r="3.6"/></g>`
    + front(0) + front(1)
    + '<g class="tug-fx" data-r="fx"></g></svg>';
}

/** The home page card: the scene standing still, cropped to the two players. */
export function tugThumbSVG() {
  const men = [makeMan(0, 150), makeMan(1, 150)];
  men.forEach(m => { m.phase = 0; });
  return sceneMarkup({ men, pos: -8, time: 0.2, steps: 5, flags: false, viewBox: '200 50 480 200', cls: 'tug-svg th-tug' });
}

/**
 * The live scene in `host`. pull(side, lead) after each point (lead = left score − right score),
 * win(side) or draw() at the end, reset() for a new game. play()/pause() run the animation.
 * `sound` plays the splash and the cheer (the game uses it; the page preview stays quiet).
 */
export function tugScene(host, { steps = 5, sound = false } = {}) {
  const still = reduced();
  let n = steps;
  let time = 0;
  let men;
  let pos;
  let rib;
  let mudW;
  let flagPop;
  let pull;
  let restAt = Infinity;
  let queue = [];
  let parts = [];
  let raf = 0;
  let last = 0;

  function fresh() {
    men = [makeMan(0, D), makeMan(1, D)];
    pos = spring(0, 70, 0.55);
    rib = spring(0, 46, 0.14);
    mudW = spring(0, 120, 0.25);
    flagPop = [spring(0, 160, 0.3), spring(0, 160, 0.3)];
    pull = null;
    restAt = Infinity;
    queue = [];
    parts.forEach(p => p.el.remove());
    parts = [];
  }
  fresh();
  host.innerHTML = sceneMarkup({ men, pos: 0, time, steps: n, flags: true, viewBox: `0 0 ${W} ${H}`, cls: 'tug-svg' });
  const refs = {};
  host.querySelectorAll('[data-r]').forEach(e => { refs[e.getAttribute('data-r')] = e; });
  /** Set an attribute only when it changed. */
  const set = (el, k, v) => {
    const c = el.__tug || (el.__tug = {});
    if (c[k] !== v) { c[k] = v; el.setAttribute(k, v); }
  };
  const later = (sec, fn) => (still ? fn() : queue.push({ at: time + sec, fn }));
  const setFace = (m, face, sec) => { if (!still) { m.face = face; m.faceUntil = time + sec; } };

  /* particles: dust from dragged feet, mud drops, confetti, "+1", speed lines */
  function add(tag, cls, p) {
    if (still || parts.length > 150) return;
    const el = document.createElementNS(NS, tag);
    el.setAttribute('class', cls);
    if (tag === 'rect') { el.setAttribute('x', '-3.5'); el.setAttribute('y', '-1.8'); el.setAttribute('width', '7'); el.setAttribute('height', '3.6'); }
    if (p.r) el.setAttribute('r', String(r1(p.r)));
    if (p.text) el.textContent = p.text;
    refs.fx.append(el);
    parts.push({ el, g: 0, rot: 0, vr: 0, ...p, max: p.life });
  }
  const dust = (x, dir) => add('circle', 'tug-dust', { kind: 'dust', x, y: G - 3, vx: dir * rand(10, 50), vy: -rand(18, 55), r: rand(2.5, 4.5), life: rand(0.45, 0.7) });
  function pop(m) {
    const p = poseOf(m, pos.v, time);
    add('text', `tug-pop p${m.side + 1}`, { kind: 'pop', text: '+1', x: p.head[0], y: p.head[1] - 26, vx: 0, vy: -46, life: 0.9 });
  }
  function streaks(side) {
    const dir = side ? -1 : 1; // the rope moves toward the scorer, so the lines trail on the other side
    for (let k = 0; k < 3; k++) add('path', 'tug-streak', { kind: 'streak', x: CX + pos.v + dir * rand(14, 34), y: ROPE_Y + rand(-14, 12), vx: -dir * 70, vy: 0, len: r1(dir * rand(16, 28)), life: rand(0.25, 0.4) });
  }
  function splash(m) {
    const x = poseOf(m, pos.v, time).head[0];
    for (let k = 0; k < 18; k++) add('circle', 'tug-drop', { kind: 'drop', x: x + rand(-10, 10), y: G - 6, vx: rand(-170, 170), vy: -rand(80, 240), g: 700, r: rand(2, 4.6), life: rand(0.8, 1.2) });
    mudW.vel += 9;
    if (sound) audio.play('splat', { volume: 0.6 });
  }
  function confetti(m) {
    const h = poseOf(m, pos.v, time).head;
    for (let k = 0; k < 40; k++) add('rect', `tug-conf c${k % 3}`, { kind: 'conf', x: h[0] + rand(-70, 70), y: h[1] - rand(30, 70), vx: rand(-90, 90), vy: -rand(40, 170), g: 280, rot: rand(0, 360), vr: rand(-500, 500), life: rand(1.8, 2.8) });
  }
  function tickParts(dt) {
    parts = parts.filter(p => {
      p.life -= dt;
      if (p.life <= 0) { p.el.remove(); return false; }
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      if ((p.kind === 'drop' || p.kind === 'conf') && p.y > G - 2 && p.vy > 0) { p.y = G - 2; p.vy = 0; p.vx *= 0.2; p.vr = 0; }
      const k = p.life / p.max;
      const e = p.el;
      if (p.kind === 'dust' || p.kind === 'drop') {
        e.setAttribute('cx', r1(p.x));
        e.setAttribute('cy', r1(p.y));
        if (p.kind === 'dust') e.setAttribute('r', r1(p.r * (1.9 - k)));
        e.setAttribute('opacity', (p.kind === 'dust' ? 0.5 * k : Math.min(1, 3 * k)).toFixed(2));
      } else if (p.kind === 'conf') {
        e.setAttribute('transform', `translate(${r1(p.x)} ${r1(p.y)}) rotate(${Math.round(p.rot)})`);
        e.setAttribute('opacity', Math.min(1, 3 * k).toFixed(2));
      } else if (p.kind === 'pop') {
        e.setAttribute('x', r1(p.x));
        e.setAttribute('y', r1(p.y));
        e.setAttribute('opacity', Math.min(1, 2.5 * k).toFixed(2));
      } else {
        e.setAttribute('d', `M${r1(p.x)} ${r1(p.y)}h${p.len}`);
        e.setAttribute('opacity', k.toFixed(2));
      }
      return true;
    });
  }

  /** Feet step after the hips (the back foot first), or slide and raise dust when dragged. */
  function moveFeet(m, dt) {
    const st = STANCE[m.mode];
    const hx = m.home + pos.v + m.f * m.shift.v;
    const slide = m.drag > 0 || m.mode === 'fall';
    m.drag = Math.max(0, m.drag - dt);
    const gaps = st.feet.map((x, i) => hx + m.f * x - m.feet[i]);
    for (const i of [1, 0]) {
      if (!slide && i === 0 && Math.abs(gaps[1]) > 6) { m.lift[0] = Math.max(0, m.lift[0] - dt * 80); continue; }
      const move = gaps[i] * (1 - Math.exp(-dt * (slide ? 16 : 12)));
      m.feet[i] += move;
      m.lift[i] = slide ? 0 : Math.min(11, Math.abs(gaps[i] - move) * 0.55);
      if (slide && m.mode === 'pull' && Math.abs(move) > dt * 45) {
        m.dustT -= dt;
        if (m.dustT <= 0) { m.dustT = 0.035; dust(m.feet[i] + m.f * 6, -Math.sign(move)); }
      }
    }
  }

  function paint(dt) {
    const P = men.map(m => poseOf(m, pos.v, time));
    men.forEach((m, i) => {
      if (m.grip.to > 0.5) m.rope = [P[i].holdF, P[i].holdB];
      else m.rope = m.rope.map(a => [a[0], a[1] + (G - 3 - a[1]) * (1 - Math.exp(-dt * 9))]);
      const A = partsOf(m, P[i], time, faceOf(m, time));
      for (const [key, at] of Object.entries(A)) for (const [k, v] of Object.entries(at)) set(refs[i + key], k, v);
    });
    const rope = ropeOf(men, time, pull);
    set(refs.rope, 'd', rope.d);
    set(refs.braid, 'd', rope.d);
    // Once nobody holds the rope, the ribbon lies down with it.
    const lying = men[0].grip.to < 0.5 && men[1].grip.to < 0.5;
    rib.to = lying ? (pos.v < 0 ? 76 : -76) : 0;
    const sway = lying ? 0 : 3 * Math.sin(time * 2.4);
    set(refs.ribbon, 'transform', `translate(${pt(ribbonAt(rope, CX + pos.v))}) rotate(${r1(rib.v + sway)})`);
    [0, 1].forEach(i => {
      set(refs[`pennant${i}`], 'd', pennant(i, time));
      const x = flagX(i);
      set(refs[`flag${i}`], 'transform', `translate(${x} ${G}) scale(${(1 + flagPop[i].v).toFixed(3)}) translate(${-x} ${-G})`);
    });
    set(refs.mud, 'rx', r1(50 + mudW.v * 10));
  }

  function frame(dt) {
    time += dt;
    const due = queue.filter(e => e.at <= time);
    queue = queue.filter(e => e.at > time);
    due.forEach(e => e.fn());
    // springs in small steps, so the stiff ones stay steady
    const k = Math.max(1, Math.ceil(dt * 120));
    const all = [pos, rib, mudW, ...flagPop, ...men.flatMap(springsOf)];
    for (let i = 0; i < k; i++) all.forEach(s => advance(s, dt / k));
    men.forEach(m => moveFeet(m, dt));
    paint(dt);
    tickParts(dt);
  }

  /** Reduced motion: jump to the end pose at once. */
  function sync() {
    if (!still) return;
    [pos, rib, mudW, ...flagPop, ...men.flatMap(springsOf)].forEach(settle);
    men.forEach(m => {
      m.drag = 0;
      m.feet = STANCE[m.mode].feet.map(x => m.home + pos.v + m.f * m.shift.v + m.f * x);
      m.lift = [0, 0];
    });
    paint(10);
  }

  function loop(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    frame(dt);
    // Let the particles land before resting, even if the tab was hidden during the finish.
    raf = time < restAt ? requestAnimationFrame(loop) : 0;
  }

  const api = {
    play() {
      if (still || raf) return;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    },
    pause() {
      cancelAnimationFrame(raf);
      raf = 0;
    },
    /** A point: the rope moves to the new lead, the scorer heaves, the other stumbles. */
    pull(side, lead) {
      if (restAt < Infinity) return;
      const w = men[side];
      const l = men[1 - side];
      if (!still) pull = { side, at: time };
      pos.to = (clamp(-lead, -n, n) * REACH) / n;
      w.lean.vel += 2.4;
      l.lean.vel -= 5.2;
      l.drag = 0.55;
      setFace(w, 'happy', 0.45);
      setFace(l, 'oops', 0.7);
      rib.vel += side ? 170 : -170;
      pop(w);
      streaks(side);
      sync();
    },
    /** Only crossing a flag earns a final pull. A timed win ends at the current lead. */
    win(side, atFlag = true) {
      if (restAt < Infinity) return;
      restAt = time + 3.6;
      const w = men[side];
      const l = men[1 - side];
      if (!atFlag) {
        setMode(l, 'stand');
        setMode(w, 'cheer');
        confetti(w);
        if (sound) audio.play('streak', { volume: 0.45 });
        sync();
        return;
      }
      if (!still) pull = { side, at: time };
      pos.k = 150;
      pos.to = side ? REACH : -REACH;
      w.lean.vel += 3;
      l.lean.vel -= 7;
      l.drag = 1.5;
      setFace(l, 'oops', 0.62);
      rib.vel += side ? 240 : -240;
      pop(w);
      streaks(side);
      later(0.3, () => setMode(l, 'fall'));
      later(0.55, () => {
        setMode(w, 'cheer');
        confetti(w);
        flagPop[side].vel += 5;
        if (sound) audio.play('streak', { volume: 0.45 });
      });
      later(0.62, () => splash(l));
      sync();
    },
    /** Time is up with the ribbon in the middle: both let go of the rope. */
    draw() {
      if (restAt < Infinity) return;
      restAt = time + 1.2;
      men.forEach(m => setMode(m, 'stand'));
      sync();
    },
    reset(steps = n) {
      n = steps;
      set(refs.ticks, 'd', ticks(n));
      fresh();
      if (still) sync();
    },
    destroy() {
      api.pause();
      host.innerHTML = '';
    },
  };
  return api;
}

/* ---------- the game ---------- */

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'clr', '0', 'del'];

/**
 * def: the event (id, name, key(s), question(s)); s: its settings: p1 and p2 (names), steps
 * (from the centre to a flag), seconds ('0' = no time limit) and the sprint's problem settings.
 */
export function startTug(def, s, ctx) {
  const steps = Number(s.steps) || 5;
  const limit = Number(s.seconds) || 0;
  const names = [s.p1, s.p2].map((x, i) => String(x || '').trim() || t('Player {n}', { n: i + 1 }));
  const score = [0, 0];
  const buf = ['', ''];
  const missTimers = [0, 0];
  const answerMs = [0, 0];
  let q = null;
  let qStart = 0;
  let t0 = 0;
  let clock = 0;
  let wait = 0;
  let resultsT = 0;
  let running = false;
  let ended = false;
  let locked = true;

  const stage = openStage({ dark: false, title: def.name, onQuit: () => {
    if (!running) leave();
    else finish(expired() ? 'time' : 'quit');
  } });
  const pad = p => `
    <div class="tug-pad p${p + 1}" data-p="${p}" role="group" aria-label="${esc(names[p])}">
      <output class="tug-box mono" id="tug-box-${p}" aria-live="off"></output>
      <div class="tug-keys">${KEYS.map(k => `<button type="button" class="tug-key${k.length > 1 ? ' is-fn' : ''}" data-k="${k}"${k === 'del' ? ` aria-label="${t('Delete')}"` : k === 'clr' ? ` aria-label="${t('Clear')}"` : ''}>${k === 'del' ? icon('backspace') : k === 'clr' ? 'C' : k}</button>`).join('')}</div>
      <p class="tug-hint">${p ? t('Number pad') : t('Number row')} <kbd>0–9</kbd> <kbd>${p ? '.' : icon('backspace')}</kbd></p>
    </div>`;
  stage.body.innerHTML = `
    <div class="tug" tabindex="-1">
      <div class="tug-top">
        <p class="tug-player p1" aria-live="polite" aria-atomic="true"><span class="tug-name">${esc(names[0])}</span><b class="tug-score mono" id="tug-score-0">0</b></p>
        <p class="tug-clock mono">${icon('clock')}<span id="tug-clock">${mmss(limit)}</span></p>
        <p class="tug-player p2" aria-live="polite" aria-atomic="true"><b class="tug-score mono" id="tug-score-1">0</b><span class="tug-name">${esc(names[1])}</span></p>
      </div>
      <div class="tug-scene" id="tug-scene"></div>
      <div class="tug-play" id="tug-play">
        ${pad(0)}
        <div class="tug-mid">
          <div class="countdown" hidden></div>
          <p class="tug-q mono" id="tug-q" aria-live="polite" hidden></p>
        </div>
        ${pad(1)}
      </div>
      <section class="sheet-results tug-results" id="results" hidden></section>
    </div>`;
  const $ = sel => stage.body.querySelector(sel);
  const qEl = $('#tug-q');
  const clockEl = $('#tug-clock');
  const boxes = [0, 1].map(p => $(`#tug-box-${p}`));
  const scoreEls = [0, 1].map(p => $(`#tug-score-${p}`));
  const results = $('#results');
  const scene = tugScene($('#tug-scene'), { steps, sound: true });
  scene.play();
  stage.defer(() => { clearInterval(clock); clearTimeout(wait); clearTimeout(resultsT); missTimers.forEach(clearTimeout); scene.destroy(); });
  if (ctx.signal) stage.on(ctx.signal, 'abort', stage.close);
  $('.tug').focus({ preventScroll: true });

  const make = () => {
    const x = def.question(s);
    return { text: `${x.a} ${x.sym} ${x.b}`, ans: String(x.ans) };
  };
  const show = p => { boxes[p].textContent = buf[p]; };

  function nextQ() {
    if (expired()) { finish('time'); return; }
    let k = make();
    for (let i = 0; q && k.text === q.text && i < 5; i++) k = make();
    q = k;
    qEl.textContent = q.text;
    buf[0] = '';
    buf[1] = '';
    boxes.forEach((b, i) => {
      clearTimeout(missTimers[i]);
      missTimers[i] = 0;
      b.classList.remove('is-ok', 'is-bad');
      show(i);
    });
    qStart = performance.now();
    locked = false;
  }

  /** A key from player p: a digit, 'del' or 'clr'. The answer counts the moment it is right. */
  function press(p, k) {
    if (!running) return;
    if (expired()) { finish('time'); return; }
    if (locked || missTimers[p]) return;
    if (k === 'del') buf[p] = buf[p].slice(0, -1);
    else if (k === 'clr') buf[p] = '';
    else buf[p] += k;
    show(p);
    if (k === 'del' || k === 'clr') return;
    if (buf[p] === q.ans) point(p);
    else if (buf[p].length >= q.ans.length) miss(p);
  }

  /** As many digits as the answer, but wrong: the box shakes and clears, and the keys pause. */
  function miss(p) {
    recordAnswer(false);
    replay(boxes[p], 'is-bad');
    audio.play('bad', { volume: 0.25 });
    missTimers[p] = setTimeout(() => {
      missTimers[p] = 0;
      boxes[p].classList.remove('is-bad');
      buf[p] = '';
      show(p);
    }, 450);
  }

  function point(p) {
    locked = true;
    score[p]++;
    answerMs[p] += performance.now() - qStart;
    recordAnswer(true);
    scoreEls[p].textContent = score[p];
    replay(scoreEls[p], 'is-bump');
    boxes[p].classList.add('is-ok');
    buf[1 - p] = '';
    show(1 - p);
    audio.play('heave', { volume: 0.6 });
    const lead = score[0] - score[1];
    if (Math.abs(lead) >= steps) { finish('line'); return; }
    scene.pull(p, lead);
    wait = setTimeout(nextQ, 700);
  }

  // Keyboard: the number row is the left player's, the number pad the right player's
  // (by key position, so every keyboard layout works).
  stage.on(document, 'keydown', e => {
    if (!running || e.metaKey || e.ctrlKey || e.altKey) return;
    const m = /^(Digit|Numpad)(\d)$/.exec(e.code);
    let p = -1;
    let k = '';
    if (m) { p = m[1] === 'Digit' ? 0 : 1; k = m[2]; }
    else if (e.code === 'Backspace') { p = 0; k = 'del'; }
    else if (e.code === 'NumpadDecimal' || e.code === 'NumpadSubtract') { p = 1; k = 'del'; }
    if (p < 0) return;
    e.preventDefault();
    if (e.repeat) return;
    const key = stage.body.querySelector(`.tug-pad[data-p="${p}"] .tug-key[data-k="${k}"]`);
    if (key) replay(key, 'is-down');
    press(p, k);
  });
  // Touch and mouse: each player taps their own keypad; several fingers at once are fine.
  stage.body.querySelectorAll('.tug-pad').forEach(el => {
    const p = Number(el.dataset.p);
    const activate = e => {
      const key = e.target.closest('.tug-key');
      if (!key) return;
      e.preventDefault();
      replay(key, 'is-down');
      press(p, key.dataset.k);
    };
    el.addEventListener('pointerdown', e => { if (e.button === 0) activate(e); });
    el.addEventListener('click', e => {
      // Native keyboard and assistive activations have no preceding pointerdown.
      if (e.detail === 0) activate(e);
    });
  });

  function expired() {
    return limit > 0 && performance.now() - t0 >= limit * 1000;
  }

  function tick() {
    const used = (performance.now() - t0) / 1000;
    if (!limit) { clockEl.textContent = mmss(Math.floor(used)); return; }
    clockEl.textContent = mmss(limit - used);
    clockEl.parentElement.classList.toggle('is-low', limit - used <= 10);
    if (used >= limit) finish('time');
  }

  stage.defer(countdown($('.countdown'), () => {
    running = true;
    t0 = performance.now();
    clock = setInterval(tick, 100);
    qEl.hidden = false;
    nextQ();
  }, { volume: 0.4 }));

  function finish(reason) {
    if (ended) return;
    ended = true;
    running = false;
    locked = true;
    clearInterval(clock);
    clearTimeout(wait);
    if (reason === 'quit' && !score[0] && !score[1]) { leave(); return; }
    const used = Math.floor(Math.min(limit || Infinity, (performance.now() - t0) / 1000));
    clockEl.textContent = mmss(limit ? limit - used : used);
    const lead = score[0] - score[1];
    const stopped = reason === 'quit';
    const win = stopped || !lead ? -1 : Number(lead < 0);
    if (reason === 'time') audio.play('signal', { volume: 0.5 });
    if (win >= 0) scene.win(win, reason === 'line');
    else scene.draw();
    // Games stopped early are kept for the chart but not counted as won.
    addSession(def.id, { t: Date.now(), a: score[0], b: score[1], na: names[0], nb: names[1], win, quit: stopped, steps, seconds: limit, used, key: def.key(s) });
    stage.setStatus(reason === 'time' ? t('Time is up') : t('Finished'));
    resultsT = setTimeout(() => showResults(win, used, stopped), stopped || reduced() ? 0 : 1200);
  }

  function showResults(win, used, stopped) {
    $('#tug-play').hidden = true;
    const avg = p => score[p] ? t('{s} per point', { s: fmtSec(answerMs[p] / score[p] / 1000) }) : '—';
    results.innerHTML = `
      <div class="tug-result">
        ${win >= 0
          ? `<p class="tug-winner p${win + 1}">${icon('trophy')}<span>${t('{name} wins!', { name: esc(names[win]) })}</span></p>`
          : `<p class="tug-winner">${stopped ? t('Match stopped') : t('Draw')}</p>`}
        <p class="tug-final mono"><span class="p1">${score[0]}</span><span class="tug-dash" aria-hidden="true">:</span><span class="p2">${score[1]}</span></p>
        <div class="tug-avgs">${[0, 1].map(p => `<p class="p${p + 1}"><b>${esc(names[p])}</b><span class="mono">${avg(p)}</span></p>`).join('')}</div>
        <p class="summary-meta mono">${t('{n} in {time}', { n: tn(score[0] + score[1], 'problem'), time: mmss(used) })}</p>
      </div>
      <div class="verdict-actions">
        <button type="button" class="btn btn-ghost" data-act="settings">${t('Change settings')}</button>
        <button type="button" class="btn btn-accent" data-act="again">${icon('play')}<span>${t('Play again')}</span></button>
      </div>`;
    results.hidden = false;
    results.querySelector('[data-act="settings"]').addEventListener('click', leave);
    const again = results.querySelector('[data-act="again"]');
    again.addEventListener('click', () => { stage.close(); startTug(def, s, ctx); });
    again.focus({ preventScroll: true });
  }

  function leave() {
    stage.close();
    ctx.onExit();
  }
}

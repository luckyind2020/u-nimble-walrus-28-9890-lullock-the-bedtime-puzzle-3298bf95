// Lullock — the bedtime puzzle that dims you to sleep.
//
// One slow rotating puzzle: three rings of stars turn around a moon. Drag a
// ring, or pick one with the arrow keys and turn it gently, until every star
// gathers on the sleep line above the moon. As the stars gather the room
// dims and the hum quiets; when the last star settles, three slow breaths
// close the session. No score, no timer, no fail state.

import {
  TAU,
  SLEEP_LINE,
  CENTER,
  createPuzzle,
  moteWorldAngle,
  moteAligned,
  alignedCount,
  progress,
  isComplete,
  easeRings,
  turnRing,
  setRingTurn,
  selectRing,
  ringAtPoint,
  angleOfPoint,
  resetPuzzle,
  poseDimmed,
  poseComplete,
} from './puzzle.js';
import { createSound } from './sound.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
const dusk = document.getElementById('dusk');
const hint = document.getElementById('hint');
const beginVeil = document.getElementById('begin');
const breathVeil = document.getElementById('breath');
const endVeil = document.getElementById('end');
const breathCircle = document.getElementById('breathCircle');
const breathText = document.getElementById('breathText');
const soundBtn = document.getElementById('soundBtn');

const puzzle = createPuzzle();
const sound = createSound();
let begun = false;
let breathing = false;
let breathsDone = 0;
let lastProgress = 0;

// Background stars, placed once so the sky never jumps around.
const skyStars = [];
for (let i = 0; i < 90; i++) {
  skyStars.push({
    x: Math.random() * 800,
    y: Math.random() * 600,
    r: 0.6 + Math.random() * 1.4,
    phase: Math.random() * TAU,
    speed: 0.25 + Math.random() * 0.5,
  });
}

const HINTS = [
  'turn the rings until the stars gather above the moon',
  'slowly does it — the stars are in no hurry',
  'nearly there — the room is getting dark',
  'all is still',
];

function hintFor(p) {
  if (p <= 0) return HINTS[0];
  if (p < 0.5) return HINTS[1];
  if (p < 1) return HINTS[2];
  return HINTS[3];
}

function drawSky(time) {
  ctx.clearRect(0, 0, 800, 600);

  // Night gradient.
  const sky = ctx.createLinearGradient(0, 0, 0, 600);
  sky.addColorStop(0, '#1d1547');
  sky.addColorStop(0.6, '#14102e');
  sky.addColorStop(1, '#0d0a24');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 800, 600);

  // Twinkling background stars.
  for (const s of skyStars) {
    const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * 0.001 * s.speed + s.phase));
    ctx.globalAlpha = tw * 0.8;
    ctx.fillStyle = '#d9d2f5';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // The moon at the centre, soft and pale gold.
  const moon = ctx.createRadialGradient(CENTER.x, CENTER.y, 8, CENTER.x, CENTER.y, 52);
  moon.addColorStop(0, 'rgba(242, 233, 201, 0.95)');
  moon.addColorStop(0.55, 'rgba(242, 233, 201, 0.55)');
  moon.addColorStop(1, 'rgba(242, 233, 201, 0)');
  ctx.fillStyle = moon;
  ctx.beginPath();
  ctx.arc(CENTER.x, CENTER.y, 52, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#f2e9c9';
  ctx.beginPath();
  ctx.arc(CENTER.x, CENTER.y, 26, 0, TAU);
  ctx.fill();
  // A sleepy crater or two, barely there.
  ctx.fillStyle = 'rgba(200, 185, 140, 0.5)';
  ctx.beginPath();
  ctx.arc(CENTER.x - 8, CENTER.y - 5, 5, 0, TAU);
  ctx.arc(CENTER.x + 9, CENTER.y + 8, 3.5, 0, TAU);
  ctx.fill();

  // The sleep line: a faint guide straight up from the moon.
  ctx.save();
  ctx.strokeStyle = 'rgba(207, 198, 236, 0.28)';
  ctx.setLineDash([2, 9]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(CENTER.x, CENTER.y - 46);
  ctx.lineTo(CENTER.x, 28);
  ctx.stroke();
  ctx.restore();
  // A small crescent marking the top of the line.
  ctx.fillStyle = 'rgba(242, 233, 201, 0.75)';
  ctx.beginPath();
  ctx.arc(CENTER.x, 22, 7, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#14102e';
  ctx.beginPath();
  ctx.arc(CENTER.x + 3, 20, 6, 0, TAU);
  ctx.fill();

  // The rings and their stars.
  puzzle.rings.forEach((ring, ri) => {
    const selected = ri === puzzle.selected && !puzzle.locked;
    ctx.strokeStyle = selected ? 'rgba(220, 210, 255, 0.75)' : 'rgba(200, 190, 255, 0.32)';
    ctx.lineWidth = selected ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.arc(CENTER.x, CENTER.y, ring.radius, 0, TAU);
    ctx.stroke();

    ring.motes.forEach((_m, mi) => {
      const a = moteWorldAngle(puzzle, ri, mi);
      const x = CENTER.x + Math.cos(a) * ring.radius;
      const y = CENTER.y + Math.sin(a) * ring.radius;
      const aligned = moteAligned(puzzle, ri, mi);
      const glow = ctx.createRadialGradient(x, y, 1, x, y, aligned ? 20 : 12);
      if (aligned) {
        glow.addColorStop(0, 'rgba(255, 246, 200, 1)');
        glow.addColorStop(0.5, 'rgba(255, 240, 170, 0.5)');
        glow.addColorStop(1, 'rgba(255, 240, 170, 0)');
      } else {
        glow.addColorStop(0, 'rgba(216, 208, 245, 0.95)');
        glow.addColorStop(0.5, 'rgba(216, 208, 245, 0.35)');
        glow.addColorStop(1, 'rgba(216, 208, 245, 0)');
      }
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, aligned ? 20 : 12, 0, TAU);
      ctx.fill();
      ctx.fillStyle = aligned ? '#fff6c8' : '#e6e0fa';
      ctx.beginPath();
      ctx.arc(x, y, aligned ? 4.5 : 3.5, 0, TAU);
      ctx.fill();
    });
  });
}

function tick(time) {
  easeRings(puzzle);
  drawSky(time);
  const p = progress(puzzle);
  if (p !== lastProgress) {
    lastProgress = p;
    hint.textContent = hintFor(p);
    dusk.style.opacity = String(0.12 + 0.55 * p);
    sound.setCalm(p);
    if (p === 1 && !breathing && begun) beginBreathing();
  }
  requestAnimationFrame(tick);
}

function beginBreathing() {
  breathing = true;
  puzzle.locked = true;
  sound.chime();
  hint.textContent = hintFor(1);
  breathVeil.classList.remove('hidden');
  breathsDone = 0;
  runBreath();
}

function runBreath() {
  if (breathsDone >= 3) {
    breathVeil.classList.add('hidden');
    endVeil.classList.remove('hidden');
    return;
  }
  breathsDone += 1;
  breathText.textContent = 'breathe in…';
  breathCircle.classList.remove('shrink');
  void breathCircle.offsetWidth;
  breathCircle.classList.add('grow');
  window.setTimeout(() => {
    breathText.textContent = 'breathe out…';
    breathCircle.classList.remove('grow');
    void breathCircle.offsetWidth;
    breathCircle.classList.add('shrink');
    window.setTimeout(runBreath, 6000);
  }, 4000);
}

// --- input: drag a ring, or pick one and turn it with the keys. ---

let dragRing = -1;
let dragLast = 0;

function canvasPoint(e) {
  const rect = canvas.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * 800;
  const y = ((e.clientY - rect.top) / rect.height) * 600;
  return { x, y };
}

canvas.addEventListener('pointerdown', (e) => {
  if (!begun || puzzle.locked) return;
  const { x, y } = canvasPoint(e);
  const ring = ringAtPoint(puzzle, x, y);
  if (ring < 0) return;
  dragRing = ring;
  selectRing(puzzle, ring);
  dragLast = angleOfPoint(x, y);
  canvas.classList.add('dragging');
  canvas.setPointerCapture(e.pointerId);
});

canvas.addEventListener('pointermove', (e) => {
  if (dragRing < 0) return;
  const { x, y } = canvasPoint(e);
  const a = angleOfPoint(x, y);
  let d = a - dragLast;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  dragLast = a;
  setRingTurn(puzzle, dragRing, puzzle.rings[dragRing].target + d);
});

function endDrag() {
  dragRing = -1;
  canvas.classList.remove('dragging');
}
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

window.addEventListener('keydown', (e) => {
  if (!begun || puzzle.locked) return;
  if (e.key === 'ArrowLeft') {
    turnRing(puzzle, puzzle.selected, -2.4);
    e.preventDefault();
  } else if (e.key === 'ArrowRight') {
    turnRing(puzzle, puzzle.selected, 2.4);
    e.preventDefault();
  } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    selectRing(puzzle, puzzle.selected + (e.key === 'ArrowUp' ? -1 : 1));
    e.preventDefault();
  } else if (e.key === 'Tab') {
    selectRing(puzzle, puzzle.selected + 1);
    e.preventDefault();
  }
});

// --- session flow: begin, sound, play again. ---

document.getElementById('beginBtn').addEventListener('click', () => {
  begun = true;
  sound.start();
  beginVeil.classList.add('hidden');
  hint.textContent = hintFor(progress(puzzle));
});

soundBtn.addEventListener('click', () => {
  const muted = sound.toggleMute();
  soundBtn.textContent = muted ? 'sound: off' : 'sound: on';
  soundBtn.setAttribute('aria-pressed', String(!muted));
});

document.getElementById('againBtn').addEventListener('click', () => {
  resetPuzzle(puzzle);
  breathing = false;
  breathsDone = 0;
  endVeil.classList.add('hidden');
  breathVeil.classList.add('hidden');
  dusk.style.opacity = '0.12';
  hint.textContent = hintFor(0);
  lastProgress = 0;
  sound.setCalm(0);
});

// Captures for the dossier: ?scene=start | dimmed | breath poses the session
// with the app's own code, so each screenshot is a real render of the game.
const scene = new URLSearchParams(window.location.search).get('scene');
if (scene === 'start') {
  begun = true;
  beginVeil.classList.add('hidden');
} else if (scene === 'dimmed') {
  begun = true;
  poseDimmed(puzzle);
  dusk.style.opacity = String(0.12 + 0.55 * progress(puzzle));
  hint.textContent = hintFor(progress(puzzle));
  beginVeil.classList.add('hidden');
} else if (scene === 'breath') {
  begun = true;
  poseComplete(puzzle);
  dusk.style.opacity = String(0.12 + 0.55 * progress(puzzle));
  hint.textContent = hintFor(1);
  beginVeil.classList.add('hidden');
  beginBreathing();
}

requestAnimationFrame(tick);

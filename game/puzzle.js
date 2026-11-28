// Lullock puzzle model — three slow rings of stars around a moon.
//
// One session, one puzzle: turn each ring until every star gathers on the
// sleep line (straight up from the moon). There is no score, no timer and
// no fail state; progress is only the stars gathering and the room dimming.

export const TAU = Math.PI * 2;
export const SLEEP_LINE = -Math.PI / 2; // straight up
export const ALIGN_TOLERANCE = (8 * Math.PI) / 180; // a star counts when within 8 degrees
export const RING_RADII = [172, 126, 82];
export const CENTER = { x: 400, y: 300 };

// Star offsets around each ring, in radians. Each ring carries one tight
// little cluster of three stars, so turning the cluster onto the sleep line
// gathers the whole ring at once — that is the whole puzzle.
const RING_MOTES = [
  [-0.11, 0, 0.11],
  [-0.09, 0.01, 0.1],
  [-0.08, 0, 0.08],
];

// Scattered starting turns, in degrees, so the puzzle opens unsolved:
// no cluster starts within the 8-degree gathering tolerance of the line.
const START_TURNS = [-38, 52, -70];

export function angleDistance(a, b) {
  let d = (a - b) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return Math.abs(d);
}

export function createPuzzle() {
  const rings = RING_MOTES.map((motes, i) => ({
    radius: RING_RADII[i],
    motes,
    // angle eases toward target so every turn feels slow and heavy, like honey.
    angle: (START_TURNS[i] * Math.PI) / 180,
    target: (START_TURNS[i] * Math.PI) / 180,
  }));
  return {
    rings,
    selected: 0,
    locked: false,
    get totalMotes() {
      return RING_MOTES.reduce((n, m) => n + m.length, 0);
    },
  };
}

export function moteWorldAngle(puzzle, ringIndex, moteIndex) {
  const ring = puzzle.rings[ringIndex];
  return ring.angle + ring.motes[moteIndex];
}

export function moteAligned(puzzle, ringIndex, moteIndex) {
  return angleDistance(moteWorldAngle(puzzle, ringIndex, moteIndex), SLEEP_LINE) <= ALIGN_TOLERANCE;
}

export function alignedCount(puzzle) {
  let n = 0;
  puzzle.rings.forEach((ring, ri) => {
    ring.motes.forEach((_m, mi) => {
      if (moteAligned(puzzle, ri, mi)) n += 1;
    });
  });
  return n;
}

export function progress(puzzle) {
  return alignedCount(puzzle) / puzzle.totalMotes;
}

export function isComplete(puzzle) {
  return alignedCount(puzzle) === puzzle.totalMotes;
}

// Ease every ring a small step toward its target turn. Called once a frame.
export function easeRings(puzzle) {
  for (const ring of puzzle.rings) {
    ring.angle += (ring.target - ring.angle) * 0.085;
  }
}

// Turn a ring by degrees, slowly: the target moves, the ring follows.
export function turnRing(puzzle, ringIndex, degrees) {
  if (puzzle.locked) return;
  const ring = puzzle.rings[ringIndex];
  ring.target += (degrees * Math.PI) / 180;
}

// Set a ring's turn directly (dragging): the ring still eases toward it.
export function setRingTurn(puzzle, ringIndex, radians) {
  if (puzzle.locked) return;
  puzzle.rings[ringIndex].target = radians;
}

export function selectRing(puzzle, ringIndex) {
  puzzle.selected = ((ringIndex % puzzle.rings.length) + puzzle.rings.length) % puzzle.rings.length;
}

// Which ring lies under a point, by distance from the moon? -1 when none is near.
export function ringAtPoint(puzzle, x, y) {
  const dx = x - CENTER.x;
  const dy = y - CENTER.y;
  const d = Math.hypot(dx, dy);
  let best = -1;
  let bestGap = Infinity;
  puzzle.rings.forEach((ring, i) => {
    const gap = Math.abs(d - ring.radius);
    if (gap < 26 && gap < bestGap) {
      best = i;
      bestGap = gap;
    }
  });
  return best;
}

export function angleOfPoint(x, y) {
  return Math.atan2(y - CENTER.y, x - CENTER.x);
}

export function resetPuzzle(puzzle) {
  puzzle.rings.forEach((ring, i) => {
    ring.angle = (START_TURNS[i] * Math.PI) / 180;
    ring.target = ring.angle;
  });
  puzzle.selected = 0;
  puzzle.locked = false;
}

// For captures: pose the puzzle part-way gathered, the room already dimming.
// Rings 1 and 2 sit centred (6 stars), ring 0 rests 9 degrees off the line
// so only its middle star counts — seven of nine gathered.
export function poseDimmed(puzzle) {
  puzzle.rings[0].angle = SLEEP_LINE + (9 * Math.PI) / 180;
  puzzle.rings[0].target = puzzle.rings[0].angle;
  puzzle.rings[1].angle = SLEEP_LINE - 0.01;
  puzzle.rings[1].target = puzzle.rings[1].angle;
  puzzle.rings[2].angle = SLEEP_LINE;
  puzzle.rings[2].target = puzzle.rings[2].angle;
  puzzle.selected = 1;
}

// For captures: pose the puzzle complete, ready for the breathing cue.
export function poseComplete(puzzle) {
  puzzle.rings.forEach((ring, i) => {
    const center = [0, 0.01, 0][i]; // each ring's middle star offset
    ring.angle = SLEEP_LINE - center;
    ring.target = ring.angle;
  });
  puzzle.locked = true;
}

// Aurora Sheet — stone physics: ice friction, curl, sweeping and collisions.
import { SHEET, PHYSICS } from './config.js';

let nextId = 1;
export function makeStone(team, x, y) {
  return {
    id: nextId++, team, x, y, vx: 0, vy: 0,
    spin: 0, angle: Math.random() * Math.PI * 2,
    moving: false, removed: false, fade: 1, trail: [],
  };
}
export function speedOf(s) { return Math.hypot(s.vx, s.vy); }

/**
 * Advance every stone by dt seconds.
 * sweep = 0..1 how hard the delivered stone is being swept right now.
 * Returns events: {type:'hit', strength} and {type:'out', stone}.
 */
export function stepPhysics(stones, delivered, sweep, dt, events = []) {
  const sub = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / sub;
  for (let i = 0; i < sub; i++) {
    for (const s of stones) {
      if (s.removed) continue;
      const sp = speedOf(s);
      if (sp <= 0) continue;
      const swept = s === delivered ? sweep : 0;
      // Friction: sweeping melts the pebble, so the stone runs farther.
      const fric = PHYSICS.friction - (PHYSICS.friction - PHYSICS.sweepFriction) * swept;
      // Curl: sideways drift grows as the stone slows; sweeping holds the line.
      const curl = s.spin * PHYSICS.curlAccel * Math.min(1, 2.6 / (sp + 0.6)) * (1 - 0.72 * swept);
      const px = -s.vy / sp, py = s.vx / sp; // perpendicular to travel
      s.vx += px * curl * h;
      s.vy += py * curl * h;
      const sp2 = speedOf(s);
      const drop = Math.min(sp2, fric * h);
      s.vx -= (s.vx / sp2) * drop;
      s.vy -= (s.vy / sp2) * drop;
      s.x += s.vx * h;
      s.y += s.vy * h;
      s.angle += s.spin * h * 1.6;
      if (speedOf(s) < PHYSICS.stopSpeed) { s.vx = 0; s.vy = 0; }
    }
    collideStones(stones, events);
    checkBounds(stones, delivered, events);
  }
  for (const s of stones) s.moving = !s.removed && speedOf(s) > 0;
  return events;
}

function collideStones(stones, events) {
  const minDist = SHEET.stoneR * 2;
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (a.removed) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (b.removed) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 >= minDist * minDist || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d, ny = dy / d;
      const overlap = (minDist - d) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      const impulse = (rel * (1 + PHYSICS.restitution)) / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      // A struck stone picks up a whisper of turn from the contact.
      b.spin += (Math.random() - 0.5) * 0.12;
      events.push({ type: 'hit', strength: rel, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    }
  }
}

function checkBounds(stones, delivered, events) {
  for (const s of stones) {
    if (s.removed) continue;
    const outSide = s.y < SHEET.stoneR * 0.4 || s.y > SHEET.height - SHEET.stoneR * 0.4;
    const outBack = s.x - SHEET.stoneR > SHEET.backX + 0.9;
    const outFront = s.x < 0.6;
    if (outSide || outBack || outFront) {
      s.removed = true; s.vx = 0; s.vy = 0;
      events.push({ type: 'out', stone: s });
    }
  }
}

/** Simulate a delivery with no other stones: the dotted aim preview. */
export function previewPath(angle, speed, spin) {
  const ghost = makeStone(0, SHEET.hackX, SHEET.centreY);
  ghost.vx = Math.cos(angle) * speed;
  ghost.vy = Math.sin(angle) * speed;
  ghost.spin = spin;
  const points = [{ x: ghost.x, y: ghost.y }];
  for (let t = 0; t < 900 && speedOf(ghost) > 0 && !ghost.removed; t++) {
    stepPhysics([ghost], ghost, 0, 1 / 60);
    if (t % 7 === 0) points.push({ x: ghost.x, y: ghost.y });
  }
  points.push({ x: ghost.x, y: ghost.y });
  return { points, rest: { x: ghost.x, y: ghost.y } };
}

export function allAtRest(stones) {
  return stones.every((s) => s.removed || speedOf(s) === 0);
}
export function distanceToButton(s) {
  return Math.hypot(s.x - SHEET.teeX, s.y - SHEET.centreY);
}

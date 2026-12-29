// Aurora Sheet — match state: ends, hammer, turns, deliveries and scoring.
import { SHEET, TEAMS, MATCH, powerToSpeed } from './config.js';
import { makeStone, stepPhysics, allAtRest, speedOf } from './physics.js';
import { chooseAiShot, scoreEnd } from './ai.js';

export function createMatch(mode = 'ai') {
  const state = {
    mode,                       // 'ai' (you are Coral) or '2p'
    phase: 'aim',               // aim | sliding | end | over
    end: 1,
    totalEnds: MATCH.ends,
    hammer: 1,                  // Gold starts with hammer: you throw first
    turn: 0,
    stones: [],
    stonesLeft: [MATCH.stonesPerEnd, MATCH.stonesPerEnd],
    scores: [],                 // per-end [coral, gold]
    aim: { angle: 0, power: 64, spin: 1 },
    delivered: null,
    sweeping: false,
    sweepPower: 0,
    brushTrail: [],
    particles: [],
    log: [],
    winner: -1,
    lastEndResult: null,
    aiTimer: 0,
    aiPlan: null,
    message: '',
  };
  state.aim.speed = powerToSpeed(state.aim.power);
  return state;
}

export function isHumanTurn(state) {
  return state.mode === '2p' || state.turn === 0;
}
export function totalScore(state, team) {
  return state.scores.reduce((sum, e) => sum + e[team], 0);
}

function log(state, html) {
  state.log.unshift(html);
  state.log = state.log.slice(0, 4);
}

export function deliver(state, shot) {
  const stone = makeStone(state.turn, SHEET.hackX, SHEET.centreY);
  stone.vx = Math.cos(shot.angle) * powerToSpeed(shot.power);
  stone.vy = Math.sin(shot.angle) * powerToSpeed(shot.power);
  stone.spin = shot.spin;
  stone.moving = true;
  state.stones.push(stone);
  state.delivered = stone;
  state.stonesLeft[state.turn]--;
  state.phase = 'sliding';
  state.brushTrail = [];
  state.sweepPower = 0;
  return stone;
}

export function throwHuman(state) {
  if (state.phase !== 'aim' || !isHumanTurn(state)) return null;
  return deliver(state, state.aim);
}

/** Advance the match by dt. Returns sound cues: 'release' | 'clack' | 'score' | 'win'. */
export function updateMatch(state, dt, input) {
  const cues = [];
  updateParticles(state, dt);
  for (const s of state.stones) {
    if (s.removed && s.fade > 0) s.fade = Math.max(0, s.fade - dt * 1.6);
  }

  if (state.phase === 'aim' && !isHumanTurn(state)) {
    state.aiTimer += dt;
    if (!state.aiPlan) {
      state.aiPlan = chooseAiShot(state);
      state.aim = { ...state.aiPlan, speed: powerToSpeed(state.aiPlan.power) };
      log(state, `<b>${TEAMS[1].name} skip:</b> “${state.aiPlan.call}”`);
    }
    if (state.aiTimer > 1.15) {
      deliver(state, state.aiPlan);
      cues.push('release');
      state.aiTimer = 0;
    }
    return cues;
  }

  if (state.phase !== 'sliding') return cues;

  const humanSweep = isHumanTurn(state) && input.sweeping;
  const aiSweep = !isHumanTurn(state) && state.aiPlan && state.delivered.moving
    && speedOf(state.delivered) < 3.4 && Math.random() < state.aiPlan.sweepPlan;
  state.sweeping = Boolean(humanSweep || aiSweep) && state.delivered.moving;
  state.sweepPower = Math.min(1, Math.max(0, state.sweepPower + (state.sweeping ? dt * 2.4 : -dt * 3)));

  const events = stepPhysics(state.stones, state.delivered, state.sweepPower, dt);
  for (const e of events) {
    if (e.type === 'hit' && e.strength > 0.35) {
      cues.push({ cue: 'clack', strength: e.strength });
      burst(state, e.x, e.y, '#ffffff', Math.min(14, 4 + e.strength * 3));
    }
  }
  if (state.sweeping && state.delivered.moving) {
    state.brushTrail.push({ x: state.delivered.x + 0.7, y: state.delivered.y });
    if (state.brushTrail.length > 260) state.brushTrail.shift();
    if (Math.random() < 0.7) {
      burst(state, state.delivered.x + 0.8, state.delivered.y, '#eaf7ff', 2, 0.5);
    }
  }

  if (allAtRest(state.stones)) finishDelivery(state, cues);
  return cues;
}

function finishDelivery(state, cues) {
  const d = state.delivered;
  // Hog-line rule: a delivered stone that stops short of the far hog line
  // without touching another stone is removed.
  const touched = state.stones.some((s) => s !== d && !s.removed
    && Math.hypot(s.x - d.x, s.y - d.y) < SHEET.stoneR * 2.6);
  if (!d.removed && d.x + SHEET.stoneR < SHEET.farHogX && !touched) {
    d.removed = true;
    log(state, `<b>${TEAMS[d.team].name}</b> stone hogged — removed.`);
  } else if (d.removed) {
    log(state, `<b>${TEAMS[d.team].name}</b> stone is out of play.`);
  }
  state.sweeping = false;
  state.aiPlan = null;

  const thrown = MATCH.stonesPerEnd * 2 - state.stonesLeft[0] - state.stonesLeft[1];
  if (thrown >= MATCH.stonesPerEnd * 2) {
    finishEnd(state, cues);
    return;
  }
  state.turn = 1 - state.turn;
  state.phase = 'aim';
  state.aiTimer = 0;
  if (isHumanTurn(state)) {
    state.aim = { angle: 0, power: 64, spin: 1, speed: powerToSpeed(64) };
  }
}

function finishEnd(state, cues) {
  const result = scoreEnd(state.stones);
  state.lastEndResult = result;
  const entry = [0, 0];
  if (result.team >= 0) entry[result.team] = result.points;
  state.scores.push(entry);
  if (result.team >= 0) {
    log(state, `<b>End ${state.end}:</b> ${TEAMS[result.team].name} scores ${result.points}.`);
    state.hammer = 1 - result.team;
    cues.push('score');
  } else {
    log(state, `<b>End ${state.end}:</b> blank — hammer stays with ${TEAMS[state.hammer].name}.`);
  }
  const tied = totalScore(state, 0) === totalScore(state, 1);
  if (state.end >= state.totalEnds && !tied) {
    state.phase = 'over';
    state.winner = totalScore(state, 0) > totalScore(state, 1) ? 0 : 1;
    cues.push('win');
    celebrate(state);
  } else {
    if (state.end >= state.totalEnds && tied) state.totalEnds++; // extra end
    state.phase = 'end';
  }
}

export function nextEnd(state) {
  if (state.phase !== 'end') return;
  state.end++;
  state.stones = [];
  state.delivered = null;
  state.brushTrail = [];
  state.stonesLeft = [MATCH.stonesPerEnd, MATCH.stonesPerEnd];
  state.turn = 1 - state.hammer; // hammer team throws last
  state.phase = 'aim';
  state.aiTimer = 0;
  state.aiPlan = null;
  state.aim = { angle: 0, power: 64, spin: 1, speed: powerToSpeed(64) };
}

export function burst(state, x, y, color, count = 8, spread = 1) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (0.4 + Math.random() * 1.4) * spread;
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.4,
      life: 0.7 + Math.random() * 0.5, size: 0.05 + Math.random() * 0.07, color,
    });
  }
}
function celebrate(state) {
  const colors = ['#ff5a4e', '#ffc63a', '#2ee6c8', '#7a5cff', '#ffffff'];
  for (let i = 0; i < 5; i++) {
    burst(state, SHEET.teeX + (Math.random() - 0.5) * 6, SHEET.centreY + (Math.random() - 0.5) * 6,
      colors[i % colors.length], 26, 2.2);
  }
}
function updateParticles(state, dt) {
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 1.6 * dt;
    p.life -= dt * 0.9;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
}

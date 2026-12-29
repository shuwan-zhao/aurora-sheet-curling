// Aurora Sheet — the Gold skip: picks a shot (draw, guard, take-out) and plays it with error.
import { SHEET, powerToSpeed } from './config.js';
import { distanceToButton, previewPath } from './physics.js';

const rand = (a, b) => a + Math.random() * (b - a);
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;

/** Stones currently counting, best first. */
export function countingStones(stones) {
  return stones
    .filter((s) => !s.removed && distanceToButton(s) <= SHEET.houseR + SHEET.stoneR)
    .sort((a, b) => distanceToButton(a) - distanceToButton(b));
}

/** Score an end: {team, points} or a blank end {team:-1, points:0}. */
export function scoreEnd(stones) {
  const counting = countingStones(stones);
  if (!counting.length) return { team: -1, points: 0, counting };
  const team = counting[0].team;
  let points = 0;
  for (const s of counting) {
    if (s.team !== team) break;
    points++;
  }
  return { team, points, counting };
}

/**
 * Choose the AI's delivery. Returns {angle, power, spin, sweepPlan, call}
 * where call is the skip's shout shown in the log.
 */
export function chooseAiShot(state) {
  const me = 1, foe = 0;
  const counting = countingStones(state.stones);
  const foeBest = counting.find((s) => s.team === foe);
  const myBest = counting.find((s) => s.team === me);
  const stonesLeft = state.stonesLeft[me];
  const lastStone = stonesLeft === 1;
  const guards = state.stones.filter(
    (s) => !s.removed && s.x > SHEET.farHogX - 3 && s.x < SHEET.teeX - SHEET.houseR && Math.abs(s.y - SHEET.centreY) < 1.6,
  );

  let plan;
  if (foeBest && (!myBest || distanceToButton(foeBest) < distanceToButton(myBest)) && Math.random() < 0.78) {
    plan = { kind: 'takeout', target: foeBest, call: 'Take it out!' };
  } else if (!counting.length && guards.length === 0 && !lastStone && Math.random() < 0.4) {
    plan = { kind: 'guard', call: 'Guard the house.' };
  } else if (myBest && foeBest && distanceToButton(myBest) < distanceToButton(foeBest) && !lastStone && Math.random() < 0.45) {
    plan = { kind: 'guard', call: 'Cover our shot stone.' };
  } else {
    plan = { kind: 'draw', call: lastStone ? 'Draw for the point!' : 'Draw to the button.' };
  }
  return executePlan(plan, state);
}

function executePlan(plan, state) {
  const spin = Math.random() < 0.5 ? -1 : 1;
  let targetX, targetY, power;
  if (plan.kind === 'takeout') {
    targetX = plan.target.x; targetY = plan.target.y;
    power = rand(80, 92);
  } else if (plan.kind === 'guard') {
    targetX = SHEET.teeX - SHEET.houseR - rand(0.8, 1.8);
    targetY = SHEET.centreY + rand(-0.7, 0.7);
    power = powerForRestX(targetX);
  } else {
    // Draw: aim to rest near the button, offset away from our own stones.
    targetX = SHEET.teeX + rand(-0.5, 0.9);
    targetY = SHEET.centreY + rand(-0.9, 0.9);
    power = powerForRestX(targetX);
  }
  // Solve the aim angle against the curl preview so the stone bends onto target.
  let angle = Math.atan2(targetY - SHEET.centreY, targetX - SHEET.hackX);
  for (let i = 0; i < 5; i++) {
    const { rest } = previewPath(angle, powerToSpeed(power), spin);
    angle += Math.atan2(targetY - rest.y, targetX - SHEET.hackX) * 0.85;
  }
  // Human error: aim and weight both wobble a little.
  angle += gauss() * 0.0038;
  power = Math.max(20, Math.min(100, power + gauss() * 2.6));
  return {
    angle, power, spin,
    call: plan.call,
    sweepPlan: plan.kind === 'draw' ? rand(0.35, 0.8) : rand(0, 0.3),
  };
}

/** Slider power whose unswept stone rests near restX (binary search on the preview). */
export function powerForRestX(restX) {
  let lo = 20, hi = 100;
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2;
    const { rest } = previewPath(0, powerToSpeed(mid), 0);
    if (rest.x < restX) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

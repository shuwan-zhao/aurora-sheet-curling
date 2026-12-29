// Aurora Sheet — entry point: wires the match, input, HUD and render loop together.
import { SHEET, TEAMS, MATCH, speedLabel, powerToSpeed } from './config.js';
import { makeStone } from './physics.js';
import { createMatch, updateMatch, throwHuman, nextEnd, isHumanTurn, totalScore, burst } from './game.js';
import { render } from './render.js';
import { createInput, setPower, setCurl } from './input.js';
import * as sound from './audio.js';

const canvas = document.getElementById('rink');
const els = Object.fromEntries(
  ['scoreboard', 'turnDot', 'turnTitle', 'turnSub', 'stonesLeft', 'power', 'powerLabel',
   'curlLabel', 'throwBtn', 'sweepBtn', 'sweepFill', 'shotLog', 'banner', 'toast',
   'modeBtn', 'soundBtn', 'helpBtn', 'helpOverlay', 'helpClose', 'newBtn']
    .map((id) => [id, document.getElementById(id)]),
);

let state = createMatch('ai');
let toastTimer = 0;

function showToast(text) {
  els.toast.textContent = text;
  els.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { els.toast.hidden = true; }, 2600);
}

function syncHud() {
  const ends = Math.max(state.totalEnds, state.scores.length);
  let head = '<tr><th>END</th>';
  for (let i = 1; i <= ends; i++) head += `<th>${i}</th>`;
  head += '<th>TOTAL</th></tr>';
  const rows = TEAMS.map((team) => {
    let cells = `<td class="team"><span class="dot ${team.id === 0 ? 'coral' : 'gold'}"></span>${team.name}` +
      (state.hammer === team.id ? '<span class="hammer" title="Hammer: last stone">HAMMER</span>' : '') + '</td>';
    for (let i = 0; i < ends; i++) {
      const v = state.scores[i] ? state.scores[i][team.id] : (i === state.end - 1 && state.phase !== 'over' ? '·' : '');
      cells += `<td class="${i === state.end - 1 && state.phase !== 'over' ? 'now' : ''}">${v}</td>`;
    }
    cells += `<td class="total">${totalScore(state, team.id)}</td>`;
    return `<tr>${cells}</tr>`;
  }).join('');
  els.scoreboard.innerHTML = `<table>${head}${rows}</table>`;

  const human = isHumanTurn(state);
  els.turnDot.className = state.turn === 1 ? 'gold' : '';
  els.turnDot.id = 'turnDot';
  if (state.phase === 'over') {
    els.turnTitle.textContent = `${TEAMS[state.winner].name} wins!`;
    els.turnSub.textContent = 'Press New Match to play again.';
  } else if (state.phase === 'end') {
    const r = state.lastEndResult;
    els.turnTitle.textContent = r.team >= 0 ? `${TEAMS[r.team].name} scores ${r.points}` : 'Blank end';
    els.turnSub.textContent = 'Press Space or Throw for the next end.';
  } else if (state.phase === 'sliding') {
    els.turnTitle.textContent = `${TEAMS[state.turn].name} stone sliding…`;
    els.turnSub.textContent = human ? 'Hold S or the mouse to sweep!' : 'The skip is calling the sweep…';
  } else {
    els.turnTitle.textContent = state.mode === '2p'
      ? `${TEAMS[state.turn].name} to throw`
      : human ? 'Your stone' : 'Gold skip is thinking…';
    els.turnSub.textContent = `End ${state.end} of ${state.totalEnds} · ${TEAMS[state.hammer].name} has hammer`;
  }
  els.stonesLeft.innerHTML = Array.from({ length: MATCH.stonesPerEnd }, (_, i) =>
    `<i class="${i < state.stonesLeft[state.turn] ? (state.turn === 0 ? 'coral' : 'gold') : ''}"></i>`).join('');

  els.power.value = state.aim.power;
  els.powerLabel.textContent = `${speedLabel(state.aim.power)} · ${Math.round(state.aim.power)}`;
  els.curlLabel.textContent = state.aim.spin > 0 ? 'In-turn →' : state.aim.spin < 0 ? '← Out-turn' : 'Straight';
  document.querySelectorAll('[data-curl]').forEach((b) =>
    b.classList.toggle('active', Number(b.dataset.curl) === state.aim.spin));

  const canThrow = state.phase === 'aim' && human;
  els.throwBtn.disabled = !(canThrow || state.phase === 'end');
  els.throwBtn.firstChild.textContent = state.phase === 'end' ? 'NEXT END ' : 'THROW STONE ';
  els.sweepBtn.disabled = !(state.phase === 'sliding' && human);
  els.sweepBtn.classList.toggle('sweeping', state.sweeping && human);
  els.sweepFill.style.height = `${Math.round(state.sweepPower * 100)}%`;
  els.shotLog.innerHTML = state.log.join('<br>') ||
    'Draw to the button, guard your shot stone, or take theirs out.';
}

function syncBanner() {
  if (state.phase === 'over') {
    els.banner.hidden = false;
    els.banner.innerHTML = `<div class="card"><h2>🏆 ${TEAMS[state.winner].name} wins the match</h2>` +
      `<div class="big-score">${totalScore(state, 0)} — ${totalScore(state, 1)}</div>` +
      `<p>${state.mode === 'ai' ? (state.winner === 0 ? 'The aurora favours you tonight.' : 'The Gold skip takes it. Run it back?') : 'Well played, both skips.'}</p></div>`;
  } else if (state.phase === 'end') {
    const r = state.lastEndResult;
    els.banner.hidden = false;
    els.banner.innerHTML = `<div class="card"><h2>${r.team >= 0 ? `${TEAMS[r.team].name} +${r.points}` : 'Blank end'}</h2>` +
      `<p>End ${state.end} complete · score ${totalScore(state, 0)}–${totalScore(state, 1)} · ` +
      `${TEAMS[state.hammer].name} keeps hammer into end ${state.end + 1}</p></div>`;
  } else {
    els.banner.hidden = true;
  }
}

function doThrow() {
  sound.unlockAudio();
  if (state.phase === 'end') { nextEnd(state); syncHud(); syncBanner(); return; }
  if (throwHuman(state)) {
    sound.playRelease();
    syncHud(); syncBanner();
  }
}

const input = createInput(canvas, state, {
  onAim: syncHud,
  onInteract: () => sound.unlockAudio(),
  onThrow: doThrow,
  onCurl: (dir) => { setCurl(state, state.aim.spin === dir ? 0 : dir); syncHud(); },
  onNext: () => { if (state.phase === 'end') doThrow(); },
});

els.power.addEventListener('input', () => { setPower(state, Number(els.power.value)); syncHud(); });
document.querySelectorAll('[data-preset]').forEach((b) => b.addEventListener('click', () => {
  setPower(state, { guard: 52, draw: 64, hit: 86 }[b.dataset.preset]);
  syncHud();
}));
document.querySelectorAll('[data-curl]').forEach((b) => b.addEventListener('click', () => {
  setCurl(state, Number(b.dataset.curl));
  syncHud();
}));
els.throwBtn.addEventListener('click', doThrow);
els.sweepBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); input.sweeping = true; });
els.sweepBtn.addEventListener('pointerup', () => { input.sweeping = false; });
els.sweepBtn.addEventListener('pointerleave', () => { input.sweeping = false; });
els.newBtn.addEventListener('click', () => {
  const mode = state.mode;
  state = createMatch(mode);
  Object.assign(inputStateRef, {});
  rebindState();
  showToast('New match — Coral throws first, Gold has hammer.');
});
els.modeBtn.addEventListener('click', () => {
  state = createMatch(state.mode === 'ai' ? '2p' : 'ai');
  rebindState();
  els.modeBtn.textContent = state.mode === 'ai' ? 'VS AI' : '2 PLAYERS';
  showToast(state.mode === 'ai' ? 'You are Coral vs the Gold skip.' : 'Two players, same sheet. Coral starts.');
});
els.soundBtn.addEventListener('click', () => {
  const on = sound.setSoundEnabled(!sound.soundEnabled());
  els.soundBtn.textContent = on ? 'SOUND ON' : 'SOUND OFF';
});
els.helpBtn.addEventListener('click', () => { els.helpOverlay.hidden = false; });
els.helpClose.addEventListener('click', () => { els.helpOverlay.hidden = true; });
els.helpOverlay.addEventListener('click', (e) => { if (e.target === els.helpOverlay) els.helpOverlay.hidden = true; });

// Input closures capture `state`; keep them pointed at the live match.
const inputStateRef = {};
function rebindState() {
  // createInput reads state fields through the object it was given, so copy
  // the fresh match into that same object identity.
  const fresh = state;
  for (const k of Object.keys(inputBoundState)) delete inputBoundState[k];
  Object.assign(inputBoundState, fresh);
  state = inputBoundState;
  syncHud();
  syncBanner();
}
const inputBoundState = state;

// ---- Screenshot / demo setups (?shot=play|aim|end|win) ----
function placeStone(team, x, y, angle = 0.6) {
  const s = makeStone(team, x, y);
  s.angle = angle;
  state.stones.push(s);
  return s;
}
function setupShot(kind) {
  state.scores = [[2, 0], [0, 1]];
  state.end = 3;
  state.hammer = 0;
  if (kind === 'aim') {
    placeStone(1, SHEET.teeX - 0.4, SHEET.centreY + 0.5, -0.7);
    placeStone(0, SHEET.teeX + 1.1, SHEET.centreY - 1.2, 0.9);
    placeStone(1, SHEET.teeX - 2.6, SHEET.centreY - 0.4, 0.3);
    placeStone(0, SHEET.teeX - 4.6, SHEET.centreY + 0.3, 1.4); // guard
    placeStone(1, SHEET.teeX + 2.2, SHEET.centreY + 1.8, -1.1);
    state.stonesLeft = [5, 4];
    state.turn = 0;
    state.phase = 'aim';
    state.aim = { angle: -0.058, power: 66, spin: 1, speed: powerToSpeed(66) };
    state.log = ['<b>End 3:</b> Gold sits shot. Draw around the guard or take it out.'];
  } else if (kind === 'play') {
    placeStone(1, SHEET.teeX - 0.5, SHEET.centreY - 0.6, -0.8);
    placeStone(0, SHEET.teeX + 0.9, SHEET.centreY + 0.8, 0.7);
    placeStone(1, SHEET.teeX - 2.2, SHEET.centreY + 1.5, 0.2);
    placeStone(0, SHEET.teeX - 4.4, SHEET.centreY - 0.2, 1.2);
    const sliding = placeStone(0, 27.5, SHEET.centreY - 1.15, 0.9);
    sliding.vx = 3.1; sliding.vy = 0.32; sliding.spin = 1; sliding.moving = true;
    state.delivered = sliding;
    state.turn = 0;
    state.stonesLeft = [4, 4];
    state.phase = 'sliding';
    state.sweeping = true;
    state.sweepPower = 0.85;
    state.brushTrail = Array.from({ length: 90 }, (_, i) => {
      const t = i / 89;
      return { x: 12 + t * 16.2, y: SHEET.centreY - 1.9 + Math.sin(t * 2.4) * 0.35 + t * 0.75 };
    });
    state.log = ['<b>Sweep!</b> Coral draws around the guard, curling toward the button.'];
    input.sweeping = true;
  } else if (kind === 'end' || kind === 'win') {
    placeStone(0, SHEET.teeX - 0.35, SHEET.centreY + 0.3, 0.8);
    placeStone(0, SHEET.teeX + 1.0, SHEET.centreY - 0.9, -0.4);
    placeStone(0, SHEET.teeX - 1.6, SHEET.centreY - 1.4, 1.3);
    placeStone(1, SHEET.teeX + 2.4, SHEET.centreY + 1.6, -0.9);
    placeStone(1, SHEET.teeX - 3.1, SHEET.centreY + 0.6, 0.5);
    placeStone(1, SHEET.teeX - 5.2, SHEET.centreY - 0.5, 1.0);
    state.stonesLeft = [0, 0];
    if (kind === 'end') {
      state.phase = 'end';
      state.lastEndResult = { team: 0, points: 3 };
      state.scores = [[2, 0], [0, 1], [3, 0]];
      state.hammer = 1;
      state.log = ['<b>End 3:</b> Coral counts three. Hammer passes to Gold.'];
    } else {
      state.end = 4;
      state.scores = [[2, 0], [0, 1], [3, 0], [1, 0]];
      state.phase = 'over';
      state.winner = 0;
      state.log = ['<b>Match:</b> Coral wins 6–1 under the aurora.'];
      burst(state, SHEET.teeX, SHEET.centreY, '#ffc63a', 30, 2.4);
      burst(state, SHEET.teeX - 3, SHEET.centreY - 2, '#2ee6c8', 22, 2);
      burst(state, SHEET.teeX + 3, SHEET.centreY + 2, '#ff5a4e', 22, 2);
    }
  }
  syncHud();
  syncBanner();
}

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) setupShot(shot);

// Keep the canvas matched to its box so the sheet is never stretched.
function fitCanvas() {
  const wrap = canvas.parentElement;
  const w = Math.max(640, Math.min(1500, wrap.clientWidth));
  const h = Math.max(340, Math.min(760, wrap.clientHeight));
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
}
new ResizeObserver(fitCanvas).observe(canvas.parentElement);
fitCanvas();

// ---- Main loop ----
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const frozen = params.has('shot');
  if (!frozen) {
    const cues = updateMatch(state, dt, input);
    for (const c of cues) {
      if (c === 'release') sound.playRelease();
      else if (c === 'score') sound.playScore();
      else if (c === 'win') sound.playWin();
      else if (c && c.cue === 'clack') sound.playClack(c.strength);
    }
    if (cues.length || state.phase === 'sliding' || state.aiPlan) syncHud();
    if (state.phase === 'end' || state.phase === 'over') syncBanner();
  }
  const fastest = state.stones.reduce((m, s) => Math.max(m, Math.hypot(s.vx, s.vy)), 0);
  sound.updateSlide(fastest, state.sweeping);
  render(canvas, state, now / 1000);
  requestAnimationFrame(frame);
}
syncHud();
syncBanner();
requestAnimationFrame(frame);

// Test hook: ?autotest runs a headless delivery + scoring check into the title.
if (params.has('autotest')) {
  const test = createMatch('2p');
  test.aim = { angle: 0, power: 64, spin: 1, speed: powerToSpeed(64) };
  throwHuman(test);
  for (let i = 0; i < 60 * 30 && test.phase === 'sliding'; i++) {
    updateMatch(test, 1 / 60, { sweeping: i > 120 });
  }
  const s = test.stones[0];
  document.title = `AUTOTEST phase=${test.phase} x=${s.x.toFixed(2)} y=${s.y.toFixed(2)} removed=${s.removed}`;
}

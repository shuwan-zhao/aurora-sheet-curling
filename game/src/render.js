// Aurora Sheet — canvas rendering: pebbled ice, house, stones, brush trails and effects.
import { SHEET, TEAMS } from './config.js';
import { previewPath, distanceToButton } from './physics.js';
import { countingStones } from './ai.js';

const VIEW = { padX: 26, padY: 22 };
let icePattern = null;

export function makeView(canvas) {
  const w = canvas.width, h = canvas.height;
  const scale = Math.min((w - VIEW.padX * 2) / SHEET.width, (h - VIEW.padY * 2) / SHEET.height);
  const ox = (w - SHEET.width * scale) / 2;
  const oy = (h - SHEET.height * scale) / 2;
  return {
    scale, ox, oy,
    x: (wx) => ox + wx * scale,
    y: (wy) => oy + wy * scale,
    world: (px, py) => ({ x: (px - ox) / scale, y: (py - oy) / scale }),
  };
}

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function buildIce(canvas, view) {
  const c = document.createElement('canvas');
  c.width = canvas.width; c.height = canvas.height;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, c.width, c.height);
  grad.addColorStop(0, '#f2f9ff');
  grad.addColorStop(0.5, '#e3f1fc');
  grad.addColorStop(1, '#d8ecfa');
  g.fillStyle = grad;
  g.fillRect(0, 0, c.width, c.height);
  // Aurora wash reflected in the ice.
  const aurora = g.createLinearGradient(0, 0, c.width, 0);
  aurora.addColorStop(0, 'rgba(46,230,200,0.10)');
  aurora.addColorStop(0.55, 'rgba(122,92,255,0.07)');
  aurora.addColorStop(1, 'rgba(46,160,230,0.10)');
  g.fillStyle = aurora;
  g.fillRect(0, 0, c.width, c.height);
  // Pebble: thousands of tiny frozen droplets.
  const rnd = seededRandom(20261228);
  for (let i = 0; i < 5200; i++) {
    const x = view.x(rnd() * SHEET.width), y = view.y(rnd() * SHEET.height);
    g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(140,185,225,0.35)';
    g.beginPath();
    g.arc(x, y, 0.7 + rnd() * 1.3, 0, Math.PI * 2);
    g.fill();
  }
  // Skate scratches along the sheet.
  g.strokeStyle = 'rgba(255,255,255,0.28)';
  g.lineWidth = 1;
  for (let i = 0; i < 90; i++) {
    const y = view.y(rnd() * SHEET.height);
    const x = view.x(rnd() * SHEET.width * 0.8);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + 40 + rnd() * 150, y + (rnd() - 0.5) * 8);
    g.stroke();
  }
  return c;
}

function line(g, view, x1, y1, x2, y2, color, width) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(view.x(x1), view.y(y1));
  g.lineTo(view.x(x2), view.y(y2));
  g.stroke();
}

function drawSheet(g, view) {
  const { scale } = view;
  // Boards.
  g.fillStyle = '#123a5e';
  g.fillRect(view.x(-0.7), view.y(-0.7), (SHEET.width + 1.4) * scale, (SHEET.height + 1.4) * scale);
  g.fillStyle = '#1d5b8f';
  g.fillRect(view.x(-0.45), view.y(-0.45), (SHEET.width + 0.9) * scale, (SHEET.height + 0.9) * scale);
  // The ice itself, inside the boards.
  if (icePattern) {
    g.save();
    g.beginPath();
    g.rect(view.x(0), view.y(0), SHEET.width * scale, SHEET.height * scale);
    g.clip();
    g.drawImage(icePattern, 0, 0);
    g.fillStyle = 'rgba(255,255,255,0.22)';
    g.fillRect(view.x(0), view.y(0), SHEET.width * scale, SHEET.height * scale);
    g.restore();
  }
  // Centre line and sidelines.
  line(g, view, 0, SHEET.centreY, SHEET.width, SHEET.centreY, 'rgba(47,127,208,0.5)', 2);
  line(g, view, 0, 0.35, SHEET.width, 0.35, 'rgba(47,127,208,0.35)', 2);
  line(g, view, 0, SHEET.height - 0.35, SHEET.width, SHEET.height - 0.35, 'rgba(47,127,208,0.35)', 2);
  // Hog lines, tee line, back line.
  for (const [x, color, w] of [
    [SHEET.hogX, '#d63b2f', 5], [SHEET.farHogX, '#d63b2f', 5],
    [SHEET.teeX, 'rgba(47,127,208,0.65)', 2], [SHEET.backX, 'rgba(47,127,208,0.65)', 2],
  ]) line(g, view, x, 0.35, x, SHEET.height - 0.35, color, w);
  // House rings: 12ft blue, 8ft white, 4ft red, button white.
  const cx = view.x(SHEET.teeX), cy = view.y(SHEET.centreY);
  const rings = [
    [SHEET.houseR, '#2f7fd0'], [SHEET.houseR * 0.67, '#f4faff'],
    [SHEET.houseR * 0.34, '#d63b2f'], [0.3, '#f4faff'],
  ];
  for (const [r, color] of rings) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(cx, cy, r * scale, 0, Math.PI * 2);
    g.fill();
  }
  g.strokeStyle = 'rgba(16,35,59,0.35)';
  g.lineWidth = 1.5;
  g.beginPath(); g.arc(cx, cy, SHEET.houseR * scale, 0, Math.PI * 2); g.stroke();
  // Hack.
  g.fillStyle = '#10233b';
  const hx = view.x(SHEET.hackX), hy = view.y(SHEET.centreY);
  g.beginPath();
  g.roundRect(hx - 16, hy - 13, 12, 26, 4);
  g.fill();
  g.fillStyle = '#2ee6c8';
  g.fillRect(hx - 14, hy - 10, 3, 20);
  // Labels.
  g.fillStyle = 'rgba(16,35,59,0.55)';
  g.font = `700 ${Math.max(11, scale * 0.42)}px "Avenir Next", sans-serif`;
  g.textAlign = 'center';
  g.fillText('HOG LINE', view.x(SHEET.hogX), view.y(0.95));
  g.fillText('HOG LINE', view.x(SHEET.farHogX), view.y(0.95));
  g.fillText('BACK LINE', view.x(SHEET.backX), view.y(0.95));
  g.fillText('THE HOUSE', cx, view.y(SHEET.centreY + SHEET.houseR + 0.75));
}

function drawStone(g, view, s, opts = {}) {
  const x = view.x(s.x), y = view.y(s.y);
  const r = SHEET.stoneR * view.scale;
  g.save();
  g.globalAlpha = s.fade;
  if (opts.glow) {
    g.fillStyle = TEAMS[s.team].glow;
    g.beginPath(); g.arc(x, y, r * 1.55, 0, Math.PI * 2); g.fill();
  }
  // Shadow, granite body, running band.
  g.fillStyle = 'rgba(16,35,59,0.30)';
  g.beginPath(); g.ellipse(x + r * 0.14, y + r * 0.2, r, r * 0.92, 0, 0, Math.PI * 2); g.fill();
  const granite = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.15, x, y, r);
  granite.addColorStop(0, '#fdfefe');
  granite.addColorStop(0.55, '#c3cedb');
  granite.addColorStop(1, '#7e8fa5');
  g.fillStyle = granite;
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(70,90,115,0.8)';
  g.lineWidth = 1.4;
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.75)';
  g.lineWidth = r * 0.1;
  g.beginPath(); g.arc(x, y, r * 0.8, 0, Math.PI * 2); g.stroke();
  // Handle: coloured grip rotating with the stone's turn.
  const team = TEAMS[s.team];
  g.translate(x, y);
  g.rotate(s.angle);
  g.fillStyle = team.handleDark;
  g.beginPath(); g.arc(0, 0, r * 0.52, 0, Math.PI * 2); g.fill();
  g.fillStyle = team.handle;
  g.beginPath();
  g.roundRect(-r * 0.52, -r * 0.2, r * 1.04, r * 0.4, r * 0.2);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.beginPath(); g.arc(0, 0, r * 0.13, 0, Math.PI * 2); g.fill();
  g.restore();
}

function drawBrushTrail(g, view, trail) {
  if (trail.length < 2) return;
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (let pass = 0; pass < 2; pass++) {
    g.strokeStyle = pass === 0 ? 'rgba(255,255,255,0.55)' : 'rgba(180,225,255,0.8)';
    g.lineWidth = pass === 0 ? view.scale * 0.85 : view.scale * 0.42;
    g.beginPath();
    trail.forEach((p, i) => {
      const x = view.x(p.x), y = view.y(p.y);
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    });
    g.stroke();
  }
  // Frost sparkles along the swept path.
  const rnd = seededRandom(trail.length * 7 + 3);
  g.fillStyle = 'rgba(255,255,255,0.95)';
  for (const p of trail) {
    if (rnd() < 0.55) continue;
    g.beginPath();
    g.arc(view.x(p.x + (rnd() - 0.5) * 0.7), view.y(p.y + (rnd() - 0.5) * 0.7), 1.6, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function drawBroom(g, view, stone, time) {
  const x = view.x(stone.x + 1.15), y = view.y(stone.y) + Math.sin(time * 26) * view.scale * 0.16;
  const w = view.scale * 1.25, h = view.scale * 0.44;
  g.save();
  g.translate(x, y);
  g.rotate(0.5);
  g.fillStyle = 'rgba(16,35,59,0.3)';
  g.beginPath(); g.ellipse(3, 5, w / 2, h / 2, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffd23a';
  g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 5); g.fill();
  g.fillStyle = '#e0a800';
  for (let i = -3; i <= 3; i++) g.fillRect(i * w / 8 - 1.5, -h / 2, 3, h);
  g.strokeStyle = '#8a5a2b';
  g.lineWidth = 5;
  g.beginPath(); g.moveTo(0, 0); g.lineTo(w * 0.75, -h * 1.7); g.stroke();
  g.restore();
}

function drawAim(g, view, state) {
  const { angle, speed, spin } = state.aim;
  const { points, rest } = previewPath(angle, speed, spin);
  g.save();
  // Dotted preview of the curling line.
  points.forEach((p, i) => {
    if (i % 2) return;
    const fade = 1 - i / points.length;
    g.fillStyle = `rgba(16,35,59,${0.25 + fade * 0.55})`;
    g.beginPath();
    g.arc(view.x(p.x), view.y(p.y), 3.4, 0, Math.PI * 2);
    g.fill();
  });
  // Predicted rest ring.
  g.strokeStyle = TEAMS[state.turn].handle;
  g.lineWidth = 2.5;
  g.setLineDash([6, 5]);
  g.beginPath();
  g.arc(view.x(rest.x), view.y(rest.y), SHEET.stoneR * view.scale, 0, Math.PI * 2);
  g.stroke();
  g.setLineDash([]);
  // Delivery stone waiting in the hack.
  drawStone(g, view, { team: state.turn, x: SHEET.hackX, y: SHEET.centreY, angle: spin > 0 ? 0.6 : -0.6, fade: 1 }, { glow: true });
  g.restore();
}

function drawParticles(g, view, particles) {
  for (const p of particles) {
    g.save();
    g.globalAlpha = Math.max(0, p.life);
    g.fillStyle = p.color;
    g.beginPath();
    g.arc(view.x(p.x), view.y(p.y), p.size * view.scale, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
}

function drawScoreRings(g, view, state) {
  const counting = countingStones(state.stones);
  if (!counting.length) return;
  const best = counting[0];
  g.save();
  g.strokeStyle = 'rgba(255,210,58,0.95)';
  g.lineWidth = 3;
  g.setLineDash([7, 5]);
  g.beginPath();
  g.arc(view.x(SHEET.teeX), view.y(SHEET.centreY), distanceToButton(best) * view.scale, 0, Math.PI * 2);
  g.stroke();
  g.setLineDash([]);
  for (const s of counting) {
    if (s.team !== best.team) break;
    g.strokeStyle = '#ffd23a';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(view.x(s.x), view.y(s.y), (SHEET.stoneR + 0.13) * view.scale, 0, Math.PI * 2);
    g.stroke();
  }
  g.restore();
}

export function render(canvas, state, time) {
  const g = canvas.getContext('2d');
  const view = makeView(canvas);
  if (!icePattern || icePattern.width !== canvas.width || icePattern.height !== canvas.height) {
    icePattern = buildIce(canvas, view);
  }
  g.drawImage(icePattern, 0, 0);
  drawSheet(g, view);
  drawBrushTrail(g, view, state.brushTrail);
  if (state.phase === 'aim') drawAim(g, view, state);
  const sorted = [...state.stones].sort((a, b) => a.y - b.y);
  for (const s of sorted) {
    if (s.fade <= 0) continue;
    drawStone(g, view, s, { glow: s === state.delivered && s.moving });
  }
  if (state.sweeping && state.delivered && state.delivered.moving) {
    drawBroom(g, view, state.delivered, time);
  }
  if (state.phase === 'end' || state.phase === 'over') drawScoreRings(g, view, state);
  drawParticles(g, view, state.particles);
  // Vignette for depth.
  const v = g.createRadialGradient(canvas.width / 2, canvas.height / 2, canvas.height * 0.45, canvas.width / 2, canvas.height / 2, canvas.width * 0.72);
  v.addColorStop(0, 'rgba(7,20,38,0)');
  v.addColorStop(1, 'rgba(7,20,38,0.03)');
  g.fillStyle = v;
  g.fillRect(0, 0, canvas.width, canvas.height);
}

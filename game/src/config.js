// Aurora Sheet — sheet geometry, teams and tuning constants (world units are metres-ish).
export const SHEET = {
  width: 46,          // hack to back boards, x: 0..46
  height: 15,         // side boards, y: 0..15
  hackX: 4,
  centreY: 7.5,
  hogX: 15,           // near hog line
  farHogX: 33.4,      // far hog line
  teeX: 38,           // centre of the house (the button)
  backX: 41.8,        // back line
  houseR: 3.66,       // 12-foot ring radius, scaled
  stoneR: 0.55,
};
export const TEAMS = [
  { id: 0, name: 'Coral', short: 'COR', handle: '#ff5a4e', handleDark: '#c93327', glow: 'rgba(255,90,78,.55)' },
  { id: 1, name: 'Gold', short: 'GLD', handle: '#ffc63a', handleDark: '#d99a12', glow: 'rgba(255,198,58,.55)' },
];
export const MATCH = { ends: 4, stonesPerEnd: 8 };
export const PHYSICS = {
  friction: 1.05,        // m/s^2 of ice friction at full pebble
  sweepFriction: 0.92,   // while sweeping hard
  curlAccel: 0.145,       // peak sideways acceleration from the turn
  restitution: 0.92,     // stone-on-stone bounciness
  stopSpeed: 0.045,      // below this a stone is at rest
  minPower: 4.6,         // m/s at slider 18
  maxPower: 10.6,        // m/s at slider 100 (firm take-out)
};
export function powerToSpeed(power) {
  const t = (power - 18) / 82;
  // Square-root mapping: slider steps move the resting point evenly.
  return Math.sqrt(PHYSICS.minPower ** 2 + t * (PHYSICS.maxPower ** 2 - PHYSICS.minPower ** 2));
}
export function speedLabel(power) {
  if (power < 50) return 'Guard weight';
  if (power < 70) return 'Draw weight';
  if (power < 82) return 'Firm draw';
  if (power < 93) return 'Hit weight';
  return 'Peel weight';
}

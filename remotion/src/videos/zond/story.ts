// Zond 5 tortoises around the Moon — September 1968.
// Timed to voice/words.json (219 words, 65.172 s, 19 sentences).
// TOTAL 1955 f = 65.17 s at 30 fps. Sentence starts (s): 0, 3.25, 7.48, 12.87,
// 16.01, 20.82, 24.75, 29.07, 33.71, 37.45, 39.42, 42.42, 43.50, 44.89,
// 49.29, 51.69, 55.15, 57.31, 62.09.
// Sets (one world, far apart, toggled per shot in world.ts):
// desert launch site at origin, Paris lab LAB, space capsule SPACE,
// Paris street STREET, swing park PARK, empty room EMPTY, statue STATUE.
export const FPS = 30;
export const TOTAL = 1971;
export const D0 = 0.0;
export type V3 = [number, number, number];
export const DESERT: V3 = [0, D0, 0];
export const LAB: V3 = [90, D0, 0];
export const SPACE: V3 = [180, 26, 0];
export const STREET: V3 = [270, D0, 0];
export const PARK: V3 = [360, D0, 0];
export const EMPTY: V3 = [450, D0, 0];
export const STATUE: V3 = [540, D0, 0];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;

// ---------------- event times (story seconds, from words.json) ----------------
export const CHOSEN = 14.6;      // word "calmest"
export const ELECTRODES = 20.4;  // "Tiny electrodes..."
export const DESERT_AT = 17.8;  // "in the Algerian desert"
export const LAUNCH = 23.35;     // rocket roars upward (just after "Then")
export const SPACE_AT = 28.18;   // "For five minutes, she floated weightless"
export const LANDING = 44.6;    // capsule touches down inside the recovery sentence
export const FELIX = 50.6;       // newspapers name her Felix
export const NOT_BOY = 54.4;    // "She was not."
export const SWING_AT = 53.94;   // swing analogy
export const PUT_DOWN = 59.16;   // sensitive: empty cage only
export const STATUE_AT = 62.72;  // 2019 statue

/** rocket altitude (m) over story time; pad at 0, climbs through shot 4 */
export const rocketAlt = (tau: number) => {
  const u = tau - LAUNCH;
  return u <= 0 ? 0 : 3.1 * u ** 1.38;
};
/** hook flash-forward story time: already rising, cat in the capsule window */
export const hookTau = (t: number) => 23.7 + t * 0.92;
/** capsule descent in shot 6: [x, y] of the capsule centre */
export const capsuleAt = (tau: number): [number, number] => {
  const u = clamp01((tau - 38.12) / (LANDING - 38.12));
  const e = 1 - (1 - u) ** 1.6;
  return [-2.0 + e * 6.2, 15.5 - e * 14.9 + Math.sin(tau * 1.7) * 0.25 * (1 - u)];
};
/** swing angle (rad from vertical) for the analogy; slow, weightless at the top */
export const swingAngle = (tau: number) => 0.58 * Math.sin(((tau - SWING_AT) / 3.6) * Math.PI * 2 + 0.9);
export const SWING_PIVOT_Y = 3.35;
export const SWING_ROPE = 2.35;

export type Light = "day" | "golden";
export type Crowd = "lab" | "desert" | "street" | "park" | "statue" | "none";
export type ShotDef = { id: number; a: number; b: number; light: Light; crowd: Crowd; tau: (t: number) => number };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 156, light: "golden", crowd: "desert", tau: (t) => hookTau(t) },
  { id: 2, a: 156, b: 410, light: "day", crowd: "lab", tau: (t) => t },
  { id: 3, a: 410, b: 689, light: "day", crowd: "lab", tau: (t) => t },
  { id: 4, a: 689, b: 845, light: "day", crowd: "desert", tau: (t) => t },
  { id: 5, a: 845, b: 1144, light: "day", crowd: "none", tau: (t) => t },
  { id: 6, a: 1144, b: 1490, light: "day", crowd: "desert", tau: (t) => t },
  { id: 7, a: 1490, b: 1618, light: "day", crowd: "street", tau: (t) => t },
  { id: 8, a: 1618, b: 1775, light: "golden", crowd: "park", tau: (t) => t },
  { id: 9, a: 1775, b: 1882, light: "day", crowd: "none", tau: (t) => t },
  { id: 10, a: 1882, b: TOTAL, light: "golden", crowd: "statue", tau: (t) => t },
];
export const XFADE: Record<number, number> = { 5: 6, 8: 8, 9: 8, 10: 8 };
export const FLASH_AT = 156;

export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

// ---------------- camera (bridge grammar: glides 18-40 f, creeping holds, rolls) ----------------
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const mix = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 40, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mix(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
const T = (f: number) => f / FPS;
const pushK = (f: number, f0: number, rate: number, punch = 0, n = 35) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
const zoom = (pos: V3, look: V3, fov: number, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos, look, fov: (360 / Math.PI) * Math.atan(Math.tan((fov * Math.PI) / 360) * k), ...rest });

// rocket nose / capsule window height above the pad (world.ts builds to this)
export const ROCKET_H = 12.6;
export const WINDOW_Y = 10.7;

const alt1 = (f: number) => rocketAlt(hookTau(T(f)));
const S1a = (f: number) => dolly([10.5, alt1(f) + 6.6, -21.5], [0, alt1(f) + 7.1, 0], pushK(f, 0, 0.0022), { fov: 46 });
const S1b = (f: number) => dolly([5.8, alt1(f) + 9.7, -14.5], [0, alt1(f) + WINDOW_Y, 0], pushK(f, 70, 0.0016, 0.005, 30), { fov: 42, roll: -0.04 });

const S2a = (f: number) => zoom([LAB[0] + 1.5, 3.6, -13.5], [LAB[0], 2.3, 2], 46, pushK(f, 156, 0.0018));
const S2b = (f: number) => dolly([LAB[0] - 4.6, 2.9, -9.5], [LAB[0] + 0.5, 2.5, 4.5], pushK(f, 280, 0.0018), { fov: 44, roll: 0.03 });
const S2c = (f: number) => dolly([LAB[0] + 4.4, 2.35, -10], [LAB[0] - 0.7, 1.6, -0.4], pushK(f, 350, 0.0016, 0.005, 32), { fov: 42, roll: -0.035 });

const S3a = (f: number) => dolly([LAB[0] + 4.8, 2.35, -9.2], [LAB[0] + 0.1, 1.7, -0.8], pushK(f, 410, 0.002), { fov: 42 });
const S3b = (f: number) => zoom([15, 6.5, -27], [0, 6.2, 0], 46, pushK(f, 534, 0.0018));
const S3c = (f: number) => dolly([7.0, WINDOW_Y + 0.3, -14], [0.9, WINDOW_Y - 0.4, 0], pushK(f, 600, 0.0016, 0.004, 30), { fov: 42, roll: 0.035 });

const alt4 = (f: number) => rocketAlt(T(f));
const S4a = (f: number) => dolly([13.5, 5.5, -25], [0, 6.4, 0], pushK(f, 689, 0.002), { fov: 46 });
const S4b = (f: number) => dolly([10.5, alt4(f) * 0.72 + 6.5, -21], [0, alt4(f) + 6.8, 0], pushK(f, 730, 0.0014), { fov: 44, roll: -0.03 });
const S4c = (f: number) => dolly([6.2, alt4(f) + 9.6, -14.5], [0, alt4(f) + WINDOW_Y, 0], pushK(f, 790, 0.0016, 0.004, 30), { fov: 42, roll: 0.04 });

const S5a = (f: number) => dolly([SPACE[0] + 1.2, SPACE[1] + 0.5, -12.8], [SPACE[0], SPACE[1] + 0.1, 0], pushK(f, 845, 0.0018), { fov: 44, roll: 0.05 });
const S5b = (f: number) => dolly([SPACE[0] - 1.6, SPACE[1] - 0.3, -10.6], [SPACE[0] + 0.2, SPACE[1] + 0.25, 0], pushK(f, 1000, 0.0016, 0.004, 28), { fov: 42, roll: -0.055 });

const cap6 = (f: number) => capsuleAt(T(f));
const S6a = (f: number) => { const [x, y] = cap6(f); return dolly([x + 9.5, y + 2.5, -21], [x, y + 1.2, 0], pushK(f, 1144, 0.0016), { fov: 45, roll: 0.03 }); };
const S6b = (f: number) => { const [x] = cap6(f); return dolly([x + 6.4, 3.1, -13.5], [x - 0.4, 1.5, 0], pushK(f, 1360, 0.0018, 0.005, 30), { fov: 43, roll: -0.035 }); };

const S7a = (f: number) => zoom([STREET[0] + 1.2, 3.2, -16.5], [STREET[0], 1.9, 0], 45, pushK(f, 1490, 0.0018));
const S7b = (f: number) => dolly([STREET[0] - 2.6, 2.35, -12], [STREET[0] + 0.2, 1.8, -0.4], pushK(f, 1550, 0.0016, 0.005, 30), { fov: 42, roll: 0.04 });

const S8a = (f: number) => dolly([PARK[0] + 1.9, 1.85, -13.5], [PARK[0], 2.35, 0], pushK(f, 1618, 0.0016), { fov: 44 });
const S8b = (f: number) => dolly([PARK[0] - 2.1, 1.7, -11], [PARK[0] + 0.25, 2.4, 0], pushK(f, 1700, 0.0015, 0.004, 32), { fov: 42, roll: -0.04 });

const S9a = (f: number) => dolly([EMPTY[0] + 3.6, 3.0, -15.5], [EMPTY[0] + 0.3, 1.85, 1], pushK(f, 1775, 0.0014), { fov: 44, roll: 0.025 });
const S9b = (f: number) => dolly([EMPTY[0] - 3.2, 2.45, -12.5], [EMPTY[0] + 0.25, 1.65, 0.8], pushK(f, 1830, 0.0014), { fov: 42, roll: -0.03 });

const S10a = (f: number) => zoom([STATUE[0] + 5.5, 2.3, -18.5], [STATUE[0], 3.05, 0], 45, pushK(f, 1882, 0.0016));
const S10b = (f: number) => dolly([STATUE[0] - 4.6, 1.95, -14], [STATUE[0], 3.35, 0], pushK(f, 1930, 0.0016, 0.004, 34), { fov: 42, roll: 0.035 });

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1a }, { f: 70, dur: 30, s: S1b }],
  2: [{ f: 156, s: S2a }, { f: 280, dur: 30, s: S2b }, { f: 350, dur: 28, s: S2c }],
  3: [{ f: 410, s: S3a }, { f: 534, cut: true, s: S3b }, { f: 600, dur: 30, s: S3c }],
  4: [{ f: 689, s: S4a }, { f: 730, dur: 34, s: S4b }, { f: 790, dur: 30, s: S4c }],
  5: [{ f: 845, s: S5a }, { f: 1000, dur: 30, s: S5b }],
  6: [{ f: 1144, s: S6a }, { f: 1360, dur: 32, s: S6b }],
  7: [{ f: 1490, s: S7a }, { f: 1550, dur: 28, s: S7b }],
  8: [{ f: 1618, s: S8a }, { f: 1700, dur: 30, s: S8b }],
  9: [{ f: 1775, s: S9a }, { f: 1830, dur: 30, s: S9b }],
  10: [{ f: 1882, s: S10a }, { f: 1930, dur: 30, s: S10b }],
};

const KICKS: [number, number][] = [[LAUNCH, 1.1], [LANDING, 0.9], [CHOSEN, 0.35]];
export const kickAt = (t: number) => {
  let a = 0;
  for (const [t0, g] of KICKS) {
    const n = Math.floor((t - t0) * FPS + 1e-6);
    if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  return a;
};
export const camAt = (id: number, f: number): Cam => {
  const c = run(CAMS[id], f), a = kickAt(SHOTS[id - 1].tau(T(f)));
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
  const L = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1;
  const m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: c.roll + a * 0.004 };
};
export const keyEnd = (id: number, f: number) => {
  let e = 0;
  for (const k of CAMS[id]) if (f >= k.f) e = k.f + (k.cut ? 0 : k.dur ?? 24);
  return Math.max(f, e);
};

// ---------------- lens ----------------
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
  { f: 0, cInf: 11, focus: (f) => [0, alt1(f) + WINDOW_Y, 0] },
  { f: 156, cInf: 0 },
  { f: 350, dur: 28, cInf: 12, focus: () => [LAB[0] - 0.4, 1.6, -0.6] },
  { f: 410, cInf: 13, focus: () => [LAB[0] - 0.4, 1.6, -0.6] },
  { f: 534, cInf: 0 },
  { f: 600, dur: 30, cInf: 11, focus: () => [0, WINDOW_Y, 0] },
  { f: 689, cInf: 0 },
  { f: 790, dur: 30, cInf: 10, focus: (f) => [0, alt4(f) + WINDOW_Y, 0] },
  { f: 845, cInf: 9, focus: () => [SPACE[0], SPACE[1], 0] },
  { f: 1144, cInf: 0 },
  { f: 1360, dur: 32, cInf: 10, focus: (f) => [cap6(f)[0], 1.4, 0] },
  { f: 1490, cInf: 8, focus: () => [STREET[0], 1.8, 0] },
  { f: 1618, cInf: 6, focus: () => [PARK[0], 2.1, 0] },
  { f: 1775, cInf: 10, focus: () => [EMPTY[0] - 0.6, 1.5, 0.6] },
  { f: 1882, cInf: 5, focus: () => [STATUE[0], 3.4, 0] },
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
export const focusAt = (id: number, f: number): V3 => {
  const d = dofAt(f);
  return d.focus ? d.focus(f) : camAt(id, f).look;
};

export type Fg = { a: number; b: number; kit: string; pos: V3; s?: number; yaw?: number };
export const FOREGROUND: Fg[] = [
  { a: 1618, b: 1775, kit: "tree_oak", pos: [PARK[0] - 11.5, D0, -3.5], s: 7.5 },
  { a: 1882, b: TOTAL, kit: "tree_oak", pos: [STATUE[0] + 8.8, D0, -7], s: 8.5 },
  { a: 1490, b: 1618, kit: "plant_bushLarge", pos: [STREET[0] - 7.6, D0, -6], s: 1.7 },
];

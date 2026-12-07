// Our cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw call);
// the pool keeps one canvas per distinct drawing, so townsfolk in step share canvases (7 head shapes x 4
// outfits). Characters are yaw-only billboards shaded by cardShade() (scene tint, bright floor, side gradient toward
// the sun, painted crescent in the drawing); standing ones get a soft multiply contact blob. Effects are unlit cards.
// Cards, effects and blobs live on the NOINK layer so the world ink pass never outlines their quads.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, swingCatKid, townsfolk, KID, PARENT, fxPuff, fxStars, fxRing, fxShadow, fxContact,
  catFelicette, newspaper, CatExpr, Outfit, Expr, FrontOpts, SideOpts, SKINS,
} from "./toon";
import {
  FPS, D0, LAB, SPACE, STREET, PARK, STATUE, SHOTS, smooth, clamp01,
  CHOSEN, LAUNCH, LANDING, NOT_BOY, SWING_AT, rocketAlt, capsuleAt, swingAngle,
  SWING_PIVOT_Y, SWING_ROPE, WINDOW_Y,
} from "./story";
import { LIGHTS } from "./lights";
import { NOINK } from "./ink";
import { cardShade, blobMaterial, CARD_K } from "./cardshade";

// ---------------- canvas pool ----------------
type Entry = { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; w: number; h: number };
export type Req = { key: string; w: number; h: number; k: number; draw: (p: Pen) => void; tex?: THREE.CanvasTexture };
const makeEntry = (w: number, h: number): Entry => {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { cv, tex, w, h };
};
export class Pool {
  private live = new Map<string, Entry>();
  private free: Entry[] = [];
  private reqs: Req[] = [];
  req(key: string, w: number, h: number, k: number, draw: (p: Pen) => void) {
    const r: Req = { key: `${w}x${h}|${key}`, w, h, k, draw };
    this.reqs.push(r);
    return r;
  }
  flush() {
    const want = new Map<string, Req[]>();
    for (const r of this.reqs) { const l = want.get(r.key); if (l) l.push(r); else want.set(r.key, [r]); }
    for (const [key, e] of this.live) if (!want.has(key)) { this.live.delete(key); this.free.push(e); }
    for (const [key, rs] of want) {
      let e = this.live.get(key);
      if (!e) {
        const r = rs[0], i = this.free.findIndex((x) => x.w === r.w && x.h === r.h);
        e = i >= 0 ? this.free.splice(i, 1)[0] : makeEntry(r.w, r.h);
        const g = e.cv.getContext("2d")!;
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, e.w, e.h); g.setTransform(r.k, 0, 0, r.k, 0, 0);
        r.draw(new Pen(g));
        e.tex.needsUpdate = true;
        this.live.set(key, e);
      }
      for (const r of rs) r.tex = e.tex;
    }
    this.reqs = [];
  }
}

// ---------------- sprite meshes ----------------
const blank = (() => { const c = document.createElement("canvas"); c.width = c.height = 2; return new THREE.CanvasTexture(c); })();
export const SU = 0.00216; // metres per design unit: 1000 units = 2.16 m
export const SU_SWING = SWING_ROPE / 1830; // swing canvas: rope of 1830 units = SWING_ROPE m
const SWING_GEO = (() => { const g = new THREE.PlaneGeometry(900 * SU_SWING, 2300 * SU_SWING); g.translate(0, -(1150 - 20) * SU_SWING, 0); return g; })();
export const GEO_OF = (geo?: "body" | "swing") => (geo === "swing" ? SWING_GEO : BODY);
const BODY = (() => { const g = new THREE.PlaneGeometry(600 * SU, 1000 * SU); g.translate(0, (975 - 500) * SU, 0); return g; })();
const CARD = new THREE.PlaneGeometry(1, 1);
/** world roots that hold actors (to find the scene's sun when world.ts does not pass it) */
const ROOTS = new Set<THREE.Object3D>();

/** lit flat character: cardShade() material, receives shadows (dims to the bright floor only), casts its silhouette
 *  when world.ts says so (golden). Drawn after the contact blobs (renderOrder 1). */
export class Actor {
  mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D, geo: THREE.BufferGeometry = BODY) {
    this.mat = cardShade(new THREE.MeshLambertMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide }));
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.dmat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.customDepthMaterial = this.dmat;
    // rim width is in output pixels: tell the card shader the render height (1920 = 1080 x 1920 frame)
    this.mesh.onBeforeRender = (r) => { const rt = r.getRenderTarget(); CARD_K.uPx.value = (rt ? rt.height : r.domElement.height) / 1920; };
    this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.visible = false;
    this.mesh.rotation.order = "YXZ"; this.mesh.renderOrder = 1; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
    ROOTS.add(parent);
  }
  bind() { const t = this.r?.tex; if (t) { this.mat.map = t; this.dmat.map = t; } }
}
/** unlit effect card: hard cut-out (ink drawings), soft see-through (dust, mist) or a multiply ground blob */
export class Fx {
  mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; soft: THREE.MeshBasicMaterial; blob: THREE.MeshBasicMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D) {
    this.mat = new THREE.MeshBasicMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.soft = new THREE.MeshBasicMaterial({ map: blank, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.blob = blobMaterial(blank);
    this.mesh = new THREE.Mesh(CARD, this.mat);
    this.mesh.visible = false; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
  }
  use(soft: boolean) { this.mesh.material = soft ? this.soft : this.mat; }
  bind() {
    const t = this.r?.tex;
    if (!t) return;
    if (this.r!.key.includes("|blob|")) {
      // no mipmaps: at grazing views the mip chain averages the blob with its white surround and it fades out
      if (t.generateMipmaps) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; }
      this.blob.map = t; this.mesh.material = this.blob; this.mesh.renderOrder = 0.5;
    }
    else { this.mat.map = t; this.soft.map = t; this.mesh.renderOrder = 0; }
  }
}

// ---------------- placements ----------------
export type Place = {
  key: string; draw: (p: Pen) => void; x: number; y: number; z: number;
  scale?: number; mirror?: boolean; yaw?: number; geo?: "body" | "swing"; roll?: number; size?: [number, number, number];
};
export type FxPlace = { key: string; cw: number; ch: number; draw: (p: Pen) => void; x: number; y: number; z: number; w: number; h: number; flat?: boolean; rot?: number; soft?: boolean };
/** sun = world direction TOWARD the sun (optional: when absent the scene's shadow-casting light is used) */
export type CamInfo = { pos: THREE.Vector3; right: THREE.Vector3; sun?: THREE.Vector3 };

const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const q = (v: number, n = 120) => Math.round(v * n) / n;
const FOLK = [0, 1, 2, 3, 4, 5].map((v) => townsfolk(v));
/** head-shape seed: 7 shapes, so marching soldiers in step still share canvases */
const seedOf = (i: number) => ((i * 5 + 3) % 7) + 1;
/** drawing resolution by distance: [canvas w, h, scale from the 600 x 1000 design]; sized for the 1440 x 2560 final */
const tier = (d: number): [number, number, number] =>
  d < 3.2 ? [1800, 3000, 3.0] : d < 6.5 ? [1080, 1800, 1.8] : d < 16 ? [480, 800, 0.8] : [240, 400, 0.4];

// ---------------- light ----------------
const SUN = new THREE.Vector3(0.5, 0.75, -0.4).normalize();
const tmp = new THREE.Vector3();
let LNAME: "day" | "golden" = "day";
const sunOf = (root: THREE.Object3D) => {
  let s: THREE.DirectionalLight | null = null;
  root.traverse((o) => { if (!s && o instanceof THREE.DirectionalLight && o.castShadow) s = o; });
  return s as THREE.DirectionalLight | null;
};
/** the sun of the world that is calling: the attached root whose sun target sits on this camera's view axis */
const findSun = (cam: CamInfo, out: THREE.Vector3) => {
  if (cam.sun) return out.copy(cam.sun).normalize();
  let best: THREE.DirectionalLight | null = null, err = Infinity;
  for (const r of ROOTS) {
    if (!r.parent) continue;
    const s = sunOf(r);
    if (!s) continue;
    const d = tmp.copy(s.target.position).sub(cam.pos), e = Math.abs(d.dot(cam.right)) / (d.length() || 1);
    if (e < err) { err = e; best = s; }
  }
  return best ? out.copy(best.position).sub(best.target.position).normalize() : out;
};
/** canvas angle the sun comes FROM on an upright card facing the camera, in 45-degree steps (small texture cache) */
const light2D = (cam: CamInfo, mirror: boolean) => {
  const sx = SUN.dot(cam.right) * (mirror ? -1 : 1), sy = -SUN.y;
  return Math.round(Math.atan2(sy, sx) / (Math.PI / 4)) * (Math.PI / 4);
};

/** front / side view and mirroring for someone at (x, z) walking along (dx, dz); fs = foreshortening of the walk */
const viewOf = (cam: CamInfo, x: number, z: number, dx: number, dz: number) => {
  const tx = cam.pos.x - x, tz = cam.pos.z - z, tl = Math.hypot(tx, tz) || 1;
  const c = (tx * dx + tz * dz) / tl;
  return { side: c < 0.57, mirror: dx * cam.right.x + dz * cam.right.z < 0, fs: Math.round(Math.sqrt(Math.max(0, 1 - c * c)) * 20) / 20 };
};

// ---------------- life: blinks and reaction timing ----------------
/** reference expression and action changes land 0-3 f before the word onset */
const LEAD = 2 / FPS;
/** eyelid 0 open .. 1 shut. Reference: gaps 0.5-2.3 s, 4-frame blink half / shut / shut / half, plus a blink across
 *  every expression swap (the shut frames hide the swap) */
const LID = [0.5, 1, 1, 0.5];
const SWAPS: Record<number, number[]> = { 2: [CHOSEN], 4: [LAUNCH], 6: [LANDING], 7: [NOT_BOY] };
const lidAt = (t: number, i: number, swaps: number[] = []) => {
  const f = Math.round(t * FPS);
  for (const ts of swaps) { const k = f - Math.round((ts - LEAD) * FPS) + 1; if (k >= 0 && k < 4) return LID[k]; }
  let s = Math.round(-60 * hh(i, 9));
  for (let n = 0; s <= f && n < 400; n++) {
    const k = f - s;
    if (k >= 0 && k < 4) return LID[k];
    s += Math.round(15 + 54 * hh(i * 31 + n, 13)); // next blink 0.5-2.3 s later
  }
  return 0;
};
const fkey = (o: object) => JSON.stringify(o, (_k, v) => (typeof v === "number" ? q(v) : v));

type Who = { i: number; o: Outfit; okey: string };
/** one character drawing in the 600 x 1000 design space, sized by distance, lit from the scene's sun */
const person = (cam: CamInfo, who: Who, x: number, y: number, z: number, view: { side: boolean; mirror: boolean }, fo: FrontOpts, so: SideOpts, scale = 1): Place & { tierKey: string } => {
  const d = cam.pos.distanceTo(tmp.set(x, y + 1.2, z)) / scale;
  const [w, h, k] = tier(d);
  const mirror = view.side && view.mirror, light = light2D(cam, mirror), seed = seedOf(who.i);
  const f2: FrontOpts = { ...fo, light, seed }, s2: SideOpts = { ...so, light, seed };
  const key = view.side ? `S|${who.okey}|${fkey(s2)}` : `F|${who.okey}|${fkey(f2)}`;
  return {
    key, x, y, z, scale, mirror, tierKey: `${w}`,
    draw: (p) => (view.side ? bodySide(p, who.o, s2) : bodyFront(p, who.o, f2)),
    size: [w, h, k],
  };
};

/** ground shadow under a standing / sitting card (review rounds 2-4), multiply, blue-violet: a TIGHT contact pool right under
 *  the feet (~.5 on screen at the core) so nobody floats, plus by day (cards cast no real shadow) a lighter soft tail
 *  stretched AWAY from the sun, length ~1.6 m / tan(sun elevation), capped. Golden: world.ts casts real card shadows. */
const CONTACT: Record<"day" | "golden", [number, number, number]> = { day: [0.2, 0.21, 0.33], golden: [0.24, 0.2, 0.33] };
const TAIL: [number, number, number] = [0.42, 0.44, 0.62];
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");
const blob = (out: Stage, x: number, y: number, z: number, sc = 1, k = 1) => {
  const hl = Math.hypot(SUN.x, SUN.z) || 1, ox = -SUN.x / hl, oz = -SUN.z / hl, rot = Math.atan2(-ox, -oz);
  if (LNAME === "day") {
    const el = Math.asin(Math.min(0.99, Math.max(0.1, SUN.y)));
    const len = Math.min(2.4, Math.max(0.5, 1.6 / Math.tan(el))) * sc, h = len + 0.55 * sc, c = 0.3 * h; // feet at v = .2 of the card
    const tc = hexOf(TAIL, k);
    out.fx.push({ key: `blob|shadow|${tc}`, cw: 128, ch: 256, draw: (p) => fxShadow(p, tc), x: x + ox * c, y: y + 0.018, z: z + oz * c,
      w: 0.72 * sc, h, flat: true, rot });
  }
  const cc = hexOf(CONTACT[LNAME], k);
  out.fx.push({ key: `blob|contact|${cc}`, cw: 128, ch: 128, draw: (p) => fxContact(p, cc), x: x + ox * 0.03 * sc, y: y + 0.022, z: z + oz * 0.03 * sc,
    w: 0.52 * sc, h: 0.4 * sc, flat: true, rot });
};

// ---------------- Félicette cast ----------------
export type Stage = { places: Place[]; fx: FxPlace[] };

const scientist = (v: number): Outfit => ({
  jacket: "#f4f1ea", pants: ["#3b3f52", "#4a4238", "#2f4a5a", "#5a3b4a"][v % 4], boots: "#3a2e26",
  hat: "hair", hair: ["#3a2a1e", "#6e6258", "#1e1a24", "#8a6a4a"][v % 4], skin: SKINS[v % 4],
  glasses: v % 2 === 0, moustache: v % 3 === 1 ? "#3a2a1e" : undefined, buttons: "#8a8296",
});
const reporter = (v: number): Outfit => ({
  jacket: ["#3f6fb5", "#8c3b4a", "#5d7a3a", "#b5653f"][v % 4], pants: "#3b3f52", boots: "#4a3426",
  hat: v % 2 ? "cap" : "hair", cap: "#2f4a5a", hair: "#2a201a", skin: SKINS[(v + 1) % 4],
});

type CatFx = { expr?: CatExpr; fur?: string; patch?: string; electrodes?: boolean; shake?: number; blink?: number; pair?: boolean };
const catFx = (out: Stage, pose: "sit" | "float" | "head", o: CatFx, x: number, y: number, z: number, w: number, rot = 0) => {
  const key = `tort|${pose}|${o.expr ?? "calm"}|${o.fur ?? ""}|${o.patch ?? ""}|${o.pair ? 1 : 0}|${q(o.shake ?? 0, 20)}|${q(o.blink ?? 0, 4)}`;
  out.fx.push({ key, cw: 600, ch: 600, draw: (p) => catFelicette(p, { pose, ...o }), x, y, z, w, h: w, rot });
};
const paperFx = (out: Stage, x: number, y: number, z: number, w: number, rot: number, flip = 0) => {
  out.fx.push({ key: `paper${flip}`, cw: 500, ch: 650, draw: (p) => newspaper(p, flip), x, y, z, w, h: w * 1.3, rot });
};
const sci = (out: Stage, cam: CamInfo, t: number, v: number, x: number, y: number, z: number, expr: Expr, extra: Partial<FrontOpts> = {}, scale = 1) => {
  out.places.push(person(cam, { i: 200 + v, o: scientist(v), okey: `sci${v}` }, x, y, z,
    { side: false, mirror: false }, { mode: "stand", expr, blink: lidAt(t, 200 + v), look: 0, ...extra }, {}, scale));
  if (y === D0) blob(out, x, D0, z, scale);
};

/** 13 cats in the cage wall + Félicette on the table = the fourteen trained cats */
const CAT_COATS: [string, string][] = [
  ["#7a7a42", "#5c5c30"], ["#8a8448", "#686234"], ["#6e7040", "#4e5230"], ["#94844e", "#706038"],
  ["#7f7a3e", "#5a562c"], ["#86804a", "#605c34"], ["#75703c", "#54522a"], ["#8f8652", "#6a643a"],
  ["#7a7a42", "#5c5c30"], ["#82804a", "#5e5c32"], ["#6e7040", "#4e5230"], ["#94844e", "#706038"], ["#7f7a3e", "#5a562c"],
];
const CAT_EXPRS: CatExpr[] = ["sleepy", "nervous", "calm", "sleepy", "sleepy", "calm", "nervous", "happy", "calm", "sleepy", "nervous", "nervous", "calm"];
const cageCats = (out: Stage, t: number) => {
  for (let i = 0; i < 13; i++) {
    const row = i < 7 ? 0 : 1, col = i < 7 ? i : i - 7;
    const x = LAB[0] - 5.4 + col * 1.8 + (row ? 0.9 : 0), y = row ? 1.62 : 3.22;
    const [fur, patch] = CAT_COATS[i];
    catFx(out, "head", { expr: CAT_EXPRS[i], fur, patch, blink: lidAt(t, 300 + i) }, x, y, 4.78, 1.12);
  }
};
const labCast = (id: number, t: number, tau: number, cam: CamInfo, out: Stage) => {
  cageCats(out, t);
  const chosen = tau >= CHOSEN;
  // Félicette on the examination table, calm while the others fuss
  catFx(out, "sit", { expr: id === 3 ? "nervous" : chosen ? "proud" : "calm", pair: true, blink: lidAt(t, 341) },
    LAB[0] - 0.4, 1.62, -0.6, 1.3);
  sci(out, cam, t, 0, LAB[0] - 3.0, D0, -0.9, chosen ? "grin" : "smile", { wave: chosen ? Math.sin(t * 6) : undefined });
  sci(out, cam, t, 1, LAB[0] + 2.35, D0, 0.2, id === 3 ? "neutral" : chosen ? "relief" : "neutral", { tilt: id === 3 ? -7 : 0 });
  sci(out, cam, t, 2, LAB[0] + 5.4, D0, 2.6, "smile", {}, 0.96);
  sci(out, cam, t, 3, LAB[0] - 6.1, D0, 2.2, "neutral", {}, 0.96);
};

/** cat head in the capsule window, moving with the rocket */
const windowCat = (out: Stage, t: number, tau: number, expr: CatExpr) => {
  const alt = rocketAlt(tau);
  catFx(out, "head", { expr, pair: true, blink: lidAt(t, 341) }, 0, alt + WINDOW_Y, -1.04, 1.42);
};
const desertCast = (id: number, t: number, tau: number, cam: CamInfo, out: Stage) => {
  if (id === 1 || id === 4) windowCat(out, t, tau, tau < LAUNCH + 0.4 ? "nervous" : "shock");
  if (id === 3) {
    windowCat(out, t, tau, "nervous");
    sci(out, cam, t, 1, 2.75, 8.95, -0.6, "smile", { tilt: -6 }, 0.95); // on the gantry platform, strapping her in
  }
  if (id === 1 || id === 3 || id === 4) {
    const launched = tau >= LAUNCH;
    sci(out, cam, t, 0, 7.2, D0, -4.5, launched ? "shock" : "smile", { wave: launched ? Math.sin(t * 7) : undefined });
    sci(out, cam, t, 2, -7.4, D0, -3.6, launched ? "relief_open" : "neutral", { wave: launched ? Math.sin(t * 7 + 2) : undefined });
    sci(out, cam, t, 3, 10.5, D0, 2.5, "smile", {}, 0.95);
  }
  if (id === 4 && tau >= LAUNCH) {
    const u = clamp01((tau - LAUNCH) / 2.6);
    out.fx.push({ key: `launchpuff${q(u, 30)}`, cw: 600, ch: 600, draw: (p) => fxPuff(p, q(u, 30)),
      x: 0, y: 2.2, z: 0, w: 13 + u * 9, h: 7 + u * 5, soft: true });
  }
};

const spaceCast = (t: number, tau: number, out: Stage) => {
  const bob = Math.sin(tau * 1.15) * 0.22, sway = Math.sin(tau * 0.8) * 0.3;
  const expr: CatExpr = tau < 30.5 ? "shock" : tau < 34 ? "dizzy" : "happy";
  catFx(out, "float", { expr, pair: true, blink: lidAt(t, 341) },
    SPACE[0] + sway, SPACE[1] + bob, -0.6, 3.7, Math.sin(tau * 0.65) * 0.16);
  // sparkles as they swing past the Moon
  if (tau > 35.5 && tau < 38.1) {
    const u = (tau - 35.5) / 2.6;
    out.fx.push({ key: `spark${q(u, 24)}`, cw: 500, ch: 500, draw: (p) => fxStars(p, q(u, 24)),
      x: SPACE[0] + sway - 0.7, y: SPACE[1] + bob + 1.45, z: -0.9, w: 1.7, h: 1.7, soft: true });
  }
};

const recoveryCast = (t: number, tau: number, cam: CamInfo, out: Stage) => {
  const [cx] = capsuleAt(tau);
  const landed = tau >= LANDING;
  const pop = smooth((tau - LANDING - 0.3) / 0.55);
  if (pop > 0.02) catFx(out, "head", { expr: pop < 0.7 ? "dizzy" : "happy", pair: true, blink: lidAt(t, 341) },
    cx - 0.9, 1.15 + pop * 0.85, -1.15, 0.55 + pop * 0.85);
  // recovery team: watching, then running in cheering
  const run = smooth((tau - LANDING) / 1.1);
  const spots: [number, number, number][] = [[-6.5, -3.5, 0], [10.5, -4.2, 1], [13.5, 1.5, 2]];
  for (const [sx, sz, v] of spots) {
    const x = sx + (cx + (v - 1) * 3.1 - sx) * run, z = sz + (-1.6 - sz) * run;
    out.places.push(person(cam, { i: 200 + v, o: scientist(v), okey: `sci${v}` }, x, D0, z,
      { side: false, mirror: false },
      { mode: run > 0.02 && run < 0.98 ? "stroll" : "stand", phase: t * 1.6 + v * 0.3,
        expr: landed ? "relief_open" : "nervous", blink: lidAt(t, 200 + v), wave: landed ? Math.sin(t * 8 + v) : undefined }, {}));
    blob(out, x, D0, z);
  }
};

const streetCast = (t: number, tau: number, cam: CamInfo, out: Stage) => {
  const shake = 0;
  catFx(out, "sit", { expr: "proud", pair: true, shake, blink: lidAt(t, 341) },
    STREET[0], 1.72, -0.4, 1.55);
  blob(out, STREET[0], 1.02, -0.4, 0.9);
  const spots: [number, number][] = [[-2.5, -1.3], [2.6, -1.5], [-4.7, 1.0], [4.8, 0.8]];
  spots.forEach(([dx, dz], i) => {
    out.places.push(person(cam, { i: 220 + i, o: reporter(i), okey: `rep${i}` }, STREET[0] + dx, D0, dz,
      { side: false, mirror: false }, { mode: "stand", expr: "grin", blink: lidAt(t, 220 + i), wave: Math.sin(t * 6 + i) }, {}));
    blob(out, STREET[0] + dx, D0, dz);
    paperFx(out, STREET[0] + dx + (dx < 0 ? 0.55 : -0.55), 1.55, dz - 0.55, 1.15, dx < 0 ? 0.1 : -0.1, i % 2);
  });
  // big blank front pages framing the shot (no readable text, ever)
  paperFx(out, STREET[0] - 3.7, 1.45, -5.4, 1.6, 0.14, 1);
  paperFx(out, STREET[0] + 3.9, 1.3, -5.7, 1.5, -0.16, 0);
};

const swingCast = (t: number, tau: number, cam: CamInfo, out: Stage) => {
  const ang = swingAngle(tau);
  const kick = Math.cos(((tau - SWING_AT) / 3.6) * Math.PI * 2 + 0.9);
  out.places.push({
    key: `swing|${q(kick, 24)}|${q(lidAt(t, 78), 4)}`, x: PARK[0], y: SWING_PIVOT_Y, z: 0,
    roll: ang, geo: "swing", size: [900, 2300, 1],
    draw: (p) => swingCatKid(p, KID, kick, "relief", undefined, lidAt(t, 78)),
  });
  // parent watching from the side, smiling up at the top of the arc
  out.places.push(person(cam, { i: 77, o: PARENT, okey: "parent" }, PARK[0] + 3.05, D0, -1.8,
    { side: false, mirror: false }, { mode: "stand", expr: "smile", blink: lidAt(t, 77), headTilt: -8 }, {}));
  blob(out, PARK[0] + 3.05, D0, -1.8);
};

const pageDraw = (p: Pen) => { p.poly([[90, 60], [410, 60], [410, 440], [90, 440]], "#e8e2d2", 9); };
const emptyCast = (tau: number, out: Stage) => {
  catFx(out, "sit", { expr: "happy", pair: true }, 450 - 0.4, 1.62, -0.6, 1.45);
  // a few blank pages drifting down through the light, dust in the air.
  // No cat, no people: the cage is empty. (Sensitive beat, kept quiet.)
  for (let i = 0; i < 3; i++) {
    const u = ((tau - 59.16) * 0.14 + i * 0.37) % 1;
    out.fx.push({ key: "blankpage", cw: 500, ch: 500, draw: pageDraw,
      x: 450 - 2.6 + i * 2.4 + Math.sin(tau * 0.9 + i * 2) * 0.4, y: 3.6 - u * 3.1, z: -1.2 + i * 0.8,
      w: 0.85, h: 0.85, rot: Math.sin(tau * 1.3 + i) * 0.5, soft: true });
  }
};

const statueCast = (t: number, cam: CamInfo, out: Stage) => {
  const spots: [number, number, boolean][] = [[-3.0, -3.8, false], [3.1, -3.6, false], [-1.8, -5.2, true], [2.0, -5.4, true], [4.6, -1.6, false]];
  spots.forEach(([dx, dz, kid], i) => {
    out.places.push(person(cam, { i: 240 + i, o: kid ? KID : FOLK[i % 6], okey: kid ? "kid" : `f${i % 6}` },
      STATUE[0] + dx, D0, dz, { side: false, mirror: false },
      { mode: "stand", expr: i % 2 ? "smile_closed" : "relief", blink: lidAt(t, 240 + i), headTilt: -16, look: 0,
        wave: kid && i === 2 ? Math.sin(t * 5) : undefined }, {}, kid ? 0.72 : 1));
    blob(out, STATUE[0] + dx, D0, dz, kid ? 0.72 : 1);
  });
};

export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1], tau = s.tau(t);
  LNAME = s.light;
  findSun(cam, SUN);
  if (id === 2 || id === 3) labCast(id, t, tau, cam, out);
  if (id === 1 || id === 3 || id === 4) desertCast(id, t, tau, cam, out);
  if (id === 5) spaceCast(t, tau, out);
  if (id === 6) recoveryCast(t, tau, cam, out);
  if (id === 7) streetCast(t, tau, cam, out);
  if (id === 8) swingCast(t, tau, cam, out);
  if (id === 9) emptyCast(tau, out);
  if (id === 10) statueCast(t, cam, out);
  return out;
};

// Zond 5 (1968): Baikonur steppe launch site + Proton rocket, lab
// with fourteen cats, weightless capsule over Earth, parachute recovery, Paris
// street newspapers, swing park, empty cage room, Strasbourg statue.
// update(id, f, camera) poses everything for shot `id` at frame f (pure).
// Look rig (sky shader, sun, fog, clouds) is the proven template rig, unchanged.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { Batch, boxGeo, V, lam, house, prop, Kit, kitClone } from "./build";
import { beam, rep, ctex, planksHD, grassHD, cloudHD, cobbleHD, stoneHD } from "./paint";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, twoTone, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, GEO_OF } from "./cast";
import {
  FPS, D0, SHOTS, LAB, SPACE, STREET, PARK, EMPTY, STATUE, camAt, V3, clamp01, smooth,
  FOREGROUND, ShotDef, LAUNCH, LANDING, rocketAlt, capsuleAt, WINDOW_Y, ROCKET_H,
} from "./story";

const KENNEY = ["tree_oak", "tree_default", "tree_fat", "tree_cone", "tree-high-round", "plant_bushLarge",
  "plant_bush", "hedge", "flower_redA", "flower_yellowA", "flower_purpleA", "grass_large", "grass"];
let kitP: Promise<Kit> | null = null;
export const loadKit = () => {
  if (!kitP) {
    const loader = new GLTFLoader();
    kitP = Promise.all(KENNEY.map((n) => loader.loadAsync(staticFile(`bridge/kenney/${n}.glb`)).then((g) => [n, g.scene] as const).catch(() => [n, null] as const)))
      .then((list) => Object.fromEntries(list.filter((e) => e[1]).map(([n, s]) => [n, s!])) as Kit);
  }
  return kitP;
};

const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});
const SUN_SHOT: Record<number, { az?: number; el?: number }> = {
  1: { az: 52, el: 13 }, 2: { az: 145 }, 3: { az: 140 }, 4: { az: 120 }, 5: { az: 115, el: 38 },
  6: { az: 130 }, 7: { az: 140 }, 8: { az: 38, el: 15 }, 9: { az: 150, el: 40 }, 10: { az: 42, el: 12 },
};

function quadUp(x0: number, x1: number, z0: number, z1: number, u: number, v: number, dy = 0) {
  const y = D0 + dy, g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
}
const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
};
const box = (mat: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
  mesh(boxGeo(V(x0, y0, z0), V(x1, y1, z1), 0), mat);
/** cylinder between two points (gantry braces, parachute lines, wires, frame legs) */
const tube = (mat: THREE.Material, a: V3, b: V3, r: number) => {
  const A = V(...a), B = V(...b), d = B.clone().sub(A), len = d.length();
  const m = mesh(new THREE.CylinderGeometry(r, r, len, 8), mat);
  m.position.copy(A).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  return m;
};
const curveTube = (mat: THREE.Material, pts: V3[], r: number) =>
  mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), 24, r, 6), mat);

// painted textures for this story (no text anywhere)
const sandTex = () => ctex("sandHD", 512, 512, (g, r) => {
  g.fillStyle = "#e3b87e"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) { g.fillStyle = r() < 0.5 ? "rgba(190,140,80,0.35)" : "rgba(250,220,170,0.4)"; g.fillRect(r() * 512, r() * 512, 3, 2); }
  for (let i = 0; i < 26; i++) { g.strokeStyle = "rgba(180,128,72,0.28)"; g.lineWidth = 3; g.beginPath(); const y = r() * 512; g.moveTo(0, y); g.bezierCurveTo(170, y + 22 * (r() - 0.5), 340, y + 22 * (r() - 0.5), 512, y); g.stroke(); }
});
const tileTex = () => ctex("labTile", 512, 512, (g) => {
  g.fillStyle = "#cfd8d2"; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if ((x + y) % 2) { g.fillStyle = "#9fb8ae"; g.fillRect(x * 128, y * 128, 128, 128); }
  g.strokeStyle = "rgba(70,90,84,0.5)"; g.lineWidth = 4;
  for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, 512); g.stroke(); g.beginPath(); g.moveTo(0, i * 128); g.lineTo(512, i * 128); g.stroke(); }
});
const earthTex = () => ctex("earthHD", 1024, 512, (g, r) => {
  g.fillStyle = "#2a6fc4"; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 46; i++) { // continents
    g.fillStyle = i % 3 ? "#4a9a52" : "#c9b078";
    const cx = r() * 1024, cy = 70 + r() * 372;
    for (let j = 0; j < 7; j++) { g.beginPath(); g.ellipse(cx + (r() - 0.5) * 130, cy + (r() - 0.5) * 70, 22 + r() * 55, 14 + r() * 34, r() * 3, 0, 7); g.fill(); }
  }
  g.fillStyle = "rgba(255,255,255,0.85)";
  for (let i = 0; i < 90; i++) { g.beginPath(); g.ellipse(r() * 1024, r() * 512, 30 + r() * 80, 7 + r() * 13, 0, 0, 7); g.fill(); }
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, 1024, 26); g.fillRect(0, 486, 1024, 26);
});
const chuteTex = () => ctex("chute", 512, 256, (g) => {
  for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? "#f4f1ea" : "#e8722c"; g.fillRect((i * 512) / 12, 0, 512 / 12 + 1, 256); }
});
const moonTex = () => ctex("moonHD", 512, 256, (g, r) => {
  g.fillStyle = "#cfd0cc"; g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 90; i++) { const x = r() * 512, y = r() * 256, rad = 4 + r() * 26;
    g.beginPath(); g.arc(x, y, rad, 0, 7); g.fillStyle = i % 3 ? "#b8bab4" : "#a8aaa4"; g.fill();
    g.beginPath(); g.arc(x - rad * 0.25, y - rad * 0.25, rad * 0.72, 0, 7); g.fillStyle = "#d8d9d4"; g.fill(); }
});
const posterTex = () => ctex("rocketPoster", 256, 384, (g) => {
  g.fillStyle = "#20365e"; g.fillRect(0, 0, 256, 384);
  g.fillStyle = "#ffffff";
  for (let i = 0; i < 40; i++) g.fillRect((i * 67) % 256, (i * 97) % 384, 3, 3);
  g.beginPath(); g.ellipse(128, 400, 190, 90, 0, Math.PI, 0); g.fillStyle = "#3f8fd2"; g.fill(); // earth curve
  g.fillStyle = "#f4f1ea"; g.beginPath(); g.moveTo(128, 52); g.quadraticCurveTo(158, 120, 154, 230); g.lineTo(102, 230); g.quadraticCurveTo(98, 120, 128, 52); g.fill();
  g.fillStyle = "#c0353a"; g.beginPath(); g.moveTo(102, 230); g.lineTo(74, 286); g.lineTo(104, 272); g.fill();
  g.beginPath(); g.moveTo(154, 230); g.lineTo(182, 286); g.lineTo(152, 272); g.fill();
  g.fillStyle = "#7fb6c9"; g.beginPath(); g.arc(128, 140, 21, 0, 7); g.fill(); g.strokeStyle = "#2b2733"; g.lineWidth = 5; g.stroke();
  g.fillStyle = "#e8e2c8"; g.beginPath(); g.arc(178, 92, 30, 0, 7); g.fill(); // Moon on poster
  g.fillStyle = "#5c5c30"; g.beginPath(); g.ellipse(128, 150, 26, 17, 0, 0, 7); g.fill(); g.beginPath(); g.arc(152, 138, 10, 0, 7); g.fill(); // tortoise
  g.beginPath(); g.moveTo(119, 138); g.lineTo(121, 126); g.lineTo(128, 134); g.fill();
  g.beginPath(); g.moveTo(137, 138); g.lineTo(135, 126); g.lineTo(128, 134); g.fill();
});
const flagFR = () => ctex("flagFR", 192, 128, (g) => {
  g.fillStyle = "#2c4a8c"; g.fillRect(0, 0, 64, 128);
  g.fillStyle = "#f4f0e6"; g.fillRect(64, 0, 64, 128);
  g.fillStyle = "#c8323a"; g.fillRect(128, 0, 64, 128);
});

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private fill: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private nearClouds: THREE.Mesh[] = [];
  private fgs: { o: THREE.Object3D; a: number; b: number }[] = [];
  private sets: Record<string, THREE.Group> = {};
  private rocket = new THREE.Group();
  private flame = new THREE.Group();
  private smokeCol: THREE.Mesh;
  private gantry = new THREE.Group();
  private capsule = new THREE.Group();
  private canopy = new THREE.Group();
  private hatch: THREE.Mesh;
  private labWires = new THREE.Group();
  private needle: THREE.Mesh;
  private earth: THREE.Mesh;
  private ocean = new THREE.Group();
  private stars: THREE.Points;
  private floaters: { o: THREE.Object3D; y: number; ph: number }[] = [];
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();

  constructor(kit: Kit) {
    const R = this.root;
    // ---- sky + light (same rig/look as the template) ----
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 1, 1), fog: false, depthWrite: false, depthTest: true,
      transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096);
    this.fill = new THREE.DirectionalLight("#9fb8ff", 0.35);
    R.add(this.hemi, this.sun, this.sun.target, this.fill, this.fill.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 130 + (i % 4) * 30;
      m.position.set(Math.cos(a) * d, 120 + (i % 4) * 38, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK);
      this.clouds.push(m); R.add(m);
    }
    // near clouds the rocket climbs through (shot 4)
    for (let i = 0; i < 7; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], transparent: true, depthWrite: false, fog: false }));
      const w = 17 + (i % 3) * 6;
      m.position.set((i % 2 ? 1 : -1) * (7 + (i * 3.7) % 9), 15 + i * 5.2, -4 + (i % 3) * 5);
      m.scale.set(w, w / 2.1, 1); m.layers.set(NOINK); m.visible = false;
      this.nearClouds.push(m); R.add(m);
    }

    // ---- materials ----
    const sand = lam("sandHD", () => ({ map: rep(sandTex(), 60, 60) }));
    const sandDark = lam("sandDark", () => ({ color: "#d9a86a" }));
    const concrete = lam("concrete", () => ({ map: rep(stoneHD("concHD", ["#d8c8a8", "#cbb894", "#e2d4b4", "#bfae8c"], "#a08c68"), 3, 3) }));
    const grass = lam("grassHD", () => ({ map: grassHD() }));
    const cobble = lam("cobbleHD", () => ({ map: rep(cobbleHD(), 14, 14) }));
    const wood = lam("wood", () => ({ map: beam() }));
    const planks = lam("planksHD", () => ({ map: planksHD() }));
    const white = lam("paintWhite", () => ({ color: "#f7f2e4" }));
    const cream = lam("labCream", () => ({ color: "#f0e4c8" }));
    const teal = lam("labTeal", () => ({ color: "#3e7d86" }));
    const red = lam("rocketRed", () => ({ color: "#c0353a" }));
    const orange = lam("chuteOrange", () => ({ color: "#e8722c" }));
    const steel = twoTone(new THREE.MeshPhongMaterial({ color: "#aeb6bd", specular: "#d8dde2", shininess: 45 }), 0.15);
    const steelDark = twoTone(new THREE.MeshPhongMaterial({ color: "#5e666e", specular: "#a8b0b8", shininess: 40 }), 0.15);
    const glass = twoTone(new THREE.MeshPhongMaterial({ color: "#7fb6c9", specular: "#ffffff", shininess: 80 }), 0.1);
    const darkGlass = twoTone(new THREE.MeshPhongMaterial({ color: "#1d2c44", specular: "#bfe2ff", shininess: 90 }), 0.1);
    const bronze = twoTone(new THREE.MeshPhongMaterial({ color: "#c08a4a", specular: "#e8c88a", shininess: 55 }), 0.12);
    const patina = lam("patina", () => ({ color: "#2f6a5e" }));
    const greyWall = lam("greyWall", () => ({ color: "#a8a29a" }));
    const greyFloor = lam("greyFloor", () => ({ color: "#8a8478" }));

    const mkSet = (name: string) => { const g = new THREE.Group(); this.sets[name] = g; R.add(g); return g; };
    const desert = mkSet("desert"), lab = mkSet("lab"), space = mkSet("space"),
      street = mkSet("street"), park = mkSet("park"), empty = mkSet("empty"), statue = mkSet("statue");

    // ================= DESERT LAUNCH SITE (Hammaguir) =================
    {
      const b = new Batch();
      b.add(quadUp(-260, 260, -260, 260, 1, 1, -0.03), sand);
      b.add(quadUp(-30, 30, -14, -9.5, 12, 1, 0.01), lam("dirtTrack", () => ({ color: "#c49a68" })));
      for (let i = 0; i < 9; i++) { // dunes on the horizon
        const x = -120 + i * 30 + ((i * 37) % 11), z = 55 + ((i * 53) % 35);
        b.add(new THREE.SphereGeometry(1, 18, 10), sandDark, new THREE.Matrix4().compose(V(x, -2.5, z), new THREE.Quaternion(), V(26 + (i % 3) * 9, 6.5, 13)));
      }
      for (let i = 0; i < 16; i++) { // rocks + dry scrub
        const x = -34 + ((i * 47) % 68), z = -16 + ((i * 31) % 40);
        if (Math.hypot(x, z) < 9) continue;
        b.add(new THREE.SphereGeometry(0.5 + ((i * 29) % 40) / 60, 8, 6), i % 3 ? lam("scrub", () => ({ color: "#8a9455" })) : sandDark,
          new THREE.Matrix4().compose(V(x, 0.25, z), new THREE.Quaternion(), V(1, 0.62, 1)));
      }
      b.build(desert);
      const pad = mesh(new THREE.CylinderGeometry(6.4, 6.8, 0.35, 36), concrete, 0, 0.17, 0);
      desert.add(pad);
      // blockhouse + antenna + truck + crates
      const bh = new THREE.Group(); bh.position.set(-15, 0, 9); bh.rotation.y = 0.5;
      bh.add(box(cream, -3.4, 0, -2.2, 3.4, 2.7, 2.2));
      bh.add(box(lam("bhRoof", () => ({ color: "#a34a3a" })), -3.7, 2.7, -2.5, 3.7, 3.0, 2.5));
      bh.add(box(darkGlass, -2.2, 1.5, -2.32, 2.2, 2.25, -2.2));
      bh.add(box(steelDark, 2.5, 0, -2.32, 3.2, 2.0, -2.2));
      desert.add(bh);
      desert.add(tube(steelDark, [13.5, 0, 8], [13.5, 10.5, 8], 0.09));
      desert.add(tube(steelDark, [12.4, 9.2, 8], [14.6, 9.2, 8], 0.05));
      desert.add(mesh(new THREE.SphereGeometry(0.22, 10, 8), red, 13.5, 10.7, 8));
      const truck = new THREE.Group(); truck.position.set(11.5, 0, -6.5); truck.rotation.y = -0.35;
      const truckM = lam("truckOlive", () => ({ color: "#6a7a4a" }));
      truck.add(box(truckM, -2.6, 0.75, -1.0, 0.4, 2.15, 1.0));            // cargo bed box
      truck.add(box(truckM, 0.55, 0.65, -0.95, 2.5, 1.85, 0.95));          // cab
      truck.add(box(glass, 1.15, 1.25, -0.98, 2.35, 1.78, 0.98));
      truck.add(box(white, -2.6, 2.15, -1.0, 0.4, 2.3, 1.0));
      for (const [wx, wz] of [[-1.7, -1.0], [1.6, -1.0], [-1.7, 1.0], [1.6, 1.0]] as const) {
        const w = mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.26, 18), lam("tyre", () => ({ color: "#2c2c34" })), wx, 0.48, wz);
        w.rotation.x = Math.PI / 2; truck.add(w);
      }
      desert.add(truck);
      for (let i = 0; i < 5; i++) desert.add(box(i % 2 ? wood : planks, -9.5 + (i % 3) * 1.15, (i > 2 ? 1.05 : 0), -6.5, -8.5 + (i % 3) * 1.15, (i > 2 ? 2.05 : 1.0), -5.5));
      for (let i = 0; i < 3; i++) desert.add(mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.1, 14), i === 1 ? red : teal, 8.6 + i * 0.95, 0.55, 4.5));
      // launch mount
      for (const [lx, lz] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]] as const)
        desert.add(tube(steelDark, [lx, 0.3, lz], [lx * 0.55, 1.7, lz * 0.55], 0.11));
      desert.add(box(steelDark, -1.5, 1.55, -1.5, 1.5, 1.8, 1.5));
    }
    // ---- Véronique rocket: slim white body, fins, capsule nose, round window ----
    {
      const K = this.rocket;
      const bodyM = lam("rocketWhite", () => ({ color: "#f2ede0" }));
      K.add(mesh(new THREE.CylinderGeometry(0.85, 0.9, 7.6, 24), bodyM, 0, 5.55, 0));       // body 1.75..9.35
      K.add(mesh(new THREE.CylinderGeometry(0.87, 0.87, 0.85, 24, 1, true), red, 0, 3.1, 0));
      K.add(mesh(new THREE.CylinderGeometry(0.86, 0.86, 0.5, 24, 1, true), teal, 0, 8.55, 0));
      K.add(mesh(new THREE.CylinderGeometry(0.85, 0.62, 1.15, 24), bodyM, 0, 9.92, 0));      // capsule taper
      K.add(mesh(new THREE.ConeGeometry(0.62, 2.1, 24), red, 0, ROCKET_H - 1.05, 0));        // nose cone to 12.6
      K.add(mesh(new THREE.SphereGeometry(0.14, 10, 8), steel, 0, ROCKET_H + 0.05, 0));
      // round capsule window facing the camera (-z): dark glass + steel ring + rivets
      const win = mesh(new THREE.CircleGeometry(0.6, 28), darkGlass, 0, WINDOW_Y, -0.78);
      win.rotation.y = Math.PI; K.add(win);
      const ring = mesh(new THREE.TorusGeometry(0.62, 0.1, 10, 32), steel, 0, WINDOW_Y, -0.8);
      K.add(ring);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        K.add(mesh(new THREE.SphereGeometry(0.055, 8, 6), steelDark, Math.cos(a) * 0.62, WINDOW_Y + Math.sin(a) * 0.62, -0.88));
      }
      for (let i = 0; i < 4; i++) { // fins
        const fin = box(red, -0.07, 1.7, 0.55, 0.07, 3.9, 1.75);
        const holder = new THREE.Group(); holder.rotation.y = (i * Math.PI) / 2 + Math.PI / 4;
        fin.rotation.x = 0.0; holder.add(fin); K.add(holder);
      }
      K.add(mesh(new THREE.CylinderGeometry(0.34, 0.58, 0.9, 18, 1, true), steelDark, 0, 1.55, 0)); // nozzle
      // flame (bloom-bright, unlit) + smoke column, posed in update()
      const flameOuter = new THREE.Mesh(new THREE.ConeGeometry(1.02, 4.8, 18),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(3.6, 1.15, 0.22), transparent: true, opacity: 0.92, fog: false }));
      flameOuter.rotation.x = Math.PI; flameOuter.position.y = -1.15;
      const flameInner = new THREE.Mesh(new THREE.ConeGeometry(0.38, 2.9, 16),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(4.2, 3.1, 1.5), transparent: true, opacity: 0.95, fog: false }));
      flameInner.rotation.x = Math.PI; flameInner.position.y = -0.55;
      this.flame.add(flameOuter, flameInner);
      this.flame.visible = false;
      K.add(this.flame);
      desert.add(K);
      this.smokeCol = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 3.4, 1, 18, 1, true),
        new THREE.MeshBasicMaterial({ color: "#e8ddca", transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide }));
      this.smokeCol.layers.set(NOINK); this.smokeCol.visible = false;
      desert.add(this.smokeCol);
    }
    // ---- gantry tower beside the rocket ----
    {
      const G = this.gantry, gx = 3.1;
      for (const [lx, lz] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]] as const)
        G.add(tube(steelDark, [gx + lx, 0, lz], [gx + lx, 11.6, lz], 0.09));
      for (let lvl = 0; lvl < 6; lvl++) {
        const y = 1.9 + lvl * 1.95;
        G.add(box(steel, gx - 1.05, y, -1.05, gx + 1.05, y + 0.14, 1.05));
        G.add(tube(steelDark, [gx - 0.8, y - 1.8, -0.85], [gx + 0.8, y, -0.85], 0.045));
        G.add(tube(steelDark, [gx + 0.8, y - 1.8, -0.85], [gx - 0.8, y, -0.85], 0.045));
      }
      // work platform at capsule height (scientist stands here, feet y=8.95)
      G.add(box(planks, 0.9, 8.8, -1.25, gx + 1.05, 8.95, 1.25));
      for (let i = 0; i < 6; i++) G.add(tube(steel, [1.0 + i * 0.62, 8.95, -1.22], [1.0 + i * 0.62, 9.95, -1.22], 0.035));
      G.add(tube(steel, [0.95, 9.95, -1.22], [gx + 1.0, 9.95, -1.22], 0.04));
      G.add(tube(red, [gx - 0.8, 11.0, 0], [0.85, 11.0, 0], 0.07)); // umbilical arm
      desert.add(G);
    }
    // ---- parachute capsule (shot 6) ----
    {
      const C = this.capsule;
      C.add(mesh(new THREE.CylinderGeometry(0.72, 1.02, 1.7, 22), lam("capsuleWhite", () => ({ color: "#efe8d8" })), 0, 0, 0));
      C.add(mesh(new THREE.CylinderGeometry(1.03, 1.03, 0.42, 22, 1, true), orange, 0, -0.55, 0));
      C.add(mesh(new THREE.SphereGeometry(0.72, 22, 12), steel, 0, 0.85, 0));
      const win = mesh(new THREE.CircleGeometry(0.42, 24), darkGlass, 0, 0.25, -0.88);
      win.rotation.y = Math.PI; C.add(win);
      C.add(mesh(new THREE.TorusGeometry(0.44, 0.07, 8, 26), steel, 0, 0.25, -0.9));
      this.hatch = mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.12, 20), red, 0, 1.42, 0);
      C.add(this.hatch);
      C.visible = false;
      R.add(C);
      const P = this.canopy;
      const dome = mesh(new THREE.SphereGeometry(3.1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2),
        twoTone(new THREE.MeshLambertMaterial({ map: chuteTex(), side: THREE.DoubleSide })));
      dome.scale.y = 0.62;
      P.add(dome);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        P.add(tube(steelDark, [Math.cos(a) * 3.0, 0.15, Math.sin(a) * 3.0], [0, -3.6, 0], 0.022));
      }
      P.visible = false;
      R.add(P);
    }

    // ================= PARIS LAB =================
    {
      const L = LAB[0], b = new Batch();
      b.add(quadUp(L - 16, L + 16, -16, 9, 16, 12, 0.0), lam("labTile", () => ({ map: tileTex() })));
      b.build(lab);
      lab.add(box(cream, L - 10, 0, 6.8, L + 10, 9.5, 7.3));                    // back wall
      lab.add(box(teal, L - 10, 0, 6.72, L + 10, 1.05, 6.82));                  // wainscot stripe
      lab.add(box(cream, L - 10.4, 0, -6, L - 9.9, 9.5, 7.3));                  // side walls
      lab.add(box(cream, L + 9.9, 0, -6, L + 10.4, 9.5, 7.3));
      for (const sx of [-8.2, 8.2]) { // tall windows either side of the cage wall
        lab.add(box(white, L + sx - 1.05, 2.2, 6.62, L + sx + 1.05, 5.6, 6.8));
        lab.add(box(glass, L + sx - 0.88, 2.38, 6.56, L + sx + 0.88, 5.42, 6.66));
        lab.add(box(white, L + sx - 0.05, 2.38, 6.5, L + sx + 0.05, 5.42, 6.6));
        lab.add(box(white, L + sx - 0.88, 3.85, 6.5, L + sx + 0.88, 3.95, 6.6));
      }
      // rocket poster (blank, picture only) + clock (hands only, no numerals)
      const poster = mesh(new THREE.PlaneGeometry(1.5, 2.25), lam("rocketPoster", () => ({ map: posterTex() })), L - 8.2, 3.9, 6.55);
      poster.rotation.y = Math.PI; lab.add(poster);
      const clock = mesh(new THREE.CircleGeometry(0.52, 28), white, L + 8.2, 5.85, 6.6);
      clock.rotation.y = Math.PI; lab.add(clock);
      lab.add(mesh(new THREE.TorusGeometry(0.52, 0.06, 8, 28), steelDark, L + 8.2, 5.85, 6.58));
      lab.add(tube(steelDark, [L + 8.2, 5.85, 6.52], [L + 8.2, 6.2, 6.52], 0.035));
      lab.add(tube(steelDark, [L + 8.2, 5.85, 6.52], [L + 8.48, 5.72, 6.52], 0.035));
      // ---- cage wall: 13 compartments (cats from cast.ts) + 1 empty ----
      const cageM = lam("cageFrame", () => ({ color: "#7a8a90" }));
      lab.add(box(lam("cageBack", () => ({ color: "#d8e2da" })), L - 6.5, 0.72, 5.55, L + 6.5, 4.15, 5.75));
      for (const sy of [0.72, 2.32, 3.92]) lab.add(box(cageM, L - 6.5, sy, 4.5, L + 6.5, sy + 0.16, 5.75));
      for (let i = 0; i <= 7; i++) lab.add(box(cageM, L - 6.5 + i * 1.857 - 0.06, 0.72, 4.5, L - 6.5 + i * 1.857 + 0.06, 4.08, 5.75));
      for (let i = 0; i < 36; i++) { // front bars
        const x = L - 6.3 + i * 0.36;
        lab.add(tube(steelDark, [x, 0.88, 4.52], [x, 2.32, 4.52], 0.02));
        lab.add(tube(steelDark, [x, 2.48, 4.52], [x, 3.92, 4.52], 0.02));
      }
      for (let i = 0; i < 13; i++) { // cushion in each cage
        const row = i < 7 ? 0 : 1, col = i < 7 ? i : i - 7;
        const x = L - 5.4 + col * 1.8 + (row ? 0.9 : 0);
        lab.add(box(lam("cushion" + (i % 3), () => ({ color: ["#c9556a", "#3e7d86", "#d9a441"][i % 3] })),
          x - 0.62, row ? 0.88 : 2.48, 4.85, x + 0.62, (row ? 0.88 : 2.48) + 0.18, 5.55));
      }
      // examination table + lamp + electrode machine (wires in shot 3)
      lab.add(box(steel, L - 1.75, 0.95, -1.45, L + 0.95, 1.08, 0.25));
      for (const [lx, lz] of [[-1.6, -1.3], [0.8, -1.3], [-1.6, 0.1], [0.8, 0.1]] as const)
        lab.add(tube(steelDark, [L + lx, 0, lz], [L + lx, 0.95, lz], 0.05));
      lab.add(box(lam("tableCloth", () => ({ color: "#eef4ee" })), L - 1.5, 1.08, -1.25, L + 0.7, 1.14, 0.05));
      lab.add(tube(steelDark, [L + 1.9, 0, -2.3], [L + 1.9, 2.9, -2.3], 0.05));
      lab.add(tube(steelDark, [L + 1.9, 2.9, -2.3], [L + 0.7, 3.1, -1.6], 0.045));
      const shadeLamp = mesh(new THREE.ConeGeometry(0.32, 0.42, 18, 1, true), teal, L + 0.62, 3.0, -1.55);
      shadeLamp.rotation.z = 0.5; lab.add(shadeLamp);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.2, 1.5), fog: false }));
      bulb.position.set(L + 0.52, 2.88, -1.5); lab.add(bulb);
      const mach = new THREE.Group(); mach.position.set(L + 2.6, 0, -1.5); mach.rotation.y = -0.3;
      mach.add(box(lam("machineBody", () => ({ color: "#5a6a72" })), -0.75, 0.55, -0.5, 0.75, 1.95, 0.5));
      mach.add(box(cream, -0.65, 1.15, -0.56, 0.65, 1.85, -0.48));
      for (const [dx, dy] of [[-0.36, 1.58], [0.36, 1.58], [0, 1.28]] as const) {
        const dial = mesh(new THREE.CircleGeometry(0.19, 20), white, dx, dy, -0.58);
        dial.rotation.y = Math.PI; mach.add(dial);
        mach.add(mesh(new THREE.TorusGeometry(0.19, 0.03, 6, 20), steelDark, dx, dy, -0.58));
      }
      this.needle = box(red, -0.02, 0, -0.02, 0.02, 0.15, 0.02);
      this.needle.position.set(-0.36, 1.58, -0.62);
      mach.add(this.needle);
      for (let i = 0; i < 4; i++) mach.add(mesh(new THREE.SphereGeometry(0.055, 8, 6),
        new THREE.MeshBasicMaterial({ color: i % 2 ? "#57d97a" : "#ffb03a" }), -0.45 + i * 0.3, 0.92, -0.53));
      lab.add(mach);
      // wires from the machine to Félicette's head (electrode shot)
      const W = this.labWires;
      for (let i = 0; i < 3; i++)
        W.add(curveTube(lam("wireBlue", () => ({ color: "#3b5b9a" })),
          [[L + 2.2, 1.7 - i * 0.15, -1.6], [L + 1.3, 2.3, -1.45], [L + 0.3, 2.42 - i * 0.1, -0.95], [L - 0.35 + (i - 1) * 0.22, 2.32, -0.72]], 0.02));
      W.visible = false;
      lab.add(W);
      // side cabinets with bottles, stools
      for (const sx of [-8.6, 8.6]) {
        lab.add(box(wood, L + sx - 0.9, 0, 3.4, L + sx + 0.9, 2.3, 4.3));
        for (let i = 0; i < 6; i++)
          lab.add(mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.5 + (i % 3) * 0.16, 10),
            lam("bottle" + (i % 3), () => ({ color: ["#57a8b8", "#c9556a", "#7ab85a"][i % 3] })),
            L + sx - 0.6 + (i % 3) * 0.55, 2.55 + Math.floor(i / 3) * 0.0, 3.85));
      }
      for (const [sx, sz] of [[-3.2, -2.6], [4.4, -2.8]] as const) {
        lab.add(mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 16), red, L + sx, 0.78, sz));
        lab.add(tube(steelDark, [L + sx, 0, sz], [L + sx, 0.78, sz], 0.06));
      }
    }

    // ================= SPACE CAPSULE =================
    {
      const S = SPACE;
      const backdrop = new THREE.Mesh(new THREE.SphereGeometry(85, 32, 20),
        new THREE.MeshBasicMaterial({ color: "#0e1730", side: THREE.BackSide, fog: false }));
      backdrop.position.set(S[0], S[1], 10); backdrop.layers.set(NOINK);
      space.add(backdrop);
      // stars
      const n = 700, pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const a = (i * 2.399) % (Math.PI * 2), e = ((i * 37) % 100) / 100 - 0.28, d = 68;
        pos[i * 3] = S[0] + Math.cos(a) * Math.cos(e) * d;
        pos[i * 3 + 1] = S[1] + Math.sin(e) * d;
        pos[i * 3 + 2] = 10 + Math.abs(Math.sin(a)) * Math.cos(e) * d;
      }
      const sg = new THREE.BufferGeometry();
      sg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: "#ffffff", size: 0.55, fog: false, transparent: true, opacity: 0.95 }));
      this.stars.layers.set(NOINK);
      space.add(this.stars);
      // Earth curve below/behind
      this.earth = mesh(new THREE.SphereGeometry(34, 40, 26),
        twoTone(new THREE.MeshLambertMaterial({ map: earthTex() })), S[0] - 4, S[1] - 40.5, 30);
      this.earth.castShadow = false; this.earth.receiveShadow = false;
      space.add(this.earth);
      const atmo = new THREE.Mesh(new THREE.SphereGeometry(34.9, 40, 26),
        new THREE.MeshBasicMaterial({ color: "#6ab8ff", transparent: true, opacity: 0.16, fog: false, side: THREE.BackSide }));
      atmo.position.copy(this.earth.position); atmo.layers.set(NOINK);
      space.add(atmo);
      // the Moon, large behind/right — Zond 5 swings past its far side
      const moon = mesh(new THREE.SphereGeometry(15, 40, 26),
        twoTone(new THREE.MeshLambertMaterial({ map: moonTex() })), S[0] + 17, S[1] + 8, 42);
      moon.castShadow = false; moon.receiveShadow = false; space.add(moon);
      // capsule interior frame: side panels, top arc, instrument panel, wires
      const panelM = lam("capsulePanel", () => ({ color: "#8a94a0" }));
      const panelD = lam("capsulePanelD", () => ({ color: "#5e6a76" }));
      for (const sd of [-1, 1]) {
        const wall = box(panelM, S[0] + sd * 4.6 - 0.55, S[1] - 4.4, 0.8, S[0] + sd * 4.6 + 0.55, S[1] + 4.4, 2.6);
        wall.rotation.y = sd * -0.32;
        space.add(wall);
        for (let i = 0; i < 3; i++) space.add(mesh(new THREE.SphereGeometry(0.09, 8, 6), steelDark,
          S[0] + sd * 4.15, S[1] - 3 + i * 3, 0.72));
      }
      const arc = mesh(new THREE.TorusGeometry(4.55, 0.34, 10, 40, Math.PI), panelD, S[0], S[1] + 0.4, 1.6);
      space.add(arc);
      space.add(box(panelD, S[0] - 4.9, S[1] - 4.75, 0.6, S[0] + 4.9, S[1] - 4.15, 2.4)); // floor sill
      // instrument panel right with dials + lights (no text)
      const ip = new THREE.Group(); ip.position.set(S[0] + 3.55, S[1] + 0.7, 0.4); ip.rotation.y = -0.38;
      ip.add(box(panelD, -0.85, -1.5, -0.25, 0.85, 1.5, 0.25));
      ip.add(box(cream, -0.7, 0.25, -0.32, 0.7, 1.35, -0.24));
      for (const [dx, dy] of [[-0.36, 0.95], [0.36, 0.95], [0, 0.5]] as const) {
        const dial = mesh(new THREE.CircleGeometry(0.2, 20), white, dx, dy, -0.34);
        dial.rotation.y = Math.PI; ip.add(dial);
        ip.add(mesh(new THREE.TorusGeometry(0.2, 0.03, 6, 20), steelDark, dx, dy, -0.34));
        ip.add(tube(red, [dx, dy, -0.37], [dx + 0.1, dy + 0.13, -0.37], 0.025));
      }
      for (let i = 0; i < 5; i++) ip.add(mesh(new THREE.SphereGeometry(0.07, 8, 6),
        new THREE.MeshBasicMaterial({ color: ["#57d97a", "#ffb03a", "#ff5a4a", "#57d97a", "#6ab8ff"][i] }), -0.52 + i * 0.26, -0.25, -0.3));
      for (let i = 0; i < 3; i++) ip.add(box(steelDark, -0.55 + i * 0.42, -1.15, -0.32, -0.3 + i * 0.42, -0.62, -0.24));
      space.add(ip);
      // wires from the panel toward the floating cat
      for (let i = 0; i < 3; i++)
        space.add(curveTube(lam("wireBlue", () => ({ color: "#3b5b9a" })),
          [[S[0] + 3.1, S[1] + 1.5 - i * 0.3, 0.1], [S[0] + 1.9, S[1] + 2.1 - i * 0.2, -0.3], [S[0] + 0.55, S[1] + 1.85 - i * 0.18, -0.55]], 0.035));
      // floating bolts / droplets
      for (let i = 0; i < 9; i++) {
        const o = mesh(i % 3 ? new THREE.SphereGeometry(0.09 + (i % 3) * 0.035, 10, 8) : new THREE.CylinderGeometry(0.07, 0.07, 0.22, 8),
          i % 3 ? glass : steel, S[0] - 3.2 + ((i * 53) % 64) / 10, S[1] - 2.4 + ((i * 37) % 48) / 10, 0.7 + (i % 3) * 0.5);
        o.castShadow = false;
        this.floaters.push({ o, y: o.position.y, ph: i * 1.37 });
        space.add(o);
      }
      // round window left showing stars
      space.add(mesh(new THREE.TorusGeometry(1.05, 0.14, 10, 32), steel, S[0] - 3.7, S[1] + 2.5, 0.9));
      const winGlass = mesh(new THREE.CircleGeometry(1.02, 28), darkGlass, S[0] - 3.7, S[1] + 2.5, 1.0);
      winGlass.rotation.y = Math.PI; space.add(winGlass);
    }

    // ================= PARIS STREET (newspapers) =================
    {
      const X = STREET[0], b = new Batch();
      b.add(quadUp(X - 40, X + 40, -26, 16, 1, 1, -0.02), cobble);
      house(b, X - 13.5, 11, Math.PI, 13, 9, 10.5, 0);
      house(b, X, 12, Math.PI, 14, 9, 12, 4);
      house(b, X + 13.5, 11, Math.PI, 13, 9, 10.5, 6);
      for (const dx of [-8.5, 8.5]) prop(b, kit, "tree_oak", X + dx, 0, 4.5, 7.5);
      for (const dx of [-6.2, 6.4]) prop(b, kit, "plant_bushLarge", X + dx, 0, -3.2, 1.5);
      b.build(street);
      // cafe awning + French flag (period-correct, no text)
      const awn = box(lam("awning", () => ({ color: "#a83a44" })), X - 4.6, 3.78, 6.1, X + 4.6, 3.95, 7.9);
      awn.rotation.x = 0.32; street.add(awn);
      for (let i = 0; i < 6; i++) street.add(box(white, X - 4.6 + i * 1.55, 3.79, 6.12, X - 3.85 + i * 1.55, 3.93, 7.85));
      street.add(tube(steelDark, [X + 6.8, 3.4, 7.2], [X + 6.8, 6.4, 7.2], 0.05));
      const flag = mesh(new THREE.PlaneGeometry(1.5, 1.0), lam("flagFR", () => ({ map: flagFR(), side: THREE.DoubleSide })), X + 7.58, 5.85, 7.2);
      street.add(flag);
      // pedestal Félicette sits on + newspaper stacks + lamp posts
      street.add(box(concrete, X - 0.8, 0, -1.2, X + 0.8, 1.02, 0.4));
      street.add(box(steelDark, X - 0.92, 1.02, -1.32, X + 0.92, 1.14, 0.52));
      for (const [dx, dz] of [[-2.6, -2.8], [2.9, -3.1], [-4.4, 0.6]] as const) {
        for (let i = 0; i < 4; i++) {
          const sheet = box(white, X + dx - 0.5, i * 0.09, dz - 0.35, X + dx + 0.5, i * 0.09 + 0.08, dz + 0.35);
          sheet.rotation.y = (i - 1.5) * 0.14; street.add(sheet);
        }
      }
      for (const dx of [-7.6, 7.6]) {
        street.add(tube(steelDark, [X + dx, 0, -1.5], [X + dx, 4.3, -1.5], 0.07));
        street.add(mesh(new THREE.SphereGeometry(0.3, 14, 10), glass, X + dx, 4.55, -1.5));
        street.add(mesh(new THREE.ConeGeometry(0.45, 0.4, 12), steelDark, X + dx, 4.95, -1.5));
      }
    }

    // ================= SWING PARK (analogy) =================
    {
      const X = PARK[0], b = new Batch();
      b.add(quadUp(X - 45, X + 45, -35, 30, 22, 16, -0.02), grass);
      b.add(quadUp(X - 3.4, X + 3.4, -14, 3.5, 3, 8, 0.012), lam("parkPath", () => ({ color: "#e0cda6" })));
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        prop(b, kit, i % 3 ? "tree_oak" : "tree_fat", X + Math.cos(a) * 19, 0, Math.sin(a) * 15 + 4, 7.5 + (i % 4));
      }
      for (const dx of [-7.5, -4.5, 5, 8]) prop(b, kit, "hedge", X + dx, 0, 8.5, 1.5);
      for (let i = 0; i < 18; i++)
        prop(b, kit, ["flower_redA", "flower_yellowA", "flower_purpleA"][i % 3], X - 8 + (i % 9) * 2, 0, 6.2 + Math.floor(i / 9) * 1.5, 0.55);
      b.build(park);
      // swing frame: A-frames at each end (legs clear the arc), top bar along x
      const frameM = lam("swingFrame", () => ({ color: "#2f6a7a" }));
      for (const sd of [-1, 1]) {
        park.add(tube(frameM, [X + sd * 2.85, 0, -1.25], [X + sd * 2.7, 3.45, 0], 0.09));
        park.add(tube(frameM, [X + sd * 2.85, 0, 1.25], [X + sd * 2.7, 3.45, 0], 0.09));
        park.add(tube(frameM, [X + sd * 2.82, 1.15, -0.82], [X + sd * 2.82, 1.15, 0.82], 0.05));
        park.add(mesh(new THREE.SphereGeometry(0.16, 10, 8), red, X + sd * 2.7, 3.5, 0));
      }
      park.add(tube(frameM, [X - 2.85, 3.45, 0], [X + 2.85, 3.45, 0], 0.055));
      // slide + bench at the sides
      const slide = new THREE.Group(); slide.position.set(X - 6.4, 0, 2.5); slide.rotation.y = 0.7;
      slide.add(box(steel, -0.35, 0, -0.35, 0.35, 1.9, 0.35));
      const chute = box(red, -0.34, 0, 0.3, 0.34, 0.14, 3.1); chute.position.y = 1.05; chute.rotation.x = 0.52; slide.add(chute);
      park.add(slide);
      const bench = new THREE.Group(); bench.position.set(X + 5.2, 0, 3.4); bench.rotation.y = -0.5;
      bench.add(box(planks, -1.15, 0.62, -0.32, 1.15, 0.76, 0.32));
      bench.add(box(planks, -1.15, 1.05, 0.24, 1.15, 1.5, 0.36));
      for (const sd of [-1, 1]) bench.add(box(steelDark, sd * 1.0 - 0.07, 0, -0.3, sd * 1.0 + 0.07, 0.62, 0.3));
      park.add(bench);
    }

    // ================= EMPTY ROOM (forgotten decades; sensitive, quiet) =================
    {
      const X = EMPTY[0];
      empty.add(box(greyFloor, X - 11, -0.12, -8, X + 11, 0, 8));
      empty.add(box(greyWall, X - 10, 0, 6.6, X + 10, 9.5, 7.1));
      empty.add(box(lam("greyWallD", () => ({ color: "#98928a" })), X - 10.4, 0, -6, X - 9.9, 9.5, 7.1));
      empty.add(box(lam("greyWallD", () => ({ color: "#98928a" })), X + 9.9, 0, -6, X + 10.4, 9.5, 7.1));
      // pale window + light shaft
      empty.add(box(white, X - 7.6, 2.4, 6.5, X - 5.2, 5.4, 6.62));
      empty.add(box(lam("paleGlass", () => ({ color: "#c8d4dc" })), X - 7.4, 2.6, 6.44, X - 5.4, 5.2, 6.54));
      empty.add(box(white, X - 6.45, 2.6, 6.4, X - 6.35, 5.2, 6.5));
      const shaft = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 7.5),
        new THREE.MeshBasicMaterial({ color: "#fff2d8", transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      shaft.position.set(X - 4.6, 2.6, 3.4); shaft.rotation.set(0.9, 0.25, 0.35); shaft.layers.set(NOINK);
      empty.add(shaft);
      // THE empty cage: door open, cushion inside, nobody home
      const cage = new THREE.Group(); cage.position.set(X - 1.8, 0, 0.8); cage.rotation.y = 0.22;
      cage.add(box(wood, -1.35, 0, -0.95, 1.35, 0.22, 0.95));                       // base on legs
      for (const [lx, lz] of [[-1.2, -0.8], [1.2, -0.8], [-1.2, 0.8], [1.2, 0.8]] as const)
        cage.add(tube(steelDark, [lx, -0.75, lz], [lx, 0, lz], 0.05));
      cage.position.y = 0.78;
      cage.add(box(lam("cushion0", () => ({ color: "#a89890" })), -1.05, 0.22, -0.7, 0.75, 0.42, 0.7));
      for (let i = 0; i < 9; i++) { // back + side bars
        const x = -1.28 + i * 0.32;
        cage.add(tube(steelDark, [x, 0.22, 0.92], [x, 1.95, 0.92], 0.022));
      }
      for (const sd of [-1, 1]) for (let i = 0; i < 6; i++)
        cage.add(tube(steelDark, [sd * 1.32, 0.22, -0.85 + i * 0.36], [sd * 1.32, 1.95, -0.85 + i * 0.36], 0.022));
      cage.add(box(steelDark, -1.4, 1.95, -1.0, 1.4, 2.08, 1.0));                   // roof
      const door = new THREE.Group(); door.position.set(-1.32, 0.22, -0.95); door.rotation.y = -1.85; // swung open
      for (let i = 0; i < 8; i++) door.add(tube(steelDark, [i * 0.36, 0, 0], [i * 0.36, 1.7, 0], 0.022));
      door.add(tube(steelDark, [0, 1.7, 0], [2.55, 1.7, 0], 0.03));
      door.add(tube(steelDark, [0, 0.06, 0], [2.55, 0.06, 0], 0.03));
      cage.add(door);
      empty.add(cage);
      // dusty capsule on a stand beside it, window dark
      const cap = new THREE.Group(); cap.position.set(X + 2.7, 0, 1.6); cap.rotation.set(0, -0.4, 0.1);
      cap.add(box(wood, -1.0, 0, -0.8, 1.0, 0.55, 0.8));
      cap.add(mesh(new THREE.CylinderGeometry(0.78, 1.08, 1.85, 22), lam("dustyCapsule", () => ({ color: "#c9c0ae" })), 0, 1.5, 0));
      cap.add(mesh(new THREE.SphereGeometry(0.78, 22, 12), lam("dustySteel", () => ({ color: "#9a948a" })), 0, 2.42, 0));
      const cwin = mesh(new THREE.CircleGeometry(0.44, 24), darkGlass, 0, 1.75, -0.94);
      cwin.rotation.y = Math.PI; cap.add(cwin);
      cap.add(mesh(new THREE.TorusGeometry(0.46, 0.07, 8, 26), steelDark, 0, 1.75, -0.96));
      empty.add(cap);
      // shelves of blank boxes, tipped stool, pages on the floor, cobweb
      for (let lvl = 0; lvl < 3; lvl++) {
        empty.add(box(wood, X + 5.6, 0.7 + lvl * 1.15, 5.6, X + 9.2, 0.82 + lvl * 1.15, 6.5));
        for (let i = 0; i < 3; i++)
          empty.add(box(lam("storeBox" + ((lvl + i) % 3), () => ({ color: ["#b8a888", "#a89a80", "#c2b498"][(lvl + i) % 3] })),
            X + 5.85 + i * 1.15, 0.82 + lvl * 1.15, 5.7, X + 6.8 + i * 1.15, 1.62 + lvl * 1.15, 6.4));
      }
      const stool = new THREE.Group(); stool.position.set(X + 0.9, 0.42, -2.6); stool.rotation.z = 1.85;
      stool.add(mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 16), lam("stoolGrey", () => ({ color: "#8a6a5a" })), 0, 0.78, 0));
      stool.add(tube(steelDark, [0, 0, 0], [0, 0.78, 0], 0.06));
      empty.add(stool);
      for (let i = 0; i < 7; i++) {
        const page = box(white, -0.42, 0, -0.55, 0.42, 0.025, 0.55);
        page.position.set(X - 4.5 + ((i * 41) % 90) / 10, 0.03 + (i % 3) * 0.02, -2.8 + ((i * 29) % 50) / 10);
        page.rotation.y = i * 0.8;
        empty.add(page);
      }
      const webPts: number[] = [];
      for (let i = 0; i < 7; i++) {
        const a = (i / 6) * Math.PI * 0.5;
        webPts.push(X - 9.85, 6.1, 6.55, X - 9.85 + Math.cos(a) * 1.7, 6.1 - Math.sin(a) * 1.7, 6.55);
      }
      for (const rr of [0.6, 1.05, 1.5]) for (let i = 0; i < 6; i++) {
        const a0 = (i / 6) * Math.PI * 0.5, a1 = ((i + 1) / 6) * Math.PI * 0.5;
        webPts.push(X - 9.85 + Math.cos(a0) * rr, 6.1 - Math.sin(a0) * rr, 6.55, X - 9.85 + Math.cos(a1) * rr, 6.1 - Math.sin(a1) * rr, 6.55);
      }
      const webGeo = new THREE.BufferGeometry();
      webGeo.setAttribute("position", new THREE.Float32BufferAttribute(webPts, 3));
      const web = new THREE.LineSegments(webGeo, new THREE.LineBasicMaterial({ color: "#e8e4da", transparent: true, opacity: 0.55 }));
      web.layers.set(NOINK);
      empty.add(web);
    }

    // ================= STRASBOURG STATUE =================
    {
      const X = STATUE[0], b = new Batch();
      b.add(quadUp(X - 45, X + 45, -32, 34, 20, 15, -0.02), grass);
      b.add(new THREE.CircleGeometry(9.5, 40).rotateX(-Math.PI / 2), cobble, new THREE.Matrix4().setPosition(X, 0.02, -1));
      house(b, X - 14, 17, Math.PI, 15, 10, 12, 2);
      house(b, X + 14.5, 17, Math.PI, 15, 10, 11, 5);
      for (const dx of [-9.5, 9.5, -13, 13]) prop(b, kit, "tree_oak", X + dx, 0, 5.5, 8);
      for (const dx of [-6.5, 6.5]) prop(b, kit, "hedge", X + dx, 0, 7.5, 1.5);
      for (let i = 0; i < 14; i++)
        prop(b, kit, ["flower_redA", "flower_yellowA", "flower_purpleA"][i % 3], X - 6.5 + (i % 7) * 2.1, 0, 5.6 + Math.floor(i / 7) * 1.4, 0.55);
      b.build(statue);
      // cathedral-ish spire behind, Strasbourg silhouette
      const spire = new THREE.Group(); spire.position.set(X + 3, 0, 30);
      spire.add(box(lam("spireStone", () => ({ color: "#b89a7a" })), -3.2, 0, -3.2, 3.2, 17, 3.2));
      spire.add(mesh(new THREE.ConeGeometry(3.6, 11, 4), lam("spireRoof", () => ({ color: "#5a6a72" })), 0, 22.5, 0));
      spire.children[1].rotation.y = Math.PI / 4;
      for (const [wx, wy] of [[-1.4, 8], [1.4, 8], [-1.4, 12.5], [1.4, 12.5]] as const)
        spire.add(box(darkGlass, wx - 0.55, wy, -3.35, wx + 0.55, wy + 2.6, -3.2));
      statue.add(spire);
      // stepped plinth
      statue.add(box(concrete, X - 2.3, 0, -2.3, X + 2.3, 0.42, 2.3));
      statue.add(box(concrete, X - 1.75, 0.42, -1.75, X + 1.75, 1.5, 1.75));
      statue.add(box(lam("plinthTop", () => ({ color: "#d8d0bc" })), X - 1.95, 1.5, -1.95, X + 1.95, 1.78, 1.95));
      // bronze tortoise pair on the plinth, heads raised to the Moon
      const cat = new THREE.Group(); cat.position.set(X, 1.78, 0);
      const shellM = mesh(new THREE.SphereGeometry(1.05, 28, 20), bronze, -0.35, 0.62, 0.1);
      shellM.scale.set(1.15, 0.78, 1.05); cat.add(shellM);
      for (const [dx, dy, dz] of [[-0.35, 1.32, 0.1], [-1.0, 1.05, -0.35], [0.3, 1.05, -0.35], [-1.0, 1.05, 0.55], [0.3, 1.05, 0.55]] as const) {
        const plate = mesh(new THREE.SphereGeometry(0.34, 14, 10), bronze, dx, dy, dz);
        plate.scale.set(1, 0.45, 1); cat.add(plate);
      }
      for (const [lx, lz] of [[-1.25, -0.55], [0.55, -0.55], [-1.25, 0.75], [0.55, 0.75]] as const) {
        const leg = mesh(new THREE.SphereGeometry(0.3, 14, 10), bronze, lx, 0.22, lz);
        leg.scale.set(1, 0.75, 1.2); cat.add(leg);
      }
      const headG = new THREE.Group(); headG.position.set(-0.35, 1.45, -1.2); headG.rotation.x = -0.55;
      const skull = mesh(new THREE.SphereGeometry(0.42, 22, 16), bronze, 0, 0.22, -0.15);
      skull.scale.set(1, 0.92, 1.05); headG.add(skull);
      for (const sd of [-1, 1]) {
        const eye = mesh(new THREE.SphereGeometry(0.055, 10, 8), patina, sd * 0.2, 0.34, -0.52);
        eye.scale.set(1, 1.3, 0.5); headG.add(eye);
      }
      cat.add(tube(bronze, [-0.35, 0.95, -0.8], [-0.35, 1.5, -1.25], 0.24));
      cat.add(headG);
      const shell2 = mesh(new THREE.SphereGeometry(0.62, 24, 16), bronze, 1.15, 0.4, 0.45);
      shell2.scale.set(1.15, 0.78, 1.05); cat.add(shell2);
      const head2 = mesh(new THREE.SphereGeometry(0.27, 18, 14), bronze, 1.15, 0.78, -0.28);
      cat.add(head2);
      statue.add(cat);
      // Moon rising behind the statue (golden callback)
      const moon2 = mesh(new THREE.SphereGeometry(7, 32, 22),
        twoTone(new THREE.MeshLambertMaterial({ map: moonTex() })), X - 13, 13.5, 46);
      moon2.castShadow = false; moon2.receiveShadow = false; statue.add(moon2);
      for (const dx of [-7.8, 7.8]) {
        statue.add(tube(steelDark, [X + dx, 0, -3.5], [X + dx, 4.3, -3.5], 0.07));
        statue.add(mesh(new THREE.SphereGeometry(0.3, 14, 10), glass, X + dx, 4.55, -3.5));
        statue.add(mesh(new THREE.ConeGeometry(0.45, 0.4, 12), steelDark, X + dx, 4.95, -3.5));
      }
    }

    // ================= INDIAN OCEAN RECOVERY (shot 6) =================
    {
      const sea = mesh(new THREE.PlaneGeometry(520, 520), lam("seaHD", () => ({ color: "#2e7ab8" })), 0, -0.06, 30);
      sea.rotation.x = -Math.PI / 2; sea.castShadow = false; this.ocean.add(sea);
      for (let i = 0; i < 26; i++) { // wave caps
        const w = mesh(new THREE.SphereGeometry(1, 10, 6), lam("waveCap", () => ({ color: "#bfe2f2" })),
          -46 + ((i * 37) % 92), 0.1, -14 + ((i * 23) % 44));
        w.scale.set(1.6 + (i % 3), 0.16, 0.5); w.castShadow = false; this.ocean.add(w);
      }
      // recovery ship deck the sailors stand on (capsule fished out beside it)
      this.ocean.add(box(lam("shipDeck", () => ({ color: "#8a6a4a" })), -15, -0.35, -6.5, 16, 0.02, 4.5));
      this.ocean.add(box(lam("shipHull", () => ({ color: "#3a4a5a" })), -15, -1.6, -7.2, 16, -0.3, 5.2));
      const sup = new THREE.Group(); sup.position.set(12.5, 0, 3.2);
      sup.add(box(white, -2.4, 0, -1.6, 2.4, 2.6, 1.6));
      sup.add(box(darkGlass, -2.0, 1.7, -1.68, 2.0, 2.35, -1.58));
      sup.add(box(red, -2.6, 2.6, -1.8, 2.6, 2.95, 1.8));
      sup.add(tube(steelDark, [1.6, 2.9, 0], [1.6, 6.4, 0], 0.08));
      this.ocean.add(sup);
      this.ocean.visible = false; R.add(this.ocean);
    }
    for (const fg of FOREGROUND) {
      const o = kitClone(kit, fg.kit, fg.s ?? 1);
      if (!o) continue;
      o.position.set(...fg.pos); o.rotation.y = fg.yaw ?? 0; o.visible = false;
      this.fgs.push({ o, a: fg.a, b: fg.b }); R.add(o);
    }
  }

  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(SUN_SHOT[id]?.az ?? L.az), el = THREE.MathUtils.degToRad(SUN_SHOT[id]?.el ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], tau = s.tau(t), L = LIGHTS[s.light];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
    if (s.light === "golden") Rr = Math.max(Rr, 30);
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    this.fill.intensity = 0;
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...LOOK[s.light].bounce); TONE.uSat.value = LOOK[s.light].sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    const interior = id === 2 || id === 5 || id === 9 || (id === 3 && f < 534);
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.visible = !interior;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[s.light][i % 4];
    }
    for (const m of this.nearClouds) {
      m.visible = id === 4 || id === 1;
      (m.material as THREE.MeshBasicMaterial).map = this.cloudMaps[s.light][0];
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
    }
    for (const g of this.fgs) g.o.visible = f >= g.a && f < g.b && g.a < s.b && g.b > s.a;

    // ---- set visibility ----
    const show: Record<string, boolean> = {
      desert: id === 1 || id === 3 || id === 4,
      lab: id === 2 || id === 3,
      space: id === 5,
      street: id === 7,
      park: id === 8,
      empty: id === 9,
      statue: id === 10,
    };
    for (const [name, g] of Object.entries(this.sets)) g.visible = !!show[name];

    // ---- story state ----
    const alt = rocketAlt(tau);
    this.rocket.visible = id === 1 || id === 3 || id === 4;
    this.rocket.position.y = alt;
    this.rocket.rotation.z = id === 4 ? Math.sin(tau * 2.1) * 0.006 * clamp01((tau - LAUNCH) / 2) : 0;
    const burning = (id === 1 || id === 4) && tau > LAUNCH;
    this.flame.visible = burning;
    if (burning) {
      const fl = 0.92 + 0.16 * Math.sin(tau * 43) + 0.08 * Math.sin(tau * 71);
      this.flame.scale.set(1, fl * clamp01((tau - LAUNCH) / 0.35 + 0.25), 1);
    }
    this.gantry.visible = id === 3 || id === 4;
    const smoke = burning && alt < 26;
    this.smokeCol.visible = smoke;
    if (smoke) {
      const h = Math.max(1.5, alt + 1.2);
      this.smokeCol.scale.set(1 + alt * 0.05, h, 1 + alt * 0.05);
      this.smokeCol.position.set(0, h / 2, 0);
      (this.smokeCol.material as THREE.MeshBasicMaterial).opacity = 0.38 * (1 - alt / 30);
    }
    // electrode wires + dial needle (lab part of shot 3)
    this.labWires.visible = id === 3;
    if (this.needle) this.needle.rotation.z = -0.7 + Math.sin(tau * 5.3) * 0.55 * (id === 3 ? 1 : 0.25);
    // parachute capsule (shot 6)
    const capShow = id === 6;
    this.ocean.visible = capShow;
    this.capsule.visible = capShow; this.canopy.visible = capShow;
    if (capShow) {
      const [cx, cy] = capsuleAt(tau);
      const landed = smooth((tau - LANDING) / 0.7);
      this.capsule.position.set(cx, Math.max(0.92, cy), 0);
      this.capsule.rotation.z = Math.sin(tau * 1.7) * 0.09 * (1 - landed) + landed * 0.06;
      this.hatch.rotation.z = smooth((tau - LANDING - 0.25) / 0.5) * -1.9;
      this.hatch.position.x = smooth((tau - LANDING - 0.25) / 0.5) * -0.55;
      const sway = Math.sin(tau * 1.7 + 0.6) * 0.07 * (1 - landed);
      this.canopy.position.set(cx + sway * 4, Math.max(0.92, cy) + 4.55 - landed * 3.4, 0.4 * landed);
      this.canopy.rotation.z = sway + landed * 0.5;
      this.canopy.scale.set(1 - landed * 0.25, 1 - landed * 0.72, 1 - landed * 0.25);
    }
    // space life
    if (id === 5) {
      this.earth.rotation.y = tau * 0.008;
      (this.stars.material as THREE.PointsMaterial).opacity = 0.85 + 0.15 * Math.sin(tau * 2.7);
      for (const fl of this.floaters) {
        fl.o.position.y = fl.y + Math.sin(tau * 0.9 + fl.ph) * 0.18;
        fl.o.rotation.y = tau * 0.4 + fl.ph;
        fl.o.rotation.x = Math.sin(tau * 0.5 + fl.ph) * 0.4;
      }
    }

    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right });
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const tint = s.light === "golden" ? "#ffcf9e" : "#ffffff";
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 4.2))) continue;
      const a = this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.geometry = GEO_OF(p.geo);
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      if (a.mat.emissiveMap) a.mat.emissive.set(tint);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft);
      e2.mesh.visible = true;
      e2.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e2.mesh.quaternion.copy(cam.quaternion); e2.mesh.rotateZ(p.rot ?? 0); }
      e2.mesh.scale.set(p.w, p.h, 1);
      fused.push(e2);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e2 of fused) e2.bind();
    return focus;
  }
}

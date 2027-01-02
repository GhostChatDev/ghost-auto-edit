// A 3D film as a HyperFrames page: a low poly place, people (.glb) with their moves, and a camera. Every frame is drawn from the
// film's time alone, as HyperFrames asks for them in any order. The plan (window.PLAN) comes from studio/film3d.mjs, which checked it.
// Two canvases: the place, then the words of the page, then the people, so that words stand behind them.
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

type Who = { person: number; move: string; from: number; skip?: number; size?: number; falls?: number };
type Shot = { at: number; seconds: number; who: Who[]; camera: string; facing: string; hits: number[]; words: boolean; button: string; freeze?: number; place: string; lines: { at: number; seconds: number; words: { at: number; to: number; text: string }[] }[] };
type Plan = { width: number; height: number; people: string[]; shots: Shot[] };
type Person = { box: T.Group; acts: Record<string, { act: T.AnimationAction; long: number; round: boolean }>; mixer: T.AnimationMixer; meshes: T.Mesh[]; tall: number; head: number };
type Spot = { x: number; z: number; turn: number };

const plan = (window as unknown as { PLAN: Plan }).PLAN, { width: W, height: H } = plan;
const rnd = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }; // the same in every frame
const part = (x: number) => Math.min(1, Math.max(0, x)), soft = (x: number) => part(x) ** 2 * (3 - 2 * part(x)), out = (x: number) => 1 - (1 - part(x)) ** 3, mix = (a: number, b: number, k: number) => a + (b - a) * k;

const PLACES: Record<string, { sky: string[]; fog: number; land: number; floor: number; far: number[]; disc: number; warm: number; cool: number; under: number; sun: number; specks: number }> = {
  valley: { sky: ["#2a1a52", "#7a2f6b", "#e8603c", "#ffb65c"], fog: 0xe8805a, land: 0x6a4a5c, floor: 0xb87a5e, far: [0x4a2a5e, 0x5c3068, 0x3c2452], disc: 0xff7a3c, warm: 0xffc27a, cool: 0xff5a7a, under: 0x3a2450, sun: 3.2, specks: 0xffd88a },
  city: { sky: ["#070b24", "#1b1f55", "#5a2f86", "#d0508c"], fog: 0x4a2f78, land: 0x23264a, floor: 0x3d4272, far: [0x1c2048, 0x262b5c, 0x30265a], disc: 0xffe3b0, warm: 0xffd9b0, cool: 0x45c8ff, under: 0x2a2f66, sun: 3, specks: 0x7fe0ff },
  snow: { sky: ["#3f74b8", "#7fb2de", "#c4dff0", "#fbe7d6"], fog: 0xcfe2f0, land: 0xe6eef6, floor: 0xf4f8fc, far: [0x8fa9c8, 0xa4bbd6, 0x7f9abd], disc: 0xfff6dc, warm: 0xfff0d8, cool: 0x9fd0ff, under: 0x9fb6d0, sun: 2.4, specks: 0xffffff },
  meadow: { sky: ["#3aa0ee", "#7cc8f8", "#c4ebff", "#fff4d6"], fog: 0xd4efff, land: 0x86c95c, floor: 0xa4db6e, far: [0x6fbf63, 0x86cc6c, 0x5cae62], disc: 0xffe066, warm: 0xfff0cc, cool: 0xa8dcff, under: 0x8fc47a, sun: 2.5, specks: 0xffffff },
  night: { sky: ["#0a1038", "#1c2a68", "#40519a", "#7f86c8"], fog: 0x4a5a9c, land: 0x35618a, floor: 0x4577a0, far: [0x2c5180, 0x355d8c, 0x264673], disc: 0xfff3c4, warm: 0xcfdcff, cool: 0x9fb4ff, under: 0x38508c, sun: 2.3, specks: 0xfff2a0 },
};
// One world for each place the film goes to; `enter` makes the one of this shot the present one.
type World = { name: string; world: T.Scene; stage: T.Scene; disc: T.Mesh; specks: T.InstancedMesh; props: T.Object3D[]; clouds: T.Object3D[] };
const worlds = new Map<string, World>();
let here: World, look = PLACES.valley, world: T.Scene, stage: T.Scene, disc: T.Mesh, specks: T.InstancedMesh, props: T.Object3D[] = [];
const eye = new T.PerspectiveCamera(30, W / H, 0.1, 220);
const gl = (id: string, alpha: boolean) => { const r = new T.WebGLRenderer({ canvas: document.getElementById(id) as HTMLCanvasElement, antialias: true, alpha, preserveDrawingBuffer: true }); r.setPixelRatio(1); r.setSize(W, H, false); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; return r; };
const flat = (color: number) => new T.MeshLambertMaterial({ color, flatShading: true }); // dull things need no more, and it is much quicker without a graphics card
const mesh = (g: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
const painted = (w: number, h: number, draw: (pen: CanvasRenderingContext2D) => void) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")!); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };
const sparks = new T.InstancedMesh(new T.TetrahedronGeometry(0.05), new T.MeshBasicMaterial({ color: 0xfff2b0 }), 46);

// Trees and stones (props) give way when they stand between the camera and the people.
function pine(i: number, x: number, z: number, s: number) {
  const g = new T.Group(), snow = here.name === "snow";
  g.add(mesh(new T.CylinderGeometry(0.12, 0.16, 0.7, 5), flat(0x4a2c34), 0, 0.35));
  for (let k = 0; k < 3; k++) { const c = mesh(new T.ConeGeometry(0.95 - k * 0.25, 1.2, 6), flat((snow ? [0xdfeaf4, 0x5f8f90, 0x4d7a80] : [0x2f5a58, 0x3b6b5c, 0x27494f])[(i + k) % 3]), 0, 1.1 + k * 0.72); c.rotation.y = k + i; g.add(c); }
  g.position.set(x, -0.1, z); g.scale.setScalar(s); world.add(g); props.push(g);
}
function hill(i: number, x: number, z: number, r: number, h: number) {
  const g = new T.ConeGeometry(r, h, 6 + (i % 3), 3).toNonIndexed(), p = g.attributes.position;
  for (let k = 0; k < p.count; k++) if (p.getY(k) < h / 2 - 0.1) { const s = Math.round(p.getX(k) * 7) + Math.round(p.getY(k) * 13) + Math.round(p.getZ(k) * 17); p.setX(k, p.getX(k) + (rnd(s) - 0.5) * r * 0.3); p.setZ(k, p.getZ(k) + (rnd(s + 9) - 0.5) * r * 0.3); }
  g.computeVertexNormals(); const m = mesh(g, flat(look.far[i % 3]), x, h / 2 - 1, z); m.rotation.y = i; m.castShadow = false; world.add(m);
}
function tree(i: number, x: number, z: number, s: number) {
  const g = new T.Group(), leaf = here.name === "night" ? [0x2f6a80, 0x3a7a8c, 0x285c78] : [0x4fae4a, 0x6cc255, 0x3f9c50];
  g.add(mesh(new T.CylinderGeometry(0.11, 0.17, 1.3, 6), flat(here.name === "night" ? 0x4a4468 : 0x8a5a3c), 0, 0.6));
  for (let k = 0; k < 3; k++) g.add(mesh(new T.IcosahedronGeometry(0.78 - k * 0.14, 1), flat(leaf[(i + k) % 3]), [0, 0.42, -0.38][k], [1.75, 1.5, 2.1][k], [0, 0.2, -0.1][k]));
  g.position.set(x, -0.1, z); g.rotation.y = i; g.scale.setScalar(s); world.add(g); props.push(g);
}
function gentle(round: (i: number, from: number, wide: number) => readonly [number, number]) { // round hills, round trees, flowers, clouds or stars
  const night = here.name === "night";
  for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2, d = 38 + rnd(i) * 8, m = mesh(new T.IcosahedronGeometry(9 + rnd(i + 50) * 4, 2), flat(look.far[i % 3]), Math.sin(a) * d, -3.5, Math.cos(a) * d); m.castShadow = false; world.add(m); }
  for (let i = 0; i < 46; i++) tree(i, ...round(i + 200, 9, 17), 0.9 + rnd(i + 400) * 0.9);
  const colours = [0xff7a9c, 0xffd94a, 0xffffff, 0xb68cff, 0xff9d4a], petals = new T.InstancedMesh(new T.IcosahedronGeometry(0.055, 0), new T.MeshLambertMaterial({ flatShading: true }), 260), m = new T.Matrix4();
  for (let i = 0; i < 260; i++) { const [x, z] = round(i + 900, 2.6, 10); petals.setMatrixAt(i, m.makeScale(1, 0.7, 1).setPosition(x, 0.06, z)); petals.setColorAt(i, new T.Color(colours[i % 5]).multiplyScalar(night ? 0.7 : 1)); }
  petals.frustumCulled = false; world.add(petals);
  if (night) { const stars = new T.InstancedMesh(new T.OctahedronGeometry(0.16), new T.MeshBasicMaterial({ color: 0xfff6d8, fog: false }), 420); for (let i = 0; i < 420; i++) { const a = rnd(i + 31) * 6.283, up = 0.12 + rnd(i + 77) * 1.1, q = 0.4 + rnd(i + 5) * 1.1; stars.setMatrixAt(i, m.makeScale(q, q, q).setPosition(Math.sin(a) * Math.cos(up) * 90, Math.sin(up) * 90, Math.cos(a) * Math.cos(up) * 90)); } stars.frustumCulled = false; world.add(stars); return; }
  const white = new T.MeshBasicMaterial({ color: 0xffffff, fog: false });
  for (let i = 0; i < 14; i++) { const g = new T.Group(), a = (i / 14) * 6.283; for (let k = 0; k < 4; k++) { const b = mesh(new T.IcosahedronGeometry(1.5 + rnd(i * 4 + k), 1), white, (k - 1.5) * 1.9, rnd(i + k * 7) * 0.9); b.scale.y = 0.62; b.castShadow = false; g.add(b); } g.position.set(Math.sin(a) * 56, 15 + rnd(i) * 11, Math.cos(a) * 56); g.rotation.y = a; world.add(g); here.clouds.push(g); }
}
function house(i: number, x: number, z: number) {
  const w = 2.6 + rnd(i) * 2.4, h = 5 + rnd(i + 40) * 13, lit = painted(64, 128, (pen) => { pen.fillStyle = "#000"; pen.fillRect(0, 0, 64, 128); for (let a = 0; a < 5; a++) for (let b = 0; b < 12; b++) if (rnd(i * 77 + a * 13 + b) > 0.5) { pen.fillStyle = ["#ffd27a", "#ffb35c", "#7fdcff"][(a + b + i) % 3]; pen.fillRect(6 + a * 11, 6 + b * 10, 6, 5); } });
  const wall = new T.MeshStandardMaterial({ color: look.far[i % 3], flatShading: true, emissive: 0xffffff, emissiveMap: lit, emissiveIntensity: 0.9 }), m = mesh(new T.BoxGeometry(w, h, w), wall, x, h / 2 - 0.1, z); m.rotation.y = Math.atan2(x, z); world.add(m);
}
function enter(name: string) {
  const had = worlds.get(name), at = PLACES[name];
  here = had ?? { name, world: new T.Scene(), stage: new T.Scene(), props: [], clouds: [], disc: mesh(new T.CircleGeometry(name === "city" || name === "night" ? 5 : name === "meadow" ? 4 : 9, 24), new T.MeshBasicMaterial({ color: at.disc, fog: false })), specks: new T.InstancedMesh(new T.TetrahedronGeometry(name === "snow" ? 0.03 : 0.02), new T.MeshBasicMaterial({ color: at.specks }), 110) };
  ({ world, stage, disc, specks, props } = here); look = at;
  if (!had) { worlds.set(name, here); build(); }
}
function build() {
  world.background = painted(8, 512, (pen) => { const g = pen.createLinearGradient(0, 0, 0, 512); look.sky.forEach((c, i) => g.addColorStop([0, 0.35, 0.62, 0.85][i], c)); pen.fillStyle = g; pen.fillRect(0, 0, 8, 512); });
  world.fog = new T.Fog(look.fog, 14, 64);
  for (const s of [world, stage]) {
    const sun = new T.DirectionalLight(look.warm, look.sun), rim = new T.DirectionalLight(look.cool, 2.2);
    sun.position.set(-7, 7, 5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 }); sun.shadow.bias = -0.0008; rim.position.set(4, 4, -8);
    s.add(sun, rim, new T.HemisphereLight(/snow|meadow/.test(here.name) ? 0xffffff : 0xffc9a0, look.under, 1.5));
  }
  const g = new T.PlaneGeometry(120, 120, 60, 60).rotateX(-Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const d = p.getZ(i) > 0 ? Math.abs(p.getX(i)) : Math.hypot(p.getX(i), p.getZ(i)); p.setY(i, d < 7 || here.name === "city" ? -0.01 : (rnd(i) - 0.35) * Math.min(2.2, (d - 7) * 0.14)); }
  const land = g.toNonIndexed(), ground = new T.Shape(); land.computeVertexNormals();
  ground.moveTo(5.6, 0); for (let i = 1; i <= 6; i++) ground.lineTo(Math.cos((i / 6) * Math.PI) * 5.6, Math.sin((i / 6) * Math.PI) * 5.6); ground.lineTo(-5.6, -45); ground.lineTo(5.6, -45); // toward the camera it goes on, so its edge never comes into the picture
  world.add(mesh(land, flat(look.land)), mesh(new T.ShapeGeometry(ground).rotateX(-Math.PI / 2), flat(look.floor)));
  const round = (i: number, from: number, wide: number) => { const a = rnd(i) * Math.PI * 2, d = from + rnd(i + 100) * wide; return [Math.sin(a) * d, Math.cos(a) * d] as const; };
  if (/meadow|night/.test(here.name)) gentle(round);
  else if (here.name === "city") for (let i = 0; i < 54; i++) { const a = (i / 54) * Math.PI * 6, d = 15 + Math.floor(i / 18) * 8 + rnd(i) * 2; house(i, Math.sin(a) * d, Math.cos(a) * d); }
  else {
    for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2, d = 36 + rnd(i) * 10; hill(i, Math.sin(a) * d, Math.cos(a) * d, 7 + rnd(i + 50) * 6, 9 + rnd(i + 90) * 12); }
    for (let i = 0; i < 90; i++) pine(i, ...round(i + 200, 9.5, 19), 0.8 + rnd(i + 400) * 1.1);
    for (let i = 0; i < 26; i++) { const [x, z] = round(i + 700, 5.4, 3), m = mesh(new T.DodecahedronGeometry(0.16 + rnd(i) * 0.32, 0), flat(here.name === "snow" ? 0xb9c9da : 0x7d6478), x, 0.05, z); m.rotation.set(i, i * 2, i * 3); world.add(m); props.push(m); }
  }
  const shade = mesh(new T.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new T.ShadowMaterial({ opacity: /snow|meadow/.test(here.name) ? 0.28 : 0.5, color: here.name === "meadow" ? 0x1f4a1a : 0x1a0a2a }), 0, 0.012); shade.castShadow = false;
  for (const m of [specks, sparks]) m.frustumCulled = false; 
  disc.castShadow = false; world.add(disc); stage.add(shade, specks);
}

async function load(file: string): Promise<Person> {
  const g = await new GLTFLoader().loadAsync(file), mixer = new T.AnimationMixer(g.scene), box = new T.Group(), acts: Person["acts"] = {}, meshes: T.Mesh[] = [];
  g.scene.traverse((o) => { const m = o as T.Mesh; if (m.isMesh) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; meshes.push(m); } });
  for (const c of g.animations) { const name = c.name.replace(/[-_]?loop$/i, "").toLowerCase(), act = mixer.clipAction(c); act.play(); act.setEffectiveWeight(0); acts[name] = { act, long: c.duration, round: /loop$/i.test(c.name) || /^(idle|walk|run|jog|sprint|stroll|sneak|calm|dance|talk|fly|swim)/.test(name) }; }
  box.add(g.scene);
  const p = { box, acts, mixer, meshes, tall: 1, head: 0 }; pose(p, { move: "idle", from: 0, person: 0 }, 0.1);
  // Some stand beside their own middle (the clay heroes half a metre before it): the hips come over the spot they are put on, or two of them would stand in each other.
  let hips: T.Object3D | undefined; box.updateMatrixWorld(true); box.traverse((o) => { if (!hips && /^(mixamorig:?)?(hips?|pelvis)(?![a-z])/i.test(o.name)) hips = o; });
  const mid = hips ? hips.getWorldPosition(new T.Vector3()) : new T.Box3().setFromObject(box, true).getCenter(new T.Vector3()); g.scene.position.x -= mid.x; g.scene.position.z -= mid.z;
  const all = new T.Box3().setFromObject(box, true), head = all.max.y - all.min.y; p.tall = head; let neck = 0; box.traverse((o) => { if (!neck && /^head(?![a-z])/i.test(o.name)) neck = o.getWorldPosition(new T.Vector3()).y; }); p.head = neck > head / 2 ? all.max.y - neck : 0; return p;
}
// The move from its second on; it stands before, and after a move that plays once.
function pose(p: Person, w: Who, u: number) {
  const a = p.acts[w.move] ?? Object.values(p.acts)[0], rest = p.acts.idle ?? a, s = u - w.from + (w.skip ?? 0), on = a === rest ? 1 : (w.from ? soft(s / 0.16 + 1) : 1) * (a.round ? 1 : 1 - soft((s - a.long + 0.02) / 0.3));
  for (const x of Object.values(p.acts)) { const share = x === a ? on : x === rest ? 1 - on : 0, t = x === a ? s : u; x.act.setEffectiveWeight(share); if (share) x.act.time = x.round ? ((t % x.long) + x.long) % x.long : Math.min(x.long - 0.001, Math.max(0, t)); }
  p.mixer.update(0);
}
let people: Person[] = [], unit = 1;
const moving = (w: Who) => /^(walk|run|jog|sprint|stroll|sneak)/.test(w.move) && !w.from;
function spots(s: Shot, u: number): Spot[] {
  const n = s.who.length, duel = s.facing === "each other" && n === 2, k = u / s.seconds;
  return s.who.map((w, i) => {
    if (duel) { const side = i ? 1 : -1, near = 0.44 * (w.size ?? 1), hurt = s.hits.reduce((d, h, j) => d + (u > h && (j + 1) % 2 === i ? out((u - h) / 0.3) * 0.24 : 0), 0); return { x: side * ((moving(w) ? mix(1.7, near + 0.1, out(k)) : near) + hurt), z: 0, turn: -side * Math.PI / 2 }; }
    return { x: (i - (n - 1) / 2) * 1.15, z: (moving(w) ? (/^(run|sprint)/.test(w.move) ? 2.6 : 1.15) * (u - s.seconds / 2) : 0) - (i % 2) * 0.1, turn: n > 1 ? -(i - (n - 1) / 2) * 0.35 : s.camera === "close" ? 0.2 : 0 };
  });
}
// Whoever falls goes over backward, lands, gives once and stays down.
const down = (x: number) => (x <= 0 ? 0 : x < 0.5 ? (x / 0.5) ** 2 : 1 - 0.07 * Math.max(0, Math.sin(((x - 0.5) / 0.22) * Math.PI)) * (x < 0.72 ? 1 : 0));
function place(s: Shot, now: number, falling = true) { const u = Math.min(now, s.freeze ?? now), at = spots(s, u); people.forEach((p) => (p.box.visible = false)); s.who.forEach((w, i) => { const p = people[w.person - 1]; p.box.visible = true; if (p.box.parent !== stage) stage.add(p.box); const fall = falling && w.falls !== undefined ? down(u - w.falls) : 0; p.box.position.set(at[i].x, fall * 0.22 * unit * (w.size ?? 1), at[i].z); p.box.rotation.set(-fall * 1.5, at[i].turn, 0, "YXZ"); p.box.scale.setScalar(unit * (w.size ?? 1)); pose(p, w, u); }); return at.reduce((z, a) => z + a.z / at.length, 0); }

// How much room a shot needs, measured on the people in their moves, so that no sword is cut off.
const rooms = new Map<Shot, { side: number; high: number; deep: number; mid: number }>();
function room(s: Shot) {
  const v = new T.Vector3(), r = { side: 0, high: 0, deep: 0, mid: 0 }, x = [9, -9];
  enter(s.place);
  for (let n = 0; n < 12; n++) { const z = place(s, (s.seconds * n) / 11.01, false); for (const w of s.who) { const p = people[w.person - 1]; p.box.updateMatrixWorld(true); for (const m of p.meshes) for (let i = 0, c = m.geometry.attributes.position.count; i < c; i += Math.max(1, Math.floor(c / 300))) { m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld); x[0] = Math.min(x[0], v.x); x[1] = Math.max(x[1], v.x); r.high = Math.max(r.high, v.y); r.deep = Math.max(r.deep, Math.abs(v.z - z)); } } }
  if (s.who.length > 1) r.mid = (x[0] + x[1]) / 2; r.side = Math.max(x[1] - r.mid, r.mid - x[0]); return r; // several people: the middle between them; one: itself, whatever it holds
}
function camera(s: Shot, u: number, z: number, shake: number, t: number) {
  const r = rooms.get(s)!, k = soft(u / s.seconds), half = Math.tan((eye.fov * Math.PI) / 360), close = s.camera === "close", first = s.who[0], who = people[first.person - 1], big = unit * (first.size ?? 1), face = Math.max(0.62, who.head * big * 1.45), tall = close ? face : r.high, up9 = H > W, low = s.button || s.lines.length > 0, share = close ? 0.8 : low && (s.words || up9) ? (up9 ? 0.42 : 0.52) : s.words ? 0.56 : 0.72;
  const [turn, up, far] = ({ front: [mix(-0.12, 0.08, k), 0.75, mix(1.16, 1, k)], back: [mix(0.14, -0.04, k), 0.85, mix(1, 1.18, k)], round: [mix(-0.55, 0.5, k), mix(0.6, 1.2, k), 1.08], low: [mix(0.3, 0.1, k), 0.32, mix(1.12, 1, k)], close: [mix(0.3, 0.12, k), 1.5, mix(1.1, 1, k)], side: [mix(-1.4, -1.15, k), 0.8, mix(1.1, 1, k)], behind: [mix(-2.9, -2.6, k), 1.15, mix(1, 1.12, k)] } as Record<string, number[]>)[s.camera];
  const wide = close ? face * 0.48 : Math.hypot(r.side * Math.cos(turn), r.deep * Math.sin(turn));
  let d = (Math.max(tall / (2 * half * share), wide / (half * eye.aspect * 0.9)) + (close ? 0.15 : r.deep * Math.abs(Math.cos(turn)))) * far;
  const seen = 2 * half * d, aim = close ? who.tall * big - face * 0.44 : seen * (low ? (up9 ? 0.21 : 0.35) : s.words ? (up9 ? 0.37 : 0.43) : Math.max(0.36, (r.high / seen) * 0.5));
  // When somebody of several falls, the camera steps back and goes along, so that whoever lies there is seen.
  const felled = s.who.length > 1 ? s.who.findIndex((w) => w.falls !== undefined) : -1, go = felled < 0 ? 0 : soft((u - s.who[felled].falls!) / 0.8), big2 = felled < 0 ? 0 : unit * people[s.who[felled].person - 1].tall * (s.who[felled].size ?? 1), mid = r.mid + go * Math.sign(spots(s, 0)[felled]?.x ?? 0) * (s.facing === "each other" ? big2 * 0.17 : 0);
  d *= 1 + go * 0.22;
  eye.position.set(mid + Math.sin(turn) * d + Math.sin(t * 95) * shake, up + Math.cos(t * 81) * shake, z + Math.cos(turn) * d); eye.lookAt(mid, aim, z); eye.updateProjectionMatrix();
}
// The words come up from behind their line and leave upward, the button springs in from below, a blow flashes.
const all = (q: string) => [...document.querySelectorAll<HTMLElement>(q)], spring = (x: number) => 1 + 2.5 * (part(x) - 1) ** 3 + 1.5 * (part(x) - 1) ** 2;
function write(s: Shot, u: number, since: number) {
  const i = plan.shots.indexOf(s), last = i === plan.shots.length - 1 || s.seconds <= 1.2;
  all(`#w${i} b`).forEach((b, k) => { const away = last ? 0 : part((u - s.seconds + 0.34 - k * 0.04) / 0.25) ** 3; b.style.transform = `translateY(${(1 - out((u - 0.06 - k * 0.1) / 0.45)) * 115 - away * 115}%)`; });
  all(`#b${i} p`).forEach((b) => (b.style.transform = `translateY(${(1 - spring((u - Math.min(0.5, s.seconds / 3)) / 0.5)) * 500}%)`));
  // What is said stands below, a few words at a time; the word that is spoken is lit.
  plan.shots.forEach((_, n) => all(`#c${n} p`).forEach((e) => { const from = Number(e.dataset.from), on = n === i && u >= from && u < Number(e.dataset.to); e.style.display = on ? "block" : "none"; if (on) { e.style.transform = `scale(${0.9 + 0.1 * spring((u - from) / 0.25)})`; e.querySelectorAll<HTMLElement>("b").forEach((b) => b.classList.toggle("on", u >= Number(b.dataset.at) && u < Number(b.dataset.to))); } }));
  document.getElementById("flash")!.style.opacity = String(since < 0.18 ? 0.6 * (1 - since / 0.18) ** 2 : 0);
}
const m4 = new T.Matrix4(), way = new T.Vector3();
let back: T.WebGLRenderer, front: T.WebGLRenderer;
function draw(t: number) {
  if (!people.length) return;
  const s = plan.shots.filter((x) => x.at <= t + 1e-6).at(-1) ?? plan.shots[0], u = Math.min(t - s.at, s.seconds); enter(s.place);
  const z = place(s, u), hit = s.hits.filter((h) => h <= u).at(-1), since = hit === undefined ? 9 : u - hit;
  write(s, u, since); camera(s, u, z, since < 0.6 ? Math.exp(-since * 9) * 0.09 : 0, t);
  sparks.visible = since < 0.7; if (sparks.parent !== stage) stage.add(sparks);
  if (sparks.visible) { for (let i = 0; i < 46; i++) { const mid = s.who.length > 1 ? s.who.reduce((x, w, k) => x + spots(s, u)[k].x / (w.size ?? 1), 0) / s.who.length + rooms.get(s)!.mid : 0, a = rnd(i) * 6.283, b = rnd(i + 60) * 3.1 - 1.2, d = (1.5 + rnd(i + 120) * 3.2) * since * (1 - since * 0.5), q = Math.max(0, 1 - since / 0.7) * (0.6 + rnd(i + 33)); sparks.setMatrixAt(i, m4.makeScale(q, q, q).setPosition(mid + Math.cos(a) * Math.cos(b) * d, 1.3 + Math.sin(b) * d - 2.6 * since * since, z + Math.sin(a) * Math.cos(b) * d * 0.6 + 0.35)); } sparks.instanceMatrix.needsUpdate = true; }
  const falls = here.name === "snow";
  for (let i = 0; i < 110; i++) { const v = 0.25 + rnd(i + 17) * 0.4, y = (rnd(i + 11) * 5 + (falls ? -t * 1.3 * v + 50 : t * v)) % 5, q = 0.5 + rnd(i + 5) * 0.9; specks.setMatrixAt(i, m4.makeRotationY(t * 2 + i).scale(way.set(q, q, q)).setPosition((rnd(i + 23) - 0.5) * 9 + Math.sin(t + i) * 0.2, y, z - 0.6 - rnd(i + 29) * 6)); }
  specks.instanceMatrix.needsUpdate = true;
  const d = eye.position.distanceTo(way.set(0, 1, z)); eye.getWorldDirection(way); for (const o of props) o.visible = (o.position.x - eye.position.x) * way.x + (o.position.z - eye.position.z) * way.z > d - 3.4;
  disc.position.set(eye.position.x + way.x * 62, here.name === "city" || here.name === "night" ? 22 : here.name === "meadow" ? 20 : 13.5, eye.position.z + way.z * 62); disc.lookAt(eye.position); // it stands behind whoever is looked at
  here.clouds.forEach((c, i) => (c.position.y = 15 + rnd(i) * 11 + Math.sin(t * 0.4 + i) * 0.4));
  back.render(world, eye); front.render(stage, eye);
}
let now = 0;
window.addEventListener("hf-seek", (e) => { now = (e as CustomEvent<{ time: number }>).detail.time; draw(now); });
const hf = ((window as unknown as { __hf?: { buildReady?: Record<string, Promise<unknown>> } }).__hf ??= {});
(hf.buildReady ??= {}).scene3d = (async () => {
  back = gl("back", false); front = gl("front", true); back.shadowMap.enabled = false; // only the people throw a shadow: that of a tree lies outside the picture, and costs a third of the time
  const all = await Promise.all(plan.people.map(load)); unit = 1.75 / Math.max(...all.map((p) => p.tall)); people = all;
  for (const s of plan.shots) rooms.set(s, room(s));
  draw(now);
})();

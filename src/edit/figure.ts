// A 3D figure with moves, or a thing without them (a GLB, as Comet Kit makes them), becomes an ordinary clip: drawn in the film's shape, move after
// move, while the camera goes slowly from side to side. After that the editor knows no difference. Same file, same clip.
import { BufferTarget, CanvasSource, Mp4OutputFormat, Output, Quality } from "mediabunny";
import { AnimationMixer, CanvasTexture, CircleGeometry, DirectionalLight, Group, HemisphereLight, Mesh, MeshBasicMaterial, PerspectiveCamera, SRGBColorSpace, Scene, TextureLoader, Vector3, WebGLRenderer, type Material, type Object3D, type Texture } from "three";
import { GLTFLoader, type GLTFParser } from "three/examples/jsm/loaders/GLTFLoader.js";
import { SIZES, type Shape } from "./frame.ts";
import { isThing, moveOf, pick, poseAt, spotAt, timeline, TURN, type Told } from "./moves.ts";

export type How = { shape?: Shape; moves?: string[]; small?: boolean }; // small: only to be looked at, in half the size and half the pictures
export type Figure = { file: File; told: Told[]; missing: string[]; all: string[] };
// Its pictures are opened as pictures of the page: the loader's usual way asks for them as if they were an address, and a page that may ask none can't.
const loader = () => new GLTFLoader().register((p: GLTFParser) => { p.textureLoader = new TextureLoader(p.options.manager); return { name: "pictures" }; });
const BITS = 12_000_000;
const BACKS = [["#f8cf73", "#e9805a"], ["#8fd3c8", "#3f8f9b"], ["#c3b5f2", "#7d6bc9"], ["#f6b3b8", "#d9688a"], ["#a9d3f5", "#5b8fd0"]]; // two heroes in a row don't stand in front of the same colour

const painted = (w: number, h: number, paint: (pen: CanvasRenderingContext2D) => void) => { const c = Object.assign(document.createElement("canvas"), { width: w, height: h }); paint(c.getContext("2d")!); return Object.assign(new CanvasTexture(c), { colorSpace: SRGBColorSpace }); };
const fade = (pen: CanvasRenderingContext2D, g: CanvasGradient, [a, b]: string[], w: number, h: number) => { g.addColorStop(0, a); g.addColorStop(1, b); pen.fillStyle = g; pen.fillRect(0, 0, w, h); };

/** Throws in plain words. nth: the clip's number, it chooses the colour behind. */
export async function drawn(f: File, nth: number, how: How, onPart: (part: number) => void, signal?: AbortSignal): Promise<Figure> {
  const gltf = await loader().parseAsync(await f.arrayBuffer(), "").catch(() => { throw new Error("This 3D file can't be read."); });
  const own = gltf.animations.map((a) => moveOf(a.name, a.duration)), thing = isThing(own), have = thing ? [TURN] : own, all = have.map((m) => m.name), { names, missing } = pick(have, thing ? [] : how.moves);
  if (!names.length) throw new Error(`This figure has none of the moves asked for (${missing.join(", ")}). It has: ${all.join(", ")}.`);
  const { parts, told, seconds } = timeline(have, names), [w, h] = SIZES[how.shape ?? "upright"].map((x) => (how.small ? x / 2 : x)), scene = new Scene(), turn = new Group(), figure = gltf.scene, fps = how.small ? 15 : 30, mixer = new AnimationMixer(figure), does = (thing ? [] : gltf.animations).map((a) => mixer.clipAction(a));
  const pose = (t: number) => { const now = poseAt(have, parts, t); does.forEach((d, i) => { const p = now.find((x) => x.move === i); if (!p) { d.stop(); return; } d.play(); d.time = p.time; d.setEffectiveWeight(p.share); }); mixer.update(0); figure.updateMatrixWorld(true); };
  let renderer: WebGLRenderer;
  try { renderer = new WebGLRenderer({ antialias: !how.small, preserveDrawingBuffer: true }); } catch { throw new Error("This phone or browser can't draw 3D."); }
  const out = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
  try {
    turn.add(figure); scene.add(turn);
    const eye = new PerspectiveCamera(24, w / h), half = Math.tan((eye.fov * Math.PI) / 360), turned = (t: number) => { pose(t); turn.rotation.y = thing ? 0.5 + (t / TURN.seconds) * Math.PI * 2 : 0.15 + 0.5 * Math.sin(t * 0.7 + nth); turn.updateMatrixWorld(true); };
    // Where the eye must stand for each move, so that the figure is large and no sword is cut off.
    const v = new Vector3(), spots = told.map(({ from, to }) => {
      const seen: [number, number, number][] = [];
      let low = Infinity, high = -Infinity;
      for (let t = from; t < to; t += 0.1) { turned(t); figure.traverse((o) => { const m = o as Mesh, n = m.isMesh ? m.geometry.attributes.position.count : 0; for (let i = 0; i < n; i += Math.max(1, Math.floor(n / 400))) { m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld); low = Math.min(low, v.y); high = Math.max(high, v.y); seen.push([Math.abs(v.x), v.y, v.z]); } }); }
      const middle = (low + high) / 2;
      return { from, to, low, high, middle, far: seen.reduce((far, [x, y, z]) => Math.max(far, z + x / (half * eye.aspect * 0.9), z + Math.abs(y - middle) / (half * 0.78)), 0) };
    });
    const low = Math.min(...spots.map((x) => x.low)), tall = Math.max(...spots.map((x) => x.high)) - low;
    if (!(tall > 0)) throw new Error("There is nothing to see in this 3D file.");
    const floor = new Mesh(new CircleGeometry(1, 48), new MeshBasicMaterial({ transparent: true, depthWrite: false, map: painted(128, 128, (pen) => fade(pen, pen.createRadialGradient(64, 64, 6, 64, 64, 64), ["rgba(20,10,30,.5)", "rgba(20,10,30,0)"], 128, 128)) }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = low - tall * 0.002; floor.scale.setScalar(tall * 0.5);
    const sun = new DirectionalLight(0xfff4e4, 2.4), back = new DirectionalLight(0xbfd4ff, 1);
    sun.position.set(-2, 3.5, 3); back.position.set(2, 2, -3);
    scene.add(floor, sun, back, new HemisphereLight(0xf2f5ff, 0x9a8f86, 1.7));
    scene.background = painted(16, 512, (pen) => fade(pen, pen.createLinearGradient(0, 0, 0, 512), BACKS[nth % BACKS.length], 16, 512));
    const aim = (t: number) => { const { far, middle } = spotAt(spots, t); eye.near = far / 50; eye.far = far * 5; eye.position.set(0, middle + far * (thing ? 0.2 : 0.08), far); eye.lookAt(0, middle, 0); eye.updateProjectionMatrix(); };
    renderer.setPixelRatio(1); renderer.setSize(w, h, false);
    const film = new CanvasSource(renderer.domElement, { codec: "avc", quality: new Quality({ bitrate: BITS * ((w * h) / (1080 * 1920)) }), keyFrameInterval: 1 });
    out.addVideoTrack(film, { frameRate: fps });
    await out.start();
    for (let n = 0, all = Math.round(seconds * fps); n < all; n++) { signal?.throwIfAborted(); const t = n / fps; turned(t); aim(t); renderer.render(scene, eye); await film.add(t, 1 / fps); if (n % 15 === 0) onPart(n / all); }
    film.close(); await out.finalize();
    return { file: new File([out.target.buffer!], f.name.replace(/\.glb$/i, ".mp4"), { type: "video/mp4" }), told, missing, all };
  } catch (e) { if (out.state !== "finalized") await out.cancel().catch(() => {}); throw e; } finally {
    scene.traverse((o: Object3D) => { const m = o as Mesh; m.geometry?.dispose(); for (const one of [m.material ?? []].flat() as Material[]) { for (const x of Object.values(one)) if ((x as Texture | null)?.isTexture) (x as Texture).dispose(); one.dispose(); } });
    renderer.dispose(); renderer.forceContextLoss(); // one figure at a time: a browser has room for few of these
  }
}

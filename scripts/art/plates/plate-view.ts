import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { animalLook, closeUpUniforms } from '@/components/home/three/animal-shading';
import { animalMaterial, paintedSkin, standardizeVertexColors } from '@/components/home/three/marine-colors';
import type { MarineModel } from '@/lib/swimming';

/**
 * A field-guide plate of an animal, made in a browser from its own model (scripts/art/build-plates.mjs drives it): the animal in soft daylight on nothing,
 * then the printer's hand: a thin sepia line round it and wherever one part lies over another, the colours warmed a little, a fine grain. Hands back the
 * picture (WebP, clear behind) and its outline as a path, for the pencil drawing of an animal still to find.
 */
export type Pose = {
  /** Which way it is seen from: a little above its side, from above with its head to the left, or from above with its head up. */
  view: 'side' | 'over' | 'crown' | 'three';
  /** Turned further about the way it is looked at (degrees). */ tilt?: number;
  /** Raised (degrees): how far above its side it is seen from. */ rise?: number; turn?: number;
  /** A long body in the middle of a stroke: how far each joint down its back turns (degrees, at most), where along the wave the first is and how far on each next one is (radians). */
  wave?: [number, number, number];
};
const BOX = { width: 200, height: 128 }, MARGIN = .035;

const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setClearColor(0, 0);
renderer.setPixelRatio(1);

async function plate(name: string, pose: Pose, width: number, quality: number) {
  const height = Math.round(width * BOX.height / BOX.width), over = 2, W = width * over, H = height * over;
  renderer.setSize(W, H, false);
  const gltf = await new GLTFLoader().loadAsync(`/models/${name}.glb`);
  standardizeVertexColors(gltf.scene);
  const meshes: T.Mesh[] = [];
  gltf.scene.traverse((o) => { if ((o as T.Mesh).isMesh) meshes.push(o as T.Mesh); });
  const dress = async (o: T.Mesh) => {
    const plain = o.material as T.MeshStandardMaterial, info = plain.userData.skin;
    const skin = info ? paintedSkin(new Uint8Array(await gltf.parser.getDependency('bufferView', info.bufferView)), info) : undefined;
    o.material = animalMaterial(plain, animalLook(name as MarineModel), skin);
    o.frustumCulled = false;
  };
  for (const o of meshes) await dress(o);
  if (pose.wave) {
    const [most, start, step] = pose.wave; let at = 0;
    gltf.scene.traverse((o) => { if (/^(Body|Spine)\d/.test(o.name)) o.rotation.y += T.MathUtils.degToRad(most) * Math.sin(start + step * at++); });
    gltf.scene.updateMatrixWorld(true);
  }
  const scene = new T.Scene();
  scene.add(gltf.scene, new T.HemisphereLight('#FFFDF4', '#B9AFA0', 1.75));
  const sun = new T.DirectionalLight('#FFF6E6', 1.75);
  scene.add(sun, sun.target);
  const mid = new T.Box3().setFromObject(gltf.scene).getCenter(new T.Vector3()), camera = new T.OrthographicCamera(-1, 1, 1, -1, .01, 60);
  const { view, tilt = 0, rise = 7, turn = 0 } = pose, up = T.MathUtils.degToRad(view === 'three' ? pose.rise ?? 32 : rise), round = T.MathUtils.degToRad(turn);
  const from = view === 'over' || view === 'crown' ? new T.Vector3(.0001, 1, 0) : new T.Vector3(Math.cos(up) * Math.cos(round), Math.sin(up), Math.cos(up) * Math.sin(round));
  camera.position.copy(mid).addScaledVector(from, 20);
  camera.up.set(...(view === 'over' ? [-1, 0, 0] : view === 'crown' ? [0, 0, 1] : [0, 1, 0]) as [number, number, number]);
  camera.lookAt(mid);
  camera.rotateZ(T.MathUtils.degToRad(tilt));
  camera.updateMatrixWorld();
  // Light from the upper left of the page, whichever way the animal is seen.
  sun.position.copy(mid).add(new T.Vector3(-.55, .75, .75).transformDirection(camera.matrixWorld));
  sun.target.position.copy(mid);
  closeUpUniforms().uStageKey.value.set(-.5, .6, .62).normalize();
  const gl = renderer.getContext(), read = () => { const p = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, p); return p; };
  const frame = (cx: number, cy: number, half: number) => { camera.left = cx - half; camera.right = cx + half; camera.top = cy + half * H / W; camera.bottom = cy - half * H / W; camera.updateProjectionMatrix(); };
  // Drawn once small enough to be sure of it, measured, and drawn again to fill the plate.
  const reach = new T.Box3().setFromObject(gltf.scene).getSize(new T.Vector3()).length();
  frame(0, 0, reach);
  renderer.render(scene, camera);
  const first = read(); let x0 = W, x1 = 0, y0 = H, y1 = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (first[(y * W + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const unit = 2 * reach / W, cx = ((x0 + x1 + 1) / 2 - W / 2) * unit, cy = ((y0 + y1 + 1) / 2 - H / 2) * unit;
  const half = Math.max((x1 - x0 + 1) * unit / 2, (y1 - y0 + 1) * unit / 2 * W / H) / (1 - 2 * MARGIN);
  frame(cx, cy, half);
  renderer.render(scene, camera);
  const ink = document.createElement('canvas'); ink.width = width; ink.height = height;
  const pen = ink.getContext('2d', { willReadFrequently: true })!;
  pen.imageSmoothingQuality = 'high';
  pen.drawImage(renderer.domElement, 0, 0, width, height);
  // Where one part lies over another: steps in depth.
  const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }), kept = meshes.map((o) => o.material);
  camera.near = 20 - reach; camera.far = 20 + reach; camera.updateProjectionMatrix();
  meshes.forEach((o, i) => { const cut = kept[i] as T.MeshLambertMaterial; const m = depth.clone(); m.alphaTest = cut.alphaTest; m.map = cut.map; o.material = m; });
  renderer.render(scene, camera);
  const packed = read(), far = new Float32Array(W * H);
  for (let i = 0; i < far.length; i++) { const k = i * 4; far[i] = packed[k + 3] || packed[k] ? packed[k] / 255 + packed[k + 1] / 65025 : 0; }
  const step = .012 * half / reach, line = new Float32Array(width * height);
  for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
    const i = y * W + x, d = far[i];
    // (a step, not a slope: farther from both neighbours' straight line than the surface could be)
    const bend = Math.max(Math.abs(far[i - 2] + far[i + 2] - 2 * d), Math.abs(far[i - 2 * W] + far[i + 2 * W] - 2 * d));
    if (bend > step) line[(height - 1 - (y / over | 0)) * width + (x / over | 0)] += .25;
  }
  const image = pen.getImageData(0, 0, width, height), px = image.data, alpha = new Float32Array(width * height);
  for (let i = 0; i < alpha.length; i++) alpha[i] = px[i * 4 + 3] / 255;
  const hash = (x: number, y: number) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
  const grain = (x: number, y: number, s: number) => { const u = x / s, v = y / s, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; };
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = y * width + x, k = i * 4, a = alpha[i];
    if (!a) continue;
    let least = 1;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { const u = x + dx, v = y + dy; least = Math.min(least, u < 0 || v < 0 || u >= width || v >= height ? 0 : alpha[v * width + u]); }
    const edge = Math.max(0, a - least), sepia = Math.min(.8, .72 * edge + .5 * Math.min(1, line[i]) * (1 - edge));
    const tooth = 1 + .05 * (grain(x, y, 1.7) - .5) + .05 * (grain(x + 40, y, 6) - .5), warm = [255, 247, 232], brown = [58, 40, 28];
    const grey = .3 * px[k] + .59 * px[k + 1] + .11 * px[k + 2];
    for (let c = 0; c < 3; c++) {
      let v = px[k + c]; v = grey + (v - grey) * .96; v = (12 + v * .95) * warm[c] / 250 * tooth;
      px[k + c] = Math.max(0, Math.min(255, v * (1 - sepia) + brown[c] * sepia));
    }
  }
  pen.putImageData(image, 0, 0);
  const blob = await new Promise<Blob>((done) => ink.toBlob((b) => done(b!), 'image/webp', quality));
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let text = ''; for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return { webp: btoa(text), outline: outlineOf(alpha, width, height, CLEAR[name] ?? .5) };
}

/** Animals clear enough that half there would leave part of them out of their own outline (the jellyfish's bell), and how much there is enough. */
const CLEAR: Record<string, number> = { 'golden-jellyfish': .2 };

/** The animal's outline: round everything at least `there`, in a box 1000 by 640, as whole steps from point to point (small numbers, a short path). */
function outlineOf(alpha: Float32Array, width: number, height: number, there: number) {
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= width || y >= height ? 0 : alpha[y * width + x]) >= there, seen = new Set<string>(), loops: [number, number][][] = [];
  // (the border between a cell that is in and one that is out, followed with the inside on the right)
  const turns = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (!at(x, y) || at(x, y - 1) || seen.has(`${x},${y},0`)) continue;
    const loop: [number, number][] = []; let cx = x, cy = y, way = 0;
    do {
      if (way === 0) seen.add(`${cx},${cy},0`);
      loop.push([cx, cy]);
      cx += turns[way][0]; cy += turns[way][1];
      const right = [[0, 0], [-1, 0], [-1, -1], [0, -1]][way], left = [[0, -1], [0, 0], [-1, 0], [-1, -1]][way];
      if (at(cx + left[0], cy + left[1])) way = (way + 3) % 4; else if (!at(cx + right[0], cy + right[1])) way = (way + 1) % 4;
    } while (cx !== x || cy !== y || way !== 0);
    loops.push(loop);
  }
  const area = (p: [number, number][]) => Math.abs(p.reduce((sum, [ax, ay], i) => { const [bx, by] = p[(i + 1) % p.length]; return sum + ax * by - bx * ay; }, 0)) / 2;
  const scale = 1000 / width, SOFT = Math.round(width / 180), simple = (p: [number, number][]) => {
    // Smoothed over the pixels' steps, then only the points it needs.
    const n = p.length, soft = p.map((_, i): [number, number] => { let sx = 0, sy = 0; for (let k = -SOFT; k <= SOFT; k++) { const q = p[(i + k + 2 * n) % n]; sx += q[0]; sy += q[1]; } return [sx / (2 * SOFT + 1) * scale, sy / (2 * SOFT + 1) * scale]; });
    const keep = new Uint8Array(n), stack: [number, number][] = [[0, n >> 1], [n >> 1, n]]; keep[0] = keep[n >> 1] = 1;
    while (stack.length) {
      const [a, b] = stack.pop()!, [ax, ay] = soft[a], [bx, by] = soft[b % n], len = Math.hypot(bx - ax, by - ay) || 1; let worst = 0, where = -1;
      for (let i = a + 1; i < b; i++) { const d = Math.abs((soft[i][0] - ax) * (by - ay) - (soft[i][1] - ay) * (bx - ax)) / len; if (d > worst) { worst = d; where = i; } }
      if (worst > 1.5) { keep[where] = 1; stack.push([a, where], [where, b]); }
    }
    return soft.filter((_, i) => keep[i]);
  };
  return loops.filter((l) => area(l) * scale * scale > 90).map((l) => {
    let px = 0, py = 0;
    return simple(l).map(([x, y], i) => { const rx = Math.round(x), ry = Math.round(y), step = i ? `${rx - px} ${ry - py}` : `M${rx} ${ry}l`; px = rx; py = ry; return step; }).join(' ').replace(/l /, 'l').replace(/ -/g, '-') + 'z';
  }).join('');
}

(window as unknown as { plate: typeof plate }).plate = plate;
document.title = 'ready';

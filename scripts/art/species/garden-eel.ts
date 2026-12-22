/**
 * Spotted garden eels (Heteroconger hassi): a small colony of seven, each standing out of its own burrow in the sand like a walking stick, bowed back and hooked forward at
 * the top to face the current and pick at what it brings. Each is pencil thin and round, white, peppered all over with small dark brown dots, with two or
 * three big black blotches: one behind the head, the next half way down. The head is no wider than the body: a short, blunt face, a mouth that
 * turns down from an upturned chin, and a great golden eye. Drawn from photographs.
 *
 * Model space: the sand at y = -.21, the tallest eel's head at y = +.21, all of them facing +z. They stay where they are: each leans and bows on two joints of
 * its own (the rig's arms), at the sand and half way up.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type JellyRig } from '../../../src/lib/marine-rigs';
import { blendSkins, clamp, curve, hex, MeshBuilder, mix, path, smoothstep, TAU, type RGB, type RGBA, type Skin } from './kit';
import { lay, lumps, mottle, scattered } from './draw';
import { domeEye } from './patch';
import type { BoneSpec } from './export';
import type { Cell } from './sheet';

const WHITE = hex('#fbf4ea'), PEARL = hex('#e9ddd0'), DOT = hex('#33200f'), BLOTCH = hex('#120a08'), LIP = hex('#d9c3cb'), GOLD = hex('#ffc61a'), AMBER = hex('#d07a08'), INK = hex('#060507');
const SAND = hex('#d6c497'), PALE = hex('#e8d9b2'), GRAIN = hex('#a08a60'), SHADE = hex('#7c6846');
const RIG = SWIM_RIGS['garden-eel'] as JellyRig;
const FOOT = -.21, THICK = .0172;

/** Each eel: where it stands (x, z), how tall, which way it looks (radians from +z), and its bearing: bowed right back, or upright with a hook. */
const COLONY: readonly (readonly [x: number, z: number, tall: number, look: number, bowed: number])[] = [
  [.03, .02, .415, .08, 1], [-.17, .13, .33, -.22, .75], [.19, .11, .375, .24, .4], [-.11, -.17, .39, -.06, .55], [.14, -.2, .29, .3, 1], [.02, .24, .235, -.12, .25], [-.27, -.07, .15, .2, .1],
];
/** The two bearings, as [forward, up] in shares of the eel's height, from the sand to the snout. */
const BOWED = [[0, 0], [-.055, .16], [-.13, .38], [-.175, .6], [-.155, .78], [-.075, .925], [.06, 1]] as const, HOOKED = [[0, 0], [-.012, .18], [-.03, .4], [-.035, .62], [-.005, .81], [.075, .945], [.215, .985]] as const;

/** How thick it is, back from the snout (shares of its full half thickness), and its colouring there. */
const girth = curve([[0, .12], [.0012, .34], [.0035, .56], [.008, .78], [.0145, .9], [.024, .92], [.045, .99], [.07, 1], [1, 1]]);
const LONG = .47;
function skin(s: number, v: number): RGB {
  // (`v` round it, 0 the back to 1 the belly; `h` how high on the side view)
  const q = v * .054, h = Math.cos(v * Math.PI) * girth(s), jag = .16 * lumps(s * 420, q * 420, 3) + .16 * lumps(s * 900, q * 900, 5);
  let c = mix(WHITE, PEARL, .5 * smoothstep(.35, 0, v) + .25 * smoothstep(-.2, .5, mottle(s * 60, q * 60, 4)));
  // The dots, close and even, finest on the face.
  const size = .0044 + .0024 * smoothstep(.02, .08, s), { near, own } = scattered(s / size, q / (size * .92), 7, .62), r = (.3 + .1 * own) * (1 - .35 * smoothstep(.75, 1, v));
  c = mix(c, DOT, smoothstep(.09, -.05, near - r + .35 * jag) * smoothstep(.004, .013, s));
  // The blotches.
  for (const [at, long, high, mid] of [[.098, .0125, .0125, .5], [.245, .015, .0115, .52], [.385, .016, .011, .5]] as const) {
    const d = Math.hypot((s - at) / long, (q - mid * .054) / high) + 1.3 * jag;
    c = mix(c, WHITE, .8 * smoothstep(1.5, 1.25, d)); c = mix(c, BLOTCH, smoothstep(1.06, .94, d));
  }
  // The face: pale, mauve lips either side of a mouth that runs back and down from the tip.
  const mouth = -.1 - 26 * s - 900 * s * s, off = h - mouth, ahead = smoothstep(.0135, .0115, s);
  c = mix(c, LIP, .85 * ahead * smoothstep(.55, .25, Math.abs(off)));
  return lay(c, BLOTCH, .075 - Math.abs(off), .05, .9 * ahead);
}

export function buildGardenEel() {
  const mesh = new MeshBuilder(), white: RGB = [1, 1, 1], sides = 10;
  const edge = (phi: number) => .44 * (.9 + .06 * Math.sin(phi * 2 + .7) + .05 * Math.sin(phi * 3 + 2) + .03 * Math.sin(phi * 7));
  /** The sand's height: a low swell, a lip round each burrow. */
  const ground = (x: number, z: number) => {
    const rho = Math.hypot(x, z) / edge(Math.atan2(x, z)); let y = FOOT + .016 * (1 - rho * rho) + .003 * lumps(x * 14, z * 14, 3);
    for (const [ex, ez] of COLONY) { const d = Math.hypot(x - ex, z - ez); y += .008 * Math.exp(-(((d - .034) / .014) ** 2)); }
    return y;
  };
  const bones: BoneSpec[] = [{ name: 'Root', parent: null, position: new Vector3(0, FOOT, 0) }, { name: 'Bell', parent: 'Root', position: new Vector3(0, FOOT, 0) }, { name: 'Rim', parent: 'Root', position: new Vector3(0, FOOT, 0) }];
  const cell = mesh.sheet.cell(0, 0, (u, v) => skin(u * LONG, v), [500, 58]);
  let eye: Cell | undefined;
  COLONY.forEach(([x, z, tall, look, bowed], i) => {
    const forward = new Vector3(Math.sin(look), 0, Math.cos(look)), side = new Vector3(Math.cos(look), 0, -Math.sin(look)), foot = new Vector3(x, ground(x, z) - .004, z);
    const line = path(BOWED.map(([f, y], k) => { const ff = f * bowed + HOOKED[k][0] * (1 - bowed), yy = y * bowed + HOOKED[k][1] * (1 - bowed), p = foot.clone().addScaledVector(forward, ff * tall); p.y += yy * tall; return [p.x, p.y, p.z] as const; }));
    let long = 0; for (let k = 1; k <= 40; k++) long += line(k / 40).distanceTo(line((k - 1) / 40));
    const A = `Arm${i + 1}A`, B = `Arm${i + 1}B`, joint = .52;
    bones.push({ name: A, parent: 'Root', position: foot }, { name: B, parent: A, position: line(joint) });
    const weights = (t: number): Skin => blendSkins({ [A]: 1 }, { [B]: 1 }, smoothstep(joint - .2, joint + .2, t));
    // Rings from the snout down into the sand, close at the face.
    const face = [0, .0012, .0035, .008, .0145, .024, .04, .06], count = Math.round((long - .06) / .026), stations = [...face, ...Array.from({ length: count }, (_, k) => .06 + (long - .06) * (k + 1) / count)];
    const frame = (s: number) => {
      const t = 1 - s / long, ahead = line(Math.min(1, t + .012)).sub(line(Math.max(0, t - .012))).normalize();
      return { t, c: line(t), up: side.clone().cross(ahead).negate().normalize(), ahead };
    };
    const point = (s: number, a: number) => { const { c, up } = frame(s), r = THICK * girth(s); return c.addScaledVector(up, Math.cos(a) * r).addScaledVector(side, Math.sin(a) * r * (.8 + .12 * smoothstep(0, .05, s))); };
    if (frame(long * .5).up.dot(forward) > 0) throw new Error('garden-eel: its back faces forward');
    mesh.begin();
    const rows = stations.map((s) => Array.from({ length: sides }, (_, k) => mesh.vertex(point(s, TAU * k / sides), white, weights(1 - s / long), undefined, [cell, s / LONG, 1 - Math.abs(1 - 2 * k / sides)])));
    for (let j = 0; j < rows.length - 1; j++) for (let k = 0; k < sides; k++) mesh.quad(rows[j][k], rows[j][(k + 1) % sides], rows[j + 1][(k + 1) % sides], rows[j + 1][k]);
    const tip = mesh.vertex(line(1).addScaledVector(frame(0).ahead, .0007), white, weights(1), undefined, [cell, 0, .5]), end = mesh.vertex(line(0), white, weights(0), undefined, [cell, long / LONG, .5]);
    for (let k = 0; k < sides; k++) { mesh.tri(tip, rows[0][(k + 1) % sides], rows[0][k]); mesh.tri(end, rows[rows.length - 1][k], rows[rows.length - 1][(k + 1) % sides]); }
    mesh.end();
    for (const hand of [1, -1]) {
      const { up, ahead } = frame(.0205), a = hand * 1.22, center = point(.0205, a), out = side.clone().multiplyScalar(hand).addScaledVector(up, .16).addScaledVector(ahead, .12).normalize();
      eye = domeEye(mesh, {
        center: center.addScaledVector(out, -.0012), out, radius: .0089, height: .5, skin: weights(1), cell: eye, texels: 44, round: 10,
        paint: (px, py, r) => {
          let c = lay(DOT, mix(GOLD, AMBER, smoothstep(-.1, .5, lumps(px * 3, py * 3, 2)) * .6), .93 - r, .05); c = lay(c, AMBER, .06 - Math.abs(r - .66), .05, .6);
          c = lay(c, INK, .62 - Math.hypot(px * .94, py), .05); return lay(c, [1, 1, 1], .17 - Math.hypot(px - .24, py - .3), .05);
        },
      });
    }
  });
  // (the rig's eighth arm has no eel)
  bones.push({ name: 'Arm8A', parent: 'Root', position: new Vector3(0, FOOT, 0) }, { name: 'Arm8B', parent: 'Arm8A', position: new Vector3(0, FOOT, 0) });
  void RIG;

  // The sand they stand in, fading out to nothing at its edge, drawn last so that it fades over what is behind it.
  const sand = mesh.sheet.cell(0, 0, (u, v) => {
    const x = (u - .5) * 1.06, z = (v - .5) * 1.06, rho = Math.hypot(x, z) / edge(Math.atan2(x, z));
    let c = mix(SAND, PALE, .5 + .5 * mottle(x * 9, z * 9, 2)); c = mix(c, GRAIN, .28 * smoothstep(.1, .8, Math.sin(z * 46 + 2.4 * lumps(x * 5, z * 5, 6))));
    const grain = scattered(x / .013, z / .013, 4, 1); c = lay(c, grain.own > .55 ? PALE : GRAIN, .26 - grain.near, .1, .55 * (grain.own > .3 ? 1 : 0));
    // (heaped and solid round each burrow, thin between them, so that the bottom it stands on shows through)
    let heap = 0;
    for (const [ex, ez] of COLONY) { const d = Math.hypot(x - ex, z - ez); heap = Math.max(heap, smoothstep(.105, .04, d + .02 * lumps(x * 30, z * 30, 12))); c = mix(c, SHADE, .75 * smoothstep(.03, .016, d)); c = mix(c, PALE, .5 * smoothstep(.012, .004, Math.abs(d - .037))); }
    return [...c, (.36 + .6 * heap) * smoothstep(1, .55, rho + .06 * lumps(x * 26, z * 26, 9))] as RGBA;
  }, [150, 150]);
  mesh.begin();
  const spokes = 28, tiers = [0, .22, .42, .6, .78, 1], spot = (x: number, z: number) => mesh.vertex(new Vector3(x, ground(x, z), z), white, { Bell: 1 }, undefined, [sand, clamp(x / 1.06 + .5), clamp(z / 1.06 + .5)]);
  const middle = spot(0, 0), rings = tiers.slice(1).map((t) => Array.from({ length: spokes }, (_, k) => { const phi = TAU * k / spokes, r = edge(phi) * t; return spot(Math.sin(phi) * r, Math.cos(phi) * r); }));
  for (let k = 0; k < spokes; k++) { const n = (k + 1) % spokes; mesh.tri(middle, rings[0][k], rings[0][n]); for (let j = 0; j < rings.length - 1; j++) mesh.quad(rings[j][k], rings[j + 1][k], rings[j + 1][n], rings[j][n]); }
  mesh.end({ closed: false, outward: () => new Vector3(0, 1, 0) });
  return { mesh, bones };
}

/**
 * Giant moray (Gymnothorax javanicus): the largest of the reef's eels. A short, blunt snout under a high, swollen crown, small eyes set well
 * forward, a long gape running back past them and heavy jowls; a thick, muscular body behind, flattened from side to side toward the tail, with
 * one continuous fold of fin along the back from above the gill and beneath from half way. The head golden brown, finely freckled; the body a pale,
 * pinkish grey crowded with dark leopard rosettes, large along the back and small below; a black blotch round the gill.
 * The lower jaw has its own bone, so the mouth opens and closes as it breathes. Traced from photographs of its head and flank.
 *
 * Model space: snout at z = +.5, tail tip at z = -.5 (one body length).
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type MorayRig } from '../../../src/lib/marine-rigs';
import { blendSkins, chainSkin, clamp, curve, hex, MeshBuilder, mix, smoothstep, TAU, type RGB, type Skin } from './kit';
import { disc, lay, lumps, mottle, scattered } from './draw';
import { blunt } from './fish';
import type { BoneSpec } from './export';

const GROUND = hex('#c9b1a6'), PALE = hex('#dccbbd'), ROSETTE = hex('#2a1d20'), HEAD = hex('#8f6b3b'), SNOUT = hex('#6b4a34'), FRECKLE = hex('#33210f'), GILL = hex('#120c0e');
const MOUTH = hex('#5b2a33'), TOOTH = hex('#f2ead8'), IRIS = hex('#c9c2b0'), PUPIL = hex('#07080c');

const RIG = SWIM_RIGS['giant-moray'] as MorayRig;
const zAt = (x: number) => .5 - x;

// The outline, x back from the snout: the back, the belly, half its thickness.
const back = blunt([[0, .001], [.006, .013], [.018, .02], [.034, .0245], [.05, .034], [.068, .048], [.09, .0595], [.117, .064], [.155, .06], [.21, .0535], [.34, .051], [.48, .047], [.62, .041], [.76, .032], [.88, .02], [.95, .011], [1, .002]]);
const belly = blunt([[0, -.003], [.006, -.014], [.02, -.022], [.045, -.031], [.075, -.043], [.105, -.053], [.135, -.056], [.18, -.053], [.26, -.05], [.4, -.048], [.55, -.043], [.7, -.034], [.84, -.022], [.94, -.01], [1, -.002]]);
const thick = blunt([[0, .003], [.006, .012], [.02, .0195], [.045, .028], [.075, .04], [.105, .0475], [.135, .0475], [.18, .043], [.3, .041], [.48, .036], [.65, .027], [.8, .018], [.92, .009], [1, .002]]);
/** The gape: from the snout back to its corner, dipping behind the snout and turning up a little at the end. */
const CORNER = .078;
const gape = curve([[0, -.003], [.012, -.0065], [.035, -.0095], [.06, -.0115], [CORNER, -.0095]]);
const middle = (x: number) => (back(x) + belly(x)) / 2;
/** A point of the skin: `a` round the body from the back's midline (0) to the belly's (pi), either way. */
function point(x: number, a: number) {
  const m = middle(x), c = Math.cos(a), s = Math.sin(a);
  return new Vector3(thick(x) * Math.sign(s) * Math.abs(s) ** (c > 0 ? 1.12 : .92), c >= 0 ? m + (back(x) - m) * c : m + (m - belly(x)) * c, zAt(x));
}
/** The angle at which the skin is as high as the gape. */
const gapeAngle = (x: number) => { const m = middle(x), y = gape(Math.min(x, CORNER)); return Math.acos(clamp(y >= m ? (y - m) / (back(x) - m) : (y - m) / (m - belly(x)), -.95, .95)); };

/** Rosettes about `size` across: dark blots with ragged, broken edges. */
const rosettes = (x: number, q: number, size: number, seed: number) => {
  const u = x / size + .2 * lumps(x / size * 1.7, q / size * 1.7, seed + 3), v = q / size + .2 * lumps(x / size * 1.7, q / size * 1.7, seed + 4);
  const { near, own } = scattered(u * .95, v, seed, .75), ragged = near + .15 * lumps(u * 2.6, v * 2.6, seed + 1);
  return smoothstep(.46, .38, ragged) * (1 - .6 * smoothstep(.19, .11, ragged) * smoothstep(.4, .55, own));
};
const blotch = disc(.142, -.012, .011, 1.15);
/** The skin's colour at `x` along the body and `q` round it from the back's midline (units over the skin; below 0 on the fin), at height `y`. */
function skin(x: number, q: number, y: number): RGB {
  let c = mix(GROUND, PALE, smoothstep(.07, .13, q) * .8 + .2 * mottle(x * 40, q * 40, 2));
  const large = rosettes(x, q + .5, .021, 11), small = rosettes(x, q + .5, .012, 23), low = smoothstep(.052, .06, q + .01 * lumps(x * 50, q * 50, 6));
  c = mix(c, ROSETTE, .94 * (large * (1 - low) + small * low * (1 - .35 * smoothstep(.1, .15, q))));
  // The head: golden brown, darker at the snout, freckled finely, the freckles growing into the first rosettes behind it.
  const head = smoothstep(.19, .1, x + .03 * mottle(x * 40, q * 40, 8) + .25 * (q - .05));
  let face = mix(mix(HEAD, SNOUT, .8 * smoothstep(.07, .012, x)), GROUND, .25 * smoothstep(.07, .12, q));
  const { near } = scattered(x / .0066, q / .0066, 31, .85);
  face = mix(face, FRECKLE, .8 * smoothstep(.36, .22, near) * smoothstep(.012, .05, x) * (1 - .5 * smoothstep(.06, .11, q)));
  c = mix(c, face, head);
  // The closed lips: a dark line back past the eye, a paler edge along the lower.
  if (x < CORNER + .012) {
    const off = y - gape(x), end = smoothstep(CORNER + .012, CORNER - .004, x);
    c = lay(c, PALE, .003 - Math.abs(off + .0042), .002, .2 * end);
    c = lay(c, GILL, .0019 * end - Math.abs(off), .0014, .95 * end);
  }
  return lay(c, GILL, blotch(x, y), .004, .95);
}

export function buildGiantMoray() {
  const mesh = new MeshBuilder();
  const [neck, ...rest] = RIG.joints;
  const bodies = Array.from({ length: 8 }, (_, i) => `Body${i + 1}`);
  const bones: BoneSpec[] = [
    { name: 'Root', parent: null, position: new Vector3(0, 0, zAt(neck)) },
    { name: 'Head', parent: 'Root', position: new Vector3(0, 0, zAt(neck)) },
    { name: 'Jaw', parent: 'Head', position: new Vector3(0, gape(CORNER), zAt(CORNER)) },
    ...bodies.map((name, i) => ({ name, parent: i ? bodies[i - 1] : 'Root', position: new Vector3(0, 0, zAt(i ? rest[i - 1] : neck)) })),
  ];
  const chain = (x: number): Skin => chainSkin(x, RIG.joints, bodies, 1);
  /** Ahead of the neck on the head; the lower jaw, ahead of its corner, on the jaw. */
  const weight = (x: number, jaw: boolean): Skin => {
    const head = smoothstep(neck + .03, neck - .03, x);
    if (head <= 0) return chain(x);
    const drop = jaw && x < CORNER ? smoothstep(CORNER, CORNER - .025, x) : 0;
    return blendSkins(chain(x), drop > 0 ? blendSkins({ Head: 1 }, { Jaw: 1 }, drop) : { Head: 1 }, head);
  };

  // The skin's picture: the head given two fifths of it.
  const across = (x: number) => (x < .2 ? x * 2 : .4 + (x - .2) * .75), back2 = (u: number) => (u < .4 ? u / 2 : .2 + (u - .4) / .75);
  const girth = (x: number) => (back(x) - belly(x) + 2 * thick(x)) * .78;
  const cell = mesh.sheet.cell(0, 0, (u, v) => { const x = back2(u), p = point(x, v * Math.PI); return skin(x, v * girth(x), p.y); }, [512, 128]);
  const white: RGB = [1, 1, 1];

  // Rings: over the back from one side of the gape to the other, then under the belly. Ahead of the gape's corner the lips are
  // corners of their own, the upper's on the head and the lower's on the jaw, so the mouth opens rather than stretching.
  const OVER = 11, UNDER = 9;
  const xs = [.0012, .005, .011, .019, .028, .038, .048, .058, .068, CORNER, .088, .1, .115, .132, .152, ...Array.from({ length: 27 }, (_, i) => (i ? .2 + .8 * (i - 1) / 25 : .175))];
  mesh.begin();
  const rings = xs.map((x) => {
    const g = gapeAngle(x), open = x < CORNER;
    const add = (a: number, jaw: boolean) => mesh.vertex(point(x, a), white, weight(x, jaw), undefined, [cell, across(x), Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) / Math.PI]);
    const over = Array.from({ length: OVER }, (_, i) => add(-g + 2 * g * i / (OVER - 1), false));
    const start = open ? add(g, true) : over[OVER - 1], end = open ? add(-g, true) : over[0];
    return { over, under: [start, ...Array.from({ length: UNDER }, (_, i) => add(g + (TAU - 2 * g) * (i + 1) / (UNDER + 1), true)), end] };
  });
  for (let j = 0; j < rings.length - 1; j++) {
    const a = rings[j], b = rings[j + 1];
    for (let k = 0; k < OVER - 1; k++) mesh.quad(a.over[k], b.over[k], b.over[k + 1], a.over[k + 1]);
    for (let k = 0; k <= UNDER; k++) mesh.quad(a.under[k], b.under[k], b.under[k + 1], a.under[k + 1]);
  }
  const first = rings[0], last = rings[rings.length - 1];
  const nose = mesh.vertex(new Vector3(0, .001, zAt(-.0012)), white, { Head: 1 }, undefined, [cell, 0, .4]), chin = mesh.vertex(new Vector3(0, -.006, zAt(.0002)), white, { Jaw: 1 }, undefined, [cell, 0, .7]);
  for (let k = 0; k < OVER - 1; k++) mesh.tri(nose, first.over[k], first.over[k + 1]);
  for (let k = 0; k <= UNDER; k++) mesh.tri(chin, first.under[k], first.under[k + 1]);
  const tip = mesh.vertex(new Vector3(0, 0, -.503), white, chain(1), undefined, [cell, 1, .5]), around = [...last.over, ...last.under.slice(1, -1)];
  for (let k = 0; k < around.length; k++) mesh.tri(tip, around[(k + 1) % around.length], around[k]);
  mesh.end();

  // The mouth: a dark lining between the jaws, with needle teeth, longest in front.
  mesh.begin();
  const lining = [CORNER, .066, .054, .042, .03, .018, .007].map((x) => {
    const w = Math.abs(point(x, gapeAngle(x)).x) * .92, y = gape(x), z = zAt(x), low: Skin = x < CORNER - .004 ? { Jaw: 1 } : { Head: 1 };
    const add = (px: number, py: number, weights: Skin) => mesh.vertex(new Vector3(px, py, z), MOUTH, weights);
    return { ul: add(w, y + .0012, { Head: 1 }), ur: add(-w, y + .0012, { Head: 1 }), ll: add(w, y - .0012, low), lr: add(-w, y - .0012, low), roof: add(0, y + .009, { Head: 1 }), floor: add(0, y - .006, low) };
  });
  for (let j = 0; j < lining.length - 1; j++) {
    const a = lining[j], b = lining[j + 1];
    mesh.quad(a.ul, b.ul, b.roof, a.roof); mesh.quad(a.roof, b.roof, b.ur, a.ur);
    mesh.quad(a.ll, a.floor, b.floor, b.ll); mesh.quad(a.floor, a.lr, b.lr, b.floor);
    mesh.quad(a.roof, b.roof, b.floor, a.floor);
  }
  mesh.end({ closed: false, outward: (i) => new Vector3(0, gape(.5 - mesh.point(i).z) - mesh.point(i).y, 0) });
  mesh.begin();
  for (const x of [.008, .017, .027, .038, .05]) for (const side of [1, -1]) for (const [jaw, dir] of [['Head', -1], ['Jaw', 1]] as const) {
    const w = Math.abs(point(x, gapeAngle(x)).x) * .82 * side, y = gape(x) - dir * .001, long = .0045 + .0045 * smoothstep(.04, .01, x), z = zAt(x), weights = { [jaw]: 1 };
    mesh.tri(mesh.vertex(new Vector3(w, y, z - .0022), TOOTH, weights), mesh.vertex(new Vector3(w, y, z + .0022), TOOTH, weights), mesh.vertex(new Vector3(w * .94, y + dir * long, z - .001), TOOTH, weights));
  }
  mesh.end({ closed: false, outward: (i) => new Vector3(Math.sign(mesh.point(i).x), 0, 0) });

  // Small, pale-ringed eyes over the front of the gape, and the two short tubes of its nostrils at the tip of the snout.
  const eye = mesh.sheet.cell(0, 0, (u, v) => {
    const x = u * 2 - 1, y = 1 - v * 2, r = Math.hypot(x, y);
    const c = lay(lay(SNOUT, IRIS, .86 - r, .08), PUPIL, .52 - r, .08);
    return lay(c, [1, 1, 1], .17 - Math.hypot(x - .22, y - .3), .06);
  }, [28, 28]);
  for (const side of [1, -1]) {
    const x = .041, a = side * 1.02, c = point(x, a), n = new Vector3(side, .5, .28).normalize(), forward = new Vector3(0, 0, 1).addScaledVector(n, -n.z).normalize(), up = new Vector3(0, 1, 0).addScaledVector(n, -n.y).normalize(), r = .0072;
    mesh.begin();
    const top = mesh.vertex(c.clone().addScaledVector(n, r * .5), white, { Head: 1 }, n, [eye, .5, .5]);
    const ring = Array.from({ length: 14 }, (_, k) => {
      const t = TAU * k / 14;
      return mesh.vertex(c.clone().addScaledVector(forward, Math.cos(t) * r).addScaledVector(up, Math.sin(t) * r).addScaledVector(n, -r * .25), white, { Head: 1 }, n.clone().addScaledVector(forward, .7 * Math.cos(t)).addScaledVector(up, .7 * Math.sin(t)).normalize(), [eye, .5 + .5 * Math.cos(t), .5 - .5 * Math.sin(t)]);
    });
    for (let k = 0; k < 14; k++) mesh.tri(top, ring[k], ring[(k + 1) % 14]);
    mesh.end({ closed: false, normals: false, outward: () => n });
    mesh.begin();
    const base = point(.0085, side * .75), out = new Vector3(side * .35, .3, 1).normalize(), u = new Vector3(0, 1, 0).cross(out).normalize(), w = out.clone().cross(u);
    const rim = [0, 1].map((k) => Array.from({ length: 5 }, (_, i) => mesh.vertex(base.clone().addScaledVector(out, k * .009 - .002).addScaledVector(u, Math.cos(TAU * i / 5) * .0022).addScaledVector(w, Math.sin(TAU * i / 5) * .0022), k ? HEAD : SNOUT, { Head: 1 })));
    const end = mesh.vertex(base.clone().addScaledVector(out, .0065), FRECKLE, { Head: 1 });
    for (let i = 0; i < 5; i++) { mesh.quad(rim[0][i], rim[0][(i + 1) % 5], rim[1][(i + 1) % 5], rim[1][i]); mesh.tri(rim[1][i], rim[1][(i + 1) % 5], end); }
    mesh.end({ closed: false, outward: (i) => mesh.point(i).sub(base) });
  }

  // The fold of fin: along the back from above the gill round the tail's tip, and beneath from half way.
  for (const over of [true, false]) {
    const from = over ? .098 : .47, height = (x: number) => (over ? .025 : .017) * smoothstep(from, from + (over ? .09 : .12), x) * (1 - .35 * smoothstep(.6, 1, x)) * smoothstep(1.004, .94, x) + .002;
    const lean = (x: number, v: number) => x + .35 * v * height(x), edge = (x: number, v: number) => { const y = over ? back(x) - .004 : belly(x) + .004; return y + (over ? 1 : -1) * v * (height(x) + .004); };
    const fold = mesh.sheet.cell(0, 0, (t, v) => {
      const x = from + (1 - from) * t, c = skin(lean(x, v), over ? -v * height(x) : girth(x) - .02 * v, over ? .06 : -.06);
      return mix(mix(c, ROSETTE, .12), PALE, .6 * smoothstep(.86, .97, v));
    }, [380, 20]);
    mesh.begin();
    const count = 30, rows = Array.from({ length: count + 1 }, (_, i) => {
      const x = from + (1 - from) * i / count;
      return [0, .5, 1].map((v) => mesh.vertex(new Vector3(0, edge(x, v), zAt(Math.min(1.01, lean(x, v)))), white, x < neck + .03 ? weight(x, false) : chain(x), undefined, [fold, i / count, v]));
    });
    for (let i = 0; i < count; i++) for (let k = 0; k < 2; k++) mesh.quad(rows[i][k], rows[i + 1][k], rows[i + 1][k + 1], rows[i][k + 1]);
    mesh.end({ closed: false, outward: () => new Vector3(1, 0, 0) });
  }
  return { mesh, bones };
}

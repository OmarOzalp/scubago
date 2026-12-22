/**
 * Ribbon eel (Rhinomuraena quaesita), a grown male: a body like a ribbon set on edge, long, thin and tall, electric blue and finely wrinkled along its length, with a
 * yellow fin all down its back, edged white. The head is narrow and always agape: a long yellow snout and a longer-looking yellow lower jaw, a round yellow eye with
 * a small black pupil, the two nostrils drawn out into tubes that open like leaves, and three little barbels on the chin. A tiny orange pectoral beside the gill.
 * It carries its head and neck up off the sand as it goes. Traced from a photograph of its side.
 *
 * Model space: the snout's tip at z = +.5, the tail's at z = -.5.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type MorayRig } from '../../../src/lib/marine-rigs';
import { blendSkins, chainSkin, clamp, curve, hex, MeshBuilder, mix, smoothstep, TAU, type RGB, type RGBA, type Skin } from './kit';
import { area, lay, lumps, stroke, traced } from './draw';
import { blunt } from './fish';
import { domeEye, patch } from './patch';
import type { BoneSpec } from './export';
import type { Cell } from './sheet';

const BLUE = hex('#1747ea'), AZURE = hex('#1f8df5'), DEEP = hex('#0a1f8c'), LILAC = hex('#8d7fe6'), YELLOW = hex('#ffd015'), GOLD = hex('#eda40a'), LEMON = hex('#ffe76b'), WHITE = hex('#fbfff4');
const THROAT = hex('#4a2a4e'), MAUVE = hex('#b48fb0'), ORANGE = hex('#f0962a'), INK = hex('#07080f');

const RIG = SWIM_RIGS['ribbon-eel'] as MorayRig;
const at = traced({ snout: [.085, .11], end: 2.863, level: [.5, .16] }), X = (px: number) => at.one([px, 0])[0];
const zAt = (x: number) => .5 - x;
// The outlines with the mouth shut (it is opened below): the back, the lips' line, the belly; then half the body's thickness.
const back = blunt(at([.085, .114], [.088, .1], [.1, .09], [.13, .087], [.17, .088], [.21, .0895], [.25, .091], [.3, .087], [.36, .081], [.43, .077], [.55, .0755], [.75, .0755], [1.1, .078], [1.6, .086], [2.1, .101], [2.5, .122], [2.75, .142], [2.863, .155]));
const lips = curve(at([.085, .119], [.1, .1225], [.15, .1325], [.2, .1405], [.25, .1475], [.29, .155], [.335, .173], [.385, .2]));
const belly = blunt(at([.085, .1235], [.1, .137], [.15, .1595], [.2, .175], [.25, .189], [.3, .203], [.35, .22], [.4, .233], [.46, .24], [.55, .2475], [.66, .256], [.76, .256], [.9, .249], [1.15, .241], [1.6, .233], [2.1, .218], [2.5, .198], [2.75, .178], [2.863, .165]));
const thick = blunt([[0, .004], [.006, .0062], [.02, .0085], [.045, .0118], [.07, .014], [.108, .0165], [.16, .0205], [.215, .021], [.3, .0165], [.45, .0135], [.65, .011], [.82, .0078], [.94, .0045], [1, .0012]]);
const CORNER = X(.385), OPEN = .56;
/** Its head and neck held up off the sand, and a last lift of the tail. */
const rise = (x: number) => .062 * smoothstep(.46, .1, x) + .012 * smoothstep(.7, 1, x);
const middle = (x: number) => (back(x) + belly(x)) / 2;
/** A point of the skin before it is raised: `a` round the body from the back's midline (0) to the belly's (pi), either way. */
function point(x: number, a: number) {
  const m = middle(x), c = Math.cos(a), s = Math.sin(a);
  return new Vector3(thick(x) * Math.sign(s) * Math.abs(s) ** (c > 0 ? .95 : .85), c >= 0 ? m + (back(x) - m) * c : m + (m - belly(x)) * c, zAt(x));
}
const lipAngle = (x: number) => { const m = middle(x), y = lips(Math.min(x, CORNER)); return Math.acos(clamp(y >= m ? (y - m) / (back(x) - m) : (y - m) / (m - belly(x)), -.96, .96)); };
/** How far a place on the lower jaw goes with it. */
const jawed = (x: number) => smoothstep(CORNER + .004, CORNER - .03, x);
const hinge = new Vector3(0, lips(CORNER), zAt(CORNER));
/** Puts a point where the drawn pose has it: the lower jaw (`jaw`) swung open, the head and neck raised. */
function pose(p: Vector3, x: number, jaw = false) {
  if (jaw) p.sub(hinge).applyAxisAngle(new Vector3(1, 0, 0), OPEN * jawed(x)).add(hinge);
  p.y += rise(x);
  return p;
}

const gill = area(at([.752, .2], [.775, .196], [.783, .215], [.772, .235], [.756, .23])), patchAt = stroke(at([.33, .19], [.37, .201], [.41, .203], [.47, .2]), (t) => .011 * (1 - .8 * t));
/** The skin's colour at `x` along the body, at height `y` (mouth shut), `q` round it; `low` on the lower jaw. */
function skin(x: number, q: number, y: number, low: boolean): RGB {
  const up = clamp((y - belly(x)) / Math.max(1e-5, back(x) - belly(x)));
  let c = mix(AZURE, BLUE, smoothstep(.18, .62, up + .1 * lumps(x * 12, q * 12, 3)));
  c = mix(c, LILAC, .5 * smoothstep(.3, .1, x) * smoothstep(-.4, .5, lumps(x * 16, q * 22, 5)));
  // Fine wrinkles running along it, a little wavy, closest on the neck.
  const w = q / .0062 + 1.5 * lumps(x * 15, q * 34, 9), f = Math.abs(w - Math.floor(w) - .5), fine = smoothstep(.09, .16, x) * (1 - .55 * smoothstep(.3, .55, x));
  c = mix(c, DEEP, .85 * fine * smoothstep(.2, .03, f) * smoothstep(-.75, .1, lumps(x * 30, Math.floor(w) * 3.1, 2)));
  // The face: yellow snout and jaws, running into the blue behind the eye through lilac.
  const face = low ? smoothstep(X(.46), X(.36), x + .35 * (.5 - up) * .02) : smoothstep(X(.335), X(.245), x + .5 * (y - .015));
  c = mix(c, MAUVE, .7 * smoothstep(X(.5), X(.36), x) * (low ? 1 : smoothstep(.8, .2, up)));
  c = mix(c, mix(YELLOW, GOLD, low ? .25 + .3 * smoothstep(.5, 0, up) : .35 * smoothstep(.75, .3, up)), face);
  c = lay(c, YELLOW, patchAt(x, y), .009, .85);
  return lay(c, INK, gill(x, y), .004, .75);
}

export function buildRibbonEel() {
  const mesh = new MeshBuilder(), white: RGB = [1, 1, 1];
  const [neck, ...rest] = RIG.joints, bodies = Array.from({ length: 8 }, (_, i) => `Body${i + 1}`);
  const axis = (x: number) => new Vector3(0, middle(x) + rise(x), zAt(x));
  const bones: BoneSpec[] = [
    { name: 'Root', parent: null, position: axis(neck) }, { name: 'Head', parent: 'Root', position: axis(neck) }, { name: 'Jaw', parent: 'Head', position: pose(hinge.clone(), CORNER) },
    ...bodies.map((name, i) => ({ name, parent: i ? bodies[i - 1] : 'Root', position: axis(i ? rest[i - 1] : neck) })),
  ];
  const chain = (x: number): Skin => chainSkin(x, RIG.joints, bodies, 1);
  const weight = (x: number, jaw: boolean): Skin => {
    const head = smoothstep(neck + .035, neck - .02, x);
    if (head <= 0) return chain(x);
    const drop = jaw ? jawed(x) : 0;
    return blendSkins(chain(x), drop > 0 ? blendSkins({ Head: 1 }, { Jaw: 1 }, drop) : { Head: 1 }, head);
  };

  // The skin's picture: the head and neck given half of it; the upper head and the lower jaw side by side round it.
  const across = (x: number) => (x < .25 ? x * 2 : .5 + (x - .25) / 1.5), along = (u: number) => (u < .5 ? u / 2 : .25 + (u - .5) * 1.5);
  const girth = (x: number) => 2.05 * (back(x) - middle(x) + thick(x) * .6);
  const cell = mesh.sheet.cell(0, 0, (u, v) => { const x = along(u), a = v * Math.PI, p = point(x, a); return skin(x, v * girth(x), p.y, x < CORNER && a > lipAngle(x)); }, [512, 104]);

  // Rings: over the back from lip to lip, then under the belly; ahead of the mouth's corner the lips are corners of their own, so the jaws stand apart.
  const OVER = 9, UNDER = 7;
  const xs = [.0014, .006, .013, .023, .034, .046, .058, .07, .081, .092, .101, CORNER, .118, .13, .145, .162, .18, .2, .222, ...Array.from({ length: 30 }, (_, i) => .246 + .754 * i / 29)];
  mesh.begin();
  const rings = xs.map((x) => {
    const g = lipAngle(x), open = x < CORNER;
    const add = (a: number, jaw: boolean) => mesh.vertex(pose(point(x, a), x, jaw), white, weight(x, jaw), undefined, [cell, across(x), Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) / Math.PI + (open ? (jaw ? .012 : -.012) : 0)]);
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
  const nose = mesh.vertex(pose(new Vector3(0, at.one([0, .108])[1], zAt(-.001)), 0), white, { Head: 1 }, undefined, [cell, 0, .3]), chin = mesh.vertex(pose(new Vector3(0, at.one([0, .121])[1], zAt(-.0005)), 0, true), white, { Jaw: 1 }, undefined, [cell, 0, .8]);
  for (let k = 0; k < OVER - 1; k++) mesh.tri(nose, first.over[k], first.over[k + 1]);
  for (let k = 0; k <= UNDER; k++) mesh.tri(chin, first.under[k], first.under[k + 1]);
  const tip = mesh.vertex(pose(new Vector3(0, middle(1), -.503), 1), white, chain(1), undefined, [cell, 1, .5]), around = [...last.over, ...last.under.slice(1, -1)];
  for (let k = 0; k < around.length; k++) mesh.tri(tip, around[(k + 1) % around.length], around[k]);
  mesh.end();

  // Inside the mouth: the palate and the floor, mauve deepening to a dark throat, and the thin web of skin at each corner that the open jaws stretch.
  const inner = mesh.sheet.cell(0, 0, (u, v) => { const c = mix(mix(YELLOW, MAUVE, smoothstep(.03, .3, u)), THROAT, smoothstep(.45, .95, u)); return mix(c, THROAT, .55 * smoothstep(.12, .0, Math.abs(v - .5)) * smoothstep(.1, .3, u)); }, [64, 24]);
  const lining = [CORNER + .02, CORNER, .101, .092, .081, .07, .058, .046, .034, .023, .013, .006];
  const throat: number[][] = [];
  for (const jaw of [false, true]) {
    mesh.begin();
    const rows = lining.map((x) => {
      const half = Math.abs(point(x, lipAngle(Math.min(x, CORNER))).x) * .96, y = lips(Math.min(x, CORNER)), hollow = (jaw ? -.35 : .4) * thick(x) * smoothstep(0, .02, x);
      return [-1, -.5, 0, .5, 1].map((s) => mesh.vertex(pose(new Vector3(half * s, y + hollow * (1 - s * s) + (jaw ? -.0004 : .0004), zAt(x)), x, jaw), white, weight(x, jaw), undefined, [inner, clamp(x / (CORNER + .02)), .5 + s / 2]));
    });
    for (let j = 0; j < rows.length - 1; j++) for (let k = 0; k < 4; k++) mesh.quad(rows[j][k], rows[j][k + 1], rows[j + 1][k + 1], rows[j + 1][k]);
    mesh.end({ closed: false, outward: () => new Vector3(0, jaw ? 1 : -1, 0) });
    throat.push(rows[0]);
  }
  mesh.begin();
  const gullet = throat.map((row) => row.map((i) => mesh.vertex(mesh.point(i), white, mesh.skins[i], undefined, [inner, 1, .5])));
  for (let k = 0; k < 4; k++) mesh.quad(gullet[0][k], gullet[0][k + 1], gullet[1][k + 1], gullet[1][k]);
  mesh.end({ closed: false, outward: () => new Vector3(0, 0, 1) });
  const web = mesh.sheet.cell(0, 0, (u, v) => mix(mix(YELLOW, MAUVE, .6 * smoothstep(.35, .7, v)), GOLD, .5 * smoothstep(.75, 1, u)), [24, 24]);
  for (const side of [1, -1]) {
    mesh.begin();
    const count = 5, spans = 4, rows = Array.from({ length: count + 1 }, (_, i) => Array.from({ length: spans + 1 }, (_, k) => {
      // (its free edge bows back toward the corner between the two lips)
      const v = k / spans, x = CORNER + .003 - i / count * .048 * (1 - .5 * Math.sin(Math.PI * v)), g = lipAngle(x), above = pose(point(x, side * g), x), below = pose(point(x, side * g), x, true);
      return mesh.vertex(below.lerp(above, v).multiply(new Vector3(.97, 1, 1)), white, blendSkins(weight(x, true), weight(x, false), v), undefined, [web, i / count, v]);
    }));
    for (let i = 0; i < count; i++) for (let k = 0; k < spans; k++) mesh.quad(rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]);
    mesh.end({ closed: false, outward: () => new Vector3(side, 0, 0) });
  }
  // Small needle teeth along both jaws.
  mesh.begin();
  for (const [x, jaw] of [[.01, 0], [.02, 0], [.031, 0], [.042, 0], [.053, 0], [.064, 0], [.012, 1], [.024, 1], [.037, 1], [.05, 1]] as const) for (const side of [1, -1]) {
    const p = point(x, side * lipAngle(x)), low = jaw === 1, dir = low ? 1 : -1, weights = weight(x, low), one = (dx: number, dy: number) => mesh.vertex(pose(new Vector3(p.x * .9, p.y + dir * dy, p.z + dx), x, low), WHITE, weights);
    mesh.tri(one(-.0011, -.0006), one(.0011, -.0006), one(.0002, .0042));
  }
  mesh.end({ closed: false, outward: (i) => new Vector3(Math.sign(mesh.point(i).x), 0, 0) });

  // The eyes: round, yellow, a small black pupil.
  let eye: Cell | undefined;
  for (const side of [1, -1]) {
    const x = X(.243), [, y] = at.one([.243, .1155]), a = Math.acos(clamp((y - middle(x)) / (back(x) - middle(x)), -1, 1));
    eye = domeEye(mesh, {
      center: pose(point(x, side * a), x).add(new Vector3(-side * .0012, 0, 0)), out: new Vector3(side, .12, .06), radius: .0078, height: .6, skin: { Head: 1 }, cell: eye, texels: 36,
      paint: (px, py, r) => { let c = lay(GOLD, LEMON, .86 - r, .06); c = lay(c, YELLOW, .7 - r, .08); c = lay(c, INK, .4 - Math.hypot(px * 1.15, py), .05); return lay(c, [1, 1, 1], .12 - Math.hypot(px - .14, py - .2), .05); },
    });
  }

  // The nostrils: a tube from each side of the snout's tip, opening into a ragged, see-through leaf; and three barbels on the chin.
  let leaf: Cell | undefined;
  const edge = area([[-.16, 0], [-.42, .28], [-.5, .55], [-.44, .8], [-.3, .84], [-.2, 1], [-.03, .92], [.1, 1], [.24, .86], [.4, .84], [.5, .56], [.42, .28], [.16, 0]]), veins = [-.75, -.45, -.18, .08, .35, .65].map((a) => stroke([[0, 0], [a * .3, .45], [a * .62, .95]], .016));
  const lily = (root: Vector3, dir: Vector3, side: number) => {
    const up = dir.clone().normalize(), wide = new Vector3(side * .62, .1, -.78).addScaledVector(up, -new Vector3(side * .62, .1, -.78).dot(up)).normalize(), facing = wide.clone().cross(up).normalize(), LONG = .037, tube = root.clone().addScaledVector(up, .013);
    mesh.begin();
    const stalk = [0, 1].map((k) => Array.from({ length: 6 }, (_, i) => { const r = [.004, .0032][k]; return mesh.vertex((k ? tube : root).clone().addScaledVector(wide, Math.cos(TAU * i / 6) * r).addScaledVector(facing, Math.sin(TAU * i / 6) * r), mix(YELLOW, LEMON, .3), { Head: 1 }); }));
    for (let i = 0; i < 6; i++) mesh.quad(stalk[0][i], stalk[0][(i + 1) % 6], stalk[1][(i + 1) % 6], stalk[1][i]);
    mesh.end({ closed: false, outward: (i) => mesh.point(i).sub(root.clone().lerp(tube, .5)) });
    leaf = patch(mesh, {
      cols: 5, rows: 4, texels: leaf ?? [56, 64], skin: () => ({ Head: 1 }), outward: () => facing,
      at: (u, v) => { const x = (u - .5) * 1.04, bow = .32 * (1 - 4 * x * x) * Math.sin(Math.PI * Math.min(1, v + .12)); return tube.clone().addScaledVector(up, (v - .14) * LONG).addScaledVector(wide, x * LONG * .92).addScaledVector(facing, -bow * LONG * .5); },
      paint: (u, v) => {
        const x = (u - .5) * 1.04, inside = edge(x, v), vein = Math.max(...veins.map((line) => line(x, v)));
        const c = mix(mix(YELLOW, LEMON, smoothstep(.05, .4, v)), WHITE, .45 * smoothstep(.3, .8, v));
        return [...lay(c, GOLD, vein, .02, .5), smoothstep(-.02, .02, inside) * Math.max(.62 + .3 * smoothstep(-.02, .02, vein), smoothstep(.06, .015, inside), smoothstep(.3, .05, v))] as RGBA;
      },
    });
  };
  for (const side of [1, -1]) lily(pose(new Vector3(side * .0035, at.one([0, .098])[1], zAt(.004)), 0), new Vector3(side * .42, .66, .72), side);
  mesh.begin();
  for (const [dx, dy, dz] of [[.006, -.004, .012], [-.006, -.004, .012], [0, -.013, .005]] as const) {
    const root = pose(new Vector3(dx * .4, at.one([0, .124])[1], zAt(.0015)), 0, true), end = root.clone().add(new Vector3(dx, dy, dz)), w = .0015;
    const ring = [[w, 0], [-w * .5, w * .87], [-w * .5, -w * .87]].map(([a, b]) => mesh.vertex(root.clone().add(new Vector3(a, b, 0)), YELLOW, { Jaw: 1 })), top = mesh.vertex(end, YELLOW, { Jaw: 1 });
    for (let k = 0; k < 3; k++) mesh.tri(ring[k], ring[(k + 1) % 3], top);
  }
  mesh.end({ closed: false, outward: (i) => mesh.point(i).sub(pose(new Vector3(0, at.one([0, .124])[1], zAt(.008)), 0, true)) });

  // The fin down its back, yellow with a white edge, and the lower one beneath from behind the middle, blue edged with pale.
  for (const over of [true, false]) {
    const from = over ? X(.44) : .4, height = (x: number) => (over ? .0235 : .015) * smoothstep(from, from + (over ? .13 : .1), x) * (1 - .3 * smoothstep(.6, 1, x)) * smoothstep(1.006, .95, x) + .0015;
    const place = (x: number, v: number) => { const s = Math.min(1.012, x + .4 * v * height(x)); return new Vector3((over ? 1 : -1) * .0016 * v * Math.sin(x * 70), (over ? back(x) - .003 + v * (height(x) + .003) : belly(x) + .003 - v * (height(x) + .003)) + rise(x), zAt(s)); };
    const fold = mesh.sheet.cell(0, 0, (t, v) => {
      const x = from + (1 - from) * t, ray = Math.abs(((x * 95 + v * .5) % 1) - .5) * 2;
      if (over) return lay(mix(mix(YELLOW, GOLD, .3 * smoothstep(.5, 0, v)), LEMON, .4 * smoothstep(.6, 1, ray)), WHITE, v - .74, .05);
      return lay(mix(mix(BLUE, DEEP, .55 * v), AZURE, .3 * ray), WHITE, v - .84, .06, .75);
    }, [400, 18]);
    mesh.begin();
    const count = over ? 40 : 28, rows = Array.from({ length: count + 1 }, (_, i) => {
      const x = from + (1 - from) * i / count;
      return [0, .5, 1].map((v) => mesh.vertex(place(x, v), white, x < neck + .035 ? weight(x, false) : chain(x), undefined, [fold, i / count, v]));
    });
    for (let i = 0; i < count; i++) for (let k = 0; k < 2; k++) mesh.quad(rows[i][k], rows[i + 1][k], rows[i + 1][k + 1], rows[i][k + 1]);
    mesh.end({ closed: false, outward: () => new Vector3(1, 0, 0) });
  }
  // Its pectorals: small orange tabs behind the gill.
  let tab: Cell | undefined;
  for (const side of [1, -1]) {
    const x = X(.785), [, y] = at.one([.785, .216]), root = pose(point(x, side * (Math.PI - Math.acos(clamp((middle(x) - y) / (middle(x) - belly(x)), -1, 1)))), x);
    tab = patch(mesh, {
      cols: 3, rows: 2, texels: tab ?? [18, 20], skin: () => weight(x, false), outward: () => new Vector3(side, 0, 0),
      at: (u, v) => root.clone().add(new Vector3(side * (.0005 + .0065 * v), (u - .5) * (.0095 + .005 * v), -.0165 * v * (1 - .5 * (2 * u - 1) ** 2))),
      paint: (u, v) => mix(mix(YELLOW, ORANGE, smoothstep(0, .6, v)), GOLD, .5 * Math.abs(((u * 5) % 1) - .5) * 2),
    });
  }
  return { mesh, bones };
}

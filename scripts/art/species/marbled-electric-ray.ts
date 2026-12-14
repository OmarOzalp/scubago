/**
 * Marbled electric ray (Torpedo marmorata): a soft, thick, almost circular disc of the Mediterranean and
 * eastern Atlantic, domed over its middle and rounded all the way round, without the stingray's angles,
 * its pectoral fins fused into the head with no neck. The small eyes sit close together on top, each
 * with a big, rimmed spiracle behind it, and the body behind the disc runs into a short, thick, muscular
 * tail with two small dorsal fins and a broad, rounded tail fin, no spine. Brown above, netted all over
 * with a darker marbled pattern; white below with a dusky rim.
 *
 * The disc is the marbled ray's sheet (round outline, finer mesh), skinned to five wing segments per
 * side.
 */
import { Vector3 } from 'three';
import { blendSkins, catchLight, chainSkin, clamp, curve, fin, hex, MeshBuilder, mix, noise, smoothstep, TAU, type RGB, type Skin } from './kit';
import type { BoneSpec } from './export';

// Back: muddy olive-brown, paler toward the margins, darker over the tail. Belly: clean white, grey rim.
const TOP = hex('#8f7149'), TOP_PALE = hex('#a98a5e'), TOP_DARK = hex('#4a3822'), MARBLE = hex('#33261a');
const BELLY = hex('#f7f3e8'), MARGIN = hex('#a89a82');
const TUBERCLE = hex('#8a8474');
const TAIL = hex('#6e553b'), TAIL_TIP = hex('#4a3826'), FOLD = hex('#5a4630');
const SPINE = hex('#e3dcc6'), SPINE_BASE = hex('#6e6752');
const IRIS = hex('#7a5a22'), IRIS_RIM = hex('#2c2310'), PUPIL = hex('#050504'), PIT = hex('#171510'), SPIRACLE_RIM = hex('#6f684e');
const MOUTH = hex('#4c473a'), LIP = hex('#bfb9a7'), GILL = hex('#7f796b'), NOSTRIL = hex('#6a6454');

/** Planform and section shape as functions of distance from the midline (half-span 0.5). */
/** A round outline: the disc's half-length R along each edge, shaped like a superellipse, both edges meeting at the tip (z = 0). */
const AS = [0, .03, .06, .09, .13, .17, .21, .25, .29, .33, .37, .4, .43, .45, .47, .485, .495, .5];
const round = (R: number) => AS.map((a) => [a, R * (1 - (a / .5) ** 2.3) ** .5] as const);
const leadingEdge = curve(round(.455).map(([a, z]) => [a, z - .005 * (1 - a / .5)] as [number, number]));
const trailingEdge = curve(round(.47).map(([a, z]) => [a, -z] as [number, number]));
/** Height of the back's dome over the span, and how the dome runs from snout to rear (1 at the top). */
const thickness = curve([[0, .11], [.03, .108], [.07, .098], [.11, .082], [.16, .062], [.22, .044], [.3, .028], [.4, .014], [.5, .004]]);
const lengthwise = curve([[0, 0], [.03, .04], [.08, .15], [.15, .4], [.22, .66], [.3, .88], [.4, 1], [.5, .98], [.6, .88], [.7, .7], [.8, .48], [.9, .24], [.96, .1], [1, 0]]);
/** The margins droop a hair below the body. */
const lift = curve([[0, .004], [.15, .0015], [.5, -.006]]);
/** Joints of each wing chain, from the shoulder to near the tip. */
export const WING_JOINTS = [.075, .15, .23, .31, .39];
const TAIL_START = -.46, TAIL_LENGTH = .3, TAIL_AXIS = .004;
const TAIL_JOINTS = [-.53, -.63, -.73];
const EDGE = .0022; // half the thickness of the disc's margin
const BELLY_FULL = .35; // how much of the dome's height hangs below the margin plane

const K = 16; // points along each surface of a section
const US = Array.from({ length: K }, (_, i) => {
  const s = i / (K - 1);
  return .6 * (1 - Math.cos(Math.PI * s)) / 2 + .4 * s;
});

/** The larger of two heights, rounded where they cross so the surface has no crease. */
const softMax = (a: number, b: number, k = .005) => (a + b + Math.sqrt((a - b) ** 2 + k * k)) / 2 - k / 2;

/** Surface point at signed span x, chord fraction u (0 leading edge, 1 trailing edge), upper or lower side. */
function sheet(x: number, u: number, upper: boolean) {
  const a = Math.min(.5, Math.abs(x));
  const le = leadingEdge(a), te = trailingEdge(a), bulge = thickness(a) * lengthwise(u);
  // The body does not thin away at its rear but runs on, as a blunt ridge, into the root of the tail.
  const ridge = Math.exp(-((x / .015) ** 2)) * smoothstep(.6, .85, u);
  const height = upper ? softMax(bulge, .0108 * ridge) : softMax(BELLY_FULL * bulge, .0062 * ridge);
  return new Vector3(x, lift(a) + (upper ? EDGE + height : -EDGE - height), le - u * (le - te));
}
function sheetNormal(x: number, u: number, upper: boolean) {
  const du = Math.min(.01, u, 1 - u) || .005, dx = .004;
  const a = sheet(x + dx, u, upper).sub(sheet(x - dx, u, upper));
  const b = sheet(x, Math.min(1, u + du), upper).sub(sheet(x, Math.max(0, u - du), upper));
  const n = a.cross(b).normalize();
  if ((upper && n.y < 0) || (!upper && n.y > 0)) n.negate();
  return n;
}
/** Chord fraction of the point at span x and length z. */
const uOf = (x: number, z: number) => {
  const a = Math.min(.5, Math.abs(x)), le = leadingEdge(a), te = trailingEdge(a);
  return clamp((le - z) / (le - te), 0, 1);
};
const topPoint = (x: number, z: number) => sheet(x, uOf(x, z), true);
const topNormal = (x: number, z: number) => sheetNormal(x, uOf(x, z), true);

/** Roughly how far a point at (a, u) lies from the nearest margin of the disc. */
function marginDistance(a: number, u: number) {
  return Math.min(u, 1 - u) * (leadingEdge(a) - trailingEdge(a)) * .72;
}

function discSkin(x: number, z: number): Skin {
  const a = Math.abs(x);
  const side = x >= 0 ? 'L' : 'R';
  let skin = chainSkin(a, [0, ...WING_JOINTS], ['Root', ...WING_JOINTS.map((_, i) => `Wing${side}${i + 1}`)], .5);
  const center = 1 - smoothstep(.04, .09, a);
  skin = blendSkins(skin, { Head: 1 }, smoothstep(.2, .32, z) * center);
  return blendSkins(skin, { Tail1: 1 }, smoothstep(-.3, -.4, z) * (1 - smoothstep(.02, .05, a)) * .6);
}
const tailSkin = (z: number) => chainSkin(-z, [0, ...TAIL_JOINTS.map((j) => -j)], ['Root', 'Tail1', 'Tail2', 'Tail3'], -(TAIL_START - TAIL_LENGTH));

/** The back: brown, netted all over with a dark marbled pattern. */
function topColor(x: number, u: number): RGB {
  const a = Math.abs(x), le = leadingEdge(a), te = trailingEdge(a), z = le - u * (le - te);
  const d = marginDistance(a, u);
  // Two warped waves crossing: where their sum passes through zero the pale net runs, and blotches fill the loops.
  const v = Math.sin(z * 17 + 2.2 * Math.sin(x * 13 + 4)) + Math.sin(x * 16 + 2.2 * Math.sin(z * 14 - 3)) + .4 * noise(z * 8 - x * 6, 5);
  const vein = 1 - smoothstep(.08, .4, Math.abs(v));
  const blotch = smoothstep(1.0, 1.5, v);
  const net = clamp(Math.max(vein * 1, blotch * .9) * (.45 + .55 * smoothstep(0, .06, d)));
  const c = mix(TOP, TOP_PALE, .3 * smoothstep(.3, .5, a));
  const marbled = mix(c, MARBLE, net * .9);
  // Over the head and shoulders the back is a shade darker and plainer.
  return mix(marbled, TOP_DARK, .3 * (1 - smoothstep(.04, .13, a)) * smoothstep(-.3, .1, z) * .6);
}
/** The belly is white to the edge, where a thin grey rim runs round the margin. */
function bottomColor(x: number, u: number): RGB {
  // The grey rim runs round the margin but stops short of the tail's root, which stays white.
  const rim = 1 - smoothstep(.004, .013, marginDistance(Math.abs(x), u));
  return mix(BELLY, MARGIN, rim * (1 - Math.exp(-((x / .03) ** 2)) * smoothstep(.85, .97, u)));
}

export function buildMarbledElectricRay() {
  const mesh = new MeshBuilder();
  const bones: BoneSpec[] = [];
  // Stations across the span: dense over the body and toward the corners where the outline turns.
  const half_ = [0, .015, .03, .045, .06, .075, .09, .105, .12, .14, .16, .18, .2, .22, .24, .26, .28, .3, .32, .34, .36, .38, .4, .42, .44, .455, .47, .482, .491, .497];
  const xs = [...half_.slice(1).reverse().map((a) => -a), ...half_];

  mesh.begin();
  const rings = xs.map((x) => {
    const top: number[] = [], bottom: number[] = [];
    US.forEach((u) => {
      const p = sheet(x, u, true);
      top.push(mesh.vertex(p, topColor(x, u), discSkin(x, p.z)));
    });
    US.forEach((u) => {
      const p = sheet(x, u, false);
      bottom.push(mesh.vertex(p, bottomColor(x, u), discSkin(x, p.z)));
    });
    return [...top, ...bottom.reverse()];
  });
  const m = rings[0].length;
  for (let r = 0; r < rings.length - 1; r++) {
    for (let i = 0; i < m; i++) mesh.quad(rings[r][i], rings[r][(i + 1) % m], rings[r + 1][(i + 1) % m], rings[r + 1][i]);
  }
  // Each corner closes to a point; the two caps wind in opposite senses.
  for (const [ring, x] of [[rings[0], -.5], [rings[rings.length - 1], .5]] as const) {
    const tip = sheet(x, .5, true).add(sheet(x, .5, false)).multiplyScalar(.5);
    const t = mesh.vertex(tip, mix(TOP_PALE, MARGIN, .5), discSkin(x, tip.z));
    for (let i = 0; i < m; i++) {
      if (x > 0) mesh.tri(t, ring[i], ring[(i + 1) % m]);
      else mesh.tri(t, ring[(i + 1) % m], ring[i]);
    }
  }
  mesh.end();

  /** A round, slightly domed eye of `segments` facets set halfway into the skin; `shade(r)` paints it from its crown (0) outward. */
  const eyeball = (center: Vector3, outward: Vector3, radius: number, flatten: number, shade: (r: number) => RGB, skin: Skin, segments = 12) => {
    const n = outward.clone().normalize();
    const t1 = new Vector3(0, 1, 0).cross(n).normalize(), t2 = n.clone().cross(t1);
    const rows = 3;
    mesh.begin();
    const crown = mesh.vertex(center.clone().addScaledVector(n, radius * flatten), shade(0), skin);
    const rings: number[][] = [];
    for (let r = 1; r <= rows; r++) {
      const phi = Math.PI / 2 * r / rows;
      rings.push(Array.from({ length: segments }, (_, k) => {
        const a = TAU * k / segments + (r % 2) * .26;
        const p = center.clone().addScaledVector(n, Math.cos(phi) * radius * flatten)
          .addScaledVector(t1, Math.sin(phi) * Math.cos(a) * radius).addScaledVector(t2, Math.sin(phi) * Math.sin(a) * radius);
        return mesh.vertex(p, shade(r / rows), skin);
      }));
    }
    const floor = mesh.vertex(center.clone().addScaledVector(n, -radius * .2), shade(1), skin);
    for (let k = 0; k < segments; k++) {
      const k1 = (k + 1) % segments;
      mesh.tri(crown, rings[0][k], rings[0][k1]);
      for (let r = 0; r < rows - 1; r++) mesh.quad(rings[r][k], rings[r + 1][k], rings[r + 1][k1], rings[r][k1]);
      mesh.tri(floor, rings[rows - 1][k1], rings[rows - 1][k]);
    }
    mesh.end();
  };

  /** A low dome on the back at (x, z): an orbit, a tubercle. Its rim sinks into the skin. */
  const bump = (x: number, z: number, radius: number, height: number, color: RGB | ((k: number) => RGB), segments = 6, rows = 2) => {
    const paint = (k: number) => (typeof color === 'function' ? color(k) : color);
    mesh.begin();
    const n0 = topNormal(x, z);
    const apexAt = topPoint(x, z).addScaledVector(n0, height);
    const apex = mesh.vertex(apexAt, paint(0), discSkin(x, apexAt.z));
    const ringsAt: number[][] = [];
    for (let r = 1; r <= rows; r++) {
      const phi = Math.PI / 2 * r / rows;
      ringsAt.push(Array.from({ length: segments }, (_, k) => {
        const angle = TAU * k / segments + (r % 2) * .3;
        const px = x + Math.cos(angle) * radius * Math.sin(phi), pz = z + Math.sin(angle) * radius * Math.sin(phi);
        const p = topPoint(px, pz).addScaledVector(topNormal(px, pz), height * Math.cos(phi) - (r === rows ? .0016 : 0));
        return mesh.vertex(p, paint(r / rows), discSkin(px, pz));
      }));
    }
    const floorAt = topPoint(x, z).addScaledVector(n0, -.003);
    const floor = mesh.vertex(floorAt, paint(1), discSkin(x, floorAt.z));
    for (let k = 0; k < segments; k++) {
      const k1 = (k + 1) % segments;
      mesh.tri(apex, ringsAt[0][k], ringsAt[0][k1]);
      for (let r = 0; r < rows - 1; r++) mesh.quad(ringsAt[r][k], ringsAt[r + 1][k], ringsAt[r + 1][k1], ringsAt[r][k1]);
      mesh.tri(floor, ringsAt[rows - 1][k1], ringsAt[rows - 1][k]);
    }
    mesh.end();
  };

  // Eyes close together just behind the snout, each on a low raised orbit; a golden-brown iris round a black pupil.
  for (const side of [1, -1]) {
    const x = side * .05, z = .27;
    bump(x, z, .016, .004, (k) => mix(mix(TOP, TOP_PALE, .5), TOP, k), 12, 2);
    const n = topNormal(x, z);
    const out = n.clone().add(new Vector3(side * .38, 0, .12)).normalize();
    const c = topPoint(x, z).addScaledVector(n, .0092);
    const skin = discSkin(x, z);
    eyeball(c, out, .0105, .62, (r) => mix(IRIS, IRIS_RIM, smoothstep(.45, 1, r)), skin);
    eyeball(c.clone().addScaledVector(out, .0042), out, .006, .55, () => PUPIL, skin);
    catchLight(mesh, c.clone().addScaledVector(out, .0042), out, .006, .55, skin);
  }

  // Spiracles behind and a little outside the eyes: a dark oval pit in a raised rim.
  for (const side of [1, -1]) {
    const cx = side * .075, cz = .215, rx = .0115, rz = .0185, tilt = .3;
    const axis = new Vector3(side * Math.sin(tilt), 0, Math.cos(tilt)), across = new Vector3(side * Math.cos(tilt), 0, -Math.sin(tilt));
    const loop = (scale: number, height: number, color: RGB) => Array.from({ length: 12 }, (_, k) => {
      const a = TAU * k / 12;
      const px = cx + axis.x * Math.cos(a) * rz * scale + across.x * Math.sin(a) * rx * scale;
      const pz = cz + axis.z * Math.cos(a) * rz * scale + across.z * Math.sin(a) * rx * scale;
      const p = topPoint(px, pz).addScaledVector(topNormal(px, pz), height);
      return mesh.vertex(p, color, discSkin(px, pz));
    });
    mesh.begin();
    const outer = loop(1.42, .0004, TOP), crest = loop(1.12, .0062, SPIRACLE_RIM), inner = loop(.72, .0012, PIT);
    const centerAt = topPoint(cx, cz).add(new Vector3(0, .0008, 0));
    const center = mesh.vertex(centerAt, PIT, discSkin(cx, cz));
    for (let k = 0; k < 12; k++) {
      const k1 = (k + 1) % 12;
      mesh.quad(outer[k], outer[k1], crest[k1], crest[k]);
      mesh.quad(crest[k], crest[k1], inner[k1], inner[k]);
      mesh.tri(center, inner[k], inner[k1]);
    }
    mesh.end({ closed: false, outward: () => new Vector3(0, 1, 0) });
  }

  // Decals lie just above the sheet so they bend with it.
  const decal = (line: readonly (readonly [number, number])[], upper: boolean, width: (t: number) => number, color: RGB, height = .0009) => {
    mesh.begin();
    const ids: number[][] = [];
    const pts = line.map(([x, z]) => [x, uOf(x, z)] as const);
    pts.forEach(([x, u], i) => {
      const t = i / (pts.length - 1);
      const [x0, u0] = pts[Math.max(0, i - 1)], [x1, u1] = pts[Math.min(pts.length - 1, i + 1)];
      const tangent = sheet(x1, u1, upper).sub(sheet(x0, u0, upper)).normalize();
      const n = sheetNormal(x, u, upper);
      const across = n.clone().cross(tangent).normalize();
      const gx = sheet(x + .003, u, upper).sub(sheet(x - .003, u, upper)).divideScalar(.006);
      const gu = sheet(x, Math.min(1, u + .005), upper).sub(sheet(x, Math.max(0, u - .005), upper)).divideScalar(.01);
      const w = width(t);
      const dx = across.dot(gx) / gx.lengthSq() * w, du = across.dot(gu) / gu.lengthSq() * w;
      ids.push([1, -1].map((sign) => {
        const px = x + sign * dx, pu = clamp(u + sign * du, .002, .998);
        const nn = sheetNormal(px, pu, upper);
        const p = sheet(px, pu, upper).addScaledVector(nn, height);
        return mesh.vertex(p, color, discSkin(px, p.z), nn);
      }));
    });
    for (let i = 0; i < ids.length - 1; i++) mesh.quad(ids[i][0], ids[i][1], ids[i + 1][1], ids[i + 1][0]);
    mesh.end({ closed: false, normals: false, outward: (i) => new Vector3(mesh.normals[i * 3], mesh.normals[i * 3 + 1], mesh.normals[i * 3 + 2]) });
  };
  const lens = (power = .5) => (t: number) => Math.sin(Math.PI * (.06 + .88 * t)) ** power;

  // Underside: the mouth in a pale lip well back from the snout, two nostrils with the flap between
  // them, and five short gill slits per side.
  const mouth = Array.from({ length: 9 }, (_, i) => {
    const s = i / 8 * 2 - 1;
    return [s * .036, .204 - .012 * s * s] as const;
  });
  decal(mouth, false, (t) => .0072 * lens(.6)(t), LIP);
  decal(mouth, false, (t) => .0022 * lens(.5)(t), MOUTH, .0018);
  decal(Array.from({ length: 5 }, (_, i) => [(i / 4 * 2 - 1) * .026, .252 - .004 * (i / 4 * 2 - 1) ** 2] as const), false, (t) => .0042 * lens(.7)(t), GILL);
  for (const side of [1, -1]) {
    decal(Array.from({ length: 4 }, (_, j) => [side * (.017 + .014 * j / 3), .285 - .02 * j / 3] as const), false, (t) => .0029 * lens(.5)(t), NOSTRIL);
    for (let i = 0; i < 5; i++) {
      const cx = .064 - .003 * i, cz = .165 - .029 * i, half = .0135 - .0008 * i;
      decal(Array.from({ length: 4 }, (_, j) => {
        const s = j / 3 * 2 - 1;
        return [side * (cx + s * half * .93), cz + s * half * .37 + .002 * s * s] as const;
      }), false, (t) => .0019 * lens(.5)(t), GILL);
    }
  }

  // Pelvic fins: rounded lobes showing behind the disc's rear edge either side of the tail base.
  for (const side of [1, -1]) {
    const axis = (v: number) => new Vector3(side * (.06 + .04 * v), .005, -.43 - .1 * v);
    const width = (v: number) => .05 * Math.sqrt(Math.max(0, 1 - v ** 2.4));
    fin(mesh, {
      stations: 6, chordPoints: 7, spacing: (t) => 1 - (1 - t) ** 1.9,
      le: (v) => axis(v).add(new Vector3(side * width(v), 0, .006 * v)),
      te: (v) => axis(v).add(new Vector3(-side * width(v), 0, -.006 * v)),
      thickness: (v) => .0075 * (1 - .5 * v),
      side: new Vector3(0, 1, 0),
      color: (_p, v, _u, face) => (face > 0 ? mix(TOP, TOP_PALE, .35) : mix(BELLY, MARGIN, .3 * smoothstep(.7, 1, v))),
      skin: (p) => discSkin(side * .02, p.z),
    });
  }

  // The tail: short, thick and muscular, wide and a little flattened at the root, narrowing to the tail fin.
  const tailZ = (t: number) => TAIL_START - TAIL_LENGTH * t;
  const tailRadius = (t: number) => .012 + .034 * (1 - t) ** .9;
  const tailWide = (t: number) => 1 + .3 * (1 - smoothstep(0, .4, t));
  const tailHigh = .8;
  const tailTop = (t: number) => TAIL_AXIS + tailHigh * tailRadius(t);
  const tailBottom = (t: number) => TAIL_AXIS - tailHigh * tailRadius(t);
  mesh.begin();
  const sides = 10, steps = 10;
  const tailRows: number[][] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, z = tailZ(t), r = tailRadius(t);
    const skin = tailSkin(z);
    // Pale-backed at the root like the disc, darkening to a black thread; the underside stays white a while.
    const back = mix(mix(TOP, TAIL, smoothstep(0, .3, t)), TAIL_TIP, smoothstep(.3, 1, t) * .8);
    const white = 1 - smoothstep(.04, .26, t);
    tailRows.push(Array.from({ length: sides }, (_, k) => {
      const a = TAU * k / sides, s = Math.sin(a);
      const under = smoothstep(.1, -.6, s);
      const p = new Vector3(Math.cos(a) * r * tailWide(t), TAIL_AXIS + s * r * tailHigh, z);
      return mesh.vertex(p, mix(back, mix(back, BELLY, white), under), skin);
    }));
  }
  for (let i = 0; i < steps; i++) for (let k = 0; k < sides; k++) mesh.quad(tailRows[i][k], tailRows[i][(k + 1) % sides], tailRows[i + 1][(k + 1) % sides], tailRows[i + 1][k]);
  const tipAt = new Vector3(0, TAIL_AXIS, TAIL_START - TAIL_LENGTH - .004);
  const tip = mesh.vertex(tipAt, TAIL_TIP, { Tail3: 1 });
  const cap = mesh.vertex(new Vector3(0, TAIL_AXIS, TAIL_START + .004), TOP, { Root: .5, Tail1: .5 });
  for (let k = 0; k < sides; k++) {
    mesh.tri(tip, tailRows[steps][(k + 1) % sides], tailRows[steps][k]);
    mesh.tri(cap, tailRows[0][k], tailRows[0][(k + 1) % sides]);
  }
  mesh.end();

  // Two small dorsal fins on the tail, the first the larger, and the broad, rounded tail fin.
  const finColor = (_p: Vector3, v: number) => mix(mix(TOP, TOP_PALE, .3), TAIL_TIP, .45 * smoothstep(.5, 1, v));
  const dorsal = (z0: number, length: number, height: number) => fin(mesh, {
    stations: 6, spacing: (t) => t,
    le: (v) => new Vector3(0, TAIL_AXIS + tailHigh * tailRadius((TAIL_START - z0) / TAIL_LENGTH) * .8 + height * v, z0 + .3 * length * v),
    te: (v) => new Vector3(0, TAIL_AXIS + tailHigh * tailRadius((TAIL_START - z0 + length) / TAIL_LENGTH) * .8 + height * v * .55, z0 - length * (1 - .45 * v)),
    thickness: (v) => .007 * (1 - .6 * v),
    side: new Vector3(1, 0, 0),
    color: finColor,
    skin: (p) => tailSkin(p.z),
  });
  dorsal(TAIL_START - .06, .085, .06);
  dorsal(TAIL_START - .17, .065, .045);
  const caudalZ = TAIL_START - TAIL_LENGTH;
  fin(mesh, {
    stations: 9, chordPoints: 7, spacing: (t) => t,
    le: (v) => new Vector3(0, TAIL_AXIS + (v * 2 - 1) * .12 * Math.sqrt(1 - (v * 2 - 1) ** 2 * .3), caudalZ + .025 - .02 * Math.sin(Math.PI * v) ** 2 + .02),
    te: (v) => new Vector3(0, TAIL_AXIS + (v * 2 - 1) * .12 * Math.sqrt(1 - (v * 2 - 1) ** 2 * .3), caudalZ - .13 * Math.sin(Math.PI * v) ** .7 - .01),
    thickness: (v) => .006 * Math.sin(Math.PI * v) ** .5 + .002,
    side: new Vector3(1, 0, 0),
    color: (p, v) => mix(mix(TOP, TOP_PALE, .3), TAIL_TIP, .5 * Math.abs(v * 2 - 1)),
    skin: (p) => ({ Tail3: 1 }),
  });

  const spar = (a: number) => leadingEdge(a) - .38 * (leadingEdge(a) - trailingEdge(a));
  bones.push(
    { name: 'Root', parent: null, position: new Vector3(0, 0, 0) },
    { name: 'Head', parent: 'Root', position: new Vector3(0, .01, .2) },
    // The manta rig's cephalic lobes: a stingray has none, so they sit inside the head, unweighted.
    { name: 'CephalicL', parent: 'Head', position: new Vector3(.02, .01, .3) },
    { name: 'CephalicR', parent: 'Head', position: new Vector3(-.02, .01, .3) },
    ...(['L', 'R'] as const).flatMap((side) => WING_JOINTS.map((a, i) => ({
      name: `Wing${side}${i + 1}`, parent: i === 0 ? 'Root' : `Wing${side}${i}`,
      position: new Vector3((side === 'L' ? 1 : -1) * a, lift(a), spar(a)),
    }))),
    ...TAIL_JOINTS.map((z, i) => ({ name: `Tail${i + 1}`, parent: i === 0 ? 'Root' : `Tail${i}`, position: new Vector3(0, TAIL_AXIS, z) })),
  );
  return { mesh, bones };
}

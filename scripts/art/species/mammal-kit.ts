/**
 * Sea mammals, drawn from their side view as the fishes are (fish.ts, draw.ts): a lofted body whose tail stock narrows into the flukes, the
 * flukes lying flat across it with their notch in the middle, thick flippers and dorsal, the blowhole and the eye. What each of them looks like is
 * traced in the species' own file; an animal photographed arched, in a leap, is straightened along its backbone first (`straightened`).
 */
import { Vector3 } from 'three';
import type { CetaceanRig, PinnipedRig, SharkRig } from '../../../src/lib/marine-rigs';
import { blendSkins, clamp, fin, path, smoothstep, type RGB, type Skin } from './kit';
import { smooth, type XY } from './draw';
import { fishContext, type FishContext, type FishShape } from './fish';
import type { Points } from './shark';
import type { Cell } from './sheet';

export type MammalShape = Omit<FishShape, 'rig'> & {
  rig: CetaceanRig | PinnipedRig | SharkRig;
  /** How far back from the snout's tip its front, which the flank's picture sees edge-on, has a picture of its own (.02); given, that is finer, for a face with a nose painted on it. */
  face?: number;
};

/** A part of a photograph read off an enlargement of it: its corner and its size there, in shares of the whole one's width. */
export const inset = (at: { one: (point: XY) => [number, number] }, left: number, top: number, size: number) => {
  const one = ([x, y]: XY) => at.one([left + size * x, top + size * y]);
  return Object.assign((...points: XY[]) => points.map(one), { one });
};

/**
 * Points read off a photograph of an animal whose body is bent, as places on the model lying straight: `spine` runs down the middle of
 * its body from the snout's tip (x = 0) to the tail's end (x = 1); a point is as far back as its nearest place on it and as far above it.
 */
export function straightened(spine: readonly XY[]) {
  const line = smooth(spine, false, 16).map(([x, y]) => [x, -y] as const), lengths = [0];
  for (let i = 1; i < line.length; i++) lengths.push(lengths[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const total = lengths[lengths.length - 1];
  const one = ([x, down]: XY): [number, number] => {
    let best = Infinity, out: [number, number] = [0, 0];
    for (let i = 0; i < line.length - 1; i++) {
      const [ax, ay] = line[i], length = lengths[i + 1] - lengths[i], dx = (line[i + 1][0] - ax) / length, dy = (line[i + 1][1] - ay) / length;
      const along = (x - ax) * dx + (-down - ay) * dy, f = clamp(along, i ? 0 : -Infinity, i < line.length - 2 ? length : Infinity), d = Math.hypot(x - ax - dx * f, -down - ay - dy * f);
      if (d < best) { best = d; out = [(lengths[i] + f) / total, ((-down - ay) * dx - (x - ax) * dy) / total]; }
    }
    return out;
  };
  return Object.assign((...points: XY[]) => points.map(one), { one, scale: 1 / total });
}

/** An outline whose places run on along the body from the snout: a straightened one's first few may not, round a blunt snout. */
const running = (points: Points) => { let last = -.0006; return points.map(([x, y], i) => [last = i ? Math.max(x, last + .0006) : 0, y] as const); };

/** A limb's edge: points to draw a smooth line through, or the line itself, each [back along the body, out from it]. */
type Edge = Points | ((v: number) => readonly [number, number]);
const edgeAt = (edge: Edge) => {
  if (typeof edge === 'function') return edge;
  const line = path(edge.map(([back, out]) => [back, out, 0] as const));
  return (v: number) => { const p = line(v); return [p.x, p.y] as const; };
};

export type MammalContext = ReturnType<typeof mammalContext>;
export function mammalContext(shape: MammalShape) {
  const fish: FishContext = fishContext({ ...shape, back: running(shape.back), belly: running(shape.belly) } as FishShape), { mesh } = fish, end = fish.design.bodyEnd, rings = shape.rings ?? 44, round = 2 * Math.ceil((shape.round ?? 24) / 2);

  /** The body, its rings closest where its outline turns most (a beak's crease, a chin). `form` moves the corners of the loft, if given. */
  function body(form?: (p: Vector3, s: number, theta: number) => void) {
    const steps = 1200, measures = [fish.back, fish.belly, fish.width], sums = [0];
    const slope = (f: (s: number) => number, s: number) => Math.atan2(f(Math.min(end, s + .004)) - f(Math.max(0, s - .004)), .008);
    for (let i = 1; i <= steps; i++) {
      const a = end * (i - 1) / steps, b = end * i / steps;
      let step = b - a;
      for (const f of measures) step += (b < .02 ? .55 : .3) * Math.abs(f(b) - f(a)) + .035 * Math.abs(slope(f, b) - slope(f, a));
      sums.push(sums[i - 1] + step);
    }
    const ss: number[] = [.0002];
    for (let j = 1, i = 0; j < rings; j++) {
      const target = sums[steps] * (j - .3) / (rings - 1.3);
      while (i < steps && sums[i + 1] < target) i++;
      ss.push(Math.min(end, end * (i + (target - sums[i]) / Math.max(1e-9, (sums[i + 1] ?? sums[i]) - sums[i])) / steps));
    }
    // The snout's front, as far as the ring nearest `face`, on its own picture: round it, and out from its tip.
    const wanted = shape.face ?? .02, last = ss.reduce((best, s, j) => (Math.abs(s - wanted) < Math.abs(ss[best] - wanted) ? j : best), 1), face = ss[last];
    // (about as fine as the flank's own, and running on a little past it: seen from afar a finer one would take in its neighbours' colours at its edge)
    const reach = Math.max(fish.back(face) - fish.center(0), fish.center(0) - fish.belly(face), fish.width(face)), dense = shape.face ? 950 : 600;
    const front = mesh.sheet.cell(0, 0, (u, v) => { const s = face * (v / .88) ** 2, theta = Math.PI * u; return fish.design.paint(s, theta, fish.raw(s, theta)); }, [Math.round(clamp(Math.PI * reach * dense, 16, 80)), Math.round(clamp((reach + face * .5) * dense, 8, 48))]);
    const white: RGB = [1, 1, 1], fold = (k: number) => 1 - Math.abs(1 - 2 * k / round);
    const corner = (s: number, k: number, ahead: boolean) => {
      const theta = 2 * Math.PI * k / round, p = fish.raw(s, theta);
      form?.(p, s, theta);
      return mesh.vertex(p, white, fish.skin(s), undefined, ahead ? [front, fold(k), .88 * Math.sqrt(s / face)] : fish.place(s, theta));
    };
    mesh.begin();
    const ring = (s: number, ahead: boolean) => Array.from({ length: round }, (_, k) => corner(s, k, ahead));
    const quads = (a: number[], b: number[]) => { for (let k = 0; k < round; k++) mesh.quad(a[k], a[(k + 1) % round], b[(k + 1) % round], b[k]); };
    const ahead = ss.slice(0, last + 1).map((s) => ring(s, true)), rows = ss.slice(last).map((s) => ring(s, false));
    for (const list of [ahead, rows]) for (let j = 0; j < list.length - 1; j++) quads(list[j], list[j + 1]);
    const middle = (row: number[]) => row.reduce((sum, i) => sum.add(mesh.point(i)), new Vector3()).multiplyScalar(1 / round);
    const tip = middle(ahead[0]).setZ(fish.z(0)), rear = middle(rows[rows.length - 1]);
    for (let k = 0; k < round; k++) {
      const next = (k + 1) % round, back = rows[rows.length - 1];
      mesh.tri(mesh.vertex(tip.clone(), white, fish.skin(0), undefined, [front, fold(k + .5), 0]), ahead[0][next], ahead[0][k]);
      mesh.tri(mesh.vertex(rear.clone(), white, fish.skin(end), undefined, fish.place(end, Math.PI / 2)), back[k], back[next]);
    }
    mesh.end();
    // The two pictures' shared ring shares its light.
    const seam = ahead[last];
    for (let k = 0; k < round; k++) {
      const [a, b] = [seam[k], rows[0][k]].map((i) => i * 3), n = new Vector3(mesh.normals[a] + mesh.normals[b], mesh.normals[a + 1] + mesh.normals[b + 1], mesh.normals[a + 2] + mesh.normals[b + 2]).normalize();
      for (const i of [a, b]) mesh.normals.splice(i, 3, n.x, n.y, n.z);
    }
  }

  /**
   * The flukes: one flat blade from tip to tip across the end of the tail stock, half of it drawn from above as [back along the body, out from its
   * middle]: the `front` edge from inside the stock out to the tip, the `trail`ing edge from the notch to the tip. Painted by `u` (front to
   * trailing edge), `v` (out to the tip) and `under`.
   */
  function flukes(options: {
    front: Points; trail: Points; y?: number; thickness: number; arch?: number; paint: (u: number, v: number, under: boolean) => RGB; stations?: number; chordPoints?: number;
    bones?: readonly [string, string] | null; flex?: number;
  }) {
    const line = (points: Points) => path(points.map(([s, out]) => [out, 0, fish.z(s)] as const)), front = line(options.front), trail = line(options.trail);
    const notch = options.trail[0][0], half = Math.max(...options.front.map(([, out]) => out)), y = options.y ?? fish.center(Math.min(end, notch)), flex = options.flex ?? .35;
    const edge = (line: (t: number) => Vector3) => (v: number) => { const h = 2 * v - 1, p = line(Math.abs(h)); p.y = y + (options.arch ?? 0) * (p.x / half) ** 2; if (h < 0) p.x = -p.x; return p; };
    const bones = options.bones === undefined ? ['FlukeL', 'FlukeR'] as const : options.bones;
    fin(mesh, {
      stations: options.stations ?? 25, chordPoints: options.chordPoints ?? 7, rootPoint: true, spacing: (t) => t - .62 * Math.sin(4 * Math.PI * t) / (4 * Math.PI),
      le: edge(front), te: edge(trail), side: new Vector3(0, 1, 0),
      // Thick where it grows out of the stock, thin all along its trailing edge and at its tips.
      thickness: (v) => { const h = Math.abs(2 * v - 1); return .004 * (1 - .6 * h) + options.thickness * (1 - h) ** 1.4; },
      color: (_p, v, u, face) => options.paint(u, Math.abs(2 * v - 1), face < 0),
      skin: (p) => {
        const weights = fish.skin(Math.min(1, fish.sOf(p.z)));
        return bones ? blendSkins(weights, { [bones[p.x >= 0 ? 0 : 1]]: 1 }, smoothstep(.28 * half, .8 * half, Math.abs(p.x))) : weights;
      },
    });
    const root = (side: number) => new Vector3(side * flex * half, y, fish.z(notch - .02));
    return [root(1), root(-1)] as const;
  }

  /**
   * A pair of limbs (flippers, paws) as thick blades, drawn flat as they lie stretched straight out from the body (as fish.ts's `wings`): `front` and
   * `trail`, from the root to the tip, as [back along the body, out from it] from `root` (in the side view, or a place of its own on the left). `turn`
   * tips the front edge down, `sweep` turns them back, `droop` lowers the tips, `curl` bends them down toward the tip. `skin` gives their weights from
   * the body's there. Gives back their roots, and where a point of the drawing comes to lie.
   */
  function limbs(options: {
    root: readonly [number, number] | Vector3; front: Edge; trail: Edge; thickness: number | ((v: number) => number); droop?: number; sweep?: number; twist?: number; curl?: number; sink?: number;
    stations?: number; chordPoints?: number; even?: boolean; paint: (u: number, v: number, under: boolean) => RGB; skin: (body: Skin, v: number, left: boolean) => Skin;
  }) {
    const cells: Cell[] = [], reach = Math.max(...Array.from({ length: 11 }, (_, i) => edgeAt(options.front)(i / 10)[1])), roots: Vector3[] = [];
    const root = options.root, theta = root instanceof Vector3 ? 0 : fish.angle(root[0], root[1]);
    const place = (side: number) => {
      const at = root instanceof Vector3 ? new Vector3(side * root.x, root.y, root.z) : fish.surface(root[0], side * theta, -(options.sink ?? .012));
      return (p: Vector3) => {
        p.y -= (options.curl ?? 0) * (Math.abs(p.x) / reach) ** 2;
        return p.applyAxisAngle(new Vector3(1, 0, 0), options.twist ?? 0).applyAxisAngle(new Vector3(0, 1, 0), side * (options.sweep ?? 0)).applyAxisAngle(new Vector3(0, 0, 1), -side * (options.droop ?? 0)).add(at);
      };
    };
    const lying = (side: number, back: number, out: number) => place(side)(new Vector3(side * out, 0, -back));
    for (const side of [1, -1]) {
      const edge = (line: Edge) => { const drawn = edgeAt(line); return (v: number) => { const [back, out] = drawn(v); return lying(side, back, out); }; };
      const up = place(side)(new Vector3(0, 1, 0)).sub(lying(side, 0, 0)), thickness = options.thickness;
      fin(mesh, {
        stations: options.stations ?? 11, chordPoints: options.chordPoints ?? 7, cells, le: edge(options.front), te: edge(options.trail), side: up, spacing: options.even ? (t) => t : undefined,
        thickness: typeof thickness === 'function' ? thickness : (v) => thickness * (1 - .8 * v),
        color: (_p, v, u, face) => options.paint(u, v, face < 0),
        skin: (p, v) => options.skin(fish.skin(clamp(fish.sOf(p.z))), v, side > 0),
      });
      roots.push(lying(side, 0, 0));
    }
    return { roots, lying };
  }

  /** The bones of a whale's or dolphin's rig (marine-rigs.ts). */
  function cetaceanBones(parts: { flukes: readonly [Vector3, Vector3]; flippers: Vector3[] }) {
    fish.spineBones();
    fish.bones.push(
      { name: 'FlukeL', parent: 'Tail', position: parts.flukes[0] }, { name: 'FlukeR', parent: 'Tail', position: parts.flukes[1] },
      { name: 'PectoralL', parent: 'Root', position: parts.flippers[0] }, { name: 'PectoralR', parent: 'Root', position: parts.flippers[1] },
    );
    return { mesh, bones: fish.bones };
  }
  /** Knobs on the skin: low domes, each at a place along the body and round it, a radius across. */
  function knobs(places: readonly (readonly [s: number, theta: number, radius: number])[], color: RGB) {
    for (const [s, theta, radius] of places) for (const side of Math.abs(Math.sin(theta)) < .02 ? [1] : [1, -1]) {
      const n = fish.normal(s, side * theta), a = new Vector3(0, 0, 1).addScaledVector(n, -n.z).normalize(), b = new Vector3().crossVectors(n, a), at = fish.surface(s, side * theta, -.3 * radius), weights = fish.skin(s);
      const corner = (lift: number, out: number, k: number) => mesh.vertex(at.clone().addScaledVector(n, lift * radius).addScaledVector(a, Math.cos(k * Math.PI / 3) * out * radius).addScaledVector(b, Math.sin(k * Math.PI / 3) * out * radius), color, weights);
      mesh.begin();
      const top = corner(1.05, 0, 0), upper = Array.from({ length: 6 }, (_, k) => corner(.75, .62, k)), lower = Array.from({ length: 6 }, (_, k) => corner(0, 1, k));
      for (let k = 0; k < 6; k++) { const next = (k + 1) % 6; mesh.tri(top, upper[k], upper[next]); mesh.quad(upper[k], lower[k], lower[next], upper[next]); }
      mesh.end({ closed: false, outward: () => n });
    }
  }

  /**
   * Whiskers and bristles, alike on both sides: each from a place on the skin (along the body, and round it) out along `to` ([out, up, back]), `length` long and
   * drooping by a share of that. Two thin strips crossed, so that they show from any side.
   */
  function whiskers(hairs: readonly { s: number; theta: number; to: readonly [number, number, number]; length: number; droop?: number }[], color: RGB, width = .0011) {
    for (const { s, theta, to, length, droop = 0 } of hairs) for (const side of [1, -1]) {
      const root = fish.surface(s, side * theta, -.001), dir = new Vector3(side * to[0], to[1], -to[2]).normalize(), weights = fish.skin(s);
      const line = (t: number) => root.clone().addScaledVector(dir, length * t).add(new Vector3(0, -droop * length * t * t, 0));
      const a = new Vector3(0, 1, 0).cross(dir).normalize(), b = dir.clone().cross(a);
      for (const across of [a, b]) {
        mesh.begin();
        const corner = (t: number, w: number) => mesh.vertex(line(t).addScaledVector(across, w * width), color, weights);
        const [r0, r1, m0, m1, tip] = [corner(0, 1), corner(0, -1), corner(.5, .75), corner(.5, -.75), corner(1, 0)];
        mesh.quad(r0, m0, m1, r1); mesh.tri(m0, tip, m1);
        mesh.end({ closed: false, outward: () => new Vector3().crossVectors(across, dir) });
      }
    }
  }

  /** The bones of a seal's, sea lion's or otter's rig (marine-rigs.ts): each fore limb's arm and hand, each hind one at its root. */
  function pinnipedBones(parts: { arm: (side: number) => Vector3; hand: (side: number) => Vector3; hind: (side: number) => Vector3; hindParent?: string }) {
    fish.spineBones();
    for (const [name, side] of [['L', 1], ['R', -1]] as const) fish.bones.push(
      { name: `Fore${name}1`, parent: 'Spine1', position: parts.arm(side) }, { name: `Fore${name}2`, parent: `Fore${name}1`, position: parts.hand(side) },
      { name: `Hind${name}`, parent: parts.hindParent ?? 'Tail', position: parts.hind(side) },
    );
    return { mesh, bones: fish.bones };
  }
  return { ...fish, body, knobs, whiskers, pinnipedBones, flukes, limbs, cetaceanBones };
}

export type MammalPart = 'dorsal' | 'flipper' | 'fluke';
type Edges = { front: Points; trail: Points; thickness?: number };
export type TracedWhale = Omit<FishShape, 'rig'> & {
  rig: CetaceanRig;
  /** Drawn in the side view, each edge from its root (inside the back) to the tip. */
  dorsal?: Edges & { stations?: number; chordPoints?: number };
  /** Drawn flat, as [back along the body, out from it] from `root` (in the side view). */
  flipper: { front: Edge; trail: Edge; thickness?: number; root: readonly [number, number]; droop: number; sweep?: number; curl?: number; twist?: number; stations?: number; chordPoints?: number; even?: boolean };
  /** Half of them from above, as [back along the body, out from the middle]. */
  flukes: Edges & { y?: number; arch?: number; stations?: number };
  /** A fin's colour: `u` across it (front to trailing edge), `v` out to its tip, and its lower face. */
  fin: (part: MammalPart, u: number, v: number, under: boolean, x: number, y: number) => RGB;
  eye: { at: readonly [number, number]; radius: number; rings: readonly (readonly [number, RGB])[]; dome?: number; sink?: number };
  extra?: (whale: MammalContext) => void;
};

/** A whole whale or dolphin from its traced parts. */
export function tracedWhale(design: TracedWhale) {
  const whale = mammalContext(design), { dorsal, flipper } = design;
  whale.body();
  if (dorsal) whale.blade({ thickness: .018, ...dorsal, paint: (u, v, x, y) => design.fin('dorsal', u, v, false, x, y) });
  const flippers = whale.limbs({ thickness: .016, ...flipper, skin: (body, v, left) => blendSkins(body, { [left ? 'PectoralL' : 'PectoralR']: 1 }, smoothstep(.1, .5, v)), paint: (u, v, under) => design.fin('flipper', u, v, under, 0, 0) }).roots;
  const flukes = whale.flukes({ thickness: .02, ...design.flukes, paint: (u, v, under) => design.fin('fluke', u, v, under, 0, 0) });
  whale.eye(design.eye);
  design.extra?.(whale);
  return whale.cetaceanBones({ flukes, flippers });
}

/** Weights that give a limb to its own bones from its root outward: `arm`, then `hand` past `wrist` (each a share of its length). */
export const limb = (base: Skin, v: number, arm: string, hand?: string, wrist = .4): Skin => {
  const weights = blendSkins(base, { [arm]: 1 }, smoothstep(.05, .25, v));
  return hand ? blendSkins(weights, { [hand]: 1 }, smoothstep(wrist - .1, wrist + .12, v)) : weights;
};

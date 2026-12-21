/**
 * Shared shark construction (also used for the dolphin's body). A species design
 * supplies its own proportions, fin outlines, tail and markings; this module lofts
 * the body, attaches fins so their roots are buried in the skin, paints markings
 * as thin conforming decals and places the swim rig's spine bones.
 */
import { Vector3 } from 'three';
import type { CetaceanRig, PinnipedRig, SharkRig } from '../../../src/lib/marine-rigs';
import { blendSkins, chainSkin, clamp, curve, fin, MeshBuilder, mix, smoothstep, TAU, type RGB, type RGBA, type Skin } from './kit';
import type { Cell } from './sheet';
import type { BoneSpec } from './export';

export type Points = readonly (readonly [number, number])[];
/** A measure along the body: points to draw a smooth curve through, or the curve itself. */
export type Profile = Points | ((s: number) => number);
const along = (profile: Profile) => (typeof profile === 'function' ? profile : curve(profile));

export type SharkDesign = {
  /** The spine joints the body is skinned to (a dolphin's body is lofted the same way). */
  rig: Pick<SharkRig | CetaceanRig | PinnipedRig, 'joints'>;
  /** Z of the snout tip; the model origin sits near the center of mass. */
  nose: number;
  /** Axial position where the body loft ends inside the caudal fin. */
  bodyEnd: number;
  /** Cross-section control points along the body: [s, value]. */
  width: Profile; top: Profile; bottom: Profile; center: Profile;
  /** Superellipse exponents: 2 is elliptical, higher is boxier. */
  squareTop: Profile; squareBottom: Profile;
  /** Lateral keel on the caudal peduncle. */
  keel?: Profile;
  /** Low longitudinal ridges: angle from the dorsal midline and height along the body. */
  ridges?: { angle: number; height: Points }[];
  /** Lumps in the skin: how far it stands out (a share of its own reach from the axis) at a place on the body. */
  bumps?: (s: number, theta: number) => number;
  /** Blunt fronts close with a domed face instead of a point. */
  frontDome?: number;
  rings: number;
  columnsAbove: number;
  columnsBelow: number;
  /** Angle from the dorsal midline where the dark back meets the pale belly. */
  boundary: (s: number) => number;
  /** Half-width of the aligned column pair at the boundary; small values give a crisp edge. */
  boundaryGap: number;
  /** The skin's colour: at every texel of the body's picture (sheet.ts), so a marking is as crisp as it is drawn. */
  paint: (s: number, theta: number, p: Vector3) => RGB;
  /** The texels of the body's picture: along it and round one side of it (512 by 144 if left out). */
  texels?: readonly [number, number];
};

export type SharkContext = ReturnType<typeof sharkContext>;

export function sharkContext(design: SharkDesign) {
  const mesh = new MeshBuilder();
  const bones: BoneSpec[] = [];
  const width = along(design.width), top = along(design.top), bottom = along(design.bottom), center = along(design.center);
  const squareTop = along(design.squareTop), squareBottom = along(design.squareBottom);
  const keel = design.keel ? along(design.keel) : null;
  const ridges = (design.ridges ?? []).map((r) => ({ angle: r.angle, height: curve(r.height) }));
  const [root, spine2, rearBody, tailBase, tail] = design.rig.joints;
  const chainJoints = [0, root, spine2, rearBody, tailBase, tail];
  const chainNames = ['Head', 'Spine1', 'Spine2', 'RearBody', 'TailBase', 'Tail'];
  const z = (s: number) => design.nose - s;
  const sOf = (zz: number) => design.nose - zz;

  /** Body surface at axial position s and angle theta (0 = dorsal midline, +pi/2 = left flank). */
  function raw(s: number, theta: number) {
    const sinT = Math.sin(theta), cosT = Math.cos(theta);
    const up = cosT >= 0;
    const e = 2 / (up ? squareTop(s) : squareBottom(s));
    const h = up ? top(s) : bottom(s);
    let x = width(s) * Math.sign(sinT) * Math.abs(sinT) ** e;
    let y = center(s) + h * Math.sign(cosT) * Math.abs(cosT) ** e;
    if (keel) x += keel(s) * Math.sign(sinT) * Math.abs(sinT) ** 24;
    for (const ridge of ridges) {
      const folded = Math.abs(Math.atan2(sinT, cosT));
      const bump = ridge.height(s) * Math.exp(-(((folded - ridge.angle) / .05) ** 2));
      x += bump * sinT; y += bump * cosT;
    }
    if (design.bumps) { const out = 1 + design.bumps(s, theta); x *= out; y = center(s) + (y - center(s)) * out; }
    return new Vector3(x, y, z(s));
  }
  function normal(s: number, theta: number) {
    const ds = .0025, dt = .012;
    const a = raw(Math.min(design.bodyEnd, s + ds), theta).sub(raw(Math.max(0, s - ds), theta));
    const b = raw(s, theta + dt).sub(raw(s, theta - dt));
    const n = b.cross(a).normalize();
    const p = raw(s, theta);
    if (n.dot(new Vector3(p.x, p.y - center(s), 0)) < 0) n.negate();
    return n;
  }
  const surface = (s: number, theta: number, lift = 0) => raw(s, theta).addScaledVector(normal(s, theta), lift);
  const skin = (s: number): Skin => chainSkin(s, chainJoints, chainNames, 1);
  const fold = (theta: number) => Math.abs(Math.atan2(Math.sin(theta), Math.cos(theta)));
  const yTop = (s: number) => center(s) + top(s);
  const yBottom = (s: number) => center(s) - bottom(s);

  // The body's picture: along it from the snout, the head given more than its share, and round one side of it (the other mirrors it).
  const HEAD = .35, front = -(design.frontDome ?? 0);
  const across = (s: number) => { const t = clamp((s - front) / (design.bodyEnd - front)); return t + HEAD * Math.sin(Math.PI * t) / Math.PI; };
  const picture = (() => {
    // (`across` inverted, by table)
    const table = Array.from({ length: 1025 }, (_, i) => across(front + (design.bodyEnd - front) * i / 1024)), most = table[1024];
    const scale = (u: number) => {
      const target = u * most;
      let low = 0, high = 1024;
      while (high - low > 1) { const middle = (low + high) >> 1; if (table[middle] <= target) low = middle; else high = middle; }
      return front + (design.bodyEnd - front) * (low + (target - table[low]) / Math.max(1e-9, table[high] - table[low])) / 1024;
    };
    return { u: (s: number) => across(s) / most, s: scale };
  })();
  /** A point of the body's skin, the domed face before s = 0 included. */
  const at = (s: number, theta: number) => {
    if (s >= 0 || !design.frontDome) return raw(Math.max(s, 0), theta);
    const edge = raw(0, theta), scale = Math.sqrt(Math.max(0, 1 + s / design.frontDome));
    return new Vector3(edge.x * scale, center(0) + (edge.y - center(0)) * scale, z(s));
  };
  /** Markings drawn over the painted skin, lowest first: each within a stretch of the body, its cover (0 to 1) at a point of the skin. */
  type Marking = { from: number; to: number; lift: number; color: RGB; cover: (p: Vector3, s: number, theta: number, texel: number) => number };
  const markings: Marking[] = [];
  const [texelsAlong, texelsRound] = design.texels ?? [512, 144];
  const cell: Cell = mesh.sheet.cell(0, 0, (u, v) => {
    const s = picture.s(u), theta = v * Math.PI;
    return design.paint(Math.max(s, 0), theta, at(s, theta));
  }, [texelsAlong, texelsRound]);
  cell.over.push((texels) => {
    if (!markings.length) return;
    const points: Vector3[] = [], ss = Array.from({ length: texelsAlong }, (_, i) => picture.s(i / (texelsAlong - 1)));
    for (let j = 0; j < texelsRound; j++) for (let i = 0; i < texelsAlong; i++) points.push(at(ss[i], Math.PI * j / (texelsRound - 1)));
    for (const { from, to, color, cover } of [...markings].sort((a, b) => a.lift - b.lift)) {
      for (let i = 0; i < texelsAlong; i++) {
        if (ss[i] < from || ss[i] > to) continue;
        const wide = Math.abs(ss[Math.min(texelsAlong - 1, i + 1)] - ss[Math.max(0, i - 1)]) / 2;
        for (let j = 0; j < texelsRound; j++) {
          const p = points[j * texelsAlong + i], high = points[Math.min(texelsRound - 1, j + 1) * texelsAlong + i].distanceTo(points[Math.max(0, j - 1) * texelsAlong + i]) / 2;
          const c = cover(p, ss[i], Math.PI * j / (texelsRound - 1), Math.max(wide, high));
          if (c <= 0) continue;
          const k = (j * texelsAlong + i) * 4;
          for (let n = 0; n < 3; n++) texels[k + n] += (color[n] - texels[k + n]) * c;
        }
      }
    }
  });
  const place = (s: number, theta: number): [Cell, number, number] => [cell, picture.u(s), fold(theta) / Math.PI];

  function body() {
    mesh.begin();
    const n = design.rings, m = 2 * (design.columnsAbove + design.columnsBelow);
    // Denser rings at the snout and peduncle where the outline turns fastest.
    const ss = Array.from({ length: n }, (_, j) => {
      const t = j / (n - 1);
      return design.bodyEnd * (.55 * t + .45 * (1 - Math.cos(Math.PI * t)) / 2 - .02 * Math.sin(TAU * t));
    });
    ss[0] = design.frontDome ? 0 : .0025;
    // The snout: a point, or a domed face for broad blunt heads.
    if (design.frontDome) ss.unshift(...[.3, .66].map((scale) => -design.frontDome! * (1 - scale * scale)));
    const white: RGB = [1, 1, 1];
    const rows = ss.map((s) => Array.from({ length: m }, (_, k) => {
      const theta = TAU * k / m;
      return mesh.vertex(at(s, theta), white, skin(Math.max(0, s)), undefined, place(s, theta));
    }));
    for (let j = 0; j < rows.length - 1; j++) {
      for (let k = 0; k < m; k++) mesh.quad(rows[j][k], rows[j][(k + 1) % m], rows[j + 1][(k + 1) % m], rows[j + 1][k]);
    }
    const tip = mesh.vertex(new Vector3(0, center(0), z(front)), white, skin(0), undefined, place(front, Math.PI / 2));
    for (let k = 0; k < m; k++) mesh.tri(tip, rows[0][(k + 1) % m], rows[0][k]);
    const last = rows[rows.length - 1];
    const e = mesh.vertex(new Vector3(0, center(design.bodyEnd), z(design.bodyEnd) - .004), white, skin(design.bodyEnd), undefined, place(design.bodyEnd, Math.PI / 2));
    for (let k = 0; k < m; k++) mesh.tri(e, last[k], last[(k + 1) % m]);
    mesh.end();
  }

  /**
   * A fin on the dorsal or ventral midline, outlined by its leading and trailing
   * edges as axial positions against height above (or below) the skin.
   */
  function midlineFin(options: {
    le: Points; te: Points; height: number; thickness: number; ventral?: boolean; bone?: string; stations?: number;
    color: (p: Vector3, v: number, u: number) => RGB; sink?: number;
    /** Points along each section (default 6); a long-based fin such as a sailfish's sail needs more to follow the back. */
    chordPoints?: number;
  }) {
    const le = curve(options.le), te = curve(options.te);
    const sink = options.sink ?? .012;
    const sign = options.ventral ? -1 : 1;
    const at = (s: number, h: number) => new Vector3(0, (options.ventral ? yBottom(s) : yTop(s)) + sign * h, z(s));
    const height = (v: number) => -sink + v * (options.height + sink);
    fin(mesh, {
      stations: options.stations ?? 7,
      chordPoints: options.chordPoints,
      le: (v) => at(le(height(v)), height(v)),
      te: (v) => at(te(height(v)), height(v)),
      thickness: (v) => options.thickness * (1 - .75 * v),
      side: new Vector3(1, 0, 0),
      color: options.color,
      skin: (p, v) => {
        const base = skin(sOf(p.z));
        return options.bone ? blendSkins(base, { [options.bone]: 1 }, smoothstep(.12, .55, v)) : base;
      },
    });
    const baseS = (le(0) + te(0)) / 2;
    return { base: at(baseS, 0), baseS };
  }

  /**
   * A paired fin rooted on the flank at angle `theta`. The outline is drawn in
   * the fin plane: axial offset behind the root's leading edge against span.
   */
  function pairedFin(options: {
    rootS: number; theta: number; le: Points; te: Points; span: number; droop: number; thickness: number;
    bone?: (left: boolean) => string; color: (p: Vector3, v: number, u: number, left: boolean, face: number) => RGB; stations?: number;
    sweep?: number; sink?: number;
  }) {
    const le = curve(options.le), te = curve(options.te);
    const sink = options.sink ?? .015;
    const roots: Vector3[] = [], cells: Cell[] = [];
    for (const left of [true, false]) {
      const side = left ? 1 : -1;
      const theta = side * options.theta;
      const origin = surface(options.rootS, theta, 0).addScaledVector(normal(options.rootS, theta), -sink);
      const out = new Vector3(side * Math.cos(options.droop), -Math.sin(options.droop), 0).normalize();
      const back = new Vector3(0, 0, -1).applyAxisAngle(new Vector3(0, 1, 0), -side * (options.sweep ?? 0));
      const at = (b: number) => origin.clone().addScaledVector(out, b);
      const span = (v: number) => v * (options.span + sink);
      fin(mesh, {
        stations: options.stations ?? 7, cells,
        le: (v) => at(span(v)).addScaledVector(back, le(span(v))),
        te: (v) => at(span(v)).addScaledVector(back, te(span(v))),
        thickness: (v) => options.thickness * (1 - .78 * v),
        side: new Vector3(Math.sin(options.droop) * side, Math.cos(options.droop), 0),
        color: (p, v, u, face) => options.color(p, v, u, left, face),
        skin: (p, v) => {
          const base = skin(sOf(p.z));
          return options.bone ? blendSkins(base, { [options.bone(left)]: 1 }, smoothstep(.1, .5, v)) : base;
        },
      });
      roots.push(origin.clone().addScaledVector(back, (le(0) + te(0)) / 2).addScaledVector(out, sink));
    }
    return roots;
  }

  /**
   * The caudal fin as one fin running from the lower lobe tip to the upper lobe
   * tip. Leading and trailing edges are axial positions against height, so the
   * fork between the lobes falls out of the trailing edge curve.
   */
  function caudalFin(options: {
    le: Points; te: Points; low: number; high: number; thickness: (y: number) => number;
    upperPivot: number; lowerPivot: number; color: (p: Vector3, v: number, u: number) => RGB | RGBA; stations?: number;
  }) {
    const le = curve(options.le), te = curve(options.te);
    const y = (v: number) => options.low + v * (options.high - options.low);
    const axis = center(tail);
    fin(mesh, {
      stations: options.stations ?? 16, rootPoint: true,
      le: (v) => new Vector3(0, y(v), z(le(y(v)))),
      te: (v) => new Vector3(0, y(v), z(te(y(v)))),
      thickness: (v) => options.thickness(y(v)),
      side: new Vector3(1, 0, 0),
      color: options.color,
      skin: (p) => {
        let weights = skin(sOf(p.z));
        weights = blendSkins(weights, { TailUpper: 1 }, smoothstep(options.upperPivot - .02, options.upperPivot + .07, p.y));
        return blendSkins(weights, { TailLower: 1 }, smoothstep(-(options.lowerPivot - .015), -(options.lowerPivot + .05), p.y));
      },
    });
    const pivot = (height: number) => new Vector3(0, height, z((le(height) + te(height)) / 2));
    return { upper: pivot(axis + options.upperPivot), lower: pivot(axis - options.lowerPivot) };
  }

  /**
   * A line painted on the skin through [s, theta] points, `halfWidth` along it (0 to 1). Both flanks are painted alike: the one with
   * positive angles says how, so a line drawn on the other only is that one's twin, and left out. Of two, the one with more `lift` lies on top.
   */
  function ribbon(line: readonly (readonly [number, number])[], halfWidth: (t: number) => number, color: RGB, lift = .001) {
    if (line.every(([, theta]) => Math.sin(theta) < 1e-6 && Math.abs(Math.sin(theta)) > 1e-3)) return;
    const points = line.map(([s, theta]) => at(s, theta)), widths = line.map((_, i) => halfWidth(i / Math.max(1, line.length - 1))), most = Math.max(...widths);
    const reach = most + .01, ss = line.map(([s]) => s), a = new Vector3(), b = new Vector3();
    markings.push({
      from: Math.min(...ss) - reach, to: Math.max(...ss) + reach, lift, color,
      cover: (p, _s, _theta, texel) => {
        let best = -Infinity;
        for (let i = 0; i < points.length - 1; i++) {
          a.subVectors(points[i + 1], points[i]); b.subVectors(p, points[i]);
          const t = clamp(b.dot(a) / Math.max(1e-12, a.lengthSq()));
          best = Math.max(best, widths[i] + (widths[i + 1] - widths[i]) * t - b.addScaledVector(a, -t).length());
        }
        return smoothstep(-.6 * texel, .6 * texel, best);
      },
    });
  }

  /** A round spot painted on the skin, of world radius r at [s, theta], `squash` times as long along the body (both flanks alike: see `ribbon`). */
  function spot(s: number, theta: number, r: number, color: RGB, squash = 1, lift = .001) {
    if (Math.sin(theta) < -1e-3) return;
    const c = at(s, theta);
    markings.push({
      from: s - r * squash - .01, to: s + r * squash + .01, lift, color,
      cover: (p, _s, _theta, texel) => smoothstep(-.6 * texel, .6 * texel, r - Math.hypot(p.x - c.x, p.y - c.y, (p.z - c.z) / squash)),
    });
  }

  /**
   * A pair of eyes; `glint: false` for a layer under another (an iris under its pupil). The layers of an eye placed one over another become one
   * eye, its rings painted on it (kit.ts `eyeball`).
   */
  type Eye = { s: number; theta: number; radius: number; color: RGB; sink?: number; glint?: boolean };
  const eyeLayers: Eye[] = [];
  function eyes(options: Eye) {
    if (!eyeLayers.length) mesh.last(() => {
      const left = [...eyeLayers].sort((a, b) => b.radius - a.radius);
      while (left.length) {
        const outer = left.shift()!, middle = surface(outer.s, outer.theta), layers = [outer];
        for (let i = left.length - 1; i >= 0; i--) if (surface(left[i].s, left[i].theta).distanceTo(middle) < outer.radius) layers.push(...left.splice(i, 1));
        layers.sort((a, b) => b.radius - a.radius);
        eyeball({ s: outer.s, theta: outer.theta, radius: outer.radius, sink: outer.sink, rings: layers.map((one) => [one.radius / outer.radius, one.color] as const) });
      }
    });
    eyeLayers.push(options);
  }
  /**
   * A pair of eyes as they are: a low dome set in the skin, painted with `rings` from the outside in ([share of its radius, colour]: the skin
   * round it, the iris, the pupil last), its iris a little darker at its edge and lit round the pupil, and the light of the sky in it.
   */
  function eyeball(options: { s: number; theta: number; radius: number; rings: readonly (readonly [number, RGB])[]; sink?: number; dome?: number; glint?: number; pupil?: (x: number, y: number) => number }) {
    const { rings, radius } = options, dome = options.dome ?? .5, pupil = rings[rings.length - 1], iris = rings.length > 1 ? rings[rings.length - 2] : null;
    const size = Math.round(clamp(radius * 2 * 900, 16, 72)), soft = 1.4 / size * 2;
    const eye = mesh.sheet.cell(0, 0, (u, v) => {
      const x = u * 2 - 1, y = 1 - v * 2, r = Math.hypot(x, y);
      let color = rings[0][1];
      rings.forEach(([share, ring], i) => {
        const at = i === rings.length - 1 && options.pupil ? options.pupil(x, y) * share : r;
        color = mix(color, ring, i === 0 ? 1 : 1 - smoothstep(share - soft, share + soft, at));
      });
      if (iris && r > pupil[0]) {
        const [outer] = iris, inIris = smoothstep(pupil[0], pupil[0] + 2 * soft, r) * (1 - smoothstep(outer - soft, outer + soft, r));
        const t = (r - pupil[0]) / Math.max(.01, outer - pupil[0]);
        // Darker at its edge, and a bright thread round the pupil.
        color = mix(color, [color[0] * .35, color[1] * .35, color[2] * .35], inIris * .75 * smoothstep(.6, 1, t));
        color = mix(color, [Math.min(1, color[0] * 1.5 + .08), Math.min(1, color[1] * 1.5 + .08), Math.min(1, color[2] * 1.4 + .05)], inIris * .8 * (1 - smoothstep(.02, .3, t)));
      }
      const glint = options.glint ?? .16;
      return mix(color, [1, 1, 1], .95 * (1 - smoothstep(glint - soft, glint + soft, Math.hypot(x - .24, y - .34))) + .25 * (1 - smoothstep(.05, .12, Math.hypot(x + .22, y + .3))));
    }, [size, size]);
    for (const side of [1, -1]) {
      const theta = side * options.theta, n = normal(options.s, theta), c = surface(options.s, theta, -(options.sink ?? .25) * radius * .5), weights = skin(options.s);
      // Forward and up along the skin there.
      const forward = new Vector3(0, 0, 1).addScaledVector(n, -n.z).normalize(), up = new Vector3().crossVectors(n, forward).multiplyScalar(-side).normalize();
      if (up.y < 0) up.negate();
      mesh.begin();
      const count = 14, tiers = 3, top = mesh.vertex(c.clone().addScaledVector(n, radius * dome), [1, 1, 1], weights, n, [eye, .5, .5]);
      let inner: number[] | null = null;
      for (let j = 1; j <= tiers; j++) {
        const phi = Math.PI * .56 * j / tiers, reach = Math.sin(Math.min(phi, Math.PI / 2));
        const ring = Array.from({ length: count }, (_, k) => {
          const a = TAU * k / count, x = Math.cos(a), y = Math.sin(a);
          const out = forward.clone().multiplyScalar(x).addScaledVector(up, y);
          const p = c.clone().addScaledVector(n, radius * dome * Math.cos(phi)).addScaledVector(out, radius * reach);
          return mesh.vertex(p, [1, 1, 1], weights, out.multiplyScalar(Math.sin(phi) * dome).addScaledVector(n, Math.max(.2, Math.cos(phi))).normalize(), [eye, .5 + .5 * x * reach, .5 - .5 * y * reach]);
        });
        for (let k = 0; k < count; k++) {
          const next = (k + 1) % count;
          if (!inner) mesh.tri(top, ring[k], ring[next]); else mesh.quad(inner[k], ring[k], ring[next], inner[next]);
        }
        inner = ring;
      }
      mesh.end({ closed: false, normals: false, outward: () => n });
    }
  }

  function gills(options: { from: number; to: number; count: number; top: number; bottom: number; halfWidth: number; slant: number; color: RGB }) {
    for (const side of [1, -1]) {
      for (let i = 0; i < options.count; i++) {
        const s = options.from + (options.to - options.from) * i / Math.max(1, options.count - 1);
        const line = Array.from({ length: 6 }, (_, j) => {
          const t = j / 5;
          const theta = options.top + (options.bottom - options.top) * t;
          return [s + options.slant * (t - .5) - .004 * Math.sin(Math.PI * t), side * theta] as const;
        });
        ribbon(line, (t) => options.halfWidth * (.45 + .55 * Math.sin(Math.PI * t)), options.color);
      }
    }
  }

  /** Spine bones sit on the body axis at the rig's joints; fin bones sit at their fin bases. */
  function spineBones() {
    const axis = (s: number) => new Vector3(0, center(s), z(s));
    bones.push(
      { name: 'Root', parent: null, position: axis(root) },
      { name: 'Head', parent: 'Root', position: axis(root) },
      { name: 'Spine1', parent: 'Root', position: axis(root) },
      { name: 'Spine2', parent: 'Spine1', position: axis(spine2) },
      { name: 'RearBody', parent: 'Spine2', position: axis(rearBody) },
      { name: 'TailBase', parent: 'RearBody', position: axis(tailBase) },
      { name: 'Tail', parent: 'TailBase', position: axis(tail) },
    );
  }

  return {
    design, mesh, bones, raw, surface, normal, skin, z, sOf, width, top, bottom, center, yTop, yBottom,
    body, midlineFin, pairedFin, caudalFin, ribbon, spot, eyes, eyeball, gills, spineBones, at, place, markings,
  };
}

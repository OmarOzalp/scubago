/**
 * Common seahorse (Hippocampus kuda): upright, in its armour of bony rings. A long, tubular snout under a small dark eye, the head bowed on an arched neck and topped by a
 * low, knobbed coronet; a trunk that swells forward to a keeled belly, knobs along its edges, then the square, ringed tail that narrows and winds round a
 * stem of seagrass. Warm yellow, shaded with orange, freckled finely with brown. Only the little see-through fan on its back and the pair behind its cheeks move.
 * Traced from photographs of its side.
 *
 * Model space: the seagrass' foot at y = -.5, the coronet at y = +.5, the snout toward +z. It stays where it is: the whole of it sways about the stem's foot.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { blendSkins, hex, MeshBuilder, mix, smoothstep, TAU, type RGB, type RGBA, type Skin } from './kit';
import { lay, lumps, mottle, rays, scattered } from './draw';
import { domeEye, patch } from './patch';
import type { BoneSpec } from './export';

const YELLOW = hex('#f9c81a'), LEMON = hex('#ffe56a'), ORANGE = hex('#e8900f'), RUST = hex('#a85a10'), BROWN = hex('#4a2608'), CREAM = hex('#fff0b0'), INK = hex('#0a0705');
const GRASS = hex('#5fa336'), BLADE = hex('#3f7f2b'), TIP = hex('#a9c65a'), SHEATH = hex('#b7b06a');
const RIG = SWIM_RIGS['common-seahorse'] as SharkRig;

/** A place read off the photograph (shares of its width, y down) on the model. */
const at = (x: number, y: number, side = 0) => new Vector3(side * .58, .5 - (y - .035) * .58, (.43 - x) * .58);
/** Ribs down the animal: the back's edge, the belly's edge and half its width, from the tip of the snout over the bowed head and down to the tail. */
const RIBS: readonly (readonly [back: readonly [number, number], front: readonly [number, number], wide: number])[] = [
  [[.066, .41], [.103, .443], .022], [[.082, .393], [.128, .44], .03], [[.112, .374], [.158, .419], .0265], [[.146, .349], [.19, .394], .026], [[.17, .322], [.22, .37], .029],
  [[.176, .286], [.255, .348], .041], [[.182, .23], [.3, .334], .058], [[.2, .173], [.342, .33], .072], [[.237, .126], [.378, .326], .083], [[.286, .092], [.398, .318], .086], [[.35, .078], [.405, .33], .078],
  [[.418, .088], [.402, .34], .07], [[.482, .113], [.395, .35], .069], [[.54, .158], [.383, .362], .073], [[.577, .218], [.363, .382], .08], [[.592, .29], [.334, .41], .088], [[.592, .365], [.298, .443], .096],
  [[.584, .44], [.262, .486], .101], [[.573, .512], [.234, .536], .102], [[.565, .582], [.222, .592], .1], [[.562, .65], [.231, .65], .097], [[.566, .714], [.247, .712], .092], [[.578, .774], [.274, .782], .086],
  [[.598, .83], [.318, .856], .077], [[.624, .882], [.384, .93], .067], [[.655, .934], [.462, .985], .059], [[.688, .99], [.532, 1.034], .055], [[.716, 1.054], [.582, 1.088], .053], [[.734, 1.125], [.609, 1.143], .051],
  [[.738, 1.198], [.616, 1.198], .049], [[.73, 1.262], [.614, 1.252], .047],
];
/** The seagrass stem the tail winds round: where it stands, and how thick it is. */
const STEM = { x: .545, radius: .024 };
const WIND = { turns: 1.55, from: 1.3, drop: .3, thick: [.056, .021] as const };

type Rib = { c: Vector3; up: Vector3; side: Vector3; deep: number; wide: number };
const smoothRib = (get: (i: number) => number, t: number) => {
  const i = Math.min(RIBS.length - 2, Math.floor(t)), f = t - i, p = [i - 1, i, i + 1, i + 2].map((k) => get(Math.max(0, Math.min(RIBS.length - 1, k))));
  return .5 * (2 * p[1] + (p[2] - p[0]) * f + (2 * p[0] - 5 * p[1] + 4 * p[2] - p[3]) * f * f + (3 * p[1] - p[0] - 3 * p[2] + p[3]) * f ** 3);
};
/** The animal's middle line: `t` runs over the ribs (0 to 1), then round the stem (1 to 2). */
function spine(t: number): Rib {
  const planar = (u: number): Rib => {
    const k = u * (RIBS.length - 1), back = at(smoothRib((i) => RIBS[i][0][0], k), smoothRib((i) => RIBS[i][0][1], k)), front = at(smoothRib((i) => RIBS[i][1][0], k), smoothRib((i) => RIBS[i][1][1], k));
    return { c: back.clone().add(front).multiplyScalar(.5), up: back.clone().sub(front).normalize(), side: new Vector3(1, 0, 0), deep: back.distanceTo(front) / 2, wide: smoothRib((i) => RIBS[i][2], k) * .58 };
  };
  const wound = (u: number): Rib => {
    const thick = WIND.thick[0] + (WIND.thick[1] - WIND.thick[0]) * u ** .9, a = TAU * WIND.turns * u, reach = STEM.radius + thick * .92 + .03 * smoothstep(.12, 0, u), out = new Vector3(Math.sin(a), 0, -Math.cos(a));
    const y = WIND.from + WIND.drop * u ** .8, c = at(STEM.x, y).addScaledVector(out, reach * .58);
    // (the last of it lets go of the stem, and its tip curls up)
    const loose = smoothstep(.86, 1, u); c.addScaledVector(out, .03 * loose); c.y += .03 * loose;
    return { c, up: out, side: new Vector3(), deep: thick * .58, wide: thick * .55 };
  };
  if (t >= 1.12) return wound((t - 1) / 1);
  if (t <= 1) return planar(t);
  // Between the two, the tail swings in behind the stem.
  const a = planar(1), b = wound(.12), f = (t - 1) / .12, before = planar(.985), after = wound(.135), h = a.c.distanceTo(b.c);
  const m0 = a.c.clone().sub(before.c).normalize().multiplyScalar(h), m1 = after.c.clone().sub(b.c).normalize().multiplyScalar(h);
  const c = a.c.clone().multiplyScalar(2 * f ** 3 - 3 * f ** 2 + 1).addScaledVector(m0, f ** 3 - 2 * f ** 2 + f).addScaledVector(b.c, -2 * f ** 3 + 3 * f ** 2).addScaledVector(m1, f ** 3 - f ** 2);
  return { c, up: a.up.clone().lerp(b.up, f).normalize(), side: new Vector3(), deep: a.deep + (b.deep - a.deep) * f, wide: a.wide + (b.wide - a.wide) * f };
}

export function buildCommonSeahorse() {
  const mesh = new MeshBuilder(), foot = at(STEM.x, 1.759);
  // The bones: everything hangs from the stem's foot; the trunk turns a little on the tail, and the head on the neck.
  const joints: [name: string, parent: string, place: Vector3][] = [
    ['Spine1', 'Root', at(.66, 1.12)], ['Spine2', 'Spine1', at(.5, .82)], ['RearBody', 'Spine2', at(.42, .6)], ['TailBase', 'RearBody', at(.44, .42)], ['Tail', 'TailBase', at(.47, .3)], ['Head', 'Tail', at(.43, .22)],
  ];
  const chain = ['Root', 'Spine1', 'Spine2', 'RearBody', 'TailBase', 'Tail', 'Head'], places = [1.05, .9, .74, .58, .47, .4, .3];
  const skin = (t: number): Skin => {
    for (let i = 0; i < places.length - 1; i++) if (t > places[i + 1]) return i === 0 && t >= places[0] ? { Root: 1 } : blendSkins({ [chain[i + 1]]: 1 }, { [chain[i]]: 1 }, smoothstep(places[i + 1], places[i], t));
    return { Head: 1 };
  };

  // Its rings: eleven down the trunk from the neck, then the tail's, each narrower than the last: two rows of corners a ring, over its rib and in the groove after it.
  const NECK = .36, HIP = .8, stations: { t: number; ring: number }[] = [];
  for (const k of [0, .7, 1.5, 2.4, 3.3, 4.2, 5, 5.8, 6.6, 7.4, 8.2, 9, 9.8]) stations.push({ t: k / (RIBS.length - 1), ring: .5 });
  const edges = [...Array.from({ length: 12 }, (_, i) => NECK + (HIP - NECK) * i / 11)];
  for (let step = .038; edges[edges.length - 1] < 1.955; step = Math.max(.027, step * .985)) edges.push(edges[edges.length - 1] + step * (edges[edges.length - 1] > 1.1 ? 1.12 : 1));
  for (let i = 0; i < edges.length - 1; i++) stations.push({ t: edges[i], ring: 0 }, { t: (edges[i] + edges[i + 1]) / 2, ring: 1 });
  stations.push({ t: 1.985, ring: .4 }, { t: 1.999, ring: 0 });
  const SIDES = 16, armour = (t: number) => smoothstep(.3, .4, t), tailward = (t: number) => smoothstep(.76, .92, t);
  /** The skin at `t` along it, `a` round it from the back's edge; `ring` 1 on a ring's rib. */
  function skinAt(t: number, a: number, ring: number) {
    const rib = spine(t), ahead = spine(Math.min(1.999, t + .004)).c.sub(spine(Math.max(0, t - .004)).c).normalize(), up = rib.up.clone().addScaledVector(ahead, -rib.up.dot(ahead)).normalize(), side = up.clone().cross(ahead).normalize();
    const square = tailward(t), c = Math.cos(a), s = Math.sin(a), power = .92 - .3 * square;
    // Ridges run down it: along the back, the belly and the flanks on the trunk; at the tail's four corners. A knob where each ring crosses one.
    const ridge = (1 - square) * (.5 + .5 * Math.cos(a * 6)) + square * (.5 - .5 * Math.cos(a * 4)), rows = armour(t);
    const grow = 1 + rows * ((.035 + .05 * square) * (ring - .4) + (.06 + .07 * square) * (ridge - .4) * (.35 + .65 * ring)) * (1 - .6 * smoothstep(1.5, 1.95, t));
    const end = t > 1.9 ? Math.sqrt(Math.max(.02, 1 - ((t - 1.9) / .1) ** 2)) : t < .008 ? .72 : 1;
    return rib.c.clone().addScaledVector(up, Math.sign(c) * Math.abs(c) ** power * rib.deep * grow * end).addScaledVector(side, Math.sign(s) * Math.abs(s) ** power * rib.wide * grow * end);
  }
  // How far each place is along it, and half its girth: the picture gives the head more than its share, and marks are laid by true distance.
  const STEPS = 400, run = [0], half = Array.from({ length: STEPS + 1 }, (_, i) => { const rib = spine(Math.min(1.999, 2 * i / STEPS)); return 1.62 * (rib.deep + rib.wide); });
  for (let i = 1, last = spine(0).c; i <= STEPS; i++) { const c = spine(Math.min(1.999, 2 * i / STEPS)).c, dense = 2 * i / STEPS < .36 ? 1.9 : 1; run.push(run[i - 1] + c.distanceTo(last) * dense); last = c; }
  const look = (table: number[], x: number) => { const k = Math.max(0, Math.min(STEPS - 1e-6, x * STEPS / 2)), i = Math.floor(k); return table[i] + (table[i + 1] - table[i]) * (k - i); };
  const along = (t: number) => look(run, t) / run[STEPS], back = (u: number) => { let low = 0, high = STEPS; const goal = u * run[STEPS]; while (high - low > 1) { const m = (low + high) >> 1; if (run[m] <= goal) low = m; else high = m; } return 2 * (low + (goal - run[low]) / Math.max(1e-9, run[high] - run[low])) / STEPS; };
  const beat = (t: number) => { let i = 0; while (i < edges.length - 2 && t > edges[i + 1]) i++; return (t - edges[i]) / (edges[i + 1] - edges[i]); };
  const ringLong = (t: number) => { let i = 0; while (i < edges.length - 2 && t > edges[i + 1]) i++; return look(run, edges[i + 1]) - look(run, edges[i]); };
  const cell = mesh.sheet.cell(0, 0, (u, v) => {
    const t = back(u), g = look(half, t), q = look(run, t) / (t < .36 ? 1.9 : 1), w = v * g, trunk = armour(t);
    let c = mix(YELLOW, LEMON, .8 * smoothstep(.62, .95, v) + .25 * mottle(q * 26, w * 26, 3));
    c = mix(c, ORANGE, .75 * smoothstep(.42, .04, v) + .4 * smoothstep(.1, .55, mottle(q * 15, w * 15, 8)));
    // Broad, soft saddles over the back.
    c = mix(c, RUST, .5 * smoothstep(.15, .6, lumps(q * 13, 2.5, 5)) * smoothstep(.55, .1, v) * smoothstep(.2, .36, t));
    // The grooves between the rings, and the ridges' pale knobs.
    const f = beat(t), square = tailward(t), ridge = (1 - square) * (.5 + .5 * Math.cos(v * Math.PI * 6)) + square * (.5 - .5 * Math.cos(v * Math.PI * 4));
    if (t > .36) {
      c = mix(c, RUST, trunk * .62 * smoothstep(.2, .03, Math.min(f, 1 - f)));
      const lines = square > .5 ? [.25, .75] : [0, 1 / 3, 2 / 3, 1], off = Math.min(...lines.map((line) => Math.abs(v - line))) * g, knob = Math.hypot(off, (f - .5) * ringLong(t));
      c = mix(c, LEMON, trunk * .35 * smoothstep(.5, .95, ridge)); c = lay(c, CREAM, .0085 * smoothstep(0, .13, g) - knob, .0035, .85 * trunk);
    }
    // Fine brown freckles, and fine pale ones.
    const dark = scattered(q / .0105, w / .0105, 11, .9), pale = scattered(q / .015, w / .015, 21, .9);
    c = lay(c, BROWN, .2 * (dark.own > .4 ? 1 : 0) - dark.near, .08, .62); c = lay(c, CREAM, .16 - pale.near, .08, .5);
    // The head: the gill cover's round plate, lines fanning from the eye, the mouth at the snout's end.
    const cheek = Math.hypot((t - .235) / .062, (v - .62) / .21);
    c = mix(c, LEMON, .45 * smoothstep(1, .5, cheek) * smoothstep(.34, .26, t)); c = lay(c, RUST, .05 - Math.abs(cheek - 1), .06, .7 * smoothstep(.1, .2, t) * smoothstep(.33, .28, t));
    c = mix(c, ORANGE, .4 * smoothstep(.13, .1, t) * smoothstep(.03, .07, t) * smoothstep(.75, .35, v));
    return lay(c, BROWN, .006 - t, .004, .9);
  }, [512, 104]);
  mesh.begin();
  const rows = stations.map(({ t, ring }) => Array.from({ length: SIDES }, (_, k) => {
    const a = TAU * k / SIDES;
    return mesh.vertex(skinAt(t, a, ring), [1, 1, 1], skin(t), undefined, [cell, along(t), 1 - Math.abs(1 - 2 * k / SIDES)]);
  }));
  for (let j = 0; j < rows.length - 1; j++) for (let k = 0; k < SIDES; k++) mesh.quad(rows[j][k], rows[j][(k + 1) % SIDES], rows[j + 1][(k + 1) % SIDES], rows[j + 1][k]);
  const mouth = mesh.vertex(spine(0).c, [1, 1, 1], { Head: 1 }, undefined, [cell, 0, .5]), end = mesh.vertex(spine(1.999).c, [1, 1, 1], { Root: 1 }, undefined, [cell, 1, .5]);
  for (let k = 0; k < SIDES; k++) { mesh.tri(mouth, rows[0][(k + 1) % SIDES], rows[0][k]); mesh.tri(end, rows[rows.length - 1][k], rows[rows.length - 1][(k + 1) % SIDES]); }
  mesh.end();

  // The coronet: a short crown of five blunt points; and the small spines over the eye, on the brow and on the cheek.
  const thorn = (root: Vector3, tip: Vector3, wide: number, colour: RGB, weights: Skin) => {
    const axis = tip.clone().sub(root).normalize(), u = new Vector3(1, 0, .01).addScaledVector(axis, -axis.x).normalize(), v = axis.clone().cross(u);
    mesh.begin();
    const ring = [0, 1, 2, 3].map((k) => mesh.vertex(root.clone().addScaledVector(u, Math.cos(TAU * k / 4) * wide).addScaledVector(v, Math.sin(TAU * k / 4) * wide), colour, weights)), top = mesh.vertex(tip, colour, weights);
    for (let k = 0; k < 4; k++) mesh.tri(ring[k], ring[(k + 1) % 4], top);
    mesh.end({ closed: false, outward: (i) => mesh.point(i).sub(root) });
  };
  const crown = at(.318, .098), KNOB = mix(YELLOW, LEMON, .7), stem = mix(YELLOW, ORANGE, .45);
  patch(mesh, {
    cols: 10, rows: 3, texels: [20, 12], skin: () => ({ Head: 1 }), outward: (p) => p.clone().sub(crown).setY(.02),
    at: (u, v) => { const a = TAU * u, r = (.02 + .012 * (1 - v) ** 2 + .007 * v * (.5 + .5 * Math.cos(a * 5))) * (v > .99 ? 1.05 : 1); return crown.clone().add(new Vector3(Math.sin(a) * r, .027 * v + .004 * Math.cos(a * 5) * v, Math.cos(a) * r - .006 * v)); },
    paint: (_u, v) => mix(stem, KNOB, v),
  });
  for (let k = 0; k < 5; k++) { const a = TAU * k / 5; thorn(crown.clone().add(new Vector3(Math.sin(a) * .02, .019, Math.cos(a) * .02 - .005)), crown.clone().add(new Vector3(Math.sin(a) * .034, .033, Math.cos(a) * .034 - .01)), .0115, KNOB, { Head: 1 }); }
  mesh.begin();
  const lid = mesh.vertex(crown.clone().add(new Vector3(0, .031, -.006)), stem, { Head: 1 }), rim = Array.from({ length: 8 }, (_, k) => mesh.vertex(crown.clone().add(new Vector3(Math.sin(TAU * k / 8) * .0265, .0275, Math.cos(TAU * k / 8) * .0265 - .006)), mix(stem, ORANGE, .5), { Head: 1 }));
  for (let k = 0; k < 8; k++) mesh.tri(lid, rim[k], rim[(k + 1) % 8]);
  mesh.end({ closed: false, outward: () => new Vector3(0, 1, 0) });
  thorn(at(.19, .215), at(.166, .19), .011, KNOB, { Head: 1 });
  thorn(at(.183, .3), at(.16, .29), .008, KNOB, { Head: 1 });
  for (const side of [1, -1]) { thorn(at(.245, .218, side * .055), at(.238, .194, side * .08), .009, KNOB, { Head: 1 }); }

  // The eyes: small domes on turrets, gold, with a dark pupil.
  let eye;
  for (const side of [1, -1]) {
    const out = new Vector3(side, .12, .2).normalize();
    eye = domeEye(mesh, {
      center: at(.229, .283, side * .046), out, radius: .0165, height: .78, skin: { Head: 1 }, cell: eye, texels: 40,
      paint: (x, y, r) => {
        let c = mix(RUST, ORANGE, smoothstep(1, .8, r)); c = lay(c, mix(hex('#ffd34d'), hex('#c2571a'), .5 + .5 * Math.sin(Math.atan2(y, x) * 11)), .8 - r, .05);
        c = lay(c, INK, .47 - r, .05); return lay(c, [1, 1, 1], .15 - Math.hypot(x - .2, y - .26), .05);
      },
    });
  }

  // The fins: a little fan in the small of its back, and one behind each cheek, clear between their rays.
  const fan = (options: { from: Vector3; to: Vector3; reach: (t: number) => Vector3; count: number; weights: (v: number) => Skin; facing: Vector3; texels: readonly [number, number] }) => patch(mesh, {
    cols: 7, rows: 2, texels: options.texels, skin: (_p, _u, v) => options.weights(v), outward: () => options.facing,
    at: (u, v) => options.from.clone().lerp(options.to, u).addScaledVector(options.reach(u), v),
    paint: (u, v) => [...mix(mix(LEMON, CREAM, .5), RUST, .75 * smoothstep(.62, .7, v) * smoothstep(.86, .78, v)), .3 + .55 * rays(u, options.count) + .25 * smoothstep(.9, 1, v)] as RGBA,
  });
  const reachBack = (t: number) => new Vector3(0, .012 - .05 * t, -.052 * Math.sin(Math.PI * (.14 + .74 * t)) ** .8 - .008);
  fan({ from: at(.555, .575), to: at(.598, .78), reach: reachBack, count: 17, weights: (v) => blendSkins(skin(.67), { TailUpper: 1 }, smoothstep(.05, .7, v)), facing: new Vector3(1, 0, 0), texels: [96, 40] });
  for (const side of [1, -1]) {
    const bone = side > 0 ? 'PectoralL' : 'PectoralR';
    fan({ from: at(.448, .2, side * .062), to: at(.438, .285, side * .066), reach: (t) => new Vector3(side * .03, .016 - .034 * t, -.036 * Math.sin(Math.PI * (.2 + .6 * t))), count: 11, weights: (v) => blendSkins({ Tail: 1 }, { [bone]: 1 }, smoothstep(.02, .5, v)), facing: new Vector3(side, 0, .5), texels: [48, 32] });
  }

  // The seagrass: a short sheathed stem, and long strap leaves fanning from it, clear of the animal.
  const leaf = (points: readonly Vector3[], wide: number, twist: number, weights: (t: number) => Skin, seed: number) => {
    const spots = (t: number) => { const k = t * (points.length - 1), i = Math.min(points.length - 2, Math.floor(k)), f = k - i, p = [i - 1, i, i + 1, i + 2].map((n) => points[Math.max(0, Math.min(points.length - 1, n))]); return new Vector3(...(['x', 'y', 'z'] as const).map((n) => .5 * (2 * p[1][n] + (p[2][n] - p[0][n]) * f + (2 * p[0][n] - 5 * p[1][n] + 4 * p[2][n] - p[3][n]) * f * f + (3 * p[1][n] - p[0][n] - 3 * p[2][n] + p[3][n]) * f ** 3)) as [number, number, number]); };
    const across = new Vector3(Math.cos(twist), 0, Math.sin(twist));
    patch(mesh, {
      cols: 2, rows: 9, texels: [14, 120], skin: (_p, _u, v) => weights(v), outward: () => new Vector3(-Math.sin(twist), .2, Math.cos(twist)),
      at: (u, v) => spots(v).addScaledVector(across, (u - .5) * 2 * wide * Math.sqrt(Math.max(0, 1 - ((v - .8) / .2 > 0 ? (v - .8) / .2 : 0) ** 2)) * (.7 + .3 * smoothstep(0, .2, v))).addScaledVector(new Vector3(-Math.sin(twist), 0, Math.cos(twist)), .35 * wide * (1 - (2 * u - 1) ** 2)),
      paint: (u, v) => { let c = mix(mix(SHEATH, BLADE, smoothstep(.02, .14, v)), GRASS, .5 + .5 * lumps(v * 9 + seed, u * 2, seed)); c = mix(c, TIP, .7 * smoothstep(.82, 1, v) + .3 * smoothstep(.25, 0, Math.abs(u - .5))); return lay(c, SHEATH, .16 - scattered(u * 3, v * 26, seed, .9).near, .05, .55); },
    });
  };
  patch(mesh, {
    cols: 8, rows: 6, texels: [20, 60], mirrored: true, skin: () => ({ Root: 1 }), outward: (p) => p.clone().sub(at(STEM.x, 0)).setY(0),
    at: (u, v) => { const r = STEM.radius * .58 * (1.25 - .35 * smoothstep(0, .25, v) - .25 * smoothstep(.7, 1, v)); return new Vector3(Math.sin(TAU * u) * r, foot.y + .34 * v, foot.z + Math.cos(TAU * u) * r); },
    paint: (u, v) => mix(mix(SHEATH, BLADE, smoothstep(.3, .9, v)), GRASS, .35 + .4 * lumps(u * 6, v * 16, 3)),
  });
  const sway = (from: number) => (t: number): Skin => blendSkins({ Root: 1 }, { Dorsal: 1 }, smoothstep(from, 1, t));
  const base = foot.clone(), p = (x: number, y: number, z: number) => base.clone().add(new Vector3(x, y, z));
  leaf([p(0, 0, .008), p(.012, .16, .03), p(.03, .33, .085), p(.055, .47, .165)], .0125, .35, sway(.3), 1);
  leaf([p(-.006, 0, .008), p(-.03, .13, .04), p(-.06, .26, .1), p(-.095, .34, .2)], .0125, -.5, sway(.3), 4);
  leaf([p(.006, 0, -.008), p(.022, .16, -.055), p(.04, .35, -.135), p(.055, .54, -.225)], .013, .5, sway(.3), 7);
  leaf([p(-.004, 0, -.008), p(-.04, .13, -.06), p(-.08, .27, -.13), p(-.11, .36, -.22)], .0125, -.6, sway(.3), 9);

  const bones: BoneSpec[] = [
    { name: 'Root', parent: null, position: foot }, ...joints.map(([name, parent, position]) => ({ name, parent, position })),
    { name: 'TailUpper', parent: 'Spine2', position: at(.565, .67) }, { name: 'TailLower', parent: 'Root', position: at(STEM.x, 1.5) }, { name: 'Dorsal', parent: 'Root', position: foot.clone().add(new Vector3(0, .12, 0)) },
    { name: 'PectoralL', parent: 'Tail', position: at(.443, .24, .062) }, { name: 'PectoralR', parent: 'Tail', position: at(.443, .24, -.062) },
  ];
  void RIG;
  return { mesh, bones };
}

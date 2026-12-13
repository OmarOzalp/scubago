/**
 * Weedy seadragon (Phyllopteryx taeniolatus): the leafy seadragon's slimmer, brighter cousin from southern Australia's
 * kelp and weed. A long, slender, S-shaped body in bony rings: a small head on an arched neck, a long tubular snout, a
 * shallow trunk and a long, thin tail curling down; and only a few small, leaf-like lobes on short spines (a pair on
 * the head, more along the back, the belly and the tail), not the leafy's mass of fronds. Tiny see-through fins do all
 * its swimming. Red to orange, peppered with small yellow spots, with violet-blue bars across the chest.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { fin, hex, mix, noise, smoothstep, type RGB, type Skin } from './kit';
import { sharkContext, type SharkDesign } from './shark';

const BODY = hex('#c9643c'), RED = hex('#93372a'), SPOT = hex('#f0cf52'), BAR = hex('#5d55a3'), SNOUT = hex('#c9805a');
const LEAF = hex('#6e3a52'), LEAF_TIP = hex('#b48a9a'), LEAF_DARK = hex('#4a2630'), FIN = hex('#b8603c'), EYE = hex('#2a1410');

const rig = SWIM_RIGS['weedy-seadragon'] as SharkRig;
/** Sections along each leaf (the base and tip are single points) and points across it. */
const LEAF_STATIONS = 9, LEAF_CHORD = 5;

const skin = (s: number, theta: number, p: Vector3): RGB => {
  // Deep red along the back, orange on the flanks, the snout paler; violet-blue bars across the chest; yellow spots.
  const a = Math.abs(theta);
  let color = mix(mix(RED, BODY, smoothstep(.2, 1.3, a)), SNOUT, 1 - smoothstep(.1, .16, s));
  const bars = smoothstep(.55, .8, Math.cos((s - .27) * 130)) * smoothstep(.24, .27, s) * (1 - smoothstep(.44, .5, s)) * smoothstep(.6, 1.2, a);
  color = mix(color, BAR, .85 * bars);
  const dots = smoothstep(.55, .85, Math.sin(s * 520 + a * 2.1) * Math.sin(a * 9 + s * 70)) * smoothstep(.12, .16, s) * (1 - bars);
  return mix(color, SPOT, .8 * dots + .05 * noise(p.z * 50, 3));
};

export const WEEDY_SEADRAGON: SharkDesign = {
  rig, nose: .45, bodyEnd: .995, frontDome: .004,
  // A long tubular snout, a small head on a slim neck, a deep-chested trunk slimmer than the leafy's, and a long thin tail.
  width: [[0, .004], [.04, .005], [.12, .006], [.16, .011], [.2, .015], [.24, .013], [.3, .017], [.38, .019], [.47, .017], [.56, .012], [.68, .008], [.84, .005], [.995, .002]],
  top: [[0, .004], [.04, .005], [.12, .006], [.16, .015], [.2, .023], [.24, .019], [.3, .026], [.38, .031], [.47, .027], [.56, .016], [.68, .01], [.84, .006], [.995, .002]],
  bottom: [[0, .004], [.04, .005], [.12, .006], [.16, .013], [.2, .019], [.24, .02], [.3, .037], [.38, .052], [.47, .045], [.56, .026], [.68, .012], [.84, .006], [.995, .002]],
  // An S: the snout held a little down, the neck arched, the back high over the belly, the tail sloping
  // away and curling down at its end.
  center: [[0, -.062], [.06, -.042], [.12, -.022], [.18, -.006], [.24, .006], [.32, .01], [.45, .002], [.58, -.012], [.7, -.032], [.82, -.09], [.92, -.14], [.995, -.19]],
  squareTop: [[0, 2], [.3, 2.4], [.995, 2]],
  squareBottom: [[0, 2], [.995, 2]],
  rings: 66, columnsAbove: 5, columnsBelow: 4,
  boundary: () => 2, boundaryGap: .6,
  paint: skin,
};

export function buildWeedySeadragon() {
  const ctx = sharkContext(WEEDY_SEADRAGON);
  const { mesh, bones, z } = ctx;
  ctx.body();

  /**
   * A leafy appendage: a short stalk from the body at `s` (angle `theta` round it) branching into
   * `lobes` rounded leaves, fanned in the plane its direction and the body's length make. Skinned to
   * the body there, so it sways with it.
   */
  const leafy = (s: number, theta: number, length: number, lobes: number, lean: number, seed: number) => {
    const base = ctx.surface(s, theta, -.002), out = ctx.normal(s, theta);
    const back = new Vector3(0, 0, -1);
    const dir = out.clone().multiplyScalar(Math.cos(lean)).addScaledVector(back, Math.sin(lean)).normalize();
    const plane = new Vector3().crossVectors(dir, out.clone().cross(back).normalize()).normalize();
    const skinHere: Skin = ctx.skin(s);
    // The spine it grows from, short.
    fin(mesh, {
      stations: 2, chordPoints: 3,
      le: (v) => base.clone().addScaledVector(dir, length * .6 * v).addScaledVector(plane, .0018),
      te: (v) => base.clone().addScaledVector(dir, length * .6 * v).addScaledVector(plane, -.0018),
      thickness: () => .002, side: out.clone().cross(back).normalize(),
      color: () => LEAF_DARK, skin: () => skinHere,
    });
    // The leaf: one oval paddle at the stalk's end, like a lollipop.
    const fork = base.clone().addScaledVector(dir, length * .57);
    for (let k = 0; k < lobes; k++) {
      const spread = (k - (lobes - 1) / 2) * .7 + (noise(seed + k, 3) - .5) * .3;
      const leafDir = dir.clone().multiplyScalar(Math.cos(spread)).addScaledVector(plane, Math.sin(spread)).normalize();
      const across = new Vector3().crossVectors(leafDir, out.clone().cross(back).normalize()).normalize();
      const size = length * .75 * (.85 + .15 * noise(seed * 3 + k, 7)), width = size * .55;
      // An oval, broadest past its middle.
      const edge = (v: number) => width * .5 * Math.sqrt(Math.max(0, 1 - ((v - .55) / (v > .55 ? .45 : .55)) ** 2));
      blade(fork, leafDir, across, size, width, edge, seed + k, skinHere);
    }
  };

  /**
   * One leaf as a thin, slightly folded sheet (the skin is double-sided): a rib down the middle, the two halves
   * tilting a little back from it, the whole blade rippling along its length like kelp in a current. A single
   * smooth surface rather than a closed shell, so it reads as a ribbon, not a chunky wedge.
   */
  function blade(fork: Vector3, leafDir: Vector3, across: Vector3, size: number, width: number, edge: (v: number) => number, seed: number, skinHere: Skin) {
    const faceNormal = new Vector3().crossVectors(leafDir, across).normalize();
    const point = (v: number, a: number) => fork.clone()
      .addScaledVector(leafDir, size * v)
      .addScaledVector(across, edge(v) * a)
      .addScaledVector(faceNormal, edge(v) * .13 * (1 - Math.abs(a)) + width * .09 * Math.sin(v * Math.PI * 2.2 + seed) * smoothstep(0, .3, v));
    const color = (v: number, a: number) => mix(mix(LEAF_DARK, LEAF, smoothstep(0, .4, v)), LEAF_TIP, smoothstep(.6, 1, v) * .7 + .15 * Math.abs(a));
    mesh.begin();
    const baseP = point(0, 0), tipP = point(1, 0);
    const base = mesh.vertex(baseP, LEAF_DARK, skinHere), tip = mesh.vertex(tipP, LEAF_TIP, skinHere);
    const rows: number[][] = [];
    for (let i = 1; i < LEAF_STATIONS - 1; i++) {
      const v = i / (LEAF_STATIONS - 1);
      rows.push(Array.from({ length: LEAF_CHORD }, (_, j) => {
        const a = 2 * j / (LEAF_CHORD - 1) - 1, p = point(v, a);
        return mesh.vertex(p, color(v, a), skinHere);
      }));
    }
    for (let j = 0; j < LEAF_CHORD - 1; j++) {
      mesh.tri(base, rows[0][j + 1], rows[0][j]);
      mesh.tri(tip, rows[rows.length - 1][j], rows[rows.length - 1][j + 1]);
      for (let i = 0; i < rows.length - 1; i++) mesh.quad(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]);
    }
    mesh.end({ closed: false, normals: true, outward: () => faceNormal });
  }
  // A few small leaves, in pairs: on the head, along the back, under the belly and down the tail.
  for (const side of [1, -1]) {
    leafy(.2, side * .35, 0.075, 1, -.25, 1 + side);
    leafy(.32, side * .3, 0.09, 1, .25, 3 + side);
    leafy(.44, side * .35, 0.085, 1, .4, 5 + side);
    leafy(.38, side * 2.65, 0.08, 1, .45, 7 + side);
    leafy(.6, side * .45, 0.065, 1, .55, 11 + side);
    leafy(.74, side * .55, 0.055, 1, .6, 13 + side);
    leafy(.88, side * 2.5, 0.05, 1, .7, 19 + side);
  }

  // The tiny, see-through dorsal fin on the back that it swims with (on `Dorsal`).
  const dorsal = ctx.midlineFin({
    le: [[-.004, .5], [0, .502], [.022, .51], [.035, .53]],
    te: [[-.004, .6], [0, .598], [.022, .585], [.035, .56]],
    height: .035, thickness: .003, stations: 4, chordPoints: 6, bone: 'Dorsal', color: () => FIN,
  });
  // Tiny pectorals behind the head.
  const pectorals = ctx.pairedFin({
    rootS: .225, theta: 1.4, span: .03, droop: .2, sweep: .3, thickness: .002, stations: 4,
    le: [[-.004, 0], [0, 0], [.016, .006], [.03, .016]],
    te: [[-.004, .022], [0, .024], [.016, .026], [.03, .016]],
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'),
    color: () => FIN,
  });
  // Eyes at the side of the head, behind the snout.
  ctx.eyes({ s: .175, theta: 1.05, radius: .0075, color: EYE, sink: .3 });

  ctx.spineBones();
  // No tail fin: the tail lobe bones sit at the tail's tip, holding nothing.
  const tip = new Vector3(0, ctx.center(.98), z(.98));
  bones.push(
    { name: 'TailUpper', parent: 'Tail', position: tip },
    { name: 'TailLower', parent: 'Tail', position: tip.clone() },
    { name: 'Dorsal', parent: rig.dorsalParent, position: dorsal.base },
    { name: 'PectoralL', parent: 'Root', position: pectorals[0] },
    { name: 'PectoralR', parent: 'Root', position: pectorals[1] },
  );
  return { mesh, bones };
}

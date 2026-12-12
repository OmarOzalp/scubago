/**
 * Olive ridley sea turtle (Lepidochelys olivacea): the smallest and most numerous sea turtle, famous for its mass
 * nestings. A nearly round, flat-topped carapace, as wide as it is long, olive to grey-green, with six or more pairs of
 * costal scutes (the loggerhead has five, the green four); a medium, broadly triangular head, grey-olive above with pale
 * scale margins; fairly slender front flippers with one or two claws; a pale cream plastron. The shell is rigid; the
 * flippers, head and tail carry the rig's bones.
 *
 * Model space: head tip at z = +0.5, tail tip at z = -0.5 (one body length).
 */
import { Vector3 } from 'three';
import { clamp, curve, eye, hex, MeshBuilder, mix, smoothstep, TAU, type RGB } from './kit';
import type { BoneSpec } from './export';
import { buildCarapace, buildFrontFlippers, buildPlastron, buildRearFlippers, buildTail, headLine, headPlate, headSurface, loftHead, type HeadSection, type ScutePaint } from './hard-shell';

const OLIVES = ['#6f6f45', '#64663f', '#77744a', '#5d5f3b', '#6b6a43'].map(hex);
const DARK = hex('#3a3b25'), SEAM = hex('#34351f'), RIM = hex('#9c9564'), WORN = hex('#878259');
const PLASTRON = hex('#e8e2bf'), PLASTRON_EDGE = hex('#cfc69a'), PLASTRON_SEAM = hex('#b7ad80');
const SKIN = hex('#5f6046'), SKIN_DARK = hex('#45462f'), SCALE_EDGE = hex('#b9b490'), SKIN_BELOW = hex('#e2dcb8'), BEAK = hex('#3d3b2a'), JAW = hex('#ddd5ad'), EYE = hex('#0a0a06');
const FLIPPER = hex('#5b5c42'), FLIPPER_EDGE = hex('#bdb893'), FLIPPER_BELOW = hex('#e0dab5'), CLAW = hex('#e3dcbd'), CLAW_TIP = hex('#4a4630');

const hash = (a: number, b: number) => {
  const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

/** Olive scutes, each a little different, darker toward its seams, the rim a paler yellowish olive. */
function paintScute(s: ScutePaint): RGB {
  const base = OLIVES[Math.floor(hash(s.seed, 5) * OLIVES.length)];
  const worn = hash(s.seed, s.i * .7 + 2) > .8 && s.edge < 1 ? .35 : 0;
  let color = mix(base, WORN, worn);
  color = mix(color, DARK, .5 * smoothstep(.2, 1, s.edge) * (.6 + .4 * hash(s.seed + s.i, 9)));
  if (s.kind === 'marginal') color = mix(color, RIM, .55 * smoothstep(.9, 1, s.rho));
  return s.edge === 1 ? mix(color, SEAM, .3) : color;
}

const TOP = curve([[.15, .03], [.2, .04], [.26, .052], [.31, .058], [.36, .056], [.4, .049], [.43, .039], [.455, .027], [.475, .013], [.488, -.002], [.497, -.018], [.5, -.03]]);
const BOTTOM = curve([[.15, -.034], [.2, -.046], [.26, -.054], [.31, -.056], [.36, -.055], [.4, -.051], [.43, -.047], [.455, -.04], [.475, -.033], [.488, -.029], [.497, -.031], [.5, -.035]]);
const WIDTH = curve([[.15, .042], [.2, .058], [.26, .074], [.3, .08], [.34, .077], [.38, .067], [.42, .053], [.45, .04], [.47, .031], [.488, .021], [.5, .01]]);
const section = (z: number): HeadSection => ({ cy: (TOP(z) + BOTTOM(z)) / 2, hh: (TOP(z) - BOTTOM(z)) / 2, hw: WIDTH(z), boxy: 2.3 });

export function buildOliveRidleyTurtle() {
  const mesh = new MeshBuilder();
  const bones: BoneSpec[] = [];
  const CENTER = -.02;

  // --- Carapace and plastron: nearly round and flat-topped, six pairs of costals ---
  const { plan, rimQs } = buildCarapace(mesh, {
    width: [[0, 0], [.01, .15], [.05, .29], [.12, .375], [.22, .418], [.32, .43], [.44, .428], [.56, .41], [.68, .37], [.8, .3], [.9, .2], [.97, .09], [1, 0]],
    front: .28, back: -.4, center: CENTER, ring: .88,
    dome: { height: .088, power: .45, keel: .007, keelWidth: .06 },
    marginals: { count: 12, from: .075, to: .93, tooth: () => 0 },
    waists: [[.07, .05], [.21, .055], [.35, .055], [.49, .052], [.63, .047], [.77, .04], [.89, .03]],
    corners: [[.14, .08], [.28, .082], [.42, .08], [.56, .074], [.7, .064], [.83, .05]],
    seams: [{ corner: 1, reach: .19 }, { corner: 2, reach: .33 }, { corner: 3, reach: .47 }, { corner: 4, reach: .61 }, { corner: 5, reach: .75 }],
    pillow: .006, lip: 0, skirt: 'none', seam: SEAM,
    paint: paintScute,
  });
  buildPlastron(mesh, plan, rimQs, CENTER, {
    depth: .05,
    paint: (_x, _z, edge) => mix(PLASTRON, PLASTRON_EDGE, smoothstep(.55, 1, edge) * .8),
    seams: { at: [.16, .3, .46, .64, .8], color: PLASTRON_SEAM, half: .0024 },
  });

  // --- Head and neck: medium and broadly triangular ---
  const zs = [.15, .19, .23, .27, .31, .345, .38, .41, .435, .455, .471, .484, .494];
  loftHead(mesh, {
    zs, sides: 14, section,
    color: (_p, z, theta, k) => {
      const below = Math.cos(theta) < -.4;
      if ((k === 4 || k === 10) && z > .33) return BEAK;
      if (below) return z > .3 ? JAW : SKIN_BELOW;
      if (z > .47) return BEAK;
      // Grey-olive on top, paling down the cheeks, flecked with pale scale margins.
      const side = smoothstep(.9, 1.9, Math.min(theta, TAU - theta));
      const fleck = hash(k * 1.3 + 2, Math.round(z * 90)) > .8 ? .4 : 0;
      return mix(mix(SKIN, SKIN_DARK, .3 * (1 - clamp((z - .3) / .1))), SCALE_EDGE, clamp(.75 * side + fleck));
    },
    skin: (z) => ({ Root: 1 - smoothstep(.17, .25, z), Head: smoothstep(.17, .25, z) }),
    snout: { p: new Vector3(0, -.047, .5), color: BEAK },
    neck: { p: new Vector3(0, 0, .12), color: SKIN },
  });
  for (const side of [1, -1]) {
    const p = headSurface(section, .385, side * 1.15);
    eye(mesh, p, new Vector3(side, .35, .25), .0075, EYE, { Head: 1 }, .6);
  }

  // The mouth's long line, from the beak's tip back under the eye.
  for (const side of [1, -1]) {
    headLine(mesh, section, ([[.5, 1.95], [.48, 1.98], [.45, 2.03], [.41, 2.1], [.37, 2.2], [.33, 2.35], [.3, 2.5]] as const).map(([z, t]) => [z, t * side] as const), .04, BEAK, { Head: 1 });
  }
  // The head's big plates: the frontal, two pairs of prefrontals and the supraoculars.
  const PLATE = hex('#4f5036');
  headPlate(mesh, section, .335, .382, -.32, .32, PLATE, SCALE_EDGE, { Head: 1 });
  for (const side of [1, -1]) {
    headPlate(mesh, section, .425, .465, side * .06, side * .5, PLATE, SCALE_EDGE, { Head: 1 });
    headPlate(mesh, section, .385, .422, side * .06, side * .6, PLATE, SCALE_EDGE, { Head: 1 });
    headPlate(mesh, section, .34, .39, side * .68, side * 1.05, PLATE, SCALE_EDGE, { Head: 1 });
  }

  // --- Front flippers: long, fairly slender paddles with two claws each ---
  buildFrontFlippers(mesh, bones, {
    le: [[.2, -.012, .14], [.32, -.02, .14], [.44, -.03, .06], [.57, -.04, -.11]],
    te: [[.22, -.024, -.01], [.33, -.032, -.03], [.45, -.038, -.065], [.57, -.04, -.11]],
    stations: 8, chordPoints: 6,
    thickness: (v) => .042 * (1 - .45 * v),
    color: (v, u, face) => {
      if (face < 0) return mix(FLIPPER_BELOW, FLIPPER_EDGE, smoothstep(.8, 1, u) * .5);
      const edge = (1 - smoothstep(0, .13, u)) * (hash(Math.round(v * 9), 3) > .3 ? .75 : .3);
      const fleck = hash(Math.round(v * 8), Math.round(u * 5)) > .72 ? .3 : 0;
      return mix(FLIPPER, FLIPPER_EDGE, clamp(Math.max(edge, fleck, smoothstep(.9, 1, u) * .6)));
    },
    shoulder: [.19, -.02, .1], elbow: [.36, -.03, .05], elbowAt: .45,
    claws: { at: [.55, .72], length: .025, radius: .0065, color: CLAW, tip: CLAW_TIP },
  });

  // --- Rear flippers: broad paddles either side of the tail ---
  buildRearFlippers(mesh, bones, {
    le: [[.12, -.016, -.3], [.2, -.022, -.36], [.24, -.025, -.45]],
    te: [[.08, -.02, -.35], [.16, -.024, -.42], [.24, -.025, -.45]],
    thickness: (v) => .024 * (1 - .6 * v),
    color: (u, face) => (face < 0 ? FLIPPER_BELOW : mix(FLIPPER, FLIPPER_EDGE, Math.max(smoothstep(.75, 1, u) * .75, (1 - smoothstep(0, .25, u)) * .5))),
    root: [.12, -.02, -.33],
  });

  buildTail(mesh, SKIN, -.39, -.45, -.495, .03, -.012);

  bones.push(
    { name: 'Root', parent: null, position: new Vector3(0, 0, CENTER) },
    { name: 'Head', parent: 'Root', position: new Vector3(0, .004, .24) },
    { name: 'Tail', parent: 'Root', position: new Vector3(0, -.012, -.4) },
  );
  return { mesh, bones };
}

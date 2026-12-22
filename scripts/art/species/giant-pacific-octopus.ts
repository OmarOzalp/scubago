/**
 * Giant Pacific octopus (Enteroctopus dofleini): the biggest of all, a great brick-red tent of an animal. The head stands high with a pair of long, soft
 * horns over the eyes; behind it hangs a huge, baggy mantle, its skin in long wrinkles and flaps, gilt along their edges; and the deep web falls from the
 * head almost to the tips of the thick arms, which lie coiled under its hem, a row of big, blue-white suckers showing along each. A white eye with a dark
 * bar level across it. Shaped and coloured from photographs of it walking on open bottom at night.
 */
import { Vector3 } from 'three';
import { curve, hex, MeshBuilder, mix, path, smoothstep, type RGB } from './kit';
import { lay, lumps, mottle } from './draw';
import { drawArms, drawBody, drawEyes, drawSkirt, flap, flaps, layArms, sucker, type Lie } from './cephalopod-kit';
import type { BoneSpec } from './export';

const BRICK = hex('#92291a'), DEEP = hex('#611911'), DARK = hex('#37100d'), FLAME = hex('#bd4226'), GILT = hex('#dfa566'), FROST = hex('#e8c7ad');
const BELOW = hex('#e59a83'), SUCKER = hex('#e3e8f7'), CUP = hex('#a9b4d8'), WHITE = hex('#f6e6cc'), GOLD = hex('#d98b45');

const CROWN = new Vector3(0, .05, .05), NECK = new Vector3(0, .2, -.03), JOINTS = [.11, .21, .31, .4], END = .56, LOW = .9;

/** Its skin seen flat (x across, y down it, units): brick red, clouded darker, in long wrinkles down it: each fold lit along its crest and dark in its trough. */
function hide(x: number, y: number, seed: number, folds = 1): RGB {
  let c = mix(BRICK, DEEP, .75 * smoothstep(-.15, .5, mottle(x * 12, y * 12, seed)));
  c = mix(c, FLAME, .4 * smoothstep(.05, .5, mottle(x * 22, y * 18, seed + 9)));
  const wave = lumps(x * 105 + 1.4 * lumps(x * 34, y * 26, seed + 4), y * 30, seed + 5);
  c = mix(c, DARK, .42 * folds * smoothstep(0, -.6, wave));
  return mix(c, FLAME, .5 * folds * smoothstep(.2, .8, wave));
}

/** The skirt: a tent from under the head out to the floor. */
const tent = curve([[0, .215], [.03, .2], [.07, .165], [.12, .115], [.18, .07], [.25, .042], [.33, .03], [.42, .024], [.5, .016], [.56, .008]]);
const armWidth = curve([[0, .03], [.1, .05], [.2, .058], [.3, .053], [.38, .044], [.46, .029], [.52, .015], [.56, .004]]);
/** The arms sweep back and wind their tips into coils under the hem. */
const LIES: Record<string, Lie> = {
  L1: [5.6, -.25, .5, 1.6], R1: [-3.4, .3, .46, 1.4], L2: [-5.8, .35, .48, 1.6], R2: [4.2, -.35, .45, 1.5], L3: [4.8, -.3, .5, 1.6], R3: [-5.6, .35, .5, 1.6], L4: [-3.8, .4, .48, 1.5], R4: [5.2, -.3, .5, 1.6],
};

export function buildGiantPacificOctopus() {
  const mesh = new MeshBuilder(), bones: BoneSpec[] = [];
  const arms = layArms(bones, { crown: CROWN, joints: JOINTS, end: END, height: tent, lies: LIES, loose: [.1, .19] });
  drawArms(mesh, arms, {
    from: .15, end: END, width: armWidth, over: (d) => .1 + .45 * smoothstep(.17, .32, d), under: .3, cols: 6, rows: 18, texels: [40, 200],
    paint: (at) => {
      const { d, q, w, side } = at, pitch = Math.max(.007, w * .5);
      let below = lay(mix(BELOW, BRICK, .3 * smoothstep(-.2, .5, mottle(side * 40, d * 40, 3))), CUP, sucker(at, pitch, .27, .25), .0015);
      below = lay(below, SUCKER, sucker(at, pitch, .27, .19), .0015);
      // (the outer row of suckers bulges past the arm's edge)
      const c = lay(mix(hide(side, d, 5), DEEP, .35 * smoothstep(.62, .52, q)), SUCKER, d < .2 ? -1 : sucker(at, pitch, .52, .2), .0015);
      return mix(below, c, smoothstep(.43, .5, q));
    },
  });
  drawSkirt(mesh, arms, {
    crown: CROWN, from: .02, reach: .43, bow: (wide) => .03 + .05 * Math.max(0, wide - .6), rows: 8, texels: [220, 110],
    stand: (d, t) => .03 * smoothstep(0, .06, d) * smoothstep(.4, .16, d) + .008 - .012 * Math.sin(Math.PI * t) * smoothstep(.12, .3, d),
    paint: ({ v, d, round }) => {
      let c = hide(round * 1.1, d, 9);
      // Pale down the face, under the eyes; its hem a brighter red.
      c = mix(c, FROST, .6 * smoothstep(.1, .02, d) * smoothstep(0, .35, mottle(round * 60, d * 90, 4)));
      const { rim, under } = flaps(round * (.25 + d * 1.6), d + .4, .036, 11), on = smoothstep(.05, .1, d) * smoothstep(.36, .24, d);
      c = mix(mix(c, DARK, .4 * on * under), FLAME, .5 * on * rim);
      return mix(c, FLAME, .55 * smoothstep(.93, 1, v));
    },
  });

  // --- The head, high over the skirt, and the bag behind it, wider than the head is by half again ---
  const spine = path([[0, .1, .05], [0, .19, .06], [0, .24, .035], [0, .236, -.03], [0, .212, -.09], [0, .175, -.16], [0, .135, -.235], [0, .1, -.31], [0, .08, -.36]]);
  const wide = curve([[0, .09], [.14, .07], [.26, .062], [.35, .076], [.46, .13], [.6, .168], [.75, .17], [.87, .135], [.95, .085], [.985, .045], [1, .003]]);
  const tall = curve([[0, .09], [.14, .064], [.26, .052], [.35, .058], [.46, .088], [.6, .112], [.75, .112], [.87, .09], [.95, .058], [.985, .03], [1, .003]]);
  const { surface, skin } = drawBody(mesh, bones, {
    neck: NECK, spine, wide, tall, hinge: [.3, .48], cols: 20, rows: 21, texels: [160, 180],
    // It hangs in big soft folds.
    lumps: (v, round) => .013 * smoothstep(.4, .55, v) * (lumps(v * 11, round * 5, 7) + .5 * lumps(v * 21, round * 9, 8)),
    paint: ({ v, round }) => {
      const bag = smoothstep(.36, .48, v);
      let c = hide(round * .42, v * .55, 3, .6 + .4 * bag);
      // It stands in soft flaps, those low on its sides edged in gilt; it is paler about the eyes and down the face.
      const { rim, under } = flaps(round * .45 + 3, v * .55, .034, 6), low = smoothstep(.3, .62, round + .25 * lumps(v * 9, round * 4, 23));
      c = mix(c, DARK, .6 * bag * under);
      c = mix(c, mix(FLAME, GILT, low), bag * rim * (.4 + .45 * low));
      return mix(c, mix(FLAME, FROST, .5), .5 * (1 - bag) * smoothstep(.1, .5, mottle(v * 40, round * 9, 14)));
    },
  });
  // The flaps standing on it, soft and blunt: long ones along its back, small ones down its sides.
  const standing: [number, number, number][] = [[.42, .3, .03], [.5, -.35, .04], [.58, .3, .046], [.68, -.3, .042], [.78, .25, .036], [.88, -.2, .03], [.47, -.95, .026], [.55, .95, .032], [.64, -.9, .034], [.74, .95, .032], [.84, -.85, .028],
    [.5, 1.5, .026], [.59, -1.5, .03], [.69, 1.55, .03], [.79, -1.5, .028], [.89, 1.3, .024], [.56, 2.1, .024], [.66, -2.1, .026], [.76, 2.1, .024], [.48, -2, .022], [.86, -2.1, .022], [.93, .3, .024], [.95, -1, .022], [.71, .1, .034]];
  for (const [v, a, long] of standing) {
    const { p, out } = surface(v, a), high = long * .8, low = Math.abs(a) > 1.3, lean = new Vector3(0, low ? -.6 : .1, -.7);
    flap(mesh, { base: p.clone().addScaledVector(out, -.008), tip: p.clone().addScaledVector(out, high * .55).addScaledVector(lean, high * .8), across: new Vector3(0, .3, 1).cross(out), thick: high * .42, flat: .4, blunt: .72, foot: BRICK, end: low ? mix(BRICK, GILT, .55) : FLAME, skin: skin(v) });
  }

  // --- The eyes, high on its sides, two long soft horns behind and over each ---
  const EYE = new Vector3(.043, .243, .042);
  drawEyes(mesh, {
    at: EYE, out: new Vector3(.9, .22, .4), radius: .0165, height: .5, proud: .0255, bump: [.029, .031, .033], texels: 56, pupil: [.46, .17],
    turret: (u, v) => mix(hide(u * .2, v * .07, 13, .5), mix(FLAME, FROST, .35), .55 * smoothstep(.15, .5, mottle(u * 14, v * 6, 5))),
    paint: (x, y, r) => {
      let c = lay(DEEP, WHITE, .88 - r, .06);
      c = lay(c, GOLD, .7 - r, .05, .7 + .3 * Math.sin(Math.atan2(y, x) * 14));
      return lay(c, WHITE, .5 - Math.hypot(x * .8, y * 1.6), .06, .85);
    },
  });
  for (const side of [1, -1]) {
    const horn = (x: number, y: number, z: number, tip: readonly [number, number, number], thick: number) => flap(mesh, { base: new Vector3(side * x, y, z), tip: new Vector3(side * tip[0], tip[1], tip[2]), across: new Vector3(1, 0, 0), thick, flat: .8, blunt: .62, foot: BRICK, end: mix(FLAME, FROST, .25), skin: { Root: 1 }, sides: 5 });
    horn(.04, .262, .03, [.058, .322, .002], .0125);
    horn(.032, .268, -.002, [.042, .312, -.026], .011);
    horn(.018, .262, .056, [.024, .287, .066], .008);
  }
  // It stands a little lower than the one in the photographs: the shelf it lives on is shallow, and its head must stay under the water.
  for (let i = 1; i < mesh.positions.length; i += 3) mesh.positions[i] *= LOW;
  for (const bone of bones) bone.position.y *= LOW;
  return { mesh, bones };
}

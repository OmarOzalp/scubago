/**
 * Mimic octopus (Thaumoctopus mimicus): all arms. Eight of them, very long and thin, lie looped over the sand, dark maroon brown and crossed from the web to
 * the tip by some two dozen white bands, with a white hem along both edges; fine white lines ray out over the web between them. In the middle a head no bigger
 * than a thumb stands on the sand with its eyes on two stalks, a long, thin horn on each, and behind it a small oval mantle, striped lengthwise in broken white
 * and white at its tip. Shaped and coloured from photographs of it out on black sand.
 */
import { Vector3 } from 'three';
import { curve, hex, MeshBuilder, mix, path, smoothstep, type RGB } from './kit';
import { lay, lumps, mottle } from './draw';
import { drawArms, drawBody, drawEyes, drawSkirt, flap, layArms, sucker, type Lie } from './cephalopod-kit';
import type { BoneSpec } from './export';

const MAROON = hex('#54262a'), DARK = hex('#2e1417'), WHITE = hex('#f3ede2'), GREY = hex('#cfc5bd'), RUST = hex('#8a4a30');
const BELOW = hex('#e8d9cb'), SUCKER = hex('#fffaf0'), CREAM = hex('#f0e0bf');

const CROWN = new Vector3(0, .02, .03), NECK = new Vector3(0, .078, -.005), JOINTS = [.06, .22, .4, .56], END = .74;
const hide = (x: number, y: number, seed: number): RGB => mix(MAROON, DARK, .8 * smoothstep(-.3, .4, mottle(x * 26, y * 26, seed)));

const tent = curve([[0, .062], [.02, .058], [.04, .044], [.07, .028], [.11, .019], [.18, .014], [.3, .011], [.74, .009]]);
const armWidth = curve([[0, .018], [.05, .026], [.12, .031], [.24, .0315], [.36, .027], [.48, .0205], [.6, .013], [.69, .0065], [.74, .0015]]);
/** Out from the head, round in a wide loop, and back on themselves at the tip. */
const LIES: Record<string, Lie> = {
  L1: [4.4, -.3, .34, 1.3], R1: [4.9, -.35, .3, 1.3], L2: [4.9, -.25, .3, 1.4], R2: [4.2, -.5, .34, 1.25], L3: [3.6, .15, .32, 1.2], R3: [-4.8, .25, .3, 1.35], L4: [3.6, -.35, .34, 1.2], R4: [-3.8, .2, .34, 1.3],
};

export function buildMimicOctopus() {
  const mesh = new MeshBuilder(), bones: BoneSpec[] = [];
  const arms = layArms(bones, { crown: CROWN, joints: JOINTS, end: END, height: tent, lift: (d, name) => .009 * smoothstep(.15, .3, d) * (1 + Math.sin(d * 17 + name.charCodeAt(1) * 2 + (name[0] === 'L' ? 1 : 0))), lies: LIES });
  drawArms(mesh, arms, {
    from: .06, end: END, width: armWidth, over: (d) => .15 + .45 * smoothstep(.07, .16, d), under: .25, cols: 6, rows: 24, texels: [36, 420],
    paint: (at) => {
      const { d, q, w, side } = at, across = side / Math.max(.003, w * .8);
      // The bands: closer together toward the tip, each narrower at its waist, some broken.
      const beat = (d * 26 + d * d * 13) + .1 * lumps(across * 1.4, d * 40, 7), n = Math.floor(beat), off = Math.abs(beat - n - .5) * 2;
      const wide = .4 + .1 * Math.sin(n * 2.7) - .14 * Math.sin(Math.PI * Math.min(1, Math.abs(across))) ;
      let c = hide(side, d, 5);
      c = lay(c, mix(WHITE, GREY, .55 * smoothstep(0, .4, mottle(side * 60, d * 60, 9))), wide - off, .1);
      // The white hem.
      c = lay(c, WHITE, .06 - Math.abs(q - .51), .015);
      return mix(lay(BELOW, SUCKER, sucker(at, Math.max(.005, w * .5)), .0015), c, smoothstep(.41, .45, q));
    },
  });
  drawSkirt(mesh, arms, {
    crown: CROWN, from: .008, reach: .2, bow: (wide) => .055 + .05 * Math.max(0, wide - .6), rows: 6, across: 5, texels: [320, 90],
    stand: (d, t) => .012 * Math.min(1, d / .03) * smoothstep(.17, .09, d) * (1 - .3 * Math.sin(Math.PI * t)) + .003,
    paint: ({ t, v, d, round }) => {
      const c = hide(round * .5, d + .7, 9);
      // White patches close to the head, running out into fine rays.
      const ray = Math.abs((t * 7 + .3 * lumps(t * 6, d * 30, 4)) % 1 - .5) * 2, blotch = lumps(t * 6 + round * 60, d * 38, 12);
      return lay(lay(c, WHITE, .42 - .14 * smoothstep(0, .12, d) - ray, .14, smoothstep(.02, .05, d)), WHITE, Math.max(blotch - .15 - d * 5, (v - .95) * 4), .12);
    },
  });

  // --- The little head and the oval bag behind it ---
  const spine = path([[0, .02, .035], [0, .055, .04], [0, .078, .028], [0, .083, 0], [0, .082, -.045], [0, .078, -.1], [0, .07, -.155], [0, .062, -.195], [0, .058, -.215]]), LONG = .29;
  const wide = curve([[0, .03], [.12, .028], [.24, .027], [.33, .026], [.42, .036], [.55, .051], [.68, .053], [.82, .041], [.92, .023], [.98, .01], [1, .001]]);
  const tall = curve([[0, .03], [.12, .026], [.24, .024], [.33, .023], [.42, .031], [.55, .042], [.68, .043], [.82, .034], [.92, .02], [.98, .009], [1, .001]]);
  drawBody(mesh, bones, {
    neck: NECK, spine, wide, tall, hinge: [.3, .42], cols: 14, rows: 17, texels: [130, 170],
    paint: ({ v, round }) => {
      const along = v * LONG, bag = smoothstep(.34, .42, v);
      let c = hide(round * .14, along, 3);
      // Long white stripes, each broken here and there; blotches on the head.
      const stripe = Math.abs(((round * 5.2 + .35 * lumps(along * 45, round * 5, 6)) + 10) % 1 - .5) * 2, broken = lumps(along * 42 + 7 * Math.floor(round * 5.2), Math.floor(round * 5.2) * 3.3, 8);
      c = lay(c, WHITE, Math.min(.46 - stripe, .22 - broken), .14, bag);
      c = lay(c, WHITE, lumps(round * 7, along * 60, 14) - .02, .16, 1 - bag);
      // White at its tip and pale along its belly.
      c = lay(c, WHITE, v - .9 + .02 * Math.sin(round * 20), .012);
      return mix(c, mix(WHITE, CREAM, .5), .85 * smoothstep(.78, .9, round) * bag);
    },
  });

  // --- The eyes, on two stalks, a long horn on each ---
  drawEyes(mesh, {
    at: new Vector3(.024, .096, .03), out: new Vector3(.8, .35, .5), radius: .0085, height: .5, proud: .0118, bump: [.014, .026, .0145], pupil: [.62, .2], texels: 36, cols: 10,
    turret: (u, v) => lay(mix(WHITE, CREAM, .4), RUST, lumps(u * 6, v * 4.5, 13) - .12, .1),
    paint: (_x, y, r) => lay(lay(DARK, CREAM, .92 - r, .06), RUST, .3 - Math.abs(y + .02), .1, .7),
  });
  for (const side of [1, -1]) flap(mesh, { base: new Vector3(side * .025, .117, .028), tip: new Vector3(side * .037, .176, .022), across: new Vector3(1, 0, 0), thick: .0062, blunt: .3, foot: CREAM, end: RUST, skin: { Root: 1 }, sides: 5 });
  return { mesh, bones };
}

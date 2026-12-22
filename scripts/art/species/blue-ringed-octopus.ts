/**
 * Blue-ringed octopus (Hapalochlaena lunulata): no longer than a finger, sandy ochre, and set all over with big oval rings of electric blue, each round a
 * patch of darker ochre and in a dark brown halo. The mantle is a lemon, drawn out to a point behind; the head is hardly set off from it, with small, low eyes
 * and a blue dash before and behind each; the short arms are orange, crossed by dark saddles rimmed in the same blue. Shaped and coloured from photographs of
 * it creeping over rubble.
 */
import { Vector3 } from 'three';
import { curve, hex, MeshBuilder, mix, path, smoothstep, type RGB } from './kit';
import { lay, mottle, scattered } from './draw';
import { drawArms, drawBody, drawEyes, drawSkirt, layArms, sucker, type Lie } from './cephalopod-kit';
import type { BoneSpec } from './export';

const OCHRE = hex('#c4914a'), SAND = hex('#e0bd7e'), TAWNY = hex('#a87029'), HALO = hex('#43240f'), BLUE = hex('#0f7bff'), GLOW = hex('#5cc0ff'), ORANGE = hex('#e58a2c');
const SADDLE = hex('#3a2314'), BELOW = hex('#f0dcb8'), SUCKER = hex('#fff6e2'), LID = hex('#e9dcae'), GOLD = hex('#c9a24a');

const CROWN = new Vector3(0, .03, .05), NECK = new Vector3(0, .11, -.02), JOINTS = [.06, .16, .25, .33], END = .43;
/** Its skin: ochre, clouded paler, finely grained. */
function hide(x: number, y: number, seed: number): RGB {
  const { near } = scattered(x / .009, y / .009, seed + 2, .9);
  let c = mix(OCHRE, SAND, .8 * smoothstep(-.2, .45, mottle(x * 14, y * 14, seed)));
  c = mix(c, TAWNY, .5 * smoothstep(.15, .5, mottle(x * 11 + 3, y * 11, seed + 6)));
  return mix(c, SAND, .5 * smoothstep(.34, .12, near));
}
/** A ring over a colour: `off` is how far outside its line a texel is (units), `wide` half the line's width. */
function ringed(c: RGB, off: number, wide = .0032): RGB {
  let out = mix(c, HALO, .9 * smoothstep(.0115, .004, off));
  out = lay(out, TAWNY, -off - wide, .0015);
  out = lay(out, BLUE, wide - Math.abs(off), .0012);
  return lay(out, GLOW, wide * .3 - Math.abs(off), .0012, .7);
}

const tent = curve([[0, .1], [.03, .088], [.06, .06], [.1, .037], [.15, .024], [.22, .016], [.32, .011], [.43, .012]]);
const armWidth = curve([[0, .02], [.05, .03], [.12, .033], [.2, .029], [.28, .022], [.35, .014], [.4, .007], [.43, .002]]);
const LIES: Record<string, Lie> = { L1: [2.6, -.3], R1: [1.3, .2], L2: [-3.2, .4], R2: [3.4, -.35, .55], L3: [2.6, -.5], R3: [-2.4, .5], L4: [-2.8, .3], R4: [2.2, -.3] };

export function buildBlueRingedOctopus() {
  const mesh = new MeshBuilder(), bones: BoneSpec[] = [];
  const arms = layArms(bones, { crown: CROWN, joints: JOINTS, end: END, height: tent, lies: LIES });
  drawArms(mesh, arms, {
    from: .04, end: END, width: armWidth, over: .78, under: .2, rows: 17, texels: [44, 260],
    paint: (at) => {
      const { d, q, w, side } = at, pitch = .041, n = Math.floor((d + .004) / pitch), beat = ((d + .004) / pitch - n - .5 + .12 * Math.sin(n * 5.1)) * pitch;
      let c = mix(hide(side, d, 5), ORANGE, .85 * smoothstep(.12, .3, d));
      // One ring on its root, then dark saddles right across its back, their rims blue, each a little different.
      const long = pitch * (.27 + .06 * Math.sin(n * 2.3)), across = Math.max(.004, w * (.66 + .16 * Math.sin(n * 3.7)));
      const off = d < .078 ? 1 : d < .12 ? Math.hypot((d - .1) * .85, side) - .0125 : Math.hypot(Math.max(0, Math.abs(beat) - long * .35), Math.max(0, Math.abs(side) - across + long * .5)) - long * .65;
      c = mix(c, SADDLE, .9 * smoothstep(.007, .001, off));
      c = lay(c, mix(SADDLE, TAWNY, d < .12 ? 1 : .3), -off - .0026, .0015);
      c = lay(c, BLUE, .0028 - Math.abs(off), .0012);
      c = lay(c, GLOW, .0008 - Math.abs(off), .0012, .6);
      const below = lay(BELOW, SUCKER, sucker(at, Math.max(.006, w * .55)), .0015);
      return mix(below, c, smoothstep(.36, .46, q));
    },
  });
  drawSkirt(mesh, arms, {
    crown: CROWN, from: .012, reach: .2, bow: (wide) => .05 + .05 * Math.max(0, wide - .6), rows: 6, across: 5, texels: [260, 100],
    paint: ({ t, d, round }) => {
      const c = hide(round * .5, d + .7, 9), off = (Math.abs(t - .5) - .5) * d * .8;
      // A ring on the root of each arm, one between.
      return ringed(ringed(c, Math.hypot(off, (d - .1) * .85) - .0125), Math.hypot((t - .5) * d * .8, (d - .128) * .8) - .012 + .0025 * Math.sin(round * 40));
    },
  });

  // --- Head and mantle: one long lemon, its point behind ---
  const spine = path([[0, .03, .05], [0, .078, .058], [0, .112, .038], [0, .119, -.01], [0, .117, -.08], [0, .115, -.16], [0, .117, -.25], [0, .124, -.33], [0, .133, -.4], [0, .137, -.43]]), LONG = .58;
  const wide = curve([[0, .05], [.1, .052], [.2, .056], [.28, .059], [.36, .066], [.46, .086], [.57, .099], [.7, .092], [.81, .066], [.9, .036], [.95, .019], [.985, .0125], [1, .002]]);
  const tall = curve([[0, .05], [.1, .049], [.2, .049], [.28, .052], [.36, .058], [.46, .074], [.57, .086], [.7, .079], [.81, .057], [.9, .032], [.95, .018], [.985, .0125], [1, .002]]);
  // (each: how far along it, how far round from its back, half its length, half its width)
  const RINGS: [number, number, number, number][] = [
    [.285, .1, .013, .0105], [.42, .13, .016, .012], [.545, .09, .02, .0125], [.68, .11, .0205, .0125], [.8, .1, .015, .0095], [.885, .16, .01, .0065],
    [.475, .31, .018, .0145], [.6, .3, .022, .015], [.725, .32, .018, .012], [.835, .36, .0125, .0085],
    [.4, .46, .011, .0095], [.535, .52, .021, .0145], [.665, .52, .0205, .014], [.775, .57, .0145, .0095], [.6, .72, .016, .0105], [.72, .74, .013, .0085], [.48, .72, .012, .009],
    [.13, .24, .009, .0095], [.1, .62, .009, .009],
  ];
  drawBody(mesh, bones, {
    neck: NECK, spine, wide, tall, hinge: [.32, .46], cols: 18, rows: 21, texels: [200, 270],
    paint: ({ v, round }) => {
      let c = mix(hide(round * .3, v * LONG, 3), BELOW, .8 * smoothstep(.72, .92, round) * smoothstep(.3, .42, v));
      c = mix(c, ORANGE, .8 * smoothstep(.92, .98, v));
      let off = 1;
      for (const [at, side, a, b] of RINGS) {
        const x = (v - at) * LONG, y = (round - side) * Math.PI * (wide(at) + tall(at)) / 2, r = Math.hypot(x / a, y / b);
        if (r < 3) off = Math.min(off, (r - 1) * (a + b) / 2 * (1 + .12 * Math.sin(Math.atan2(y, x) * 3 + at * 40)));
      }
      // The blue dash either side of the eye.
      const x = (v - .215) * LONG, y = (round - .46) * Math.PI * .054 + .25 * x * x / .03, line = .0028 - Math.max(Math.abs(y), Math.abs(Math.abs(x) - .036) - .012);
      c = lay(mix(c, HALO, .75 * smoothstep(-.007, -.001, line)), BLUE, line, .0012);
      return ringed(c, off);
    },
  });

  // --- The eyes: small and low on its sides, under a pale lid, the pupil a slit ---
  drawEyes(mesh, {
    at: new Vector3(.043, .108, .036), out: new Vector3(.93, .2, .3), radius: .0098, height: .45, proud: .0178, bump: [.019, .0175, .024], pupil: [.6, .17], texels: 36,
    turret: (u, v) => mix(hide(u * .15, v * .05, 13), LID, .45 * smoothstep(.55, .1, v)),
    paint: (_x, y, r) => lay(lay(HALO, LID, .9 - r, .06), GOLD, Math.min(.72 - r, .3 - Math.abs(y)), .08),
  });
  return { mesh, bones };
}

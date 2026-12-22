/**
 * Coconut octopus (Amphioctopus marginatus): sitting in half a coconut shell, its arms hooked over the rim and down to the sand on either side, the way it
 * carries its shelter about. A smooth, round, egg-shaped mantle; a dark red-brown skin netted all over with black-brown veins, each mesh a warmer red,
 * nearly black toward the arms' ends; a yellow-white patch under each eye; and along both edges of every arm a row of suckers of a startling blue-white.
 * Shaped and coloured from photographs of it in shells and out on the sand.
 */
import { Vector3 } from 'three';
import { clamp, curve, hex, MeshBuilder, mix, path, smoothstep, TAU, type RGB } from './kit';
import { lay, lumps, mottle, scattered } from './draw';
import { drawArms, drawBody, drawEyes, drawSkirt, layArms, sucker, type Lie } from './cephalopod-kit';
import { patch } from './patch';
import type { BoneSpec } from './export';

const MESH = hex('#963620'), WARM = hex('#bf5a34'), WINE = hex('#5a1c1c'), VEIN = hex('#250c0d'), INK = hex('#220e14'), PATCH = hex('#f7dc8e'), BELOW = hex('#d9925f');
const SUCKER = hex('#e9fbff'), BLUE = hex('#79bfe6'), WHITE = hex('#fbf6ea'), GOLD = hex('#d9a441');
const HUSK = hex('#8a5c36'), FIBRE = hex('#c39a68'), BARK = hex('#553319'), FLESH = hex('#fbf3df'), INSIDE = hex('#d8b98a');

const CROWN = new Vector3(0, .19, .05), NECK = new Vector3(0, .255, -.005), JOINTS = [.06, .215, .3, .37], END = .46;
/** Its skin: a net of dark veins (`long` times as long down it as across), each mesh a warm red at its middle; `dark` toward the arms' ends. */
function hide(x: number, y: number, seed: number, dark: number, size = .0125, long = 1.5): RGB {
  const { near, next } = scattered(x / size, y / (size * long), seed, .85), cloud = mottle(x * 13, y * 13, seed + 3);
  let c = mix(mix(MESH, WINE, .7 * smoothstep(-.25, .35, cloud)), WARM, .5 * smoothstep(.32, .05, near));
  c = mix(c, INK, dark);
  return mix(c, VEIN, (.85 - .35 * dark) * smoothstep(.2, .04, next - near));
}

/** The arms: level over the rim of the shell, down its sides, then out along the sand. */
const RIM = .182, HIGH = .158;
const over = curve([[0, .2], [.1, .197], [.15, .19], [.188, .175], [.218, .146], [.246, .102], [.272, .058], [.3, .028], [.335, .016], [.38, .013], [.46, .012]]);
const armWidth = curve([[0, .03], [.08, .036], [.2, .037], [.27, .031], [.33, .023], [.39, .014], [.44, .006], [.46, .002]]);
const LIES: Record<string, Lie> = { L1: [2.3, -.3, .66], R1: [-1.6, .25, .66], L2: [-2.6, .15, .66], R2: [2.2, .2, .62], L3: [2.6, -.1, .68], R3: [2.4, -.2, .64], L4: [1.8, .15, .66], R4: [-2.6, 0, .66] };

export function buildCoconutOctopus() {
  const mesh = new MeshBuilder(), bones: BoneSpec[] = [];
  const arms = layArms(bones, { crown: CROWN, joints: JOINTS, end: END, height: over, lies: LIES, loose: [.05, .16], held: true });
  drawArms(mesh, arms, {
    from: .1, end: END, width: armWidth, over: (d) => .2 + .5 * smoothstep(.11, .2, d), under: .3, cols: 6, rows: 19, texels: [42, 210],
    paint: (at) => {
      const { d, q, w, side } = at, pitch = Math.max(.0075, w * .52);
      let c = hide(side, d, 5, .2 + .65 * smoothstep(.15, .33, d) * smoothstep(-.4, .3, mottle(side * 22, d * 22, 4) + (d - .2) * 5));
      // The suckers along its edge, as they show from outside: blue-white squares, one after another.
      const beat = Math.abs(((d % pitch) / pitch - .5) * pitch), square = Math.min(pitch * .36 - beat, (.085 - Math.abs(q - .505)) * w * 1.7);
      c = lay(lay(c, BLUE, square + .0014, .0012), SUCKER, square, .0012);
      const below = lay(lay(mix(BELOW, WINE, .35), BLUE, sucker(at, pitch, .26, .25), .0015), SUCKER, sucker(at, pitch, .26, .19), .0015);
      return mix(below, c, smoothstep(.38, .42, q));
    },
  });
  drawSkirt(mesh, arms, {
    crown: CROWN, from: .015, reach: .222, bow: (wide) => .04 + .04 * Math.max(0, wide - .6), rows: 6, across: 5, texels: [270, 80],
    stand: (d, t) => .014 * smoothstep(.2, .1, d) * (1 - .3 * Math.sin(Math.PI * t)) + .006,
    paint: ({ v, d, round }) => mix(hide(round * .55, d, 9, .1 + .35 * smoothstep(.12, .2, d)), BLUE, .45 * smoothstep(.95, 1, v)),
  });

  // --- The head and the round mantle, leaning back over the rim ---
  const spine = path([[0, .16, .055], [0, .212, .066], [0, .252, .052], [0, .263, .008], [0, .257, -.05], [0, .243, -.11], [0, .225, -.17], [0, .206, -.225], [0, .198, -.245]]), LONG = .4;
  const wide = curve([[0, .05], [.12, .046], [.24, .043], [.33, .045], [.42, .07], [.54, .101], [.68, .114], [.81, .101], [.91, .067], [.97, .035], [1, .002]]);
  const tall = curve([[0, .05], [.12, .043], [.24, .037], [.33, .038], [.42, .058], [.54, .082], [.68, .092], [.81, .082], [.91, .056], [.97, .03], [1, .002]]);
  drawBody(mesh, bones, {
    neck: NECK, spine, wide, tall, hinge: [.32, .46], cols: 18, rows: 18, texels: [170, 200],
    paint: ({ v, round }) => {
      const y = v * LONG, x = round * Math.PI * wide(clamp(v, .15, .93)), bag = smoothstep(.36, .46, v);
      let c = hide(x, y, 3, .28 * (1 - bag) + .3 * smoothstep(.45, 0, round) * bag, .0125, 1.1);
      c = mix(c, WARM, .35 * bag * smoothstep(.45, .85, round));
      // The bright patch from under the eye down to the funnel.
      const patchy = Math.min(.018 - Math.abs(y - .092 - (round - .5) * .06), (.36 - Math.abs(round - .66)) * .1);
      return lay(c, mix(PATCH, WHITE, .4 * smoothstep(.6, .45, round)), patchy, .007);
    },
  });

  // --- The eyes: big, high, white under a dark brow, the pupil a level bar ---
  drawEyes(mesh, {
    at: new Vector3(.034, .272, .044), out: new Vector3(.88, .16, .44), radius: .0155, height: .5, proud: .0185, bump: [.0215, .025, .026], pupil: [.55, .2], texels: 48,
    turret: (u, v) => hide(u * .14, v * .05, 13, .35, .008, 1),
    paint: (x, y, r) => {
      let c = lay(WINE, WHITE, .95 - r, .06);
      c = lay(c, GOLD, y - .3 + .25 * x * x, .1, .85);
      return lay(c, WINE, y - .62 + .2 * x * x, .08);
    },
  });

  // --- Half a coconut: brown and fibrous outside, its rim of white flesh broken by the arms, tan within ---
  const lathe = path([[0, .012, 0], [.07, .016, 0], [.125, .042, 0], [.164, .09, 0], [RIM, HIGH, 0], [RIM - .006, HIGH + .008, 0], [RIM - .02, HIGH + .004, 0], [RIM - .034, HIGH - .035, 0], [RIM - .07, HIGH - .085, 0]]);
  const middle = new Vector3(0, 0, -.01);
  patch(mesh, {
    cols: 22, rows: 11, mirrored: true, texels: [150, 100],
    at: (u, v) => { const p = lathe(v), a = TAU * u, ragged = v > .6 && v < .85 ? .003 * lumps(Math.sin(a) * 6, Math.cos(a) * 6, 31) : 0; return new Vector3(Math.sin(a) * p.x, p.y + ragged, Math.cos(a) * p.x).add(middle); },
    paint: (u, v, p) => {
      const turn = u * 6, streak = lumps(turn * 16 + .8 * lumps(turn * 5, v * 9, 32), v * 5, 33), low = smoothstep(.5, .1, v);
      let c = mix(HUSK, BARK, .7 * smoothstep(.05, .6, -streak) + .25 * low);
      c = mix(c, FIBRE, .75 * smoothstep(.2, .7, streak));
      const inner = smoothstep(.655, .668, v), flesh = smoothstep(.79, .77, v);
      return mix(c, mix(mix(INSIDE, BARK, .35 * smoothstep(HIGH - .02, HIGH - .08, p.y)), FLESH, flesh), inner);
    },
    skin: () => ({ Root: 1 }), outward: (p) => (p.y < HIGH - .001 ? p.clone().sub(new Vector3(0, HIGH, -.01)) : new Vector3(0, .1, 0)),
  });
  return { mesh, bones };
}

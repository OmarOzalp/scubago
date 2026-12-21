/**
 * Red lionfish (Pterois volitans): a deep-chested scorpionfish ruled in maroon and white, that wears its fins like plumes. Thirteen long, separate dorsal spines,
 * each banded and feathered, stand up in a crest; the pectorals spread as fans of long, free, ribbon-like rays, pale and barred;
 * fleshy horns over the eyes and tabs under the chin; the soft dorsal, anal and tail fins clear and dotted. Traced from a photograph of its side.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { blendSkins, hex, mix, smoothstep, type RGB, type RGBA } from './kit';
import { area, lay, lumps, rays, scattered, stroke, traced } from './draw';
import { fishContext } from './fish';
import { patch } from './patch';
import type { Cell } from './sheet';

const MAROON = hex('#7d1f19'), DARK = hex('#3d0e0c'), WHITE = hex('#fff4ea'), ROSE = hex('#e6a08c'), PLUME = hex('#e4ecf6'), RED = hex('#a5342a');

const at = traced({ snout: [.209, .405], end: .87, level: [.74, .31] });
const eyeAt = at.one([.268, .352]);
const head = area(at([.19, .42], [.2, .34], [.27, .29], [.33, .27], [.365, .33], [.375, .39], [.35, .43], [.3, .47], [.22, .46]));
const mouth = stroke(at([.206, .408], [.226, .414], [.246, .428]), .0034);

export function buildLionfish() {
  const [ex, ey] = eyeAt;
  const fish = fishContext({
    rig: SWIM_RIGS.lionfish as SharkRig, nose: .4, rings: 36, round: 20,
    back: at([.209, .403], [.214, .38], [.232, .352], [.262, .322], [.3, .286], [.34, .252], [.385, .232], [.45, .225], [.52, .23], [.58, .241], [.64, .257], [.7, .277], [.745, .287]),
    belly: at([.209, .403], [.218, .425], [.248, .443], [.29, .447], [.34, .433], [.39, .418], [.45, .414], [.52, .408], [.58, .393], [.64, .368], [.7, .348], [.745, .34]),
    thick: [[0, .016], [.02, .038], [.08, .062], [.18, .078], [.3, .076], [.45, .062], [.6, .042], [.72, .025], [.82, .014]],
    below: [[0, 2.1], [.3, 2.2], [.82, 2]],
    paint: (x, y) => {
      // Upright lines, white between maroon, in twos, bending a little; on the head they slant back and down past the eye.
      const lean = x + .16 * (y - .03) ** 2 / .03 - .12 * y + .006 * lumps(x * 14, y * 9, 3);
      const beat = lean / .0335, f = beat - Math.floor(beat), thin = Math.floor(beat) & 1;
      let c: RGB = mix(MAROON, RED, .35 + .4 * lumps(x * 9, y * 9, 5));
      c = lay(c, WHITE, (thin ? .15 : .23) - Math.abs(f - .5), .06, .96);
      const slant = (x * .82 - y * .62 + .05 * Math.hypot(x - ex, y - ey) + .003 * lumps(x * 30, y * 30, 9)) / .026, g = slant - Math.floor(slant);
      const face = lay(mix(RED, MAROON, .5), WHITE, .24 - Math.abs(g - .5), .07, .96);
      c = mix(c, face, smoothstep(-.012, .012, head(x, y)));
      // The dark bar through the eye.
      c = lay(c, DARK, .008 - Math.abs((x - ex) * .9 + (y - ey) * .5), .003, .8 * smoothstep(.07, .05, Math.hypot(x - ex, y - ey)));
      return lay(c, DARK, mouth(x, y), .002);
    },
  });
  const { mesh } = fish;
  fish.body();

  /** A plume: a long strip on a shaft from `root` to `tip`, bowed by `bow`, `width` across and widest near its end, barred. */
  const feather = (root: Vector3, tip: Vector3, bow: Vector3, across: Vector3, width: (v: number) => number, bone: string | null, kind: 'spine' | 'ray', cell?: Cell) => {
    const shaft = (v: number) => root.clone().lerp(tip, v).addScaledVector(bow, 4 * v * (1 - v)), own = fish.skin(fish.sOf(root.z)), long = root.distanceTo(tip);
    return patch(mesh, {
      cols: 2, rows: 7, texels: cell ?? (kind === 'spine' ? [14, 110] : [20, 150]), outward: () => new Vector3(1, 0, 0).cross(tip.clone().sub(root)).cross(across).multiplyScalar(-1).normalize(),
      at: (u, v) => shaft(v).addScaledVector(across, (u - (kind === 'spine' ? .25 : .5)) * width(v)),
      paint: (u, v) => {
        const bar = smoothstep(-.15, .15, Math.sin(v * (kind === 'spine' ? 30 : 26) + .8 * lumps(v * 5, 1, 2))), edge = Math.abs(u - .5) * 2;
        let c = kind === 'spine' ? mix(WHITE, MAROON, .9 * bar) : mix(mix(WHITE, PLUME, .6 + .4 * edge), mix(MAROON, ROSE, .25 + .35 * v), (.9 - .3 * v) * bar);
        c = mix(c, kind === 'spine' ? DARK : RED, .55 * smoothstep(.28, .1, Math.abs(u - (kind === 'spine' ? .25 : .5)) * 2.2) * (1 - .5 * v));
        const alpha = kind === 'spine' ? 1 : 1 - .12 * edge;
        return [...c, alpha] as RGBA;
      },
      skin: (_p, _u, v) => (bone ? blendSkins(own, { [bone]: 1 }, smoothstep(0, .25, v)) : own),
      spread: (v) => v * long / long,
    });
  };
  // The crest: thirteen spines, their feet along the back, their tips fanning from over the snout to over the tail.
  const FEET = [[.31, .285], [.332, .265], [.355, .25], [.378, .243], [.402, .238], [.426, .235], [.45, .234], [.475, .235], [.5, .237], [.525, .24], [.55, .244], [.575, .249], [.6, .254]] as const;
  const TIPS = [[.205, .205], [.225, .098], [.292, .05], [.352, .03], [.412, .018], [.46, .012], [.502, .006], [.54, .014], [.572, .025], [.606, .022], [.64, .028], [.672, .036], [.7, .044]] as const;
  let spine: Cell | undefined;
  FEET.forEach((foot, i) => {
    const [a, b] = at.one(foot), [c, d] = at.one(TIPS[i]), lean = ((i & 1) ? 1 : -1) * .02;
    spine = feather(new Vector3(0, b - .012, fish.z(a)), new Vector3(lean, d, fish.z(c)), new Vector3(0, .008, .01), new Vector3(0, .15, -1).normalize(), (v) => .014 + .022 * smoothstep(.45, .85, v) * smoothstep(1.02, .93, v), 'Dorsal', 'spine', spine);
  });
  // The pectorals: eleven free rays a side, from pointing forward and down round to straight back.
  const [px, py] = at.one([.372, .378]), pectorals: Vector3[] = [], RAYS = 11;
  let ray: Cell | undefined;
  for (const side of [1, -1]) {
    const root = fish.surface(px, side * fish.angle(px, py), -.008), bone = side > 0 ? 'PectoralL' : 'PectoralR';
    for (let i = 0; i < RAYS; i++) {
      const t = i / (RAYS - 1), a = -1.02 + 2.75 * t, long = .3 + .09 * Math.sin(Math.PI * (.15 + .8 * t)), spread = .62 - .12 * Math.cos(a * 1.3);
      // (a: 0 straight down, back as it grows; each swung out from the body by `spread`)
      const down = new Vector3(side * Math.sin(spread), -Math.cos(a) * Math.cos(spread) + .1, -Math.sin(a) * Math.cos(spread)).normalize();
      const foot = root.clone().add(new Vector3(0, .026 - .052 * Math.abs(t - .5), .022 - .044 * t)), across = down.clone().cross(new Vector3(side, .25, 0)).normalize();
      ray = feather(foot, foot.clone().addScaledVector(down, long), new Vector3(side * .02, .018, .012), across, (v) => .012 + .04 * smoothstep(.1, .75, v) * Math.sqrt(Math.max(0, 1 - Math.max(0, (v - .82) / .18) ** 2)), bone, 'ray', ray);
    }
    // A short web between the feet of the rays, spotted.
    pectorals.push(root);
  }
  const clear = (count: number, seed: number) => (t: number, v: number): RGBA => {
    const line = rays(t, count, .3), { near } = scattered(t * count * .9, v * 9, seed, .6);
    return [...lay(mix(PLUME, ROSE, .35 * line), DARK, .27 - near, .1, .95), Math.min(1, .38 + .35 * line + smoothstep(.36, .2, near))] as RGBA;
  };
  fish.ridge({ from: at.one([.605, 0])[0], to: at.one([.735, 0])[0], cols: 14, rows: 3, paint: clear(10, 4), edge: at([.665, .15], [.71, .148], [.755, .165], [.785, .195], [.79, .23], [.775, .262]) });
  fish.ridge({ under: true, from: at.one([.57, 0])[0], to: at.one([.7, 0])[0], cols: 12, rows: 3, paint: clear(8, 7), edge: at([.62, .47], [.665, .49], [.715, .478], [.75, .445], [.76, .405], [.745, .37]) });
  const tail = fish.tail({ at: at.one([.735, 0])[0], half: .034, cols: 16, paint: clear(12, 10), edge: at([.81, .425], [.85, .405], [.868, .365], [.872, .32], [.868, .27], [.85, .23], [.81, .208]) });
  // Dark pelvics, dotted with white.
  fish.pair({ root: at.one([.37, .418]), base: [[-.02, .008], [.025, .008]], edge: [[.03, -.17], [.075, -.2], [.12, -.17], [.13, -.1], [.1, -.04]], out: .32, roll: -.2, cols: 10, rows: 4, paint: (t, v) => { const { near } = scattered(t * 6, v * 8, 3, .6); return lay(mix(MAROON, DARK, .5 + .3 * rays(t, 6)), WHITE, .2 - near, .08); } });
  // Eyes dark, ringed; a horn over each, tabs under the chin.
  fish.eye({ at: eyeAt, radius: .026, rings: [[1, MAROON], [.84, ROSE], [.66, DARK], [.5, hex('#050304')]] });
  const tab = (from: readonly [number, number], to: readonly [number, number], out: number, w: number) => {
    for (const side of [1, -1]) {
      const [s, h] = at.one(from), [s1, h1] = at.one(to), root = fish.surface(s, side * fish.angle(s, h), -.003), tip = new Vector3(root.x + side * out, h1, fish.z(s1)), across = tip.clone().sub(root).cross(new Vector3(1, 0, 0)).normalize().multiplyScalar(w), weights = fish.skin(s), id = (p: Vector3, c: RGB) => mesh.vertex(p, c, weights);
      mesh.begin();
      const [a, b] = [1, -1].map((k) => id(root.clone().addScaledVector(across, k * .6), MAROON)), mid = root.clone().lerp(tip, .55), [c, d] = [1, -1].map((k) => id(mid.clone().addScaledVector(across, k), DARK)), e = id(tip, WHITE);
      mesh.quad(a, c, d, b); mesh.tri(c, e, d);
      mesh.end({ closed: false, outward: () => new Vector3(side, 0, 0) });
    }
  };
  tab([.262, .33], [.178, .29], .02, .011); tab([.228, .42], [.218, .462], .008, .009); tab([.262, .442], [.27, .48], .01, .009);
  return fish.rigBones({ tail, pectorals });
}

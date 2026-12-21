/**
 * Marine iguana (Amblyrhynchus cristatus), the one lizard that swims in the sea: a short, blunt, almost square snout, its knobbly crown crusted white with
 * salt; a crest of long, curved, pale spines from the nape down the back and on along the tail; a stout body on strong, sprawling legs with long, clawed toes,
 * folded back as it swims; a tail longer than the body, flattened from side to side. Sooty black, the flanks patched brick red, the back and the legs washed
 * with green. Traced from photographs of nine.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { blendSkins, clamp, hex, mix, smoothstep, TAU, type RGB, type Skin } from './kit';
import { area, disc, lay, mottle, scattered, stroke } from './draw';
import { mammalContext } from './mammal-kit';
import { patch } from './patch';
import type { Cell } from './sheet';

const BLACK = hex('#26282a'), SOOT = hex('#43474a'), GREY = hex('#6c6f6e'), RED = hex('#8f3f33'), GREEN = hex('#5a8a78'), SALT = hex('#ded9cb'), HORN = hex('#e2d3ac'), BONE = hex('#8d7a58'), LINE = hex('#101112'), CLAW = hex('#17171a');

const mouth = stroke([[.001, -.0075], [.012, -.0085], [.028, -.0095], [.045, -.0085], [.06, -.0045], [.069, -.0005]], (t) => .0015 * (1 - .4 * t));
const ear = disc(.0905, .0045, .0058, .8), nostril = disc(.0075, .0105, .0024);
const jowl = area([[.06, -.012], [.075, -.008], [.088, -.012], [.09, -.022], [.078, -.027], [.064, -.024]]);
/** Where the tail's end begins to whip on its own bone. */
const WHIP = .84;

export function buildMarineIguana() {
  const rig = SWIM_RIGS['marine-iguana'] as SharkRig;
  const iguana = mammalContext({
    rig, nose: .4, face: .02,
    back: [[0, .003], [.0012, .0155], [.004, .0235], [.01, .0308], [.02, .0365], [.033, .0412], [.047, .0431], [.06, .0431], [.075, .0409], [.09, .0384], [.115, .0368], [.15, .0395], [.19, .0445], [.24, .0475], [.29, .0475], [.34, .0445], [.39, .0395], [.43, .0355], [.48, .033], [.54, .031], [.62, .0275], [.72, .0225], [.82, .0165], [.91, .0105], [.97, .0062], [.998, .001]],
    belly: [[0, .003], [.0012, -.0085], [.004, -.0155], [.012, -.0212], [.026, -.0254], [.045, -.0291], [.062, -.0336], [.077, -.0359], [.093, -.0342], [.115, -.0328], [.15, -.0345], [.2, -.0385], [.26, -.0405], [.31, -.0395], [.36, -.0355], [.4, -.0305], [.44, -.0265], [.5, -.0245], [.6, -.0215], [.7, -.0175], [.8, -.013], [.9, -.0078], [.97, -.0042], [.998, -.001]],
    thick: [[0, .001], [.0005, .0085], [.002, .0165], [.007, .0229], [.017, .0281], [.034, .0329], [.052, .0373], [.069, .0402], [.084, .0381], [.1, .0341], [.125, .0368], [.16, .049], [.21, .0595], [.27, .0635], [.32, .061], [.37, .0515], [.41, .038], [.45, .0265], [.52, .0195], [.6, .0145], [.7, .01], [.8, .007], [.9, .0045], [.97, .0025], [.998, .0008]],
    waist: [[0, .5], [.08, .42], [.2, .45], [.45, .5], [1, .5]], above: [[0, 2.4], [.09, 2.3], [.16, 2], [.45, 1.8], [1, 1.7]], below: [[0, 2.4], [.09, 2.5], [.16, 2.2], [.45, 1.9], [1, 1.8]],
    rings: 46, round: 20, texels: [448, 120],
    paint: (x, y, up, p) => {
      const out = Math.abs(p.x), round = Math.atan2(out, y), body = smoothstep(.09, .16, x) * smoothstep(.62, .4, x);
      const cloud = mottle(x * 26, round * 3.2, 7), blotch = mottle(x * 34 + 9, round * 4.4, 12);
      let c: RGB = mix(BLACK, SOOT, .55 + .35 * mottle(x * 40, round * 6, 3));
      c = mix(c, RED, .8 * body * smoothstep(.02, .32, cloud) * smoothstep(.05, .3, up) * smoothstep(.88, .62, up));
      c = mix(c, GREEN, .5 * body * smoothstep(-.1, .35, mottle(x * 21, round * 4, 17)) * smoothstep(.7, .9, up + .1 * blotch));
      c = mix(c, BLACK, .85 * body * smoothstep(.15, .38, blotch));
      // Rows of small scales, each with a pale middle; broad rings of larger ones down the tail.
      const scale = scattered(x * 110, round * 18, 5, .75), row = .5 + .5 * Math.cos(x * TAU * 62);
      c = mix(c, GREY, .22 * smoothstep(.42, .12, scale.near) * (1 - .6 * smoothstep(.45, .55, x)));
      c = mix(c, BLACK, .5 * smoothstep(.45, .6, x) * smoothstep(.6, 1, row));
      // The head: grey plates, the crown and the snout crusted with salt.
      const plate = scattered(x * 78, round * 9, 9, .7), head = smoothstep(.105, .08, x);
      c = mix(c, GREY, head * .55 * smoothstep(.5, .15, plate.near));
      const crust = head * smoothstep(.62, .9, up + .5 * mottle(x * 42, round * 6, 15) + .14 * smoothstep(.035, .01, x));
      c = mix(c, SALT, .85 * crust * (.55 + .45 * smoothstep(.56, .3, plate.near)));
      c = lay(c, GREY, jowl(x, y), .006, .5);
      c = lay(c, LINE, ear(x, y), .0015, .8);
      c = lay(c, LINE, nostril(x, y), .0008);
      return lay(c, LINE, mouth(x, y), .0011);
    },
  });
  const { mesh } = iguana, whipped = (s: number): Skin => blendSkins(iguana.skin(clamp(s)), { TailUpper: 1 }, smoothstep(WHIP - .06, WHIP + .08, s));
  iguana.body();
  for (let i = 0; i < mesh.vertexCount; i++) mesh.skins[i] = whipped(iguana.sOf(mesh.positions[i * 3 + 2]));

  // Blunt, salt-white knobs on the crown.
  iguana.knobs([[.02, 0, .0036], [.032, 0, .0042], [.045, 0, .0046], [.058, 0, .0044], [.071, 0, .004], [.026, .42, .0036], [.038, .46, .0042], [.051, .5, .0044], [.065, .44, .004], [.045, .84, .0032], [.058, .86, .0036]], mix(SALT, GREY, .45));

  // The crest: long, curved spines on the nape, a gap, a saw down the back, and a low one on along the tail.
  let horn: Cell | undefined, dark: Cell | undefined;
  for (let s = .083; s < .95;) {
    const nape = Math.exp(-(((s - .112) / .036) ** 2)), back = smoothstep(.16, .22, s) * smoothstep(.5, .38, s);
    const height = (.0085 + .031 * nape + .0095 * back) * (1 - .55 * smoothstep(.5, .95, s)) * (1 + .13 * mottle(s * 90, 0, 4)), wide = .0028 + .11 * height;
    const root = new Vector3(0, iguana.back(s) - .003, iguana.z(s)), weights = whipped(s), pale = s < .3;
    const cell = patch(mesh, {
      cols: 4, rows: s < .4 ? 3 : 2, texels: (pale ? horn : dark) ?? [6, 20], skin: () => weights, outward: (p) => new Vector3(p.x, 0, p.z - root.z + height * .4 * ((p.y - root.y) / height) ** 1.6),
      at: (u, v) => root.clone().add(new Vector3(Math.sin(TAU * u) * wide * .5 * (1 - v), height * v, Math.cos(TAU * u) * wide * (1 - v) ** .8 - height * .62 * v ** 1.6)),
      paint: (_u, v) => (pale ? mix(mix(BONE, HORN, smoothstep(.05, .5, v)), BONE, .5 * smoothstep(.2, 1, Math.cos(v * 34)) * smoothstep(.9, .5, v)) : mix(BLACK, BONE, .75 * smoothstep(.1, .8, v))),
    });
    if (pale) horn = cell; else dark = cell;
    s += s < .16 ? .012 : s < .5 ? .016 : .025;
  }

  iguana.eye({ at: [.0465, .0175], radius: .0078, rings: [[1, SOOT], [.76, hex('#54402f')], [.5, hex('#080706')]] });

  // The legs: thick arms and thighs, bent at the elbow and the knee and folded back along the flanks, five long toes with curved claws.
  const cells: Record<string, Cell | undefined> = {}, skinOf = (t: number, a: number): RGB => {
    const c = mix(mix(SOOT, GREEN, .3 * smoothstep(-.2, .5, mottle(t * 4, a * 2.4, 21))), BLACK, .55 * smoothstep(.5, .9, a)), scale = scattered(t * 15, a * 6, 3, .4);
    return mix(c, GREY, .45 * smoothstep(.45, .15, scale.near));
  };
  const pectorals = [1, -1].map((side) => {
    const leg = (name: string, points: Vector3[], thick: number, thin: number, weights: (t: number) => Skin) => {
      cells[name] = iguana.stalk({
        points, radius: (t) => (thin + (thick - thin) * (1 - t) ** 1.3) * (1 + .22 * Math.sin(Math.PI * clamp(t * 2.2))), sides: 8, stations: 7, texels: cells[name] ?? [20, 60], paint: skinOf, skin: (_p, t) => weights(t),
      });
      const foot = points[points.length - 1], ahead = foot.clone().sub(points[points.length - 2]).normalize(), level = new Vector3(side, 0, 0).addScaledVector(ahead, -side * ahead.x).normalize();
      for (let k = 0; k < 5; k++) {
        const fan = (k - 1.6) * .34, long = (name === 'fore' ? .037 : .047) * (.72 + .28 * Math.sin(Math.PI * (k + .7) / 5.4)), way = ahead.clone().multiplyScalar(Math.cos(fan)).addScaledVector(level, Math.sin(fan));
        const from = foot.clone().addScaledVector(ahead, -.004).addScaledVector(level, (k - 2) * .0031);
        cells.toe = iguana.stalk({
          points: [from, from.clone().addScaledVector(way, long * .5).add(new Vector3(0, .0035, 0)), from.clone().addScaledVector(way, long).add(new Vector3(0, -.005, 0))], radius: (t) => .005 * (1 - .55 * t) * (t > .97 ? .2 : 1), sides: 4, stations: 3,
          texels: cells.toe ?? [8, 24], paint: (t) => mix(mix(SOOT, GREY, .3 + .3 * Math.cos(t * 30)), CLAW, smoothstep(.62, .7, t)), skin: weights(1),
        });
      }
    };
    const bone = side > 0 ? 'PectoralL' : 'PectoralR', shoulder = iguana.surface(.15, side * 1.95, -.012), hip = iguana.surface(.385, side * 1.85, -.013);
    const arm = [shoulder, shoulder.clone().add(new Vector3(side * .034, -.007, -.024)), shoulder.clone().add(new Vector3(side * .036, -.013, -.052)), shoulder.clone().add(new Vector3(side * .03, -.012, -.078))];
    leg('fore', arm, .0165, .0072, (t) => blendSkins(iguana.skin(.15), { [bone]: 1 }, smoothstep(.08, .4, t)));
    leg('hind', [hip, hip.clone().add(new Vector3(side * .042, -.006, -.012)), hip.clone().add(new Vector3(side * .046, -.009, -.048)), hip.clone().add(new Vector3(side * .036, -.009, -.082))], .0215, .0084, () => iguana.skin(.4));
    return shoulder.clone().lerp(arm[1], .4);
  });

  const at = (s: number) => new Vector3(0, iguana.center(s), iguana.z(s));
  return iguana.rigBones({ tail: { upper: at(WHIP), lower: at(WHIP) }, pectorals, dorsal: new Vector3(0, iguana.back(rig.dorsalAt), iguana.z(rig.dorsalAt)) });
}

/**
 * Spanish dancer (Hexabranchus sanguineus): the largest of the reef's slugs, crimson from end to end, its wide mantle thrown into the deep folds that give it its name, paler and
 * white along the hem; two small red horns in front, and behind, not one plume but a ring of separate gill trees, salmon pink frosted with white.
 * Traced from photographs of its back and side.
 */
import { clamp, hex, MeshBuilder, mix, smoothstep, TAU, type RGB, type RGBA, type Skin } from './kit';
import { any, lay, lumps, mottle, scattered, stroke, type Shape } from './draw';
import { between, blunted, bone, cutout, through, tube, v3, type MacroDesign } from './macro-kit';
import { horn, mantle } from './slug-kit';

const RED = hex('#e01a26'), CRIMSON = hex('#b80d1d'), DARK = hex('#7d0714'), ROSE = hex('#ff6a5e'), BLUSH = hex('#ffc9bd'), WHITE = hex('#fff6f2'), SALMON = hex('#f7806a');
/** The bones that send a wave along its hem: three down each side (how far back each is). */
const HEM = [.2, .52, .84];

export function buildSpanishDancer(): MacroDesign {
  const mesh = new MeshBuilder(), LONG = .96;
  const skin = (s: number, q: number): Skin => {
    const side = q > 0 ? 'L' : 'R', out = smoothstep(.55, .95, Math.abs(q)) * .85, spread = HEM.map((at) => Math.max(0, 1 - Math.abs(s - at) / .34)), sum = spread.reduce((a, b) => a + b, 0) || 1, all: Skin = {};
    const core: Skin = s < .4 ? between('Head', 'Root', s, .08, .38) : { Root: 1 };
    for (const [name, w] of Object.entries(core)) all[name] = w * (1 - out);
    spread.forEach((w, i) => { if (w > 0) all[`Hem${side}${i + 1}`] = out * w / sum; });
    return all;
  };
  const back = mantle(mesh, {
    front: .48, long: LONG, half: [.15, .175, .19, .205, .222, .235, .235, .21, .17], ends: [.16, .2], high: [.08, .115, .13, .135, .14, .145, .135, .11, .08], level: .055,
    edge: (s, side) => { const calm = smoothstep(.0, .14, s) * smoothstep(1, .88, s); const turn = s * 27 + (side > 0 ? .4 : 2.5) + .9 * Math.sin(s * 9 + side); return .07 + (.046 * Math.sin(turn) * (.75 + .25 * Math.sin(s * 14 + side * 2)) + .016 * Math.sin(turn * 2 + side)) * calm; }, slope: [.12, .78],
    cols: 20, rows: 46, texels: [190, 460], skin,
    paint: (s, x, d) => {
      let c = mix(RED, CRIMSON, .5 + .5 * mottle(s * 14, x * 14, 3)); c = mix(c, DARK, .3 * smoothstep(.03, 0, Math.abs(Math.abs(x) - .1 - .02 * Math.sin(s * 14))));
      const fleck = scattered(s * LONG / .02, x / .02, 5, .9); if (fleck.own > .55) c = lay(c, ROSE, .13 - fleck.near, .07, .55);
      // The hem: rose, clouded with white, white at its very edge.
      const hem = smoothstep(.05, .018, d + .012 * lumps(s * 30, x * 14, 4)); c = mix(c, ROSE, .75 * hem); c = mix(c, BLUSH, .75 * hem * smoothstep(-.05, .45, mottle(s * 24, x * 24, 6)));
      return lay(c, WHITE, .009 - d, .003, .95);
    },
  });
  const wide = through([.06, .09, .095, .1, .1, .07, .02]);
  tube(mesh, { spine: (t) => v3(0, .034, .43 - .9 * t), wide: (t) => wide(t) * blunted(t, .08) + 1e-7, deep: (t) => .036 * blunted(t, .08) + 1e-7, sides: 8, rings: [0, .02, .08, .3, .6, .85, .97, 1], mirrored: true, texels: [20, 90], skin: (t) => between('Head', 'Root', t, .1, .4), paint: (t, a) => mix(CRIMSON, ROSE, .35 + .3 * lumps(t * 9, a * 5, 2)) });

  let cell: ReturnType<typeof horn> | undefined;
  for (const side of [1, -1]) { const root = back.place(.13, side * .3); cell = horn(mesh, { from: root.clone().add(v3(0, -.01, 0)), to: root.clone().add(v3(side * .03, .075, .028)), thick: .0155, bow: .008, body: CRIMSON, ring: DARK, tip: ROSE, skin: { Head: 1 }, texels: cell ?? [14, 50], rings: 70 }); }

  // The gill trees: a stem that parts and parts again, white at every tip. Each is two leaves of it, crossed.
  const twigs: Shape[] = [stroke([[0, 0], [.01, .25], [-.01, .45]], (t) => .085 - .03 * t)], tips: [number, number][] = [];
  for (let i = 0; i < 7; i++) { const a = (i - 3) * .36, from: [number, number] = [-.01 + .02 * (i - 3), .3 + .05 * (3 - Math.abs(i - 3))], reach = .54 - .04 * Math.abs(i - 3), to: [number, number] = [from[0] + Math.sin(a) * reach, from[1] + Math.cos(a) * reach]; twigs.push(stroke([from, [(from[0] + to[0]) / 2 + .02 * Math.sin(i * 3), (from[1] + to[1]) / 2], to], (t) => .07 - .012 * t)); for (const b of [-.5, 0, .5]) for (const f of [.62, 1]) { const x = from[0] + (to[0] - from[0]) * f, y = from[1] + (to[1] - from[1]) * f, tip: [number, number] = [x + Math.sin(a + b) * .12, y + Math.cos(a + b) * .12]; twigs.push(stroke([[x, y], tip], .044, true)); tips.push(tip); } }
  const tree = any(...twigs), sprig = (x: number, y: number): RGBA => { let c: RGB = mix(SALMON, RED, .6 * smoothstep(.75, .1, y)); c = mix(c, BLUSH, .35 * smoothstep(.1, .8, Math.abs(Math.sin(x * 40 / (.4 + y))))); const near = Math.min(...tips.map(([a, b]) => Math.hypot(a - x, b - y))); c = lay(c, WHITE, .058 - near, .03, .95); return [...c, smoothstep(-.012, .012, tree(x, y))]; };
  const seat = back.place(.76, 0).add(v3(0, -.01, 0)); let leaf: ReturnType<typeof cutout> | undefined;
  for (let k = 0; k < 6; k++) {
    const a = TAU * (k + .5) / 6, out = v3(Math.sin(a), 0, Math.cos(a)), round = v3(Math.cos(a), 0, -Math.sin(a)), tall = .15 * (1 + .1 * Math.sin(k * 2.3)), root = seat.clone().addScaledVector(out, .055);
    for (const turn of [0, 1]) leaf = cutout(mesh, { box: [-.62, 1.06, .62, -.02], cols: 3, rows: 3, texels: leaf ?? [112, 98], paint: sprig, skin: () => ({ Gills: 1 }), place: (x, y) => { const h = clamp(y, 0, 1.1), lean = out.clone().multiplyScalar(tall * .7 * h * h), across = turn ? out.clone().multiplyScalar(.75).add(v3(0, -.45, 0)) : round.clone(); return root.clone().add(v3(0, tall * h * (1 - .22 * h), 0)).add(lean).addScaledVector(across, x * tall * .72); } });
  }
  return { mesh, bones: [bone('Root', null, 0, 0, 0), bone('Head', 'Root', 0, .06, .2), bone('Gills', 'Root', 0, seat.y, seat.z), ...HEM.flatMap((s, i) => [1, -1].map((side) => { const p = back.place(s, side * .55); return bone(`Hem${side > 0 ? 'L' : 'R'}${i + 1}`, 'Root', p.x, .06, p.z); }))] };
}

/**
 * Harlequin shrimp (Hymenocera picta): porcelain white, painted with big wine-red blots; the claws two broad, flat, petal-edged plates held out before it like shields, a pair of
 * small round-plated ones between them; two leaf-shaped feelers standing up like petals, eyes on stalks, a humped tail end, thin legs banded in violet.
 * Traced from a photograph of its side; the claws from ones of its front.
 */
import { clamp, hex, MeshBuilder, mix, smoothstep, type RGB, type Skin } from './kit';
import { any, area, disc, lay, lumps } from './draw';
import { between, blunted, bone, down, knob, limb, through, tube, v3, type MacroDesign, type P3 } from './macro-kit';

const WHITE = hex('#fffaf0'), CREAM = hex('#fbf1cf'), WINE = hex('#8c1450'), PLUM = hex('#5d1468'), CRIMSON = hex('#c41a3c'), PINK = hex('#f3a9a0'), ORANGE = hex('#e0763c'), RUST = hex('#9c3a22'), VIOLET = hex('#54186e'), LILAC = hex('#cdd2ec'), INK = hex('#14101c');

/** A place read off the photograph (shares of its width, y down) on the model. */
const S = 1.22, at = (x: number, y: number, side = 0) => v3(side * S, (.565 - y) * S, (.6 - x) * S), p3 = (x: number, y: number, side = 0) => at(x, y, side).toArray() as unknown as P3;
/** Ribs from the face over the back to the root of the tail: the back's edge, the belly's, half the width. */
const RIBS: readonly (readonly [readonly [number, number], readonly [number, number], number])[] = [
  [[.41, .28], [.43, .35], .03], [[.435, .25], [.443, .385], .054], [[.475, .222], [.465, .408], .068], [[.525, .205], [.5, .418], .076], [[.575, .222], [.55, .428], .074], [[.618, .26], [.605, .436], .062], [[.65, .256], [.655, .448], .06],
  [[.695, .215], [.702, .456], .068], [[.765, .183], [.748, .45], .068], [[.832, .194], [.79, .412], .058], [[.876, .235], [.818, .368], .044], [[.91, .272], [.85, .332], .03], [[.93, .3], [.878, .328], .021],
];
const pick = (get: (i: number) => number) => through(RIBS.map((_, i) => get(i)));
const bx = pick((i) => RIBS[i][0][0]), by = pick((i) => RIBS[i][0][1]), fx = pick((i) => RIBS[i][1][0]), fy = pick((i) => RIBS[i][1][1]), half = pick((i) => RIBS[i][2]);
/** Its blots, where they lie in the side view. */
const oval = (x: number, y: number, rx: number, ry: number) => disc(x, y, ry, rx / ry);
const BLOTS = any(oval(.573, .266, .027, .05), oval(.577, .38, .037, .039), oval(.468, .3, .027, .042), area([[.643, .285], [.665, .274], [.7, .278], [.735, .305], [.742, .335], [.72, .35], [.69, .338], [.655, .327]]), oval(.781, .282, .031, .028), oval(.718, .225, .024, .025), oval(.782, .19, .023, .017), oval(.848, .243, .016, .034), oval(.822, .352, .021, .04), oval(.905, .302, .03, .018), oval(.637, .408, .028, .024), oval(.748, .425, .026, .03), oval(.69, .45, .035, .017), oval(.52, .2, .018, .012), oval(.655, .25, .014, .01));
/** A blot: wine red, plum in the middle, a crimson edge. */
const blot = (under: RGB, inside: number, size = 1): RGB => { let c = lay(under, mix(under, hex('#ffe9a0'), .5), inside + .008 * size, .006 * size); c = lay(c, CRIMSON, inside, .0022 * size); c = lay(c, WINE, inside - .003 * size, .003 * size); return lay(c, PLUM, inside - .013 * size, .012 * size, .75); };

export function buildHarlequinShrimp(): MacroDesign {
  const mesh = new MeshBuilder(), back = (t: number) => at(bx(t), by(t)), front = (t: number) => at(fx(t), fy(t));
  const skin = (t: number): Skin => (t < .6 ? { Root: 1 } : between('Root', 'Tail', t, .62, .95));
  tube(mesh, {
    spine: (t) => back(t).add(front(t)).multiplyScalar(.5), up: (t) => back(t).sub(front(t)).normalize(), deep: (t) => back(t).distanceTo(front(t)) / 2 * blunted(t, .03, .01) + 1e-7, wide: (t) => half(t) * S * blunted(t, .03, .01) + 1e-7,
    // (its shell's plates overlap: a small step at each)
    swell: (t) => 1 + .03 * (((t - .42) * 9) % 1) * smoothstep(.42, .5, t), sides: 14, mirrored: true, texels: [130, 300], skin: (t) => skin(t),
    rings: [0, .008, .03, .08, .14, .2, .26, .32, .38, .44, .5, .56, .61, .66, .71, .76, .81, .86, .91, .95, .985, 1],
    paint: (t, a, p) => {
      const x = .6 - p.z / S, y = .565 - p.y / S; let c = mix(WHITE, CREAM, .55 * smoothstep(-.3, .6, lumps(x * 12, y * 12, 3)) + .2 * down(a));
      for (const seam of [.43, .54, .65, .76, .86]) c = mix(c, LILAC, .8 * smoothstep(.008, 0, Math.abs(t - seam - .02 * Math.sin(a * 6.28))));
      return blot(c, BLOTS(x, y));
    },
  });

  // The tail: a pointed plate with a leaf either side.
  let leaf: ReturnType<typeof tube> | undefined;
  for (const k of [0, 1, -1, 2, -2]) leaf = limb(mesh, [p3(.898, .305, k * .006), p3(.94, .36, k * .022), p3(.975 - .012 * Math.abs(k), .435 - .015 * Math.abs(k), k * .032)], [1, 1, 1], { smooth: 4, sides: 5, flat: .3, up: v3(0, 1, -.6), skin: () => ({ Tail: 1 }), texels: leaf ?? [24, 60], paint: (t, a) => { let c = blot(WHITE, .2 - Math.abs(t - .16), 6); c = lay(c, ORANGE, .13 - Math.abs(t - .55), .06, .5); return lay(c, WINE, .035 - Math.abs(t - .74), .02, .8 * Math.abs(Math.sin(a * 12))); } }, (t) => S * .03 * through([.6, .85, 1, .8, .02])(t));

  // The great claws: flat plates hung out in front on thin arms, lobed along the edge.
  const plate = (x: number, y: number) => { // x across it and y down it, -1 to 1
    let c = mix(WHITE, PINK, .3 * smoothstep(.2, .7, lumps(x * 2 + 3, y * 2, 4))); const marks = any(area([[-.55, -.62], [.05, -.75], [.35, -.45], [.1, -.12], [.3, .16], [-.05, .3], [-.42, .1], [-.7, -.2]]), area([[-.45, .42], [0, .5], [.2, .74], [-.15, .9], [-.5, .78]]), area([[.55, -.3], [.85, -.42], [.95, -.1], [.62, .02]]), area([[.5, .3], [.86, .26], [.76, .6], [.46, .62]]));
    c = lay(c, LILAC, .07 + marks(x, y), .04, .8); return blot(c, marks(x, y), 9);
  };
  let shield: ReturnType<typeof tube> | undefined, arm: ReturnType<typeof tube> | undefined;
  const pale = (t: number, a: number): RGB => lay(mix(WHITE, PINK, .35 + .35 * lumps(t * 6, a * 5, 2)), WINE, .11 - Math.abs(t - .55), .03);
  for (const side of [1, -1]) {
    const name = side > 0 ? 'ClawL' : 'ClawR', wide = through([.35, .8, 1, .98, .95, .86, .6]);
    arm = limb(mesh, [p3(.462, .39, side * .035), p3(.425, .405, side * .1), p3(.372, .335, side * .135), p3(.345, .335, side * .125)], [.02, .021, .023, .016], { sides: 6, skin: (t) => between('Root', name, t, .02, .3), texels: arm ?? [24, 50], paint: pale });
    shield = tube(mesh, {
      spine: (t) => at(.358 - .035 * Math.sin(Math.PI * t * .8), .3 + .2 * t, side * (.128 + .012 * t)), wide: (t) => S * .083 * wide(t) * blunted(t, .1, .14) * (1 + .07 * Math.sin(t * 21)) + 1e-7, deep: (t) => S * .02 * wide(t) * blunted(t, .1, .14) + 1e-7,
      up: v3(side * .5, .12, 1), sides: 12, rings: [0, .03, .1, .2, .32, .45, .58, .7, .8, .9, .97, 1], skin: () => ({ [name]: 1 }), texels: shield ?? [150, 110],
      // (front and back painted alike: across it, from its inner edge to its outer)
      paint: (t, a) => plate(clamp(Math.sin(a * Math.PI * 2), -1, 1), t * 2 - 1),
    });
  }
  // The small claws between them, folded: round white plates, rosy in the middle.
  let bubble: ReturnType<typeof knob> | undefined;
  for (const side of [1, -1]) {
    const hand: Skin = { Root: .4, [side > 0 ? 'ClawL' : 'ClawR']: .6 };
    limb(mesh, [p3(.45, .36, side * .02), p3(.385, .35, side * .04), p3(.33, .3, side * .045)], [.016, .015, .012], { sides: 5, skin: () => hand, texels: arm!, paint: pale });
    for (const [x, y, z, r] of [[.33, .262, .042, .042], [.312, .325, .05, .037], [.378, .285, .055, .032]] as const) bubble = knob(mesh, { center: at(x, y, side * z), out: v3(side * .35, .25, 1), radius: r * S, height: .5, round: 9, full: .95, rows: 3, skin: hand, cell: bubble, texels: 48, paint: (u, v, d) => { const turn = Math.sin(Math.atan2(v, u) + d * 5); let c = mix(WHITE, LILAC, .35 * smoothstep(.75, 1, d)); c = mix(c, PINK, .75 * smoothstep(.45, .1, d) + .35 * smoothstep(.5, 1, turn) * smoothstep(.75, .4, d)); return c; } });
  }

  // Feelers like petals, the orange blades under them, and the eyes on their stalks.
  let petal: ReturnType<typeof tube> | undefined, blade: ReturnType<typeof tube> | undefined, eyes: ReturnType<typeof knob> | undefined, stalk: ReturnType<typeof tube> | undefined;
  for (const side of [1, -1]) {
    petal = limb(mesh, [p3(.45, .265, side * .022), p3(.425, .17, side * .034), p3(.42, .105, side * .056), p3(.435, .035, side * .078)], [1, 1, 1, 1], { smooth: 8, sides: 6, flat: .22, up: v3(side * .55, 0, 1), skin: (t) => between('Root', 'Petals', t, .02, .25), texels: petal ?? [40, 100], paint: (t, a) => { const edge = Math.abs(Math.sin(a * Math.PI * 2)); let c = mix(mix(ORANGE, RUST, .4), WHITE, smoothstep(.3, .5, t)); c = lay(c, WINE, .2 - Math.abs(t - .62) - .3 * (1 - edge), .06, .9); return lay(c, WINE, t - .86 - .1 * edge, .03, .8); } }, (t) => S * through([.013, .012, .011, .02, .036, .03, .012])(t) * blunted(t, 1e-6, .1) + 1e-7);
    blade = limb(mesh, [p3(.462, .28, side * .03), p3(.42, .215, side * .044), p3(.39, .145, side * .052)], [.022, .021, .004], { sides: 5, flat: .3, up: v3(side, 0, .4), skin: () => ({ Root: 1 }), texels: blade ?? [20, 50], paint: (t, a) => mix(mix(ORANGE, PINK, .3 + .5 * smoothstep(.5, 1, t)), RUST, .5 * smoothstep(.2, .8, .5 + .5 * Math.sin(t * 50 + a * 20))) });
    stalk = limb(mesh, [p3(.485, .275, side * .035), p3(.482, .247, side * .068), p3(.478, .238, side * .078)], [.013, .014, .012], { sides: 6, skin: () => ({ Root: 1 }), texels: stalk ?? [8, 12], paint: () => WHITE });
    eyes = knob(mesh, { center: at(.479, .236, side * .078), out: v3(side, .35, .35), radius: .0225, height: .9, round: 9, skin: { Root: 1 }, cell: eyes, texels: 30, paint: (x, y, r) => lay(lay(mix(LILAC, WHITE, .4), mix(PLUM, LILAC, .35), .72 - r, .1), INK, .36 - Math.hypot(x, y), .06) });
  }

  // Six thin legs, banded violet and white.
  let leg: ReturnType<typeof tube> | undefined;
  for (const side of [1, -1]) for (const points of [
    [p3(.53, .415, side * .045), p3(.552, .372, side * .115), p3(.532, .48, side * .165), p3(.522, .565, side * .18)], [p3(.6, .425, side * .045), p3(.65, .362, side * .13), p3(.692, .465, side * .185), p3(.7, .565, side * .2)], [p3(.652, .43, side * .045), p3(.722, .352, side * .12), p3(.8, .47, side * .165), p3(.835, .565, side * .175)],
  ]) leg = limb(mesh, points, [.015, .0155, .012, .004], { sides: 5, skin: () => ({ Root: 1 }), texels: leg ?? [10, 160], paint: (t) => { let c = lay(WHITE, VIOLET, Math.sin(t * 25 - 3.4) - .05, .2); c = lay(c, CRIMSON, .12 - Math.abs(Math.sin(t * 25 - 3.4) - .05), .1, .4); return lay(c, WHITE, t - .95, .02); } });
  return { mesh, bones: [bone('Root', null, 0, at(0, .35).y, 0), bone('Tail', 'Root', 0, at(.74, .32).y, at(.74, .32).z), bone('Petals', 'Root', 0, at(.45, .25).y, at(.45, .25).z), bone('ClawL', 'Root', .05 * S, at(.45, .39).y, at(.45, .39).z), bone('ClawR', 'Root', -.05 * S, at(.45, .39).y, at(.45, .39).z)] };
}

/**
 * The Pikachu nudibranch (Thecacera pacifica): a plump, smooth, golden-orange slug whose "ears" are the paddles that sheathe its horns, blue and white rimmed with black; two
 * tall horns standing up behind its black-ribbed gills, black near the end and tipped with white and blue; and a tail with a black keel edged in the same blue.
 * Traced from a photograph of its side; how far things spread, from ones of its front.
 */
import { hex, MeshBuilder, mix, smoothstep, type RGB, type Skin } from './kit';
import { lay, lumps, mottle } from './draw';
import { between, blunted, bone, down, limb, through, tube, v3, type MacroDesign, type P3 } from './macro-kit';

const YELLOW = hex('#ffbf26'), ORANGE = hex('#f99410'), RUST = hex('#e06f08'), BLACK = hex('#0b0a14'), BLUE = hex('#3f58e0'), PALE = hex('#a9c4ff'), WHITE = hex('#f7faff');

/** A place read off the photograph (shares of its width, y down) on the model. */
const S = 1.17, at = (x: number, y: number, side = 0) => v3(side * S, (.562 - y) * S, (.53 - x) * S), p3 = (x: number, y: number, side = 0) => at(x, y, side).toArray() as unknown as P3;
const RIBS: readonly (readonly [x: number, top: number, under: number, wide: number])[] = [
  [.108, .432, .486, .046], [.125, .402, .515, .07], [.16, .37, .53, .078], [.2, .348, .54, .076], [.25, .338, .548, .07], [.32, .338, .556, .074], [.4, .332, .562, .086], [.48, .336, .562, .09], [.55, .343, .56, .084],
  [.63, .352, .552, .068], [.71, .354, .535, .05], [.78, .344, .51, .034], [.85, .334, .478, .021], [.91, .336, .443, .013], [.957, .372, .392, .006],
];
/** Rings along a horn, close-set where its end rounds off. */
const ROUND = [0, .15, .32, .5, .66, .8, .9, .96, .99, 1];
const at0 = RIBS[0][0], long = RIBS[RIBS.length - 1][0] - at0, places = RIBS.map((r) => (r[0] - at0) / long), top = through(RIBS.map((r) => r[1]), places), under = through(RIBS.map((r) => r[2]), places), half = through(RIBS.map((r) => r[3]), places);

export function buildPikachuNudibranch(): MacroDesign {
  const mesh = new MeshBuilder(), skin = (t: number): Skin => (t < .4 ? between('Head', 'Root', t, .14, .36) : between('Root', 'Tail', t, .6, .85));
  const flesh = (u: number, v: number, warm: number): RGB => mix(mix(YELLOW, ORANGE, warm + .22 * mottle(u * 8, v * 8, 3)), RUST, .28 * smoothstep(.1, .8, lumps(u * 5, v * 6, 9)));
  /** White, then blue, at the end of a horn: `d` from the black (0) to the tip (1). */
  const glow = (d: number): RGB => mix(mix(BLUE, PALE, smoothstep(.15, .7, d)), WHITE, smoothstep(.6, 1, d));
  tube(mesh, {
    spine: (t) => at(at0 + long * t, (top(t) + under(t)) / 2), deep: (t) => (under(t) - top(t)) / 2 * S * blunted(t, .03, .006) + 1e-7, wide: (t) => half(t) * S * blunted(t, .03, .006) + 1e-7,
    // (the sole is flat and a little wider than the flank over it)
    swell: (t, a) => 1 + .1 * smoothstep(.6, .8, down(a)) * smoothstep(1, .82, down(a)) * smoothstep(0, .2, t), sides: 14, mirrored: true, texels: [80, 330], skin: (t) => skin(t),
    rings: [0, .006, .02, .05, .1, .16, .23, .32, .41, .5, .58, .66, .73, .79, .84, .88, .92, .955, .985, 1],
    paint: (t, a) => {
      const x = at0 + long * t, w = down(a), g = w * (half(t) + (under(t) - top(t)) / 2) * 1.5; let c = flesh(t * 3, w * 1.2, .3 + .35 * smoothstep(.3, .75, t) + .25 * w);
      c = mix(c, YELLOW, .5 * smoothstep(.24, .12, x));
      // The keel of its tail: black, edged with blue on top.
      const keel = smoothstep(.76, .8, x) * (.05 + .012 * Math.sin(x * 60)); if (x > .75) c = lay(c, BLACK, keel - g, .004); return x > .775 ? lay(c, glow(.55 * smoothstep(.8, .86, x) * smoothstep(.95, .9, x)), .021 * smoothstep(.785, .84, x) * smoothstep(.955, .92, x) - g, .006) : c;
    },
  });

  // The two horns behind the gills.
  const limbSkin = (name: string, root: string) => (t: number): Skin => between(root, name, t, .02, .4);
  let horns: ReturnType<typeof tube> | undefined, ears: ReturnType<typeof tube> | undefined, clubs: ReturnType<typeof tube> | undefined, lips: ReturnType<typeof tube> | undefined;
  for (const side of [1, -1]) horns = limb(mesh, [p3(.505, .39, side * .042), p3(.508, .27, side * .06), p3(.485, .165, side * .088), p3(.452, .07, side * .122)], [1, 1, 1, 1], {
    smooth: ROUND, sides: 8, up: v3(0, 0, 1), skin: limbSkin('Horns', 'Root'), texels: horns ?? [48, 110],
    paint: (t, a) => { const ragged = .035 * Math.sin(a * 44) + .02 * Math.sin(a * 101); let c = flesh(t, a, .5); c = lay(c, BLACK, t - .6 - ragged, .02); return lay(c, glow((t - .8) / .17), t - .805, .035); },
  }, (t) => S * through([.062, .05, .043, .04, .035, .03])(t) * blunted(t, 1e-6, .09) + 1e-7);

  // Its gills: a cluster of ragged leaves between them, ribbed in black.
  let leaf: ReturnType<typeof tube> | undefined;
  for (const [x, side, lean, tall] of [[.405, 0, -.05, .125], [.42, .034, -.034, .115], [.42, -.034, -.034, .115], [.45, .05, -.008, .095], [.45, -.05, -.008, .095]] as const) leaf = limb(mesh, [p3(x, .345, side), p3(x - .006, .345 - tall * .55, side * 1.35), p3(x + lean, .345 - tall, side * 1.6)], [1, 1, 1], {
    smooth: 5, sides: 5, flat: .6, up: v3(0, 0, 1), skin: () => ({ Gills: 1 }), texels: leaf ?? [36, 50],
    paint: (t, a) => lay(mix(YELLOW, ORANGE, .4), BLACK, .19 - Math.abs(((a + .1) % .5) - .1 - .035 * Math.sin(t * 34)), .04, smoothstep(.06, .2, t)),
  }, (t) => S * .023 * through([.7, 1, .9, .55, .05])(t));

  // The "ears": a paddle out and up from each side of the head, black along its rim, blue and white on its end; the horn itself, black-tipped, standing in its crook.
  for (const side of [1, -1]) {
    ears = limb(mesh, [p3(.225, .425, side * .045), p3(.215, .418, side * .096), p3(.212, .375, side * .135), p3(.216, .318, side * .146)], [1, 1, 1, 1], {
      smooth: ROUND, sides: 8, flat: .62, up: v3(0, 0, 1), skin: limbSkin(side > 0 ? 'EarL' : 'EarR', 'Head'), texels: ears ?? [48, 90],
      paint: (t, a) => { const rim = .5 + .5 * Math.cos(a * Math.PI * 4); let c = flesh(t, a, .3); c = lay(c, BLACK, t - .3 - .16 * rim, .03); c = lay(c, glow((t - .55) / .45), t - .52 - .05 * rim, .04); return lay(c, BLACK, Math.abs(Math.sin(a * Math.PI * 2)) - .93 + .06 * smoothstep(.96, .7, t), .03, smoothstep(.3, .4, t)); },
    }, (t) => S * through([.036, .026, .03, .042, .042, .036])(t) * blunted(t, 1e-6, .16) + 1e-7);
    clubs = limb(mesh, [p3(.205, .385, side * .05), p3(.195, .32, side * .068), p3(.178, .25, side * .082)], [1, 1, 1], {
      smooth: 6, sides: 6, up: v3(0, 0, 1), skin: () => ({ Head: 1 }), texels: clubs ?? [20, 60],
      paint: (t) => lay(mix(ORANGE, RUST, .7 * smoothstep(.2, .7, .5 + .5 * Math.sin(t * 70)) * smoothstep(.25, .35, t)), BLACK, t - .64, .03),
    }, (t) => S * through([.02, .017, .019, .016, .012])(t) * blunted(t, 1e-6, .1) + 1e-7);
    lips = limb(mesh, [p3(.155, .505, side * .055), p3(.142, .518, side * .085), p3(.146, .528, side * .1)], [.022 * S, .018 * S, 1e-7], { sides: 6, up: v3(0, 0, 1), skin: () => ({ Head: 1 }), texels: lips ?? [12, 24], paint: (t) => lay(YELLOW, BLACK, t - .3, .06) });
  }
  return { mesh, bones: [bone('Root', null, 0, 0, 0), bone('Head', 'Root', 0, at(.3, .47).y, at(.3, .47).z), bone('EarL', 'Head', .045 * S, at(.22, .425).y, at(.22, .425).z), bone('EarR', 'Head', -.045 * S, at(.22, .425).y, at(.22, .425).z), bone('Horns', 'Root', 0, at(.5, .36).y, at(.5, .36).z), bone('Gills', 'Root', 0, at(.43, .345).y, at(.43, .345).z), bone('Tail', 'Root', 0, at(.68, .46).y, at(.68, .46).z)] };
}

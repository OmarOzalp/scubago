/**
 * Peacock mantis shrimp (Odontodactylus scyllarus): a stout green body of overlapping plates, each edged with a red-brown line; leopard spots ringed with pale blue on the sides of
 * its shield; two rosy ball eyes on turquoise stalks; olive paddles fringed with red either side of its face, and the folded clubs, rust marbled with white, under it; red legs and
 * swimming leaves; and a tail fan of red, navy and bright blue. Traced from a photograph of its side; the face and the tail from ones of its front and back.
 */
import { hex, MeshBuilder, mix, smoothstep, type RGB, type RGBA, type Skin } from './kit';
import { any, disc, lay, lumps, mottle, scattered, stroke } from './draw';
import { between, blunted, bone, cutout, down, knob, limb, through, tube, v3, type MacroDesign, type P3 } from './macro-kit';

const GREEN = hex('#1fa35c'), TEAL = hex('#128d78'), OLIVE = hex('#7fae3c'), FOREST = hex('#0c5a44'), RUSTY = hex('#a8481e'), AQUA = hex('#a9f0e4'), INK = hex('#0b1220'), BLUE = hex('#2a5cf0'), NAVY = hex('#141a52');
const RED = hex('#c81d28'), MAROON = hex('#7c0f1d'), GOLD = hex('#c9a81c'), ORANGE = hex('#f08c1e'), WHITE = hex('#f7f4ec'), TURQ = hex('#1f9fb0'), ROSE = hex('#e9b9c4'), RUST = hex('#8f3314');

/** A place read off the photograph (shares of its width, y down) on the model. */
const S = 1.27, at = (x: number, y: number, side = 0) => v3(side * S, (.58 - y) * S, (.55 - x) * S), p3 = (x: number, y: number, side = 0) => at(x, y, side).toArray() as unknown as P3;
const RIBS: readonly (readonly [x: number, top: number, under: number, wide: number])[] = [
  [.272, .262, .3, .026], [.285, .25, .33, .04], [.31, .242, .37, .054], [.35, .243, .392, .066], [.4, .258, .4, .072], [.44, .274, .4, .072], [.47, .285, .394, .07], [.53, .285, .405, .075], [.6, .288, .42, .08], [.67, .292, .428, .082],
  [.74, .303, .43, .079], [.79, .317, .42, .071], [.83, .332, .41, .062], [.865, .352, .408, .053], [.895, .374, .41, .04],
];
const at0 = RIBS[0][0], long = RIBS[RIBS.length - 1][0] - at0, places = RIBS.map((r) => (r[0] - at0) / long), top = through(RIBS.map((r) => r[1]), places), under = through(RIBS.map((r) => r[2]), places), half = through(RIBS.map((r) => r[3]), places), tAt = (x: number) => (x - at0) / long;
/** Where the plates of its back meet. */
const PLATES = [.455, .485, .512, .55, .605, .658, .705, .752, .798];
const SPOTS = any(disc(.327, .284, .0085, 1.1), disc(.361, .297, .0115, 1.6), disc(.331, .309, .0105, 1.35), disc(.309, .293, .008), disc(.305, .313, .007), disc(.37, .327, .009, 1.3), disc(.398, .334, .008, 1.4), disc(.352, .334, .006, 1.3), disc(.436, .357, .0095, 1.1), disc(.418, .348, .005), disc(.392, .309, .007, 1.4));

export function buildPeacockMantisShrimp(): MacroDesign {
  const mesh = new MeshBuilder(), skin = (t: number): Skin => (t < .7 ? { Root: 1 } : between('Root', 'Tail', t, .72, .95));
  const plateAt = (x: number) => { let i = -1; while (i < PLATES.length - 1 && x > PLATES[i + 1]) i++; const from = PLATES[i] ?? at0, to = PLATES[i + 1] ?? .9; return { i, f: (x - from) / (to - from), near: Math.min(...PLATES.map((p) => Math.abs(p - x))) }; };
  tube(mesh, {
    spine: (t) => at(at0 + long * t, top(t) + (under(t) - top(t)) * .55), deep: (t) => (under(t) - top(t)) * .5 * S * blunted(t, .02, .02) + 1e-7, wide: (t) => half(t) * S * blunted(t, .02, .02) + 1e-7,
    swell: (t, a) => { const x = at0 + long * t, { i, f } = plateAt(x); return (1 + (i >= 0 && x < .8 ? .035 * f - .01 : 0)) * (1 + .1 * smoothstep(.25, .5, down(a)) * smoothstep(.8, .55, down(a))); }, sides: 14, mirrored: true, texels: [120, 400], skin: (t) => skin(t),
    rings: [0, .012, .05, .1, .17, .24, .285, .34, .345, .383, .39, .444, .45, .532, .538, .617, .623, .693, .7, .768, .776, .842, .85, .9, .95, .985, 1],
    paint: (t, a) => {
      const x = at0 + long * t, w = down(a), y = .55 * (top(t) + under(t)) - .05 * (top(t) + under(t)) - Math.cos(w * Math.PI) * (under(t) - top(t)) * .5, { f, near } = plateAt(x);
      if (x < PLATES[0]) { // its shield
        let c = mix(mix(GREEN, OLIVE, .6 + .4 * mottle(x * 26, y * 26, 3)), FOREST, .35 * smoothstep(.12, 0, w));
        const s = SPOTS(x, y); c = lay(c, AQUA, s + .0042, .0022, .9); c = lay(c, FOREST, s, .0016); c = lay(c, AQUA, stroke([[.29, .305], [.33, .325], [.39, .35], [.45, .373]], .0024)(x, y), .0015, .9);
        if (y > .33 + (x - .33) * .36) c = mix(c, OLIVE, .6 * smoothstep(.0, .01, y - .33 - (x - .33) * .36));
        c = lay(c, TURQ, .288 - x, .006, .8); return lay(c, RUSTY, .0025 - near, .0018, .9);
      }
      if (x > .8) { // the last plate, ridged in green, blue and gold
        const ridge = Math.sin(w * 34 + .6); let c = mix(TEAL, GREEN, .5 + .5 * ridge); c = lay(c, OLIVE, ridge - .55, .2); c = lay(c, BLUE, -.7 - ridge, .15, .7); return lay(c, RUSTY, .0025 - near, .0018, .9);
      }
      let c = mix(mix(TEAL, GREEN, .55 + .35 * Math.sin(f * 6.3 - 1.2)), OLIVE, .3 * smoothstep(.55, .1, w)); c = mix(c, FOREST, .5 * smoothstep(.55, .95, f) + .22 * smoothstep(.2, .7, lumps(x * 30, w * 5, 6)));
      if (x > .64) c = lay(c, INK, .0082 - Math.hypot((x - PLATES[Math.max(0, plateAt(x).i)] - .02) * 1.25, y - .368), .002);
      c = mix(c, AQUA, .35 * smoothstep(.72, .9, w)); return lay(c, RUSTY, .0028 - near, .0018, .95);
    },
  });

  // The eyes: rosy balls banded across, on turquoise stalks.
  let eyes: ReturnType<typeof knob> | undefined, stalks: ReturnType<typeof tube> | undefined, feel: ReturnType<typeof tube> | undefined, whip: ReturnType<typeof tube> | undefined, scale: ReturnType<typeof tube> | undefined, merus: ReturnType<typeof tube> | undefined, leg: ReturnType<typeof tube> | undefined, fan: ReturnType<typeof tube> | undefined, flap: ReturnType<typeof cutout> | undefined;
  for (const side of [1, -1]) {
    const look = side > 0 ? 'EyeL' : 'EyeR', feeler = side > 0 ? 'FeelerL' : 'FeelerR';
    stalks = limb(mesh, [p3(.29, .27, side * .012), p3(.268, .25, side * .022), p3(.255, .226, side * .034)], [.026, .021, .022], { sides: 7, skin: (t) => between('Root', look, t, .1, .5), texels: stalks ?? [12, 20], paint: (t, a) => mix(TURQ, BLUE, .3 + .3 * Math.sin(a * 12 + t * 7)) });
    eyes = knob(mesh, { center: at(.249, .213, side * .038), out: v3(side * .55, .35, .75), radius: .029, height: 1, full: .86, rows: 4, round: 10, skin: { [look]: 1 }, cell: eyes, texels: 44, paint: (x, y, r) => { let c = mix(ROSE, hex('#c98fa6'), smoothstep(.3, .9, r)); c = lay(c, hex('#8a4f6c'), .045 - Math.abs(y - .1), .03, .9); c = lay(c, INK, .13 - Math.hypot(x * .8, y - .1), .05); c = lay(c, [1, 1, 1], .1 - Math.hypot(x + .3, y - .42), .05, .9); return lay(c, TURQ, r - .84, .06); } });
    // Feelers: gold rings and red whips.
    feel = limb(mesh, [p3(.285, .278, side * .02), p3(.235, .26, side * .06), p3(.17, .245, side * .105), p3(.1, .232, side * .15)], [.0135, .011, .006, .0012], { sides: 5, skin: (t) => between('Root', feeler, t, .02, .2), texels: feel ?? [8, 120], paint: (t) => { let c = t < .2 ? TURQ : mix(ORANGE, GOLD, .5 + .5 * Math.sin(t * 60)); c = lay(c, WHITE, .02 - Math.abs(t - .34), .01); return lay(c, RED, t - .55, .06); } });
    whip = limb(mesh, [p3(.275, .262, side * .016), p3(.225, .235, side * .022), p3(.17, .222, side * .03)], [.007, .004, .0008], { sides: 4, skin: (t) => between('Root', feeler, t, .02, .2), texels: whip ?? [6, 40], paint: (t) => mix(ORANGE, RED, smoothstep(.1, .4, t)) });
    // The paddle either side of the face: olive gold, black toward its end inside a white line, fringed with red.
    scale = limb(mesh, [p3(.295, .312, side * .042), p3(.293, .338, side * .09), p3(.305, .385, side * .135), p3(.322, .432, side * .156)], [1, 1, 1, 1], { smooth: [0, .1, .25, .42, .6, .78, .9, .97, 1], sides: 8, flat: .14, up: v3(side * .25, .15, 1), skin: () => ({ Root: 1 }), texels: scale ?? [80, 100], paint: (t, a) => {
      const across = Math.sin(a * Math.PI * 2), inside = 1 - Math.hypot(Math.max(0, t - .5) * 2, across); let c = mix(GOLD, OLIVE, .55 * smoothstep(.2, .6, t)); c = lay(c, ORANGE, .28 - inside, .06, .7); c = mix(c, INK, .95 * smoothstep(.32, .08, Math.hypot((t - .72) * 1.6, across * .55))); c = lay(c, WHITE, .035 - Math.abs(inside - .22), .025, .9 * smoothstep(.4, .6, t)); return lay(c, RED, .17 - inside + .03 * Math.sin(a * 190 + t * 90), .04, smoothstep(.05, .2, t));
    } }, (t) => S * through([.012, .03, .043, .047, .036])(t) * blunted(t, 1e-6, .14) + 1e-7);
    // The clubs, folded under: rust marbled with white.
    const marbled = (t: number, a: number): RGB => { const s = scattered(t * 7, a * 4.5, 5, .9); let c = mix(RUST, MAROON, .3 + .3 * lumps(t * 5, a * 5, 3)); c = lay(c, WHITE, .36 - s.near - .16 * (s.own < .4 ? 1 : 0), .07); return lay(c, ORANGE, t - .86, .06, .9); };
    merus = limb(mesh, [p3(.41, .375, side * .045), p3(.335, .372, side * .062), p3(.27, .35, side * .056), p3(.262, .385, side * .048), p3(.3, .447, side * .042), p3(.37, .458, side * .04)], [.03, .046, .034, .036, .037, .021], { sides: 8, skin: (t) => between('Root', 'Clubs', t, .05, .3), texels: merus ?? [56, 150], paint: marbled });
    // Red legs, and the swimming leaves under the tail end, each with a dark eye rimmed in blue.
    for (const [x, foot, out] of [[.44, .42, .1], [.462, .468, .115], [.484, .51, .1]] as const) leg = limb(mesh, [p3(x, .385, side * .04), p3(x - .006, .46, side * out), p3(foot, .578, side * (out + .012))], [.013, .011, .003], { sides: 5, skin: () => ({ Root: 1 }), texels: leg ?? [8, 60], paint: (t, a) => mix(RED, MAROON, .5 + .4 * Math.sin(t * 22 + a * 6)) });
    for (const x of [.527, .578, .63, .684, .737]) flap = cutout(mesh, { box: [-1, -.2, 1, 2.3], cols: 1, rows: 2, texels: flap ?? [44, 56], skin: () => skin(tAt(x)), place: (u, v) => at(x + .006 * v + .026 * u, .408 + .045 * v, side * (.066 + .012 * v)), paint: (u, v): RGBA => { let c = mix(WHITE, TEAL, .5 + .5 * Math.sin(v * 9)); c = lay(c, RED, v - .28, .08); c = lay(c, hex('#5fb4ff'), disc(-.05, 1.12, .72, .72)(u, v), .05); c = lay(c, INK, disc(.05, 1.12, .6, .72)(u, v), .05); return [...c, smoothstep(-.04, .04, disc(0, 1, 1.18, .82)(u, v) + .05 * Math.sin(Math.atan2(v - 1, u) * 30))]; } });
    // The tail fan: two leaves either side, white and turquoise at the root, navy ringed with bright blue, the rim red.
    const leaves = [[p3(.82, .398, side * .042), p3(.868, .455, side * .1), p3(.925, .528, side * .132)], [p3(.835, .385, side * .034), p3(.885, .42, side * .07), p3(.948, .464, side * .088)]] as const;
    for (const points of leaves) fan = limb(mesh, points, [1, 1, 1], { smooth: [0, .12, .3, .5, .7, .86, .95, 1], sides: 8, flat: .16, up: v3(side * .25, 1, .35), skin: () => ({ Tail: 1 }), texels: fan ?? [80, 100], paint: (t, a) => {
      const across = Math.sin(a * Math.PI * 2), r = Math.hypot((t - .62) * 2.5, across * 1.18); let c = mix(TURQ, WHITE, smoothstep(.02, .22, t)); c = lay(c, RED, t - .3 - .05 * across, .05); c = lay(c, BLUE, .84 - r, .05); c = lay(c, NAVY, .7 - r, .05); return lay(c, MAROON, .35 - Math.abs(Math.sin(a * 80 + t * 30)), .2, .5 * smoothstep(.86, .95, r));
    } }, (t) => S * through([.014, .024, .036, .042, .042, .03])(t) * blunted(t, 1e-6, .12) + 1e-7);
  }
  return { mesh, bones: [bone('Root', null, 0, 0, 0), bone('Tail', 'Root', 0, at(.76, .37).y, at(.76, .37).z), bone('Clubs', 'Root', 0, at(.4, .375).y, at(.4, .375).z), ...[1, -1].flatMap((side) => { const n = side > 0 ? 'L' : 'R', e = at(.28, .262, side * .016), f = at(.283, .275, side * .02); return [bone(`Eye${n}`, 'Root', e.x, e.y, e.z), bone(`Feeler${n}`, 'Root', f.x, f.y, f.z)]; })] };
}

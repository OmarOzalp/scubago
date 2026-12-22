/**
 * Caribbean spiny lobster (Panulirus argus): no claws, but two feelers longer than its body, as thick as a finger at the root and set with thorns; two curved horns, banded black and
 * white, over the eyes; a barrel of a shield covered in forward-pointing spines; a jointed tail, each plate edged in cream with a pair of big cream eyespots on the second and the
 * sixth; a broad fan banded gold and black; and legs striped lengthwise. Red-brown to orange. Traced from photographs of its back and side.
 */
import { clamp, hex, MeshBuilder, mix, smoothstep, type RGB, type RGBA, type Skin } from './kit';
import { lay, lumps, mottle, scattered } from './draw';
import { between, blunted, bone, down, fringe, joints, knob, limb, teeth, through, tube, v3, type MacroDesign, type P3 } from './macro-kit';

const BROWN = hex('#a8401c'), ORANGE = hex('#de6a22'), DARK = hex('#5e1c10'), CREAM = hex('#fbe6b4'), GOLD = hex('#eda52c'), PLUM = hex('#7a3550'), INK = hex('#0f0808'), WHITE = hex('#fff8ea');

/** Ribs from between the eyes back (z): the back's height, the belly's, half the width. */
const RIBS: readonly (readonly [z: number, top: number, under: number, wide: number])[] = [
  [.215, .165, .125, .038], [.19, .19, .098, .062], [.15, .206, .08, .082], [.09, .218, .07, .096], [.02, .22, .068, .1], [-.05, .212, .072, .096], [-.085, .194, .084, .082], [-.1, .2, .086, .084], [-.16, .204, .086, .086], [-.23, .194, .084, .082],
  [-.3, .172, .08, .074], [-.36, .143, .074, .066], [-.395, .122, .072, .056],
];
const FACE = RIBS[0][0], LONG = FACE - RIBS[RIBS.length - 1][0], places = RIBS.map((r) => (FACE - r[0]) / LONG), top = through(RIBS.map((r) => r[1]), places), under = through(RIBS.map((r) => r[2]), places), half = through(RIBS.map((r) => r[3]), places), tAt = (z: number) => (FACE - z) / LONG;
/** Where its tail's plates meet. */
const PLATES = [-.09, -.142, -.194, -.246, -.296, -.343, -.4].map(tAt);

export function buildCaribbeanSpinyLobster(): MacroDesign {
  const mesh = new MeshBuilder(), skin = (t: number): Skin => (t < .5 ? { Root: 1 } : between('Root', 'Tail', t, .5, .85)), zAt = (t: number) => FACE - LONG * t, spine = (t: number) => v3(0, .52 * top(t) + .48 * under(t), zAt(t));
  const plateOf = (t: number) => { let i = 0; while (i < PLATES.length - 2 && t > PLATES[i + 1]) i++; return { i, f: clamp((t - PLATES[i]) / (PLATES[i + 1] - PLATES[i])) }; };
  const shell = (t: number, w: number): RGB => {
    const x = t * LONG, g = w * .24; let c = mix(mix(BROWN, ORANGE, .4 + .45 * mottle(x * 16, g * 16, 3)), DARK, .5 * smoothstep(.15, .7, lumps(x * 26, g * 26, 6)) + .35 * smoothstep(.25, 0, w)); c = mix(c, CREAM, .55 * smoothstep(.7, .95, w));
    if (t < PLATES[0]) { // its shield: a groove across it, dark-tipped spines standing in cream rings
      c = lay(c, CREAM, .0035 - Math.abs(t - .3 - .1 * Math.sin(w * 2.6)) * LONG, .003, .8);
      const spot = scattered(x / .034, g / .034, 8, .7); c = lay(c, CREAM, .3 - spot.near, .06, .9 * (spot.own > .5 ? 1 : 0)); return lay(c, DARK, .16 - spot.near, .05);
    }
    // the tail: each plate dark in front, cream along its hinder edge; the paired eyespots
    const { i, f } = plateOf(t); c = mix(c, DARK, .45 * smoothstep(.4, 0, f)); c = lay(c, CREAM, .1 - Math.abs(f - .9), .05, .95);
    const spot = Math.hypot((f - .45) * .05, g - .098) - (i === 1 || i === 5 ? .013 : .005); c = lay(c, DARK, .0045 - spot, .002, .9); return lay(c, WHITE, -spot, .002);
  };
  tube(mesh, {
    spine, deep: (t) => (top(t) - under(t)) / 2 * blunted(t, .04, .02) + 1e-7, wide: (t) => half(t) * blunted(t, .04, .02) + 1e-7, swell: (t) => (t < PLATES[0] ? 1 : .97 + .06 * plateOf(t).f), sides: 14, mirrored: true, texels: [140, 330], skin: (t) => skin(t), paint: (t, a) => shell(t, down(a)),
    rings: [0, .012, .045, .1, .2, .3, .4, .46, PLATES[0] - .004, PLATES[0] + .004, ...PLATES.slice(1, 6).flatMap((p) => [p - .006, p + .006]), .97, 1],
  });
  // Rows of spines on the shield, leaning forward; a saw edge down each side of the tail.
  const saw = (count: number, lean: number) => (t: number, h: number): RGBA => [...lay(mix(ORANGE, CREAM, .3), DARK, h - .45, .15), smoothstep(-.06, .06, teeth(t, h, count, lean, .34))];
  let row: ReturnType<typeof fringe> | undefined, edge: ReturnType<typeof fringe> | undefined;
  const rim = (turn: number, t: number) => .95 * Math.hypot(Math.sin(turn) * half(t), Math.cos(turn) * (top(t) - under(t)) / 2);
  for (const turn of [.32, -.32, .85, -.85, 1.4, -1.4]) row = fringe(mesh, { spine: (u) => spine(.03 + .46 * u), out: () => v3(Math.sin(turn), Math.cos(turn), 0), from: (u) => rim(turn, .03 + .46 * u), reach: () => .026, cols: 5, texels: row ?? [170, 16], paint: saw(12, -.9), skin: () => ({ Root: 1 }) });
  for (const side of [1, -1]) edge = fringe(mesh, { spine: (u) => spine(.52 + .45 * u), out: () => v3(side, -.35, 0).normalize(), from: (u) => .97 * half(.52 + .45 * u), reach: () => .024, cols: 4, texels: edge ?? [90, 14], paint: saw(6, .8), skin: (u) => skin(.52 + .45 * u) });

  // The fan: a middle plate and two either side, gold, a black band and a pale rim.
  let leaf: ReturnType<typeof tube> | undefined;
  for (const k of [0, 1, -1, 2, -2]) leaf = limb(mesh, [[k * .018, .098 - .004 * Math.abs(k), -.375], [k * .043, .086 - .005 * Math.abs(k), -.45], [k * .067, .068 - .006 * Math.abs(k), -.525 + .012 * Math.abs(k)]], [1, 1, 1], {
    smooth: [0, .2, .45, .7, .9, .97, 1], sides: 6, flat: .16, skin: () => ({ Tail: 1 }), texels: leaf ?? [48, 90],
    paint: (t, a) => { let c = mix(BROWN, GOLD, smoothstep(.1, .4, t)); c = mix(c, DARK, .4 * smoothstep(.55, .95, Math.abs(Math.sin(a * 44))) * smoothstep(.8, .5, t)); c = lay(c, INK, .075 - Math.abs(t - .52 - .03 * Math.sin(a * 13)), .03, .85); c = lay(c, GOLD, t - .62, .04); c = lay(c, INK, .045 - Math.abs(t - .9), .02); return lay(c, CREAM, t - .955, .015); },
  }, (t) => through([.022, .03, .04, .049, .05])(t) * blunted(t, 1e-6, .08) + 1e-7);

  let horn: ReturnType<typeof tube> | undefined, eyes: ReturnType<typeof knob> | undefined, root: ReturnType<typeof tube> | undefined, thorn: ReturnType<typeof fringe> | undefined, whip: ReturnType<typeof tube> | undefined, small: ReturnType<typeof tube> | undefined, leg: ReturnType<typeof tube> | undefined;
  for (const side of [1, -1]) {
    const name = side > 0 ? 'FeelerL' : 'FeelerR';
    horn = limb(mesh, [[side * .036, .182, .178], [side * .047, .222, .208], [side * .046, .243, .262]], [1, 1, 1], { smooth: 6, sides: 6, up: v3(0, .3, -1), skin: () => ({ Root: 1 }), texels: horn ?? [16, 50], paint: (t) => lay(lay(mix(ORANGE, CREAM, .5), INK, Math.sin(t * 17 - .6) - .1, .2), CREAM, t - .92, .04) }, (t) => .0185 * (1 - t) ** .8 + .0004);
    eyes = knob(mesh, { center: v3(side * .062, .176, .205), out: v3(side * .75, .35, .7), radius: .0195, height: 1.15, round: 9, rows: 3, full: .75, skin: { Root: 1 }, cell: eyes, texels: 28, paint: (x, y, r) => lay(lay(mix(CREAM, GOLD, .4), INK, .7 - r, .05), [1, 1, 1], .17 - Math.hypot(x + .2, y - .35), .05) });
    // The great feelers: three thick, thorny joints, then the whip, ringed with paler bands and prickles.
    const stem: P3[] = side > 0 ? [[.045, .14, .195], [.075, .148, .245], [.115, .165, .3], [.15, .185, .335]] : [[-.045, .14, .195], [-.082, .15, .24], [-.13, .17, .285], [-.17, .19, .31]], line = joints(stem), thick = through([.031, .032, .03, .021]);
    root = tube(mesh, { spine: line, wide: thick, sides: 8, rings: [0, line.bends[1], line.bends[1] + .05, line.bends[2], line.bends[2] + .05, 1], skin: (t) => between('Root', name, t, .02, .3), texels: root ?? [50, 80], paint: (t, a) => { const s = scattered(t * 7, a * 6, 4, .8); let c = mix(mix(PLUM, BROWN, .5 + .5 * lumps(t * 6, a * 5, 2)), DARK, .2); c = lay(c, CREAM, .3 - s.near, .07, .9); c = lay(c, DARK, .15 - s.near, .05); for (const b of line.bends.slice(1, 3)) c = lay(c, GOLD, .03 - Math.abs(t - b), .02); return c; } });
    for (const out of [v3(0, 1, 0), v3(side, 0, -.8).normalize(), v3(-side, 0, .8).normalize()]) thorn = fringe(mesh, { spine: line, out: () => out, from: (t) => thick(t) * .85, reach: () => .022, cols: [0, .5, 1], texels: thorn ?? [60, 14], paint: saw(6, .8), skin: (t) => between('Root', name, t, .02, .3) });
    whip = limb(mesh, [stem[3], side > 0 ? [.215, .245, .42] : [-.25, .25, .38], side > 0 ? [.29, .285, .53] : [-.36, .3, .43], side > 0 ? [.4, .28, .64] : [-.5, .3, .44]], [1, 1, 1, 1], { smooth: 9, sides: 6, skin: () => ({ [name]: 1 }), texels: whip ?? [16, 330], paint: (t, a) => { const beat = (t * 38) % 1; let c = mix(mix(PLUM, BROWN, .55), ORANGE, .5 * t); c = lay(c, CREAM, .22 - Math.abs(beat - .5) - .1 * Math.abs(Math.sin(a * 19)), .08, .75); return lay(c, DARK, .16 - Math.hypot(beat - .5, (((a * 4) % 1) - .5) * 1.3), .06); } }, (t) => .0165 * (1 - t) ** .85 + .0012);
    // The small forked ones between them.
    small = limb(mesh, [[side * .02, .15, .21], [side * .03, .2, .3], [side * .05, .225, .37], [side * .11, .3, .45]], [.0075, .006, .0045, .0008], { sides: 4, skin: (t) => between('Root', name, t, .1, .8), texels: small ?? [6, 60], paint: (t) => lay(lay(ORANGE, CREAM, Math.sin(t * 40), .2, .7), DARK, t - .7, .05) });
    // Five pairs of legs, striped lengthwise.
    for (const [z, out, foot] of [[.13, .2, .235], [.08, .225, .145], [.025, .23, .03], [-.03, .225, -.085], [-.075, .2, -.2]] as const) leg = limb(mesh, [[side * .06, .095, z], [side * out * .68, .152, z + (foot - z) * .4], [side * out * .93, .07, z + (foot - z) * .8], [side * out, 0, foot]], [.0165, .0145, .0115, .003], { sides: 6, skin: () => ({ Root: 1 }), texels: leg ?? [24, 80], paint: (t, a) => { let c = mix(ORANGE, BROWN, .4 + .3 * lumps(t * 6, 2, 3)); c = lay(c, CREAM, .1 - Math.abs(((a * 3 + .1) % 1) - .5), .05, .9); c = lay(c, DARK, .055 - Math.abs(((a * 3 + .6) % 1) - .5), .04, .8); for (const b of [.4, .74]) c = lay(c, GOLD, .022 - Math.abs(t - b), .012); return lay(c, DARK, t - .93, .03); } });
  }
  return { mesh, bones: [bone('Root', null, 0, .14, 0), bone('Tail', 'Root', 0, .14, -.1), bone('FeelerL', 'Root', .045, .14, .195), bone('FeelerR', 'Root', -.045, .14, .195)] };
}

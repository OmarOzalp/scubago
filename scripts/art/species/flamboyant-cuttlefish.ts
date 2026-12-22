/**
 * Flamboyant cuttlefish (Metasepia pfefferi): a stubby, deep little cuttlefish that walks. It stands on its lowest pair of arms, broad and dark as legs, and
 * on two flaps of its belly; the other arms are blades held out and up, white and lilac running into hot magenta at the tips. The mantle is as deep as it is
 * wide, dark chestnut with broad white saddles, a thick, bright yellow ridge along each side over the narrow, clear fin, and tall soft flaps standing on
 * its back and over its eyes. Traced from photographs of it on the sand, displaying.
 */
import { Vector3 } from 'three';
import { clamp, curve, hex, MeshBuilder, mix, smoothstep, type RGB, type RGBA } from './kit';
import { lay, lumps, mottle, scattered } from './draw';
import { flap } from './cephalopod-kit';
import { cuttleBones, drawBigEyes, drawCuttleArms, drawFins, drawTube, type CuttleArm } from './cuttle-kit';

const PLUM = hex('#532517'), DARK = hex('#2b110c'), LILAC = hex('#efe6f4'), GREY = hex('#b9a6bd'), YELLOW = hex('#fcc419'), ORANGE = hex('#f07a22'), MAGENTA = hex('#d81b84'), CRIMSON = hex('#b01549');
const BROWN = hex('#7a3f20'), TAN = hex('#c9793c'), APRICOT = hex('#f2a65a'), CLEAR = hex('#cfc4e2'), IRIS = hex('#e3e0c4');

/** The mantle's own skin at `x` round from the middle of its back and `z` along it (units). */
function hide(x: number, z: number, seed: number): RGB {
  return mix(PLUM, DARK, .75 * smoothstep(-.2, .4, mottle(x * 16, z * 16, seed)));
}

export function buildFlamboyantCuttlefish() {
  const mesh = new MeshBuilder(), FRONT = .06;
  const bones = cuttleBones({ root: new Vector3(0, .02, -.1), mantle: new Vector3(0, .02, -.12), head: new Vector3(0, .04, FRONT) });

  // --- The mantle: as deep as it is wide, its front edge lying over the head ---
  const wide = curve([[-.47, .012], [-.45, .05], [-.41, .09], [-.34, .13], [-.22, .16], [-.1, .165], [.02, .146], [.1, .12], [.14, .11]]);
  const over = curve([[-.47, .012], [-.45, .045], [-.41, .078], [-.32, .112], [-.16, .132], [0, .128], [.1, .108], [.14, .098]]);
  const under = curve([[-.47, .012], [-.45, .05], [-.41, .095], [-.33, .15], [-.2, .18], [-.06, .168], [.05, .13], [.1, .11]]);
  const middle = curve([[-.47, .052], [-.4, .04], [-.25, .018], [-.05, .008], [.14, .014]]);
  /** Where round its side the ridge over the fin runs: high behind, low in front. */
  const ridge = curve([[-.47, 1.35], [-.3, 1.45], [-.1, 1.62], [.08, 1.8]]);
  const surface = drawTube(mesh, {
    front: (a) => .07 + .05 * Math.max(0, Math.cos(a)) ** 1.4, end: -.47, wide, over, under, y: middle, skin: () => ({ Mantle: 1 }), cols: 24, rows: 18, texels: [170, 240], square: .92,
    lumps: (a, z) => .009 * Math.exp(-(((a - ridge(z)) / .13) ** 2)) * smoothstep(-.47, -.4, z),
    paint: ({ a, z, v }) => {
      const x = a * .15, line = ridge(z);
      let c = hide(x, z, 3);
      c = mix(c, TAN, .75 * smoothstep(.55, .1, a + .3 * lumps(x * 14, z * 14, 8)));
      // Broad white saddles over its back, each running down to the ridge and shaded grey behind.
      const run = z * 4.6 + .1 + .2 * Math.sin(a * 2.2) + .2 * lumps(x * 13, z * 13, 5), beat = Math.abs(run - Math.floor(run) - .5) * 2, white = .36 + .16 * lumps(x * 12, z * 7, 7) - beat;
      c = lay(c, GREY, white + .12, .12, .55 * smoothstep(line, line - .15, a));
      c = lay(c, LILAC, Math.min(white, (line - .1 - a) * 1.2), .08, .97);
      // Below the ridge: orange and yellow blots, thinning out toward the belly.
      const { near, own } = scattered(x / .075 + 7, z / .068, 9, .7), below = smoothstep(line, line + .1, a);
      c = lay(c, own > .3 ? YELLOW : ORANGE, (.3 + .16 * own) * (1 - smoothstep(line + .3, line + 1, a)) - near, .06, below);
      c = lay(c, LILAC, .1 - near, .05, .5 * smoothstep(2.2, 2.6, a));
      // The ridge itself, thick and lumpy.
      const off = Math.abs(a - line + .06 * lumps(z * 40, 2, 11)), thick = .085 + .035 * lumps(z * 32, 5, 12);
      c = lay(c, ORANGE, (thick + .035 - off) * smoothstep(.12, .03, z), .02, .9);
      c = lay(c, YELLOW, (thick - off) - .3 * smoothstep(.02, .1, z), .02);
      return mix(c, YELLOW, .5 * smoothstep(.03, .01, v) * smoothstep(1.3, .8, a));
    },
  });
  // --- The flaps standing on its back, the tallest behind, and the two under it that it walks on ---
  const stand = (v: number, a: number, high: number, thick: number, lean: readonly [number, number, number], end: RGB) => {
    for (const side of [1, -1]) {
      const p = surface(side * a, v), tip = p.clone().add(new Vector3(side * lean[0], lean[1], lean[2]).normalize().multiplyScalar(high));
      flap(mesh, { base: p.clone().lerp(new Vector3(0, p.y, p.z), .08), tip, across: new Vector3(0, .1, 1), thick: thick * 1.3, flat: .5, blunt: .64, foot: end, end: DARK, skin: { Mantle: 1 }, sides: 8 });
    }
  };
  const EMBER = mix(PLUM, ORANGE, .45), ROSE = mix(PLUM, ORANGE, .25);
  stand(.76, .5, .112, .04, [.35, 1, -.5], EMBER);
  stand(.44, .62, .084, .032, [.45, 1, -.25], EMBER);
  stand(.6, 1.02, .046, .024, [.9, .8, -.2], ROSE);
  stand(.2, .9, .044, .022, [.7, 1, -.1], ROSE);
  stand(.93, .95, .072, .03, [.45, .5, -1], ROSE);
  stand(.6, 2.6, .075, .038, [.35, -1, .1], YELLOW);

  // --- The head: short and deep, held up on the legs ---
  drawTube(mesh, {
    front: () => .244, end: 0, wide: curve([[0, .08], [.07, .098], [.13, .104], [.18, .092], [.215, .066], [.235, .036], [.244, .002]]), over: curve([[0, .07], [.08, .082], [.14, .08], [.19, .062], [.22, .04], [.244, .002]]), under: curve([[0, .07], [.08, .09], [.15, .088], [.19, .072], [.22, .046], [.244, .002]]),
    y: curve([[0, .03], [.1, .044], [.2, .046], [.235, .042]]), skin: () => ({ Head: 1 }), crowd: 1, tuck: 0, square: 1, cols: 18, rows: 9, texels: [100, 80],
    paint: ({ a, z }) => {
      const x = a * .09;
      let c = mix(mix(APRICOT, YELLOW, .5 * smoothstep(.05, .2, z)), PLUM, .85 * smoothstep(-.1, .25, mottle(x * 26, z * 26, 21) + .3 * smoothstep(.12, .02, z)));
      c = lay(c, YELLOW, lumps(x * 27 + .7 * lumps(x * 60, z * 60, 24), z * 27, 23) - .42, .12, .95);
      return lay(c, DARK, .008 - Math.abs(z - .105 - .02 * Math.sin(a * 9)), .006, .5 * smoothstep(1.8, 1.2, a));
    },
  });
  drawBigEyes(mesh, {
    at: new Vector3(.082, .088, .118), out: new Vector3(1, .22, .3), radius: .0215, proud: .0225, pupil: 'w', texels: 52,
    lid: { size: [.03, .032, .036], texels: [36, 30], paint: (u, v) => lay(mix(BROWN, DARK, .4), YELLOW, lumps(u * 9 + 3, v * 4, 33) - .35 + .3 * v, .1) },
    paint: (_x, _y, r) => lay(lay(DARK, YELLOW, .97 - r, .05), IRIS, .82 - r, .06),
  });
  for (const side of [1, -1]) flap(mesh, { base: new Vector3(side * .074, .108, .11), tip: new Vector3(side * .088, .182, .088), across: new Vector3(0, 0, 1), thick: .029, flat: .5, blunt: .64, foot: ORANGE, end: DARK, skin: { Head: 1 }, sides: 8 });

  // --- The arms ---
  /** A broad petal, round at its end. */
  const blade = (w: number) => { const line = curve([[0, w * .9], [.3, w * 1.08], [.6, w * 1.14], [.8, w * 1.02], [1, w * .86]]); return (v: number) => line(v) * Math.sqrt(Math.max(.0004, 1 - (Math.max(0, v - .7) / .3) ** 2)); };
  /** Orange at the root and yellow along its edges, white or `from` down its middle, magenta at the tip. */
  const petal = (from: RGB, seed: number, turn: number) => ({ a, v }: { a: number; v: number }): RGB => {
    let c = mix(APRICOT, from, smoothstep(.1, .45, v));
    c = lay(c, YELLOW, .42 - Math.abs(a - 1.6) + .25 * lumps(v * 11, a, seed + 4), .16, .95 * smoothstep(1, turn, v));
    c = lay(c, MAGENTA, v - turn - .06 * lumps(a * 2, 1, seed), .12);
    c = lay(c, CRIMSON, v - .93, .04, .8);
    const spot = scattered(v * 9, 3, seed, .5).near, edge = smoothstep(.75, 1.1, a);
    c = lay(c, YELLOW, Math.min(.62 - v + .12 * lumps(v * 9, 3, seed + 1), a - 1.05 + .3 * lumps(v * 12, 2, seed + 2)), .1, .95);
    c = lay(c, DARK, .3 - spot, .08, .85 * edge * smoothstep(1.9, 1.5, a));
    return mix(c, LILAC, .5 * smoothstep(1.8, 2.3, a));
  };
  const leg = ({ a, v }: { a: number; v: number }): RGB => {
    const { near, own } = scattered(v * 5.2, a * 1.15, 51, .9);
    const c = mix(mix(BROWN, PLUM, smoothstep(.1, .5, v)), DARK, .5 * smoothstep(-.1, .4, mottle(v * 7, a * 3, 52)));
    return lay(lay(c, ORANGE, .33 * own + .04 - near, .06, .9), YELLOW, .28 * own - near, .05);
  };
  const arms: CuttleArm[] = [
    { group: 'U', roll: .1, width: blade(.034), flat: .45, line: [[.028, .082, .2], [.043, .12, .27], [.052, .175, .32], [.055, .215, .335], [.056, .245, .32]], paint: petal(mix(YELLOW, ORANGE, .35), 41, .68), texels: [44, 90], cols: 10, rows: 11, round: true },
    { group: 'U', roll: .9, width: blade(.034), flat: .42, line: [[.055, .058, .2], [.088, .062, .29], [.118, .055, .39], [.128, .066, .455], [.13, .088, .49]], paint: petal(LILAC, 42, .68), texels: [44, 90], cols: 10, rows: 11, round: true },
    { group: 'D', roll: .9, width: blade(.042), flat: .38, line: [[.05, .02, .19], [.066, -.012, .28], [.08, -.055, .385], [.084, -.082, .46], [.084, -.078, .5]], paint: petal(LILAC, 43, .7), texels: [48, 90], cols: 10, rows: 11, round: true },
    { group: 'D', roll: 1.25, width: blade(.047), flat: .32, line: [[.07, .01, .15], [.118, -.03, .175], [.15, -.09, .19], [.165, -.15, .2], [.178, -.188, .222]], paint: leg, texels: [48, 90], cols: 10, rows: 11, round: true },
  ];
  drawCuttleArms(mesh, bones, arms, { U: [[.045, .065, .2], [.085, .11, .32]], D: [[.07, 0, .165], [.12, -.07, .26]] });

  // --- The fins: narrow, clear and quick, on the ridge ---
  const root = (z: number) => { const a = ridge(z) + .12, c = Math.cos(a), w = wide(z); return { x: Math.max(.004, Math.sin(a) * w - .004), y: middle(z) + (c > 0 ? over(z) : under(z)) * c }; };
  drawFins(mesh, bones, {
    from: .055, to: -.465, at: [.0, -.07, -.14, -.21, -.28, -.35, -.42], root, breadth: (t) => .004 + .046 * smoothstep(-.02, .2, t), square: .6, cols: 26, rows: 3, texels: [200, 26],
    rise: (t, v) => .011 * Math.sin(t * 26) * v ** 1.5 - .006 * v,
    paint: ({ t, v }) => [...mix(mix(CLEAR, LILAC, .7 * smoothstep(.3, 1, v)), PLUM, .35 * smoothstep(.2, .6, lumps(clamp(t) * 40, v * 2, 61))), .9 - .35 * smoothstep(0, .6, v)] as RGBA,
  });
  return { mesh, bones };
}

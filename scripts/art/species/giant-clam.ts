/**
 * Giant clam (Tridacna gigas): two massive valves folded into deep flutes, chalky and ribbed with old growth, their wavy lips fitting one another like teeth; and spilling over them
 * the great scalloped mantle, teal and deep blue, sown with spots of bright turquoise, pale lilac down its middle, with the two openings it breathes through: a slit, and a chimney.
 * Traced from photographs of it from above and from its side.
 *
 * Model space: it lies along z, its hinge at the bottom, gaping upward.
 */
import { hex, MeshBuilder, mix, smoothstep, TAU, type RGB } from './kit';
import { area, lay, lumps, mottle, scattered } from './draw';
import { patch } from './patch';
import { bone, tube, v3, type MacroDesign } from './macro-kit';

const CHALK = hex('#efe6d2'), CREAM = hex('#fffaf0'), OCHRE = hex('#b9a276'), MOSS = hex('#7d8658'), TEAL = hex('#0f8f8a'), DEEP = hex('#123a78'), NAVY = hex('#0b1d47'), JADE = hex('#1fc4a0'), CYAN = hex('#58f2ea'), LILAC = hex('#b7b4e0'), INK = hex('#0a0b18'), GOLD = hex('#f3d27a');

const FLUTES = 4.4;
/** How far a flute swells out at `s` along it (-1 to 1): one valve's folds fit into the other's. */
const fold = (s: number, side: number) => { const c = side * Math.cos(FLUTES * TAU * (s - .5)); return Math.sign(c) * Math.abs(c) ** .62; };
/** Corners set closer toward its two ends, where it rounds off. */
const ends = (u: number) => .7 * u + .3 * (.5 - .5 * Math.cos(Math.PI * u));
const round = (s: number) => Math.sqrt(Math.max(0, 1 - Math.abs(2 * s - 1) ** 2.6));
/** A place on a valve: `s` along it, `v` from the hinge (0) up to its lip (1). */
function shell(s: number, v: number, side: number) {
  const f = fold(s, side), lip = v * v, e = round(s), long = .5 + .44 * Math.sin(Math.min(1, v * 1.08) * Math.PI / 2);
  const out = (.03 + .19 * Math.sin(v * Math.PI * .62)) * (.18 + .82 * e) + (.052 * f * lip + .02 * f * v) * smoothstep(0, .3, e);
  return v3(side * out, (.34 * v ** .9 * (.52 + .48 * e)) + .035 * f * lip * v * e, (.5 - s) * long);
}

export function buildGiantClam(): MacroDesign {
  const mesh = new MeshBuilder();
  for (const side of [1, -1]) {
    patch(mesh, {
      cols: 42, rows: 6, texels: [250, 90], gather: ends, spread: (v) => v ** .8, at: (u, v) => shell(u, v, side), outward: (p) => v3(p.x, .05, p.z * .3), skin: () => ({ [side > 0 ? 'ValveL' : 'ValveR']: 1 }),
      paint: (u, v) => {
        // Growth lines, closer toward the lip, ochre and moss in the folds and near the foot.
        const f = fold(u, side), line = Math.sin(v * 44 + 2.4 * lumps(u * 22, v * 3, 2) - .9 * f); let c = mix(CHALK, OCHRE, .42 + .3 * mottle(u * 26, v * 8, 3) - .32 * f * v); c = mix(c, MOSS, .5 * smoothstep(.75, .15, v) * smoothstep(-.3, .5, mottle(u * 14, v * 6, 7)));
        c = mix(c, hex('#8d7a58'), .55 * smoothstep(.35, .95, line)); return lay(c, CREAM, v - .9 - .03 * f, .04, .9);
      },
    });
  }

  // The mantle: slung between the lips, spilling over each flute in a lobe.
  const EDGE = .62, at = (u: number, v: number) => {
    const s = u, q = 2 * v - 1, side = q >= 0 ? 1 : -1, away = Math.abs(q), lip = shell(s, 1, side), other = shell(s, 1, -side), e = round(s), f = fold(s, side);
    if (away <= EDGE) { const k = away / EDGE, middle = lip.clone().add(other).multiplyScalar(.5); middle.x *= .2; return middle.lerp(lip, k ** .9).add(v3(0, -.085 * e * (1 - k * k) + .016 * k * k, 0)); }
    const k = (away - EDGE) / (1 - EDGE), reach = (.05 + .05 * f) * (.15 + .85 * e) + .018, over = v3(side * (.25 + .75 * e), 0, (1 - 2 * s) * .7 * (1 - e));
    return lip.addScaledVector(over, reach * Math.sin(k * Math.PI * .56)).add(v3(0, .02 * Math.sin(k * Math.PI) + .016 - (.04 + .024 * f) * k * k, 0));
  };
  const slit = area([[.65, -.006], [.72, -.02], [.8, -.013], [.84, 0], [.8, .012], [.72, .018], [.65, .006]]);
  patch(mesh, {
    cols: 52, rows: 12, gather: ends, texels: [420, 210], at, outward: () => v3(0, 1, 0), skin: (_p, _u, v) => { const q = 2 * v - 1, w = smoothstep(.12, EDGE, Math.abs(q)); return w <= 0 ? { Mantle: 1 } : { Mantle: 1 - w, [q > 0 ? 'ValveL' : 'ValveR']: w }; },
    paint: (u, v, p) => {
      const q = Math.abs(2 * v - 1), x = u * 22, y = v * 11; let c = mix(mix(TEAL, DEEP, .55 + .5 * mottle(x * .5, y * .6, 3)), NAVY, .7 * smoothstep(.05, .6, lumps(x * .9, y * .9, 6)));
      c = mix(c, JADE, .7 * smoothstep(.7, .95, q) * (.6 + .4 * lumps(x, y, 9)));
      // The pale middle, freckled with violet.
      const pale = smoothstep(.5, .12, q + .16 * lumps(u * 9, v * 5, 4)) * smoothstep(.06, .2, u) * smoothstep(.96, .84, u); c = mix(c, LILAC, .85 * pale);
      const fleck = scattered(p.z / .017, p.x / .017, 5, .9); c = lay(c, hex('#3a2f7c'), .22 - fleck.near, .08, .8 * pale);
      // Bright spots, close-set toward the rim.
      const spot = scattered(x * 2.3, y * 2.2, 7, .85), show = spot.own < .3 + .6 * q ? 1 : 0; c = lay(c, CYAN, (.19 + .1 * q) - spot.near, .07, .95 * show * (1 - .75 * pale)); c = lay(c, TEAL, .07 - spot.near, .05, .5 * show * (1 - pale));
      c = lay(c, NAVY, .022 - Math.abs(q - .955), .012, .8); c = lay(c, CYAN, q - .978, .01, .8);
      const y2 = (v - .5) * .5; c = lay(c, CREAM, slit(u, y2) + .006, .004, .9); return lay(c, INK, slit(u, y2), .004);
    },
  });
  // The chimney it breathes out by.
  const seat = at(.3, .5), rim = (t: number): RGB => lay(lay(mix(LILAC, TEAL, .4 + .4 * Math.sin(t * 20)), GOLD, t - .62, .06), CREAM, .06 - Math.abs(t - .84), .03);
  tube(mesh, { spine: (t) => seat.clone().add(v3(0, -.012 + .058 * t, 0)), up: v3(0, 0, 1), wide: (t) => .05 - .02 * t, deep: (t) => .062 - .024 * t, rings: 3, sides: 12, skin: () => ({ Mantle: 1 }), texels: [40, 30], paint: rim });
  patch(mesh, { cols: 12, rows: 1, texels: [20, 20], at: (u, v) => seat.clone().add(v3(Math.cos(u * TAU) * .03 * v, .045 - .004 * (1 - v), Math.sin(u * TAU) * .038 * v)), outward: () => v3(0, 1, 0), skin: () => ({ Mantle: 1 }), paint: (_u, v) => mix(INK, NAVY, smoothstep(.6, 1, v)) });
  return { mesh, bones: [bone('Root', null, 0, 0, 0), bone('ValveL', 'Root', 0, .02, 0), bone('ValveR', 'Root', 0, .02, 0), bone('Mantle', 'Root', 0, .25, 0)] };
}

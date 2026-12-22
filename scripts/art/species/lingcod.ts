/**
 * Lingcod (Ophiodon elongatus): a long ambush hunter that lies on the rocks: a big, low, wedge of a head split by a huge mouth set with fangs, the lower
 * jaw jutting; gold-ringed eyes high on the brow; a long body that thins all the way to a square little tail. A row of spines stands along its
 * back, a sail of soft rays behind it; the ribbed pectorals prop it up. Its skin is a net: brown and near-black blotches packed on
 * cream, running together into dark saddles over the back.
 * Measured on photographs of its side (the head and its pattern) and the species' known proportions (the length behind it).
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { clamp, hex, mix, smoothstep, type RGB } from './kit';
import { any, area, lay, mottle, rays, scattered, stroke, type XY } from './draw';
import { fishContext } from './fish';
import { girth } from './open-kit';

const CREAM = hex('#eadfc4'), GOLD = hex('#d3a94e'), BROWN = hex('#7d5226'), DARK = hex('#2b1f16'), WHITE = hex('#f6f3ea'), INK = hex('#15100d'), GUM = hex('#5a3238'), BLUE = hex('#a9bcc4'), MUD = hex('#6d5a42');
const THICK = [[0, .02], [.02, .036], [.06, .05], [.12, .062], [.2, .07], [.3, .069], [.42, .058], [.55, .044], [.68, .03], [.8, .018], [.88, .0115], [.93, .0008]] as const, round = girth(THICK, .42);

const gape = area([[.002, -.003], [.02, -.004], [.045, -.0155], [.072, -.029], [.1, -.045], [.122, -.06], [.096, -.05], [.068, -.0375], [.04, -.024], [.016, -.013]]);
const fang = (x: number, y: number, long: number) => area([[x - .0032, y], [x + .0032, y], [x + .0006, y + long]], true);
const teeth = any(fang(.016, -.014, .0085), fang(.026, -.018, .0065), fang(.036, -.0225, .0085), fang(.047, -.0275, .006), fang(.058, -.033, .0075), fang(.07, -.039, .0055), fang(.021, -.004, -.0075), fang(.031, -.008, -.006), fang(.042, -.0135, -.0075), fang(.053, -.019, -.0055), fang(.064, -.025, -.006), fang(.076, -.031, -.005));
const lower = stroke([[.004, -.013], [.02, -.021], [.045, -.0335], [.075, -.048], [.105, -.063]], .0062), upper = stroke([[.012, .003], [.03, -.001], [.055, -.0125], [.085, -.029], [.115, -.047], [.13, -.06]], (t) => .0055 + .003 * t);
const gill = stroke([[.236, .052], [.262, .03], [.277, .002], [.272, -.028], [.25, -.055], [.215, -.078]], (t) => .0055 * Math.sin(Math.PI * Math.min(1, t + .08))), cheek = stroke([[.168, .03], [.185, .005], [.184, -.03], [.165, -.058]], (t) => .003 * Math.sin(Math.PI * t));
const line = stroke([[.27, .048], [.4, .045], [.55, .034], [.7, .02], [.88, .004]], .0014);

/** Its netted skin, `y` measured round the body: blotches packed like cobbles, smaller on the head, near black in the saddles. */
const skin = (x: number, y: number, up: number): RGB => {
  // (The count of blotches back to x, as they widen from the head to the body.)
  const t = clamp((x - .12) / .18), size = 46 + 26 * (1 - smoothstep(0, 1, t)), along = 46 * x + 26 * (Math.min(x, .3) - .18 * (t ** 3 - t ** 4 / 2));
  const cell = scattered(along, y * size, 6, .85), gap = (cell.next - cell.near) / 2;
  const saddle = smoothstep(-.02, .3, .75 * Math.sin(x * 47 + 1.6 * mottle(y * 9, x * 6, 4)) + 1.3 * mottle(x * 11, y * 13, 8) - .3 + .75 * smoothstep(.3, .95, up)) * smoothstep(.13, .26, x);
  const net = mix(mix(CREAM, GOLD, .5 * smoothstep(0, .5, mottle(x * 13, y * 13, 11)) * smoothstep(.1, .4, up)), WHITE, smoothstep(.3, .05, up));
  const blotch = mix(mix(BROWN, GOLD, .3 * cell.own), DARK, Math.max(.9 * saddle, .5 * smoothstep(.6, 1, up)));
  const cover = smoothstep(.05 - .05 * saddle, .15 - .06 * saddle, gap - .04 * (1 - saddle) * cell.own) * smoothstep(.03, .2, up);
  return mix(net, blotch, cover * (.95 - .12 * smoothstep(.4, .1, up)));
};

export function buildLingcod() {
  const fish = fishContext({
    rig: SWIM_RIGS.lingcod as SharkRig, nose: .4, texels: [512, 160], rings: 42, round: 24, waist: [[0, .45], [.2, .42], [.5, .5], [1, .5]],
    back: [[0, -.0035], [.006, .0025], [.016, .009], [.034, .0225], [.056, .0355], [.08, .0495], [.105, .0605], [.144, .0685], [.19, .0765], [.25, .084], [.32, .088], [.4, .0875], [.48, .083], [.56, .075], [.64, .065], [.72, .054], [.78, .0455], [.83, .0395], [.87, .038], [.9, .036], [.92, .024]],
    belly: [[0, -.0055], [.004, -.014], [.02, -.0265], [.05, -.0425], [.08, -.0565], [.11, -.0665], [.15, -.0755], [.2, -.083], [.27, -.09], [.35, -.093], [.43, -.091], [.51, -.084], [.59, -.073], [.67, -.06], [.74, -.048], [.8, -.0395], [.85, -.0365], [.9, -.034], [.92, -.022]],
    thick: THICK,
    above: [[0, 2.3], [.25, 2.2], [.6, 2], [1, 1.9]], below: [[0, 2], [.3, 2.2], [1, 1.9]],
    paint: (x, y, up, p) => {
      const w = round(x, y, up, p);
      let c = skin(x, w, up);
      // Pale lips, barred with brown.
      const bars = smoothstep(.1, .5, Math.sin(x * 190 + 1));
      c = lay(c, mix(CREAM, BLUE, .4), Math.max(lower(x, y), upper(x, y)), .003, .9); c = lay(c, BROWN, Math.max(lower(x, y), upper(x, y)), .003, .75 * bars);
      c = lay(c, INK, cheek(x, y), .003, .4); c = lay(c, WHITE, gill(x + .008, y), .003, .75); c = lay(c, INK, gill(x, y), .003, .8);
      c = lay(c, CREAM, line(x, y), .001, .7);
      c = lay(c, INK, gape(x, y) + .0012, .0012); c = lay(c, GUM, gape(x, y) - .0035, .002, .6);
      return lay(c, WHITE, teeth(x, y), .0008);
    },
  });
  fish.body();
  // The spines along its back, the skin between them cut deep, dark where the saddles run up into it.
  const SPINES = 18, spine: XY[] = Array.from({ length: SPINES }, (_, i) => { const t = i / (SPINES - 1), x = .212 + .335 * t, h = .028 + .032 * Math.sin(Math.PI * Math.min(1, .16 + .8 * t)), top = fish.back(x); return [[x + .013 + .006 * t, top + h], [x + .02 + .004 * t, top + .5 * h]] as XY[]; }).flat();
  const stand = (n: number, pale: number) => (t: number, v: number, x: number): RGB => {
    const dark = smoothstep(-.1, .3, Math.sin(x * 47) + .4 * Math.sin(v * 9 + x * 90)), ray = rays(t, n, .22);
    return mix(mix(mix(CREAM, MUD, .75), DARK, .85 * dark), WHITE, (pale * .75 + .2 * v) * ray);
  };
  fish.ridge({ from: .205, to: .562, bone: 'Dorsal', cols: 52, rows: 1, edge: spine, paint: stand(SPINES, .8) });
  fish.ridge({ from: .565, to: .815, bone: 'Dorsal', cols: 22, rows: 3, edge: [[.572, .095], [.588, .121], [.612, .138], [.645, .143], [.685, .137], [.725, .126], [.765, .113], [.8, .098], [.832, .079], [.836, .058]], paint: stand(20, .55) });
  fish.ridge({ under: true, from: .53, to: .825, cols: 22, rows: 2, edge: [[.543, -.108], [.565, -.119], [.61, -.12], [.66, -.112], [.71, -.103], [.76, -.094], [.81, -.086], [.846, -.074], [.85, -.054]], paint: (t, v) => mix(mix(CREAM, MUD, .35 + .4 * v), WHITE, .6 * rays(t, 22, .25)) });
  const tail = fish.tail({
    at: .878, half: .034, cols: 18, edge: [[.905, -.048], [.935, -.064], [.968, -.076], [.992, -.078], [.996, -.05], [.994, -.02], [.993, .008], [.996, .036], [1, .064], [.998, .084], [.97, .082], [.935, .068], [.905, .05]],
    paint: (t, v, x, y) => mix(mix(skin(x, y, .6), mix(MUD, DARK, .5 + .3 * v), smoothstep(.12, .55, v)), BLUE, .45 * rays(t, 15) * smoothstep(.1, .4, v)),
  });
  const pectorals = fish.pair({
    root: [.268, -.045], base: [[0, -.032], [.004, .026]], edge: [[.03, -.07], [.075, -.095], [.125, -.094], [.166, -.066], [.183, -.022], [.176, .018], [.13, .038], [.06, .038]], out: .62, roll: .1, cols: 18,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'), paint: (t, v) => mix(mix(mix(CREAM, GOLD, .3), MUD, .55 * smoothstep(.1, .9, v)), mix(DARK, BROWN, .4), .85 * (1 - rays(t, 15, .34)) * smoothstep(.06, .25, v)),
  });
  fish.pair({ root: [.262, -.088], base: [[-.012, 0], [.016, 0]], edge: [[.035, -.045], [.075, -.066], [.1, -.062], [.098, -.04], [.07, -.012]], out: .28, roll: -.3, cols: 8, rows: 3, paint: (t) => mix(MUD, CREAM, .7 * rays(t, 5)) });
  fish.eye({ at: [.114, .033], radius: .019, rings: [[1, DARK], [.82, hex('#cf9a28')], [.54, hex('#070707')]] });
  return fish.rigBones({ tail, pectorals });
}

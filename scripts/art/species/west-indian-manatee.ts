/**
 * West Indian manatee (Trichechus manatus): a great, round, slow body that ends in one broad paddle, not flukes; a small head with a square, whiskery
 * muzzle, its thick upper lip split down the middle; tiny eyes in a ring of folds; wrinkles round the neck; long, jointed flippers with nails at their
 * tips; no dorsal. Grey-brown, wrinkled, the back green-brown with algae, the belly paler. Traced from photographs of two from the side.
 */
import { SWIM_RIGS, type CetaceanRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { lay, mottle, scattered, stroke } from './draw';
import { tracedWhale } from './mammal-kit';

const BACK = hex('#6d675e'), FLANK = hex('#8d867c'), BELLY = hex('#aca499'), MUZZLE = hex('#a0978d'), ALGAE = hex('#5a5a3c'), FLECK = hex('#a5a08c'), LINE = hex('#2f2924'), NAIL = hex('#ded3c0'), HAIR = hex('#d6cbb8');

const mouth = stroke([[.002, -.036], [.012, -.0425], [.03, -.0445], [.05, -.0435], [.068, -.0395], [.077, -.0345]], (t) => .0026 * (1 - .3 * t));
// The folds: two round the muzzle, one behind the eye, and the neck's.
const folds = [
  stroke([[.018, .026], [.035, .014], [.055, -.004], [.07, -.022], [.077, -.036]], (t) => .0024 * Math.sin(Math.PI * t)),
  stroke([[.042, .036], [.058, .023], [.078, .003], [.093, -.018], [.097, -.038]], (t) => .0022 * Math.sin(Math.PI * t)),
  stroke([[.098, .046], [.112, .03], [.12, .008], [.119, -.018], [.112, -.04]], (t) => .0019 * Math.sin(Math.PI * t)),
  stroke([[.125, .055], [.14, .035], [.147, .008], [.145, -.022], [.137, -.05]], (t) => .0018 * Math.sin(Math.PI * t)),
];
const lids = [[.0165, .0014], [.0115, .0016]].map(([r, w]) => (x: number, y: number) => w - Math.abs(Math.hypot(x - .0905, (y - .0095) * 1.15) - r));

export const buildWestIndianManatee = () => tracedWhale({
  rig: SWIM_RIGS['west-indian-manatee'] as CetaceanRig, nose: .44,
  back: [[0, -.008], [.0015, .004], [.006, .0155], [.016, .0245], [.032, .0315], [.05, .0375], [.075, .0465], [.105, .061], [.14, .0755], [.19, .0895], [.24, .099], [.3, .1055], [.36, .1055], [.42, .1005], [.48, .0905], [.54, .077], [.6, .062], [.66, .0475], [.71, .037], [.76, .0275], [.81, .0205], [.87, .0135], [.94, .006]],
  belly: [[0, -.008], [.0015, -.024], [.006, -.038], [.015, -.0485], [.03, -.0555], [.05, -.0575], [.068, -.0545], [.08, -.0495], [.095, -.0485], [.12, -.0525], [.155, -.063], [.2, -.0785], [.26, -.0945], [.33, -.105], [.4, -.1085], [.47, -.1045], [.54, -.0935], [.6, -.0785], [.66, -.0615], [.71, -.0485], [.76, -.037], [.81, -.0285], [.87, -.02], [.94, -.0115]],
  thick: [[0, .014], [.0015, .03], [.006, .044], [.016, .053], [.035, .057], [.06, .057], [.085, .061], [.12, .075], [.18, .097], [.26, .115], [.35, .121], [.44, .116], [.53, .101], [.61, .082], [.68, .065], [.73, .056], [.78, .049], [.85, .04], [.94, .018]],
  waist: [[0, .45], [.06, .36], [.12, .42], [.3, .48], [1, .5]], above: [[0, 2.2], [.1, 2.05], [.7, 2], [1, 2]], below: [[0, 2.6], [.07, 2.7], [.15, 2.2], [.7, 2], [1, 2]],
  rings: 44, texels: [448, 168],
  paint: (x, y, up, p) => {
    const round = Math.atan2(Math.abs(p.x), y), cloud = mottle(x * 13, round * 2.6, 3), coarse = mottle(x * 34, round * 6, 6);
    let c: RGB = mix(BELLY, FLANK, smoothstep(.05, .4, up + .08 * cloud));
    c = mix(c, BACK, .85 * smoothstep(.45, .95, up + .12 * cloud));
    // Algae over the back, thinning out on the head and down the flank, with bare flecks in it.
    const green = smoothstep(.42, .75, up + .2 * coarse) * smoothstep(.09, .17, x + .03 * cloud) * smoothstep(.98, .7, x);
    c = mix(c, ALGAE, .55 * green * smoothstep(-.5, .35, coarse));
    c = mix(c, FLECK, .5 * green * smoothstep(.35, .6, mottle(x * 60, round * 11, 7, 2)));
    // Wrinkled, pebbled skin: rings round the body, crossed by fine cracks.
    const rings = Math.sin(x * 260 + 3 * mottle(x * 14, round * 3, 9)), crack = scattered(x * 46, round * 11, 15, .95);
    c = mix(c, BACK, .3 * smoothstep(.55, 1, rings) * smoothstep(.8, .5, x) * smoothstep(.05, .09, x));
    c = lay(c, BACK, .075 - (crack.next - crack.near), .05, .45 * smoothstep(.02, .06, x));
    c = mix(c, MUZZLE, .7 * smoothstep(.075, .045, x + .3 * Math.max(0, y)));
    // The muzzle's pits, its split lip, and the nostrils on top of it.
    const pit = scattered(x * 130, p.x * 130 + y * 90, 5);
    c = lay(c, BACK, x < .07 ? .2 - pit.near : -1, .08, .6);
    c = lay(c, LINE, x < .03 && y < -.004 && y > -.044 ? .0022 - Math.abs(p.x) : -1, .0015, .75);
    c = lay(c, LINE, up > .5 ? .0068 - Math.hypot((x - .013) * .8, Math.abs(p.x) - .016) : -1, .0018, .95);
    for (const fold of folds) c = lay(c, LINE, fold(x, y), .0022, .6);
    for (const lid of lids) c = lay(c, LINE, lid(x, y), .0015, .45);
    return lay(c, LINE, mouth(x, y), .0018);
  },
  flipper: {
    root: [.232, -.052], front: [[-.012, -.022], [-.005, .015], [.0, .055], [.012, .095], [.032, .13], [.056, .153], [.077, .161]], trail: [[.05, -.022], [.052, .015], [.06, .05], [.074, .085], [.09, .118], [.096, .145], [.077, .161]],
    droop: .62, sweep: .3, curl: .02, thickness: .026, stations: 11,
  },
  // One round paddle: its edges run from the stock out to its widest, and from there round its end.
  flukes: { front: [[.735, .03], [.765, .053], [.8, .085], [.838, .109], [.872, .12], [.905, .1235]], trail: [[1, 0], [.9985, .025], [.992, .055], [.977, .085], [.95, .109], [.925, .12], [.905, .1235]], thickness: .034, y: -.004 },
  fin: (part, u, v, under) => {
    const grain = mottle(u * 6, v * 9, part === 'fluke' ? 4 : 6);
    if (part === 'fluke') return mix(mix(BACK, FLANK, (under ? .7 : .2) + .2 * grain), ALGAE, under ? 0 : .3 + .15 * grain);
    let c: RGB = mix(under ? BELLY : FLANK, BACK, .3 + .25 * grain);
    if (!under) for (const [a, b] of [[.22, .94], [.45, .965], [.68, .955]]) c = lay(c, NAIL, .016 - Math.hypot((u - a) * .06, (v - b) * .5), .003, .95);
    return c;
  },
  eye: { at: [.0905, .0095], radius: .0064, rings: [[1, hex('#3a332d')], [.72, hex('#1d1714')], [.42, hex('#050505')]] },
  extra: (whale) => whale.whiskers(Array.from({ length: 20 }, (_, i) => { const row = i % 5, k = Math.floor(i / 5); return { s: .005 + .013 * k + .004 * (row % 2), theta: 1.6 + .3 * row, to: [.6 - .08 * row, -.15 - .16 * row, -.7 + .28 * k] as const, length: .011 + .004 * (row % 2) }; }), HAIR, .0008),
});

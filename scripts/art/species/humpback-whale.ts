/**
 * Humpback whale (Megaptera novaeangliae): flippers like wings, a third of the body long, their front edge scalloped with knobs; a flat head
 * studded with knobs, its mouth arching back to the eye; a deep, pleated throat; a small hooked dorsal on a hump far back; a slender stock and
 * broad flukes. Black above, white below: the flank's edge ragged and spotted, the flippers white along the front and beneath, the flukes white
 * beneath with a black edge. Traced from a photograph of one from its side under water, straightened.
 */
import { SWIM_RIGS, type CetaceanRig } from '../../../src/lib/marine-rigs';
import { clamp, hex, mix, smoothstep, type RGB } from './kit';
import { any, area, lay, mottle, scattered, stroke } from './draw';
import { straightened, tracedWhale } from './mammal-kit';

const BLACK = hex('#20242a'), SHEEN = hex('#363c44'), WHITE = hex('#f3f2ec'), PLEAT = hex('#59616a'), KNOB = hex('#2b3037'), LINE = hex('#0c0e11');

const at = straightened([[.015, .05], [.1, .068], [.2, .108], [.3, .142], [.4, .162], [.5, .163], [.6, .153], [.7, .13], [.8, .102], [.88, .092], [1, .1]]);
const flank = area(at([.262, .128], [.285, .121], [.312, .125], [.337, .137], [.358, .152], [.392, .163], [.43, .159], [.47, .15], [.52, .148], [.57, .14], [.62, .128], [.66, .121], [.7, .114], [.73, .115], [.757, .125], [.79, .137], [.78, .19], [.6, .32], [.4, .34], [.3, .3], [.285, .22], [.3, .185], [.31, .165], [.29, .145]));
const throat = area([...at([.03, .077], [.06, .083], [.1, .102], [.14, .125], [.18, .15], [.22, .165], [.26, .175], [.3, .2]), [.36, -.3], [.05, -.3], [.01, -.05]], true);
const patch = area(at([.19, .106], [.205, .103], [.222, .115], [.237, .13], [.24, .146], [.22, .148], [.2, .142], [.195, .125]));
const mouth = stroke(at([.017, .05], [.035, .0425], [.06, .038], [.09, .0385], [.12, .044], [.145, .054], [.162, .067], [.17, .082], [.169, .1]), (t) => .0022 * (1 - .3 * t));

// The flippers' front edge: a knob every three stations.
const STATIONS = 30, KNOBS = 3;
const lead = (v: number) => { const k = v * STATIONS, near = Math.abs(((k + KNOBS / 2) % KNOBS) - KNOBS / 2); return -.0085 * (1 - .35 * v) * smoothstep(1, 0, near) * smoothstep(.06, .15, v) * smoothstep(1, .93, v); };
const sweep = (v: number) => .004 + .02 * v + .062 * v * v, chord = (v: number) => .074 * (1 - .42 * v) * Math.sqrt(clamp(1 - Math.max(0, (v - .8) / .2) ** 2.4));
const out = (v: number) => -.02 + .352 * v;

export const buildHumpbackWhale = () => tracedWhale({
  rig: SWIM_RIGS['humpback-whale'] as CetaceanRig, nose: .43,
  back: at([.015, .05], [.018, .041], [.027, .033], [.045, .0275], [.07, .0255], [.1, .0265], [.14, .0265], [.17, .0275], [.2, .034], [.25, .0465], [.3, .056], [.35, .066], [.4, .0735], [.44, .0765], [.475, .0755], [.505, .066], [.535, .0585], [.56, .0565], [.58, .063], [.605, .073], [.64, .079], [.68, .0805], [.72, .0785], [.76, .076], [.8, .0755], [.84, .0785], [.87, .0835], [.905, .088], [.935, .0905]),
  belly: at([.015, .05], [.018, .06], [.028, .073], [.05, .085], [.08, .1], [.12, .1225], [.16, .149], [.2, .173], [.24, .195], [.28, .2165], [.32, .235], [.36, .2485], [.4, .258], [.45, .2625], [.5, .26], [.55, .2515], [.6, .2375], [.65, .2165], [.7, .1915], [.74, .1695], [.78, .147], [.82, .128], [.85, .117], [.88, .1085], [.91, .103], [.935, .0995]),
  thick: [[0, .01], [.006, .025], [.015, .039], [.035, .055], [.07, .071], [.11, .085], [.16, .098], [.22, .108], [.3, .114], [.38, .112], [.47, .1], [.56, .08], [.65, .057], [.73, .037], [.8, .022], [.86, .0135], [.945, .009]],
  waist: [[0, .5], [.05, .45], [.15, .42], [.35, .45], [.7, .5], [1, .5]], above: [[0, 2], [.05, 2.2], [.15, 2.1], [.6, 1.9], [.8, 1.55], [1, 1.6]], below: [[0, 2], [.1, 2.1], [.4, 2.1], [.65, 1.9], [.8, 1.55], [1, 1.6]],
  rings: 40, texels: [512, 200],
  paint: (x, y, up, p) => {
    const grain = mottle(x * 26, y * 34, 3), low = at.one([.45, .163])[1];
    let c: RGB = mix(BLACK, SHEEN, .2 + .3 * smoothstep(.3, .9, up) + .2 * grain);
    const white = Math.max(any(flank, throat)(x, y), patch(x, y)) + .008 * grain + .006 * mottle(x * 90, y * 90, 6, 2);
    c = lay(c, WHITE, white, .003);
    // Old scars, pale dots on the black.
    const scar = scattered(x * 17, y * 17, 9);
    c = lay(c, PLEAT, (scar.own > .45 ? .035 + .03 * scar.own : 0) - scar.near, .03, .9 * smoothstep(.1, .2, x) * smoothstep(.9, .8, up));
    // Spots along the white's edge, and the throat's pleats running back from the chin to the navel.
    const spot = scattered(x * 62, y * 62, 4), near = smoothstep(.055, .004, white) * smoothstep(.35, .5, x);
    c = lay(c, BLACK, (.32 * near + .1 * smoothstep(.4, .5, x)) - spot.near, .06, white > 0 ? .9 : 0);
    const round = Math.atan2(Math.abs(p.x) * 1.15, low - y), fade = smoothstep(.03, .07, x) * smoothstep(.6, .5, x) * smoothstep(1.35, 1.1, round);
    c = lay(c, white > 0 ? PLEAT : LINE, Math.cos(round * 2 * Math.PI / .15) - .62, .25, .75 * fade);
    return lay(c, LINE, mouth(x, y), .0015);
  },
  dorsal: { front: at([.522, .085], [.54, .0625], [.555, .053], [.568, .0465], [.58, .0445], [.588, .0495]), trail: at([.602, .1], [.5905, .076], [.586, .066], [.5845, .058], [.586, .053], [.588, .0495]), thickness: .016, stations: 8, chordPoints: 6 },
  flipper: {
    root: at.one([.268, .182]), front: (v) => [sweep(v) + lead(v), out(v)], trail: (v) => [sweep(v) + chord(v), out(v)],
    droop: .38, sweep: .26, thickness: .02, stations: STATIONS, chordPoints: 5, even: true,
  },
  flukes: { front: [[.846, .004], [.863, .018], [.88, .043], [.9, .077], [.926, .116], [.954, .148], [.982, .167]], trail: [[.932, 0], [.948, .012], [.955, .035], [.952, .07], [.957, .108], [.968, .143], [.982, .167]], thickness: .026, stations: 27 },
  fin: (part, u, v, under) => {
    if (part === 'dorsal') return mix(BLACK, SHEEN, .3);
    const grain = mottle(u * 5, v * 9, part === 'fluke' ? 8 : 12);
    if (part === 'fluke') return under ? lay(BLACK, WHITE, Math.min(.84 - u, .88 - v, v - .06) + .12 * grain, .04) : mix(BLACK, SHEEN, .35);
    return under ? mix(WHITE, PLEAT, .25 * smoothstep(.2, 0, v)) : lay(mix(BLACK, SHEEN, .5), WHITE, .085 + .25 * v ** 3 + .14 * grain - u, .05, smoothstep(.1, .3, v));
  },
  eye: { at: at.one([.1795, .0985]), radius: .0062, rings: [[1, hex('#2c3138')], [.85, hex('#2b2320')], [.5, hex('#040506')]] },
  extra: (whale) => {
    whale.knobs([[.02, 0, .0055], [.045, 0, .006], [.072, 0, .006], [.1, 0, .0055], [.02, .75, .005], [.04, .85, .006], [.063, .9, .006], [.088, .92, .006], [.113, .92, .0055], [.034, .4, .005], [.058, .42, .0055], [.084, .42, .005],
      [.02, 2.2, .005], [.036, 2.05, .005], [.054, 1.95, .005], [.016, Math.PI, .0045]], KNOB);
    whale.ribbon([[.152, .03], [.163, .05], [.172, .09]], () => .0032, LINE, .002);
  },
});

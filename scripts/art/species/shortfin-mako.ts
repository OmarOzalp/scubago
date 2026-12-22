/**
 * Shortfin mako (Isurus oxyrinchus): the fastest shark, a spindle that comes to a point. A sharp cone of a snout, a big black eye, awl-like
 * teeth showing along a closed mouth; five long gill slits; short pectorals, an upright, round-tipped dorsal and a scrap of a second. The tail
 * stock is drawn out sideways into a keel, and the tail is a tall crescent, its lobes nearly alike. Metallic indigo above, snow white below,
 * with a streak of bright blue and silver between.
 * Traced from a photograph of its side, taken from near its head and set right for that.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { curve, hex, mix, smoothstep } from './kit';
import { lay, mottle } from './draw';
import { drawnShark, eyeRings, keels, levelled, teeth } from './shark-kit';

const INDIGO = hex('#1f2f62'), BLUE = hex('#3f63ae'), SILVER = hex('#b9c8d8'), BELLY = hex('#fafbfa'), FIN = hex('#28386a'), DUSK = hex('#161f3c');
const at = levelled({
  snout: [.055, .359], end: .992, centre: [[.055, .361], [.12, .361], [.2, .363], [.3, .369], [.4, .3765], [.5, .3915], [.6, .412], [.7, .433], [.815, .4505]],
  along: [[0, 0], [.2, .15], [.4, .315], [.6, .52], [.81, .795], [1, 1]],
});
const line = curve(at([.055, .362], [.1, .348], [.15, .335], [.19, .33], [.25, .338], [.32, .345], [.37, .354], [.42, .372], [.47, .404], [.55, .432], [.65, .446], [.75, .4535], [.84, .455]));

export function buildShortfinMako() {
  return drawnShark({
    rig: SWIM_RIGS['shortfin-mako'] as SharkRig, nose: .4, rings: 38,
    back: at([.055, .359], [.058, .3555], [.065, .351], [.08, .342], [.1, .331], [.13, .317], [.16, .304], [.19, .291], [.22, .28], [.26, .271], [.3, .2675], [.35, .2685], [.4, .272], [.43, .276], [.47, .287], [.527, .312], [.57, .332], [.62, .356], [.67, .38], [.73, .4095], [.78, .43], [.815, .4385], [.845, .4435]),
    belly: at([.055, .359], [.058, .3635], [.065, .3695], [.08, .38], [.1, .392], [.122, .3995], [.133, .4045], [.145, .413], [.16, .423], [.19, .438], [.23, .454], [.28, .467], [.34, .475], [.4, .481], [.45, .485], [.5, .486], [.55, .484], [.6, .48], [.65, .4765], [.7, .473], [.74, .4685], [.78, .464], [.815, .4625], [.845, .4605]),
    thick: [[0, 0], [.004, .007], [.02, .016], [.05, .03], [.09, .045], [.15, .063], [.22, .075], [.3, .08], [.38, .076], [.48, .062], [.58, .044], [.68, .027], [.75, .019], [.8, .016], [.84, .012]],
    waist: [[0, .5], [.84, .5]], above: [[0, 2], [.8, 2]], below: [[0, 2], [.8, 2]],
    paint: (x, y, up) => {
      const d = y - line(x), blue = mix(mix(BLUE, INDIGO, smoothstep(.006, .03, d + .004 * mottle(x * 20, y * 50, 3))), INDIGO, smoothstep(.7, 1, up));
      return lay(lay(BELLY, SILVER, d + .011, .011, .85), blue, d, .003);
    },
    dorsal: { front: at([.415, .3], [.435, .271], [.45, .242], [.469, .215], [.489, .195], [.509, .1805], [.5245, .175]), trail: at([.515, .325], [.529, .3135], [.519, .295], [.518, .27], [.5215, .245], [.531, .215], [.535, .195], [.5335, .1815], [.5245, .175]) },
    dorsal2: { front: at([.715, .41], [.727, .4], [.7345, .3965], [.7405, .3955]), trail: at([.735, .42], [.744, .4125], [.739, .4055], [.7405, .3995], [.7405, .3955]) },
    anal: { front: at([.71, .466], [.721, .4775], [.727, .483], [.732, .485]), trail: at([.73, .464], [.742, .4705], [.734, .4755], [.7315, .4805], [.732, .485]) },
    tail: {
      front: at([.924, .61], [.904, .5985], [.88, .574], [.855, .542], [.834, .51], [.812, .468], [.814, .427], [.834, .3965], [.865, .3695], [.9, .345], [.935, .3255], [.965, .3125], [.992, .306]),
      trail: at([.924, .61], [.925, .59], [.9195, .564], [.911, .535], [.902, .51], [.896, .488], [.904, .464], [.915, .431], [.932, .4], [.951, .3715], [.963, .3505], [.975, .331], [.992, .306]),
      thickness: .02,
    },
    pectoral: { root: at.one([.412, .438]), front: [[-.01, -.02], [.018, .035], [.05, .084], [.084, .125], [.114, .149], [.132, .156]], trail: [[.08, -.02], [.095, .008], [.086, .03], [.094, .075], [.115, .122], [.132, .156]], droop: .5 },
    pelvic: { root: at.one([.6, .474]), front: [[0, -.012], [.02, .013], [.04, .024]], trail: [[.036, -.012], [.058, .001], [.046, .011], [.04, .024]], droop: .8 },
    fin: (part, u, v, _x, _y, under) => {
      if (part === 'pelvic') return under ? BELLY : lay(FIN, BELLY, u - .55, .1);
      if (under || part === 'anal') return lay(BELLY, SILVER, v - .9, .1, .7);
      return lay(mix(FIN, BLUE, (part === 'tail' ? .55 : .35) * smoothstep(.1, .6, u) * (1 - smoothstep(.7, 1, u))), DUSK, Math.max(u - .94, v - 1), .08, .6);
    },
    eye: { at: at.one([.195, .346]), radius: .0132, rings: eyeRings('#2a3348', '#0c0d12', .86), dome: .42 },
    gills: { lines: [at([.362, .336], [.372, .365], [.388, .4], [.373, .447]), at([.378, .331], [.386, .365], [.397, .405], [.386, .45]), at([.392, .329], [.401, .365], [.41, .41], [.401, .449]), at([.405, .331], [.413, .365], [.419, .41], [.411, .446]), at([.418, .336], [.4235, .365], [.4235, .4], [.417, .436])], width: .0018, color: hex('#33415f') },
    mouth: { line: at([.128, .402], [.142, .3975], [.165, .3945], [.195, .394], [.225, .397], [.245, .4035]), width: .0042, color: hex('#3a2226') },
    nostrils: { lines: [at([.137, .3685], [.146, .3725])], width: .0026, color: hex('#454f63') },
    extra: (fish) => {
      keels(fish, { at: at.one([.735, .44]), long: .13, out: .013, color: INDIGO });
      const gape = at([.137, .399], [.147, .3965], [.157, .395], [.167, .3942], [.177, .394], [.187, .394], [.197, .3942], [.207, .395], [.217, .396]);
      teeth(fish, [...gape.map((p, i) => [p, .0088 - .0004 * i, 12] as const), ...gape.slice(0, 7).map(([x, y], i) => [[x + .004, y - .0035] as const, -.0085 + .0005 * i, -14] as const)], undefined, .2);
    },
  });
}

/**
 * Blacktip reef shark (Carcharhinus melanopterus): the small, quick shark of the sand flats and reef edges. A slim, high-shouldered body behind
 * a short, bluntly pointed snout; a tall, falcate first dorsal whose tip is an ink-black cap over a white band, and a large second dorsal;
 * sickle pectorals; a tail with a long, straight upper lobe. Warm brownish grey above, white below, a white wedge running forward along the
 * flank into the darker side. Every fin is tipped black, the tail along its whole trailing edge.
 * Traced from a photograph of its side.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { curve, hex, mix, smoothstep, type RGB } from './kit';
import { area, lay, mottle, stroke, traced } from './draw';
import { sharkEye, tracedShark } from './traced-shark';

const BACK = hex('#83776a'), FLANK = hex('#9d9184'), BELLY = hex('#f3f1ea'), BLACK = hex('#0c0c0e'), FIN = hex('#94887a'), PALE = hex('#e4dfd4');
const at = traced({ snout: [.125, .192], end: .967, level: [.79, .212] });

const under = curve(at([.125, .2], [.2, .213], [.26, .222], [.31, .22], [.36, .207], [.42, .207], [.5, .215], [.56, .215], [.61, .208], [.7, .2], [.8, .195]));
const wedge = area(at([.45, .181], [.5, .183], [.56, .19], [.63, .194], [.71, .198], [.81, .2], [.82, .25], [.6, .25], [.605, .215], [.57, .203], [.52, .195], [.47, .188]));
const rear = stroke(at([.885, .313], [.87, .275], [.862, .25], [.87, .235], [.9, .2], [.93, .165], [.945, .143]), .0075);

export function buildBlacktipReefShark() {
  const [, tipY] = at.one([.49, .062]), [, tip2] = at.one([.73, .157]), [, tipA] = at.one([.72, .247]), [, tailLow] = at.one([.86, .27]);
  return tracedShark({
    rig: SWIM_RIGS['blacktip-reef-shark'] as SharkRig, nose: .42,
    back: at([.125, .19], [.14, .179], [.17, .166], [.2, .156], [.25, .142], [.3, .131], [.35, .121], [.4, .115], [.45, .116], [.5, .123], [.55, .133], [.6, .145], [.65, .158], [.7, .173], [.75, .187], [.785, .197], [.805, .2]),
    belly: at([.125, .19], [.145, .205], [.17, .215], [.2, .224], [.25, .234], [.3, .239], [.35, .24], [.4, .239], [.45, .237], [.5, .234], [.55, .231], [.6, .227], [.65, .225], [.7, .226], [.75, .227], [.785, .227], [.805, .225]),
    thick: [[0, 0], [.004, .013], [.015, .026], [.035, .04], [.07, .055], [.12, .068], [.2, .078], [.3, .08], [.4, .071], [.5, .055], [.6, .038], [.7, .023], [.76, .014], [.81, .008]],
    waist: [[0, .5], [.15, .42], [.4, .45], [.8, .5]], above: [[0, 2], [.3, 2], [.8, 2]], below: [[0, 2.1], [.15, 2.4], [.5, 2.2], [.8, 2]],
    paint: (x, y, up) => {
      let c: RGB = mix(FLANK, BACK, smoothstep(.55, .95, up));
      c = mix(c, BACK, .25 * mottle(x * 26, y * 40, 3));
      c = lay(c, BELLY, under(x) - y, .006);
      return lay(c, BELLY, wedge(x, y), .005, .92);
    },
    dorsal: { front: at([.398, .135], [.42, .1], [.445, .074], [.467, .054], [.488, .046]), trail: at([.505, .14], [.528, .127], [.506, .109], [.498, .086], [.498, .064], [.488, .046]) },
    dorsal2: { front: at([.675, .18], [.7, .156], [.725, .146]), trail: at([.725, .195], [.745, .186], [.733, .172], [.73, .157], [.725, .146]) },
    anal: { front: at([.675, .215], [.7, .245], [.724, .263]), trail: at([.72, .215], [.745, .228], [.728, .24], [.726, .25], [.724, .263]) },
    tail: {
      front: at([.885, .313], [.85, .291], [.82, .262], [.797, .235], [.788, .213], [.8, .199], [.83, .187], [.88, .165], [.92, .142], [.95, .121], [.967, .113]),
      trail: at([.885, .313], [.873, .275], [.865, .252], [.872, .233], [.9, .2], [.93, .167], [.944, .146], [.96, .131], [.967, .113]),
    },
    pectoral: { root: at.one([.33, .226]), front: [[-.01, -.02], [.02, .03], [.06, .08], [.1, .125], [.135, .162], [.158, .178]], trail: [[.1, -.02], [.105, .02], [.108, .05], [.118, .09], [.138, .135], [.158, .178]], droop: .28 },
    pelvic: { root: at.one([.558, .222]), front: [[0, -.012], [.03, .025], [.062, .05]], trail: [[.055, -.012], [.082, .004], [.066, .022], [.062, .05]], droop: .8 },
    fin: (part, u, v, x, y, below) => {
      let c: RGB = below ? BELLY : mix(FIN, PALE, part === 'tail' ? .75 : .15 + .35 * u);
      if (part === 'dorsal') { c = lay(c, BELLY, y - tipY + .034, .012, .8); return lay(c, BLACK, y - tipY, .0025); }
      if (part === 'dorsal2') return lay(mix(c, BELLY, .5), BLACK, y - tip2, .002);
      if (part === 'anal') return lay(BELLY, BLACK, tipA - y, .002);
      if (part === 'tail') return lay(lay(c, BLACK, rear(x, y), .002), BLACK, tailLow - y, .003);
      return mix(c, BLACK, smoothstep(.8, .83, v + .1 * u));
    },
    eye: { at: at.one([.191, .2]), radius: .0105, rings: sharkEye('#6d6450', '#cfc8ba') },
    gills: { from: at.one([.307, 0])[0], to: at.one([.342, 0])[0], count: 5, top: at.one([0, .19])[1], bottom: at.one([0, .221])[1], color: hex('#574d43') },
    mouth: { middle: .058, corner: .098, reach: 1.05, color: hex('#6a6056') }, nostrils: { at: .03, color: hex('#5a5148') },
  });
}

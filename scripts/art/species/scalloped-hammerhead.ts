/**
 * Scalloped hammerhead (Sphyrna lewini): the hammerhead that gathers in schools. A broad hammer arched forward like a bow, its front edge scalloped
 * by a notch at the middle and one at each side of it, its ends swept back with an eye in each. A slim body, a tall, upright dorsal well
 * forward, a very small second one, short pectorals, a long upper tail lobe. Warm grey-bronze above, white below; dusky tips under the
 * pectorals.
 * Traced from a photograph of its side, the hammer from others seen from above.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep } from './kit';
import { lay, mottle } from './draw';
import { drawnShark, hammer, levelled, shade } from './shark-kit';

const BACK = hex('#6d6861'), FLANK = hex('#9b958d'), BELLY = hex('#f6f3ec'), FIN = hex('#79746d'), DUSK = hex('#2a2724');
const at = levelled({ snout: [.045, .238], end: .968, centre: [[.045, .238], [.13, .2375], [.2, .228], [.3, .2065], [.4, .1985], [.5, .1945], [.6, .1925], [.7, .2], [.76, .2]] });

const dark = shade(
  at([.045, .242], [.13, .252], [.2, .252], [.3, .245], [.4, .242], [.5, .234], [.6, .219], [.7, .211], [.76, .21]),
  at([.045, .236], [.13, .239], [.2, .231], [.3, .216], [.4, .211], [.5, .206], [.6, .2], [.7, .199], [.76, .2]),
);

export function buildScallopedHammerhead() {
  return drawnShark({
    rig: SWIM_RIGS['scalloped-hammerhead'] as SharkRig, nose: .43,
    back: at([.045, .238], [.048, .234], [.07, .226], [.1, .2145], [.13, .2025], [.18, .182], [.22, .166], [.26, .1505], [.3, .1385], [.34, .1345], [.4, .136], [.45, .139], [.5, .144], [.55, .15], [.6, .1565], [.65, .1675], [.69, .18], [.71, .1825], [.735, .186]),
    belly: at([.045, .238], [.048, .2415], [.07, .249], [.1, .2595], [.13, .2695], [.18, .28], [.23, .2825], [.27, .279], [.32, .273], [.38, .264], [.45, .254], [.52, .2415], [.58, .231], [.64, .223], [.69, .2195], [.71, .2185], [.735, .2175]),
    thick: [[0, 0], [.01, .021], [.04, .033], [.09, .041], [.14, .05], [.2, .062], [.28, .069], [.36, .067], [.46, .057], [.56, .041], [.64, .027], [.7, .017], [.75, .012], [.8, .008]],
    waist: [[0, .5], [.12, .45], [.35, .47], [.8, .5]], above: [[0, 2], [.8, 2]], below: [[0, 2.2], [.12, 2.4], [.4, 2.2], [.8, 2]],
    paint: (x, y, up) => mix(BELLY, mix(mix(FLANK, BACK, smoothstep(.45, .92, up)), BACK, .3 * mottle(x * 22, y * 36, 19)), dark(x, y)),
    dorsal: { front: at([.282, .16], [.305, .131], [.318, .103], [.334, .065], [.349, .037], [.365, .019], [.3825, .0105]), trail: at([.4, .155], [.415, .1365], [.401, .122], [.3955, .1], [.3965, .07], [.3975, .04], [.394, .02], [.3825, .0105]) },
    dorsal2: { front: at([.6, .172], [.62, .158], [.632, .1495], [.643, .1465]), trail: at([.645, .182], [.668, .1745], [.649, .163], [.6475, .154], [.6475, .148], [.643, .1465]) },
    anal: { front: at([.585, .217], [.6, .236], [.612, .246], [.626, .2505]), trail: at([.63, .212], [.655, .2215], [.625, .232], [.6225, .241], [.626, .2505]) },
    tail: {
      front: at([.764, .316], [.751, .304], [.735, .281], [.72, .257], [.707, .228], [.714, .176], [.745, .16], [.79, .14], [.83, .121], [.87, .104], [.905, .09], [.935, .078], [.95, .0705], [.968, .062]),
      trail: at([.764, .316], [.769, .296], [.766, .275], [.7625, .255], [.764, .237], [.775, .221], [.793, .203], [.818, .181], [.848, .16], [.883, .137], [.913, .1155], [.932, .107], [.949, .087], [.968, .062]),
      thickness: .017,
    },
    pectoral: { root: at.one([.252, .267]), front: [[-.012, -.022], [.014, .034], [.04, .074], [.068, .106], [.094, .127], [.11, .133]], trail: [[.082, -.022], [.096, .006], [.084, .028], [.086, .066], [.098, .106], [.11, .133]], droop: .45 },
    pelvic: { root: at.one([.465, .243]), front: [[0, -.012], [.024, .017], [.048, .032]], trail: [[.044, -.012], [.068, .002], [.054, .016], [.048, .032]], droop: .75 },
    fin: (part, u, v, _x, _y, under) => {
      if (part === 'pectoral') return under ? lay(BELLY, DUSK, v - .85 + .1 * u, .06, .85) : lay(mix(FIN, FLANK, .35 * u), DUSK, v - .96, .08, .5);
      if (part === 'tail') return lay(mix(FIN, FLANK, .5 * smoothstep(.1, .6, u)), DUSK, Math.max(.07 - v, u - .95), .1, .6);
      if (part === 'pelvic' || part === 'anal') return mix(under ? BELLY : FIN, BELLY, .45 * u);
      return lay(mix(FIN, FLANK, .2 + .35 * u), DUSK, Math.max(v - 1, u - .97), .08, .5);
    },
    gills: { lines: [at([.205, .232], [.2045, .249], [.2055, .264]), at([.2175, .231], [.217, .249], [.2175, .267]), at([.23, .23], [.229, .249], [.229, .268]), at([.242, .23], [.24, .248], [.239, .267]), at([.252, .233], [.249, .248], [.2465, .263])], width: .0018, color: hex('#534c44') },
    mouth: { line: at([.108, .262], [.119, .2575], [.132, .258], [.142, .262]), width: .0024, color: hex('#5a463f') },
    extra: (fish) => hammer(fish, {
      front: [[0, .011], [.006, .008], [.017, .001], [.034, .002], [.047, .0095], [.056, .0085], [.074, .0115], [.088, .0205], [.098, .021], [.116, .0315], [.127, .046]],
      rear: [[0, .11], [.014, .104], [.025, .092], [.036, .081], [.049, .076], [.058, .0755], [.075, .077], [.088, .08], [.1, .084], [.119, .0865], [.127, .072]],
      thickness: .031, y: -.002, droop: .012, eye: { radius: .0085, rim: hex('#d9d2c4'), iris: hex('#1b1a19') },
      paint: (u, out, under) => (under ? mix(BELLY, FLANK, .12 * out) : mix(lay(BACK, BELLY, .05 - u, .02, .5), FLANK, .3 * out + .25 * smoothstep(.6, 1, u))),
    }),
  });
}

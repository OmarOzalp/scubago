/**
 * Bull shark (Carcharhinus leucas): the heavy shark of river mouths and shallow coasts. Very short, blunt, wide snout; a tiny eye set far
 * forward; a thick, high-shouldered barrel of a body; a big, wide-based triangular first dorsal and a second a third of its height; broad,
 * angular pectorals. Plain warm grey above, white below, a pale wedge along the rear flank; the fins only dusky at their edges.
 * Traced from a photograph of its side.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep } from './kit';
import { area, lay, mottle, traced } from './draw';
import { drawnShark, eyeRings, shade } from './shark-kit';

const BACK = hex('#75746f'), FLANK = hex('#a1998e'), BELLY = hex('#f4f0e6'), FIN = hex('#87847d'), DUSK = hex('#2c2926');
const at = traced({ snout: [.121, .436], end: .966, level: [.6, .44] });

const dark = shade(
  at([.121, .447], [.15, .451], [.19, .454], [.25, .457], [.3, .461], [.34, .468], [.4, .468], [.5, .467], [.55, .463], [.6, .455], [.68, .453], [.79, .458]),
  at([.121, .434], [.15, .438], [.19, .438], [.25, .44], [.3, .444], [.34, .455], [.4, .457], [.5, .457], [.55, .452], [.6, .445], [.68, .444], [.79, .446]),
);
// Behind the pale wedge's front, the grey comes down again over the pelvic fins.
const pocket = area(at([.49, .464], [.54, .458], [.58, .461], [.61, .472], [.6, .486], [.56, .49], [.52, .48]));

export function buildBullShark() {
  return drawnShark({
    rig: SWIM_RIGS['bull-shark'] as SharkRig, nose: .4,
    back: at([.121, .436], [.124, .43], [.13, .425], [.14, .42], [.16, .41], [.18, .401], [.2, .391], [.23, .379], [.26, .369], [.3, .358], [.34, .35], [.375, .344], [.42, .346], [.46, .354], [.51, .366], [.55, .376], [.6, .39], [.65, .402], [.68, .409], [.72, .42], [.755, .43], [.785, .436], [.805, .44]),
    belly: at([.121, .436], [.124, .4415], [.13, .4455], [.14, .449], [.155, .455], [.17, .459], [.176, .468], [.185, .474], [.2, .48], [.23, .488], [.27, .4935], [.3, .4965], [.35, .5], [.4, .501], [.45, .501], [.5, .5], [.55, .498], [.6, .495], [.64, .492], [.68, .489], [.72, .483], [.76, .479], [.785, .477], [.805, .473]),
    thick: [[0, 0], [.004, .021], [.015, .037], [.035, .051], [.07, .066], [.12, .08], [.19, .091], [.28, .094], [.38, .086], [.48, .067], [.58, .046], [.68, .027], [.74, .018], [.78, .013], [.82, .009]],
    waist: [[0, .5], [.12, .42], [.35, .46], [.82, .5]], above: [[0, 2.1], [.8, 2]], below: [[0, 2.2], [.12, 2.7], [.4, 2.3], [.82, 2]],
    paint: (x, y, up) => {
      const grey = mix(mix(FLANK, BACK, smoothstep(.45, .95, up)), BACK, .35 * mottle(x * 22, y * 44, 2));
      return lay(mix(BELLY, grey, dark(x, y)), FLANK, pocket(x, y), .012, .75);
    },
    dorsal: { front: at([.355, .362], [.375, .343], [.4, .322], [.425, .298], [.45, .276], [.47, .2635], [.484, .2595]), trail: at([.5, .378], [.512, .368], [.494, .35], [.484, .333], [.481, .31], [.484, .285], [.487, .267], [.484, .2595]), thickness: .022 },
    dorsal2: { front: at([.665, .42], [.685, .4], [.705, .387], [.724, .3815]), trail: at([.74, .44], [.757, .43], [.738, .416], [.728, .401], [.728, .387], [.724, .3815]) },
    anal: { front: at([.67, .482], [.69, .503], [.71, .52], [.73, .528], [.742, .5295]), trail: at([.735, .476], [.756, .484], [.735, .496], [.734, .505], [.738, .518], [.742, .5295]) },
    tail: {
      front: at([.901, .574], [.88, .557], [.85, .531], [.82, .506], [.795, .485], [.779, .465], [.788, .435], [.815, .42], [.85, .397], [.89, .374], [.925, .347], [.946, .323], [.966, .29]),
      trail: at([.901, .574], [.893, .553], [.88, .53], [.873, .508], [.868, .489], [.87, .476], [.879, .465], [.894, .447], [.912, .424], [.932, .397], [.95, .364], [.962, .336], [.966, .29]),
    },
    pectoral: { root: at.one([.285, .468]), front: [[-.012, -.022], [.018, .04], [.05, .09], [.085, .138], [.115, .168], [.133, .18]], trail: [[.12, -.022], [.137, .01], [.12, .034], [.114, .078], [.12, .135], [.133, .18]], droop: .48, thickness: .019 },
    pelvic: { root: at.one([.545, .487]), front: [[0, -.012], [.034, .022], [.066, .046]], trail: [[.06, -.012], [.092, .004], [.075, .021], [.066, .046]], droop: .75 },
    fin: (part, u, v, _x, _y, under) => {
      const grey = mix(FIN, FLANK, .25 + .45 * u);
      if (part === 'pectoral' || part === 'pelvic') return lay(under ? mix(BELLY, FLANK, .15) : grey, DUSK, Math.max(v - .93, u - 1 + .1 * v), .09, .75);
      if (part === 'anal') return lay(mix(BELLY, FLANK, .35), DUSK, Math.max(v - .6, u - .75), .25, .8);
      if (part === 'tail') return lay(mix(FIN, FLANK, .7 * smoothstep(0, .6, u) * (1 - smoothstep(.75, 1, u))), DUSK, Math.max(u - .93, .06 - u), .09, .7);
      return part === 'dorsal2' ? lay(grey, DUSK, Math.max(v - .35, u - .7), .3, .8) : lay(grey, DUSK, Math.max(v - .97, u - .93 + .1 * v), .1, .75);
    },
    eye: { at: at.one([.153, .4345]), radius: .0074, rings: eyeRings('#4f4a42', '#5d5038', .62), dome: .42 },
    gills: { lines: [at([.258, .418], [.2565, .436], [.258, .451]), at([.271, .417], [.27, .436], [.27, .455]), at([.283, .417], [.28, .438], [.278, .456]), at([.294, .417], [.291, .437], [.287, .454]), at([.305, .424], [.299, .437], [.294, .448])], width: .0019, color: hex('#4f4a44') },
    mouth: { line: at([.171, .4615], [.18, .4605], [.193, .4625], [.206, .467], [.214, .4725]), width: .002, color: hex('#5b5148') },
    nostrils: { lines: [at([.1355, .443], [.1405, .4475])], width: .0024, color: hex('#4a443d') },
  });
}

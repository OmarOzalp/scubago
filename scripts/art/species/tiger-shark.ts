/**
 * Tiger shark (Galeocerdo cuvier): a very blunt, square-ended snout, a big dark eye, a wide mouth with a long furrow at its corner; a body heavy
 * in front, tapering fast to a slim tail; a low, wide first dorsal; a long, thin-tipped upper tail lobe. Blue-green to slate grey above and
 * pale yellowish white below, the back and flanks barred with dark stripes: spots along the back run together into bars down the side,
 * strongest behind the gills and fading as it grows old.
 * Traced from a photograph of its side.
 */
import type { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep } from './kit';
import { lay, lumps, mottle, traced } from './draw';
import { drawnShark, eyeRings, girth, shade } from './shark-kit';

const BACK = hex('#5f6a6a'), FLANK = hex('#89918c'), BELLY = hex('#f4f0e3'), BAR = hex('#2f3738'), FIN = hex('#69726f'), DUSK = hex('#2f3535');
const at = traced({ snout: [.0145, .221], end: .978, level: [.45, .212] });

const dark = shade(
  at([.0145, .236], [.05, .24], [.1, .246], [.2, .25], [.3, .256], [.45, .256], [.55, .25], [.65, .247], [.78, .245]),
  at([.0145, .222], [.05, .227], [.1, .231], [.2, .231], [.3, .232], [.45, .23], [.55, .228], [.65, .23], [.78, .234]),
);
const back = at([.0145, .221], [.0155, .2145], [.018, .2105], [.025, .206], [.04, .2005], [.06, .193], [.09, .181], [.12, .168], [.16, .153], [.2, .1415], [.25, .13], [.3, .121], [.33, .117], [.37, .118], [.42, .125], [.475, .135], [.52, .143], [.57, .155], [.62, .172], [.66, .183], [.69, .1905], [.72, .2025], [.75, .2155], [.775, .2205], [.8, .2255]);
const belly = at([.0145, .221], [.0155, .2265], [.018, .23], [.025, .234], [.035, .2385], [.049, .243], [.056, .2515], [.07, .262], [.1, .277], [.14, .289], [.2, .3], [.25, .3075], [.3, .312], [.35, .314], [.4, .314], [.45, .311], [.5, .305], [.55, .296], [.6, .283], [.65, .268], [.69, .259], [.73, .253], [.76, .25], [.78, .249], [.8, .247]);
const thick = [[0, 0], [.002, .022], [.008, .039], [.02, .053], [.05, .068], [.1, .082], [.18, .092], [.27, .094], [.36, .087], [.46, .071], [.56, .05], [.66, .029], [.72, .019], [.77, .013], [.82, .009]] as const;
const waist = [[0, .5], [.12, .42], [.35, .44], [.8, .5]] as const;
const round = girth({ back, belly, thick, waist });

/** The bars: how much of their dark there is at a place on the skin. */
const bars = (x: number, p: Vector3) => {
  const { share, around } = round(x, p), turns = (x - .12 * around + .006 * lumps(x * 9, around * 20, 3) + .0055 * lumps(x * 30, around * 26, 8)) / .0245, i = Math.floor(turns + .5);
  const bar = Math.cos(2 * Math.PI * turns) + .35 * lumps(x * 60, around * 40, 5);
  // Up the back they break into spots.
  const broken = (1 - smoothstep(.45, .85, share)) * (.6 + .9 * Math.cos(2 * Math.PI * (around / .036 + .5 * i)));
  return smoothstep(-.1, .65, bar - broken + .3 * lumps(x * 34, around * 34, 11)) * (1 - smoothstep(1, 1.35, share)) * smoothstep(.2, .34, x) * (1 - .4 * smoothstep(.62, .78, x));
};

export function buildTigerShark() {
  return drawnShark({
    rig: SWIM_RIGS['tiger-shark'] as SharkRig, nose: .42, texels: [512, 168],
    back, belly, thick, waist, above: [[0, 2.5], [.1, 2.2], [.8, 2]], below: [[0, 2.6], [.12, 2.7], [.4, 2.2], [.8, 2]],
    paint: (x, y, up, p) => {
      const grey = mix(mix(FLANK, BACK, smoothstep(.45, .92, up)), BACK, .3 * mottle(x * 22, y * 40, 1));
      return lay(mix(BELLY, grey, dark(x, y)), BAR, bars(x, p) - .5, .5, .72);
    },
    dorsal: { front: at([.315, .135], [.335, .1125], [.355, .092], [.378, .07], [.4, .055], [.417, .0485], [.43, .047]), trail: at([.475, .15], [.4885, .137], [.462, .122], [.446, .106], [.439, .086], [.438, .066], [.4365, .0535], [.43, .047]) },
    dorsal2: { front: at([.66, .195], [.683, .186], [.705, .178], [.7215, .1755]), trail: at([.74, .224], [.765, .2195], [.742, .209], [.7305, .196], [.7265, .182], [.7215, .1755]) },
    anal: { front: at([.68, .252], [.7, .268], [.715, .281], [.732, .288], [.748, .29]), trail: at([.735, .247], [.757, .2505], [.741, .261], [.738, .272], [.741, .283], [.748, .29]) },
    tail: {
      front: at([.868, .345], [.845, .335], [.82, .318], [.803, .298], [.791, .275], [.774, .243], [.784, .22], [.805, .203], [.835, .184], [.87, .164], [.905, .143], [.94, .122], [.958, .112], [.978, .103]),
      trail: at([.868, .345], [.858, .323], [.848, .3], [.841, .28], [.838, .262], [.84, .254], [.849, .243], [.868, .226], [.89, .203], [.914, .177], [.936, .152], [.956, .133], [.964, .127], [.978, .103]),
    },
    pectoral: { root: at.one([.252, .272]), front: [[-.012, -.022], [.018, .04], [.052, .092], [.088, .133], [.122, .158], [.14, .166]], trail: [[.105, -.022], [.121, .01], [.107, .034], [.107, .078], [.121, .128], [.14, .166]], droop: .45, thickness: .018 },
    pelvic: { root: at.one([.58, .278]), front: [[0, -.012], [.03, .02], [.06, .04]], trail: [[.055, -.012], [.085, .002], [.067, .018], [.06, .04]], droop: .75 },
    fin: (part, u, v, x, y, under) => {
      if (under) return lay(mix(BELLY, FLANK, .12), DUSK, v - .97, .08, .5);
      if (part === 'anal') return mix(BELLY, FLANK, .55);
      const grey = mix(FIN, FLANK, .45 * smoothstep(.1, .7, u)), wave = Math.cos(2 * Math.PI * (part === 'tail' ? x / .023 + .8 * u : v / .19 + .7 * u)) + .45 * lumps(u * 7 + x * 20, v * 9 + y * 20, 4);
      const spread = part === 'tail' ? .5 : part === 'dorsal' ? .4 * (1 - .6 * v) : part === 'dorsal2' ? .35 : 0;
      return lay(lay(grey, BAR, wave - .55, .4, spread), DUSK, u - .97, .08, .5);
    },
    eye: { at: at.one([.0785, .213]), radius: .0112, rings: eyeRings('#b9b7a4', '#22221c', .8), dome: .42 },
    gills: { lines: [at([.196, .2], [.194, .22], [.199, .242]), at([.211, .197], [.21, .22], [.214, .246]), at([.226, .197], [.2255, .22], [.229, .248]), at([.241, .199], [.24, .22], [.242, .246]), at([.254, .205], [.252, .222], [.252, .241])], width: .002, color: hex('#3f4848') },
    mouth: { line: at([.05, .2425], [.062, .243], [.08, .2435], [.096, .247], [.108, .252], [.118, .255]), width: .003, color: hex('#54504a') },
    nostrils: { lines: [at([.0315, .2265], [.04, .232])], width: .0032, color: hex('#4a4c48') },
  });
}

/**
 * Short-finned pilot whale (Globicephala macrorhynchus): a bulbous, round forehead that hangs over an upturned mouth, with no beak at all; a
 * low, very broad dorsal, hooked back, set well forward; long flippers curved like sickles; a tail stock kept deep by its keels. Black-brown
 * all over but for a faint grey saddle behind the dorsal, a pale streak behind the eye and a grey patch under the chest. Traced from a photograph
 * of one from its side under water.
 */
import { SWIM_RIGS, type CetaceanRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { area, lay, mottle, stroke } from './draw';
import { straightened, tracedWhale } from './mammal-kit';

const BLACK = hex('#1b1b1f'), SHEEN = hex('#33343a'), GREY = hex('#686b73'), CHEST = hex('#7a7c82'), LIP = hex('#5e6067'), LINE = hex('#08080a');

const at = straightened([[.188, .458], [.3, .4655], [.45, .477], [.6, .49], [.75, .514], [.88, .541], [1.03, .566]]);
const saddle = area(at([.6, .4], [.66, .425], [.7, .44], [.74, .458], [.72, .474], [.67, .468], [.62, .462], [.575, .466], [.548, .478], [.545, .45], [.565, .425]));
const streak = area(at([.318, .478], [.345, .462], [.39, .446], [.43, .437], [.42, .45], [.38, .465], [.345, .479], [.323, .487]));
const mouth = stroke(at([.193, .501], [.205, .507], [.225, .5085], [.25, .504], [.272, .498], [.292, .4955], [.302, .497]), .002);

export const buildShortFinnedPilotWhale = () => tracedWhale({
  rig: SWIM_RIGS['short-finned-pilot-whale'] as CetaceanRig, nose: .46,
  back: at([.188, .462], [.189, .447], [.193, .434], [.2, .423], [.211, .414], [.228, .4075], [.25, .4035], [.28, .4], [.32, .397], [.38, .394], [.43, .391], [.48, .39], [.53, .394], [.58, .406], [.64, .428], [.7, .451], [.76, .471], [.81, .486], [.85, .502], [.89, .521], [.92, .536], [.955, .5475]),
  belly: at([.188, .462], [.189, .476], [.192, .489], [.1965, .5], [.2035, .5095], [.215, .5175], [.23, .5235], [.255, .5285], [.3, .533], [.34, .54], [.4, .555], [.46, .5645], [.53, .567], [.6, .565], [.68, .563], [.74, .566], [.8, .57], [.85, .5705], [.89, .568], [.92, .5635], [.955, .559]),
  thick: [[0, .008], [.003, .025], [.01, .041], [.022, .055], [.042, .067], [.07, .077], [.12, .085], [.2, .09], [.3, .091], [.4, .084], [.5, .069], [.6, .051], [.7, .034], [.78, .021], [.85, .013], [.94, .009]],
  waist: [[0, .5], [.05, .5], [.3, .5], [1, .5]], above: [[0, 2], [.1, 2.1], [.35, 2.1], [.6, 1.9], [.8, 1.55], [1, 1.6]], below: [[0, 2], [.1, 2.1], [.35, 2.1], [.6, 1.9], [.8, 1.55], [1, 1.6]],
  rings: 42, texels: [512, 160],
  paint: (x, y, up, p) => {
    let c: RGB = mix(BLACK, SHEEN, .15 + .55 * smoothstep(.35, 1, up) + .12 * mottle(x * 16, y * 26, 3));
    c = lay(c, GREY, saddle(x, y), .014, .62);
    c = lay(c, GREY, streak(x, y), .01, .35);
    // The anchor-shaped grey patch under the throat and chest.
    c = mix(c, CHEST, .7 * smoothstep(.16, .05, up) * smoothstep(.028, .014, Math.abs(p.x)) * smoothstep(.12, .17, x) * smoothstep(.6, .45, x));
    c = lay(c, LIP, mouth(x, y - .0035), .002, .6);
    return lay(c, LINE, mouth(x, y), .0015);
  },
  dorsal: {
    front: at([.435, .41], [.455, .388], [.48, .371], [.51, .3535], [.54, .3375], [.563, .329], [.583, .3295], [.594, .339]),
    trail: at([.605, .435], [.588, .404], [.578, .383], [.5735, .365], [.575, .355], [.581, .346], [.588, .341], [.594, .339]), thickness: .026, stations: 11,
  },
  flipper: { root: at.one([.365, .533]), front: [[-.012, -.02], [0, .012], [.014, .05], [.034, .088], [.066, .124], [.108, .152], [.156, .17]], trail: [[.05, -.02], [.052, .012], [.058, .045], [.071, .076], [.095, .108], [.126, .138], [.156, .17]], droop: .4, sweep: .22, thickness: .017 },
  flukes: { front: [[.86, .004], [.876, .013], [.892, .03], [.914, .057], [.94, .084], [.966, .106], [.982, .115]], trail: [[.944, 0], [.957, .008], [.962, .024], [.96, .05], [.963, .079], [.973, .104], [.982, .115]], thickness: .024 },
  fin: (part, u) => mix(BLACK, SHEEN, part === 'dorsal' ? .35 + .4 * u : .35 + .25 * u),
  eye: { at: at.one([.313, .487]), radius: .0068, rings: [[1, hex('#2c2d32')], [.82, hex('#2b2320')], [.5, hex('#040506')]] },
  extra: (whale) => whale.ribbon([[.11, 0], [.111, .06], [.115, .11]], (t) => .005 * (1 - .8 * t), LINE, .002),
});

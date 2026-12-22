/**
 * Hawksbill turtle (Eretmochelys imbricata): the tortoiseshell turtle. A narrower, shield-shaped shell with thick plates that overlap like shingles and a rear rim cut into
 * saw teeth, amber splashed all over with black and brown; a small, narrow head drawn out into a pointed, hooked beak like a hawk's, its plates black with cream
 * seams; flippers tiled boldly in black. Shaped and coloured from photographs of it on the reef.
 */
import { hex, mix, smoothstep, type RGB } from './kit';
import { lumps, mottle } from './draw';
import { buildTurtle, sunburst, type Plate } from './turtle-kit';

const AMBER = hex('#d9a441'), HONEY = hex('#f1d27a'), RUST = hex('#9c4f22'), BLACK = hex('#1c120c');

const shell = (p: Plate): RGB => {
  const ray = sunburst(p, 15, 11), splash = mottle(p.x * 26, p.z * 26, 6);
  let c = mix(AMBER, HONEY, smoothstep(-.2, .4, mottle(p.x * 14, p.z * 14, 3)));
  c = mix(c, RUST, .75 * smoothstep(.02, .3, mottle(p.x * 18 + 4, p.z * 18, 9)));
  c = mix(c, BLACK, .95 * smoothstep(.06, .2, splash * .75 + (ray - .5) * .75 + .12 * lumps(p.x * 70, p.z * 70, 4)));
  // Each plate lies over the one behind: a dark edge under it, a lit one along it.
  return mix(c, HONEY, .35 * smoothstep(.014, .008, p.seam) * smoothstep(.004, .008, p.seam));
};

export const buildHawksbillTurtle = () => buildTurtle({
  outline: [[0, .012], [.015, .085], [.05, .16], [.12, .22], [.22, .262], [.34, .28], [.46, .276], [.58, .255], [.7, .214], [.81, .158], [.9, .1], [.97, .046], [1, .008]],
  front: .27, back: -.44, height: [[0, .012], [.05, .046], [.15, .086], [.3, .112], [.45, .114], [.6, .102], [.78, .072], [.92, .034], [1, .008]], round: .6, teeth: .16,
  plates: { middle: [[.07, .052], [.16, .108], [.23, .05], [.325, .112], [.4, .05], [.49, .108], [.565, .046], [.65, .092], [.72, .036], [.795, .066], [.88, .026]], seams: [[.325, .3], [.49, .5], [.65, .7]], ring: .85, edge: 12 },
  shell, seam: { color: hex('#2b190e'), width: .0022 }, belly: hex('#f4e3ac'), bellySeam: hex('#d8b264'),
  head: {
    top: [[.16, .03], [.23, .04], [.29, .046], [.35, .049], [.4, .045], [.44, .035], [.472, .02], [.495, .002]],
    bottom: [[.16, -.032], [.23, -.038], [.29, -.04], [.35, -.039], [.4, -.037], [.44, -.033], [.472, -.026], [.495, -.014]],
    wide: [[.16, .036], [.23, .042], [.29, .047], [.35, .049], [.4, .042], [.44, .03], [.472, .018], [.495, .002]],
    eye: [.403, .018], eyeSize: .0165, mouth: [[.494, -.008], [.468, -.013], [.435, -.017], [.4, -.015], [.382, -.009]], hook: .022,
  },
  skin: { scale: hex('#1f1712'), scale2: hex('#5b2f17'), seam: hex('#f2ddac'), below: hex('#f1e0b2'), beak: hex('#d9b368'), beakStreak: hex('#2a1a10'), iris: hex('#1d1612'), neck: hex('#a38a63') },
  scales: { head: .025, flipper: .038 },
  frontFlipper: {
    le: [[.145, -.008, .2], [.27, -.014, .235], [.41, -.022, .19], [.53, -.03, .07], [.63, -.036, -.09]], te: [[.19, -.022, .065], [.3, -.026, .105], [.41, -.03, .07], [.52, -.034, -.02], [.63, -.036, -.09]], shoulder: [.2, -.02, .12], elbow: [.44, -.03, .06], thickness: .038,
  },
  rearFlipper: { le: [[.11, -.018, -.29], [.2, -.022, -.33], [.25, -.026, -.41], [.24, -.028, -.475]], te: [[.09, -.022, -.38], [.14, -.025, -.425], [.19, -.027, -.465], [.24, -.028, -.475]], root: [.13, -.02, -.34] },
  claws: [.45, .6],
});

/**
 * Epaulette shark (Hemiscyllium ocellatum): a small, slender shark that walks over the reef flat on its fins. Sandy tan, freckled all over with dark
 * brown spots, and over each pectoral one great black eyespot in a white ring, the badge it is named for. A blunt, plain snout with a small
 * mouth and two short barbels; round, muscular paddles of pectorals and pelvics, edged white, held down like legs; two dorsals alike, far back,
 * each with dark blots up its front; and a long, low tail in line with the body.
 * Measured from photographs of its side, walking, and from above.
 */
import type { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { any, disc, lay, mottle, scattered } from './draw';
import { barbel, drawnShark, girth } from './shark-kit';

const BACK = hex('#bd9560'), FLANK = hex('#dfc594'), BELLY = hex('#f8f0de'), SPOT = hex('#38200f'), DUSK = hex('#8d6636'), WHITE = hex('#fbf7ec'), INK = hex('#0e0a08');

const back = [[0, -.006], [.003, .003], [.01, .0105], [.022, .0185], [.04, .0282], [.06, .0368], [.1, .0425], [.15, .044], [.2, .0435], [.28, .041], [.36, .037], [.43, .0335], [.5, .029], [.6, .0245], [.68, .0215], [.76, .018], [.84, .014], [.9, .011]] as const;
const belly = [[0, -.006], [.003, -.0155], [.01, -.0215], [.025, -.027], [.05, -.0315], [.09, -.036], [.14, -.039], [.21, -.0405], [.29, -.038], [.37, -.032], [.44, -.0265], [.54, -.022], [.64, -.019], [.74, -.016], [.84, -.0125], [.9, -.01]] as const;
const thick = [[0, 0], [.002, .013], [.008, .023], [.02, .031], [.04, .0365], [.07, .04], [.11, .0415], [.17, .0415], [.25, .0385], [.34, .0325], [.43, .0265], [.52, .022], [.64, .018], [.76, .0135], [.86, .009], [.9, .007]] as const;
const waist = [[0, .45], [.1, .42], [.4, .48], [.9, .5]] as const;
const round = girth({ back, belly, thick, waist });

/** Dark spots, `size` apart, a touch longer than wide, some big, some small. */
const spotted = (c: RGB, a: number, b: number, size: number, seed: number, big = 1) => {
  const { near, own } = scattered(a / size, b / size, seed, .62);
  return lay(c, SPOT, ((.2 + .17 * own * own) * big - near) * size, .0014, .95);
};
/** The eyespot over the pectoral: [along, round from the back]. */
const EYE = [.182, .046] as const, spot = disc(EYE[0], EYE[1], .0145, 1.12), ring = disc(EYE[0], EYE[1], .0205, 1.1);
const skin = (x: number, _y: number, up: number, p: Vector3) => {
  const { share, around } = round(x, p);
  let c = mix(mix(FLANK, BACK, smoothstep(1.05, .35, share + .1 * mottle(x * 30, around * 30, 3))), DUSK, .32 * smoothstep(.15, .7, Math.sin(x * 52 - 1) + .3 * mottle(x * 30, around * 30, 4)) * smoothstep(1, .4, share) * smoothstep(.2, .3, x));
  // Freckles on the crown, few on the cheeks; spots all along the body, bigger blots down the middle of the back.
  const head = 1 - smoothstep(.1, .135, x), bare = Math.hypot((x - EYE[0]) / 1.1, around - EYE[1]) < .0245;
  if (!bare) c = head > .5 ? spotted(c, x + .3, around, .0165, 5, .72 * smoothstep(.02, .045, x) * smoothstep(1.3, .8, share)) : spotted(c, x, around, .0215, 7, 1.08 * smoothstep(1.6, 1.35, share));
  c = lay(lay(c, WHITE, ring(x, around), .0022), INK, spot(x, around), .0012);
  return mix(BELLY, c, smoothstep(1.62, 1.28, share + .05 * (1 - smoothstep(.02, .1, x))) * (up < .02 ? .4 : 1));
};
const dorsal = (at: number) => { const p = (x: number, y: number) => [at + x, y] as const; return { front: [p(-.052, .02), p(-.03, .044), p(-.013, .067), p(.002, .083), p(.012, .0885)], trail: [p(.034, .02), p(.04, .03), p(.0335, .047), p(.031, .066), p(.025, .082), p(.012, .0885)], thickness: .013 }; };
const blots = (at: number, x: number, y: number) => any(disc(at - .024, .046, .0105, 1.3), disc(at - .003, .073, .0095, 1.2))(x, y);

export function buildEpauletteShark() {
  return drawnShark({
    rig: SWIM_RIGS['epaulette-shark'] as SharkRig, nose: .42, texels: [512, 168], rings: 38,
    back, belly, thick, waist, above: [[0, 2.2], [.12, 2.1], [.9, 2]], below: [[0, 2.4], [.15, 2.7], [.9, 2.2]], paint: skin,
    dorsal: dorsal(.425), dorsal2: { ...dorsal(.622), front: dorsal(.622).front.map(([x, y]) => [x, y - .008] as const), trail: dorsal(.622).trail.map(([x, y]) => [x, y - .008] as const) },
    anal: { front: [[.765, -.01], [.785, -.022], [.808, -.0295], [.828, -.0315]], trail: [[.838, -.008], [.845, -.016], [.844, -.026], [.838, -.031], [.828, -.0315]], thickness: .007 },
    tail: {
      front: [[.862, -.0285], [.852, -.022], [.845, -.013], [.845, 0], [.852, .0125], [.88, .0165], [.92, .019], [.955, .0185], [.985, .0125], [1, .002]],
      trail: [[.862, -.0285], [.892, -.0305], [.918, -.028], [.938, -.0215], [.949, -.0145], [.955, -.0165], [.966, -.0195], [.98, -.0185], [.993, -.011], [1, .002]],
      thickness: .012, stations: 26, upperPivot: .012, lowerPivot: .012,
    },
    pectoral: { root: [.142, -.023], front: [[-.012, -.016], [-.006, .022], [.006, .053], [.026, .08], [.05, .0935]], trail: [[.036, -.016], [.058, .012], [.075, .04], [.081, .066], [.071, .086], [.05, .0935]], droop: .72, sweep: .2, twist: .12, curl: .012, thickness: .015 },
    pelvic: { root: [.315, -.023], front: [[-.004, -.014], [.004, .024], [.019, .05], [.038, .063]], trail: [[.05, -.014], [.066, .008], [.069, .032], [.06, .053], [.038, .063]], droop: .8, sweep: .15, thickness: .012 },
    fin: (part, u, v, x, y, under) => {
      if (part === 'tail') return lay(spotted(mix(FLANK, BACK, .5 * smoothstep(-.02, .015, y)), x, y + .5, .0195, 11, 1.05), WHITE, u - .93, .05, .5);
      if (part === 'anal') return spotted(FLANK, x, y, .02, 12, .8);
      if (part === 'dorsal' || part === 'dorsal2') {
        const at = part === 'dorsal' ? .425 : .622, high = part === 'dorsal' ? 0 : .008, c = spotted(mix(FLANK, BACK, .25), x, y + high, .021, 6, .95 * smoothstep(.15, .4, u));
        return lay(lay(c, WHITE, Math.max(u - .86, v - 1), .08, .85), SPOT, blots(at, x, y + high), .0025, .92);
      }
      const wide = part === 'pectoral' ? .09 : .068, long = part === 'pectoral' ? .1 : .072, c = under ? mix(BELLY, FLANK, .55) : mix(FLANK, BACK, .55);
      return lay(spotted(c, u * wide + (part === 'pelvic' ? 3 : 0), v * long, .0215, 8, under ? .7 : .9), WHITE, Math.max(u - .93, v - .955, .035 - u), .02, .95);
    },
    eye: { at: [.057, .0165], radius: .0086, rings: [[1, hex('#8a6a3c')], [.84, hex('#e6d49c')], [.3, hex('#0a0806')]], pupil: (x, y) => Math.hypot(x * 1.55, y * 2.9), dome: .55 },
    gills: { lines: [.108, .117, .126, .1345, .142].map((x, i) => [[x + .002, .007 - .001 * i], [x - .001, -.004], [x + .002, -.0155]] as const), width: .0012, color: hex('#8a6a40') },
    mouth: { line: [[.02, -.0255], [.027, -.0238], [.036, -.0245], [.042, -.0275]], width: .0022, color: hex('#7d5a34') },
    nostrils: { lines: [[[.0045, -.012], [.0095, -.0165]]], width: .0026, color: hex('#7d5a34') },
    extra: (fish) => {
      barbel(fish, { at: [.0075, -.0175], long: .0155, thick: .0026, lean: 8, color: WHITE });
      // The breathing hole below and behind the eye.
      fish.ribbon([[.069, fish.angle(.069, .0105)], [.0775, fish.angle(.0775, .0095)]], (t) => .0032 * Math.sin(Math.PI * (.12 + .76 * t)), SPOT, .002);
    },
  });
}

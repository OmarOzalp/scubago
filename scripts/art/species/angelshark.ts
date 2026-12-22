/**
 * Angelshark (Squatina squatina): a shark pressed flat as a ray. A wide, blunt, rounded head with the mouth right at its front edge and small
 * barbels over it; tiny eyes on top with a crescent of a breathing hole behind each; great square-cut pectorals and big, triangular pelvics
 * standing out like two pairs of wings; two small dorsals far back on the tail, whose lower lobe is the longer. Sandy grey-brown, closely
 * patterned with a pale net and dusky blotches.
 * Traced from a photograph seen from above.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { clamp, hex, mix, smoothstep } from './kit';
import { lay, lumps, mottle, scattered } from './draw';
import type { Points } from './shark';
import { barbel, drawnShark, eyeRings, fromAbove, girth } from './shark-kit';

const SAND = hex('#a08a69'), DEEP = hex('#7d684b'), NET = hex('#d5c6a6'), DARK = hex('#4c3c29'), BELLY = hex('#f3ede0'), EDGE = hex('#c5b08c');
const over = fromAbove({ snout: .061, end: .94, middle: .298 });

const back = [[0, 0], [.003, .009], [.012, .017], [.035, .026], [.08, .036], [.15, .045], [.25, .05], [.35, .051], [.45, .048], [.55, .042], [.65, .036], [.74, .031], [.82, .025], [.88, .021], [.92, .018]] as const;
const belly = [[0, 0], [.003, -.007], [.012, -.012], [.035, -.017], [.1, -.021], [.3, -.023], [.5, -.022], [.65, -.02], [.78, -.016], [.88, -.012], [.92, -.01]] as const;
const thick: Points = [[0, 0], ...over([.0625, .272], [.066, .26], [.072, .25], [.085, .238], [.103, .2265], [.13, .2125], [.155, .2015], [.19, .196], [.25, .197], [.32, .199], [.4, .199], [.47, .205], [.53, .216], [.58, .229], [.62, .241], [.67, .254], [.72, .2655], [.77, .274], [.82, .281], [.865, .286])];
const waist = [[0, .42], [.1, .3], [.5, .32], [.92, .5]] as const;
const round = girth({ back, belly, thick, waist });

/** Brown cells in a fine pale net, soft dusky blotches over it, with a few pale dots. */
const pattern = (a: number, b: number) => {
  const { near, next, own } = scattered(a / .0165, b / .0165, 13, .95), blotch = smoothstep(0, .42, mottle(a * 14, b * 14, 17, 2));
  const cell = mix(mix(SAND, DEEP, clamp(.45 + .6 * lumps(a * 16, b * 16, 3))), DARK, .6 * blotch);
  const netted = lay(cell, NET, (.16 - (next - near)) * .0165, .0034, .34 - .12 * blotch);
  return lay(netted, NET, (own < .1 ? .2 : -1) - near, .1, .85);
};

export function buildAngelshark() {
  return drawnShark({
    rig: SWIM_RIGS.angelshark as SharkRig, nose: .4, texels: [512, 136], back, belly, thick, waist, above: [[0, 2.2], [.2, 2.1], [.9, 2]], below: [[0, 2.6], [.9, 2.2]],
    paint: (x, _y, _up, p) => { const { share, around } = round(x, p); return lay(pattern(x, around), BELLY, share - 1.3, .1); },
    dorsal: { front: [[.695, .025], [.713, .047], [.732, .067], [.75, .082], [.763, .087]], trail: [[.755, .022], [.778, .038], [.7685, .053], [.7655, .069], [.768, .082], [.763, .087]], thickness: .012 },
    dorsal2: { front: [[.8, .02], [.818, .041], [.837, .059], [.854, .0725], [.866, .077]], trail: [[.858, .016], [.882, .031], [.872, .045], [.8685, .06], [.8705, .0725], [.866, .077]] },
    tail: {
      front: [[.985, -.088], [.962, -.08], [.938, -.06], [.918, -.036], [.902, -.013], [.894, .006], [.905, .023], [.925, .041], [.948, .059], [.975, .073], [1, .08]],
      trail: [[.985, -.088], [.987, -.066], [.977, -.044], [.967, -.024], [.961, -.008], [.96, .005], [.963, .017], [.968, .031], [.976, .046], [.985, .061], [1, .08]],
      upperPivot: .03, lowerPivot: .03, thickness: .013,
    },
    pectoral: {
      front: over([.155, .25], [.158, .208], [.18, .188], [.21, .163], [.25, .131], [.29, .097], [.32, .072], [.335, .063], [.345, .0615]), trail: over([.4, .25], [.408, .2], [.421, .172], [.434, .14], [.431, .119], [.412, .105], [.385, .089], [.36, .07], [.345, .0615]),
      height: (out) => .002 - .1 * Math.max(0, out - .08), thickness: .02, stations: 13,
    },
    pelvic: {
      front: over([.43, .26], [.44, .196], [.455, .182], [.475, .168], [.5, .155], [.515, .1535]), trail: over([.61, .27], [.605, .24], [.59, .217], [.565, .194], [.54, .171], [.527, .158], [.515, .1535]),
      height: (out) => -.001 - .09 * Math.max(0, out - .06), thickness: .014, stations: 9,
    },
    fin: (part, u, v, x, y, under) => {
      if (under) return lay(BELLY, EDGE, v - .9, .1, .5);
      if (part === 'pectoral' || part === 'pelvic') return lay(pattern(x, y + .012), EDGE, Math.max(u - .97, .025 - u, v - .97), .03, .6);
      return lay(part === 'tail' ? pattern(x, y) : pattern(u * .07 + (part === 'dorsal' ? 0 : 1), v * .07), EDGE, Math.max(u - .92, v - .95), .08, .55);
    },
    extra: (fish) => {
      fish.eyeball({ s: .0645, theta: .82, radius: .0062, rings: eyeRings('#d5c6a6', '#5c5a4a', .6), dome: .75, pupil: (x, y) => Math.hypot(x, y * 1.6) });
      fish.ribbon([[.094, .78], [.0995, .88], [.102, 1]], (t) => .0042 * Math.sin(Math.PI * (.15 + .75 * t)), DARK, .003);
      fish.ribbon([[.0015, 1.6], [.01, 1.66], [.024, 1.68], [.042, 1.66]], () => .0028, DARK, .003);
      for (const [s, theta, long] of [[.0035, 1.42, .012], [.0125, 1.44, .009], [.034, 1.46, .007]] as const) {
        const p = fish.raw(s, theta);
        barbel(fish, { at: [s, p.y], long, thick: .0026, lean: -28, out: .5, color: NET, tip: BELLY });
      }
      // The crease where the head's edge lies over the pectoral.
      fish.ribbon([[.09, 1.4], [.115, 1.36], [.135, 1.18]], (t) => .0016 * (1 - .6 * t), DARK, .003);
    },
  });
}

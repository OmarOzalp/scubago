/**
 * Whale shark (Rhincodon typus): the biggest fish there is. A broad, flat head cut off square, its wide mouth at the very front; a tiny eye just
 * behind the mouth's corner; long gill slits over the pectorals. Slate above, crowded with pale dots on the head, then a chequerboard down
 * the flanks: columns of pale spots, bigger lower down, between thin pale bars, along low ridges that run back to the tail. White below.
 * The first dorsal is far back, the pectorals long and spotted, the tail tall.
 * Traced from a photograph of its side.
 */
import type { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { lay, lumps, mottle, scattered, stroke, traced } from './draw';
import { drawLine, drawnShark, eyeRings, girth, shade } from './shark-kit';

const BACK = hex('#3e4d55'), FLANK = hex('#50616a'), BELLY = hex('#eef0ea'), SPOT = hex('#eef1ea'), GILL = hex('#26333a');
const at = traced({ snout: [.07, .176], end: .998, level: [.5, .165] });

const dark = shade(
  at([.07, .186], [.1, .192], [.14, .199], [.18, .211], [.23, .214], [.27, .206], [.32, .207], [.42, .211], [.52, .213], [.58, .2], [.65, .188], [.74, .185], [.83, .187]),
  at([.07, .181], [.1, .185], [.14, .189], [.18, .2], [.23, .204], [.27, .196], [.32, .196], [.42, .199], [.52, .2], [.58, .184], [.65, .176], [.74, .175], [.83, .177]),
);
const ridges = [
  stroke(at([.29, .113], [.4, .12], [.52, .133], [.65, .148], [.8, .162]), .0012), stroke(at([.28, .122], [.4, .134], [.52, .146], [.65, .157], [.8, .167]), .0014),
  stroke(at([.3, .15], [.42, .157], [.54, .163], [.67, .1685], [.8, .1705]), .0014),
];
const shaded = ridges.map((ridge) => (x: number, y: number) => ridge(x, y + .0035));

const back = at([.07, .176], [.071, .17], [.075, .165], [.085, .158], [.1, .152], [.13, .143], [.16, .132], [.2, .121], [.24, .111], [.28, .1055], [.33, .1035], [.4, .104], [.46, .107], [.52, .1155], [.55, .122], [.59, .1305], [.64, .1375], [.68, .143], [.73, .152], [.77, .158], [.8, .1625], [.84, .167]);
const belly = at([.07, .176], [.071, .1795], [.075, .1815], [.085, .184], [.1, .1885], [.13, .203], [.16, .2185], [.2, .233], [.25, .24], [.3, .2385], [.36, .232], [.42, .228], [.5, .2265], [.55, .223], [.59, .216], [.65, .209], [.7, .204], [.74, .1985], [.78, .1915], [.8, .189], [.84, .188]);
const thick = [[0, 0], [.0015, .045], [.005, .064], [.015, .078], [.04, .09], [.08, .1], [.14, .107], [.22, .109], [.32, .102], [.42, .086], [.52, .066], [.62, .045], [.7, .031], [.76, .022], [.83, .013]] as const;
const waist = [[0, .5], [.05, .4], [.15, .5], [.4, .5], [.8, .5]] as const;
const round = girth({ back, belly, thick, waist });

/** The pattern: rows of spots run back along the body at these places round it (0 the middle of the back, 1 its widest), in columns, with thin bars between. */
const ROWS = [[.0, .003], [.2, .003], [.4, .0032], [.59, .0036], [.77, .0041], [.95, .0048], [1.14, .0048]] as const, COLUMN = .0305;
const wobble = (i: number, j: number) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v) - .5; };
function pattern(c: RGB, x: number, p: Vector3) {
  const { share, around, quarter } = round(x, p), flank = smoothstep(.222, .24, x), thin = 1 - .5 * smoothstep(.45, .8, x);
  // The head: small dots, crowded, a little bigger over the gills.
  const dots = scattered(x / .0132, around / .0128, 2, .72);
  c = lay(c, SPOT, (.2 + .05 * dots.own - dots.near) * .013 - .003 * smoothstep(.215, .25, x), .0009, .92 * (1 - flank));
  if (!flank) return c;
  const lean = .1 * around;
  for (const [j, [row, r]] of ROWS.entries()) {
    const shift = .5 * (j % 2), i = Math.round((x + lean) / COLUMN - shift), cx = (i + shift + .14 * wobble(i, j)) * COLUMN - lean;
    c = lay(c, SPOT, r * thin * flank * (.95 + .35 * wobble(i, j + 7)) - Math.hypot(x - cx, (share - row - (j ? .035 * wobble(i + 9, j) : 0)) * quarter), .0009, .96);
  }
  const turn = (x + lean + .007 * lumps(x * 14, around * 24, 6)) / COLUMN * 2 - .5, bar = Math.abs(turn - Math.round(turn)) * COLUMN / 2;
  return lay(c, SPOT, .0009 * flank - bar - .004 * smoothstep(1.1, 1.2, share), .0011, .42 * flank * (1 - .75 * smoothstep(.5, .78, x)));
}

export function buildWhaleShark() {
  return drawnShark({
    rig: SWIM_RIGS['whale-shark'] as SharkRig, nose: .4, texels: [512, 216],
    back, belly, thick, waist, above: [[0, 2.6], [.1, 2.5], [.3, 2.2], [.8, 2]], below: [[0, 2.4], [.12, 2.4], [.4, 2.2], [.8, 2]],
    paint: (x, y, up, p) => {
      let c = mix(mix(FLANK, BACK, smoothstep(.35, .85, up)), BACK, .4 * mottle(x * 18, y * 34, 3));
      for (const ridge of shaded) c = lay(c, GILL, ridge(x, y), .003, .5);
      for (const ridge of ridges) c = lay(c, mix(FLANK, SPOT, .3), ridge(x, y), .0015, .55);
      return mix(BELLY, pattern(c, x, p), dark(x, y));
    },
    dorsal: { front: at([.44, .125], [.47, .1045], [.495, .09], [.518, .0705], [.538, .06], [.553, .056], [.5645, .0555]), trail: at([.57, .14], [.591, .13], [.578, .114], [.574, .1], [.577, .085], [.578, .07], [.5735, .0595], [.5645, .0555]), thickness: .024 },
    dorsal2: { front: at([.665, .152], [.68, .138], [.695, .128], [.711, .1225]), trail: at([.72, .162], [.731, .1535], [.722, .143], [.718, .133], [.7165, .1265], [.711, .1225]) },
    anal: { front: at([.675, .2], [.7, .212], [.717, .22], [.73, .2225]), trail: at([.73, .194], [.75, .1945], [.739, .205], [.7355, .215], [.73, .2225]) },
    tail: {
      front: at([.884, .3], [.867, .29], [.85, .266], [.834, .236], [.822, .211], [.809, .186], [.8, .163], [.828, .146], [.851, .125], [.88, .097], [.91, .0695], [.95, .0355], [.98, .0145], [.998, .0095]),
      trail: at([.884, .3], [.889, .284], [.887, .26], [.883, .231], [.8815, .207], [.883, .193], [.889, .178], [.904, .154], [.924, .124], [.946, .0905], [.965, .059], [.981, .034], [.99, .021], [.998, .0095]),
      thickness: .026,
    },
    pectoral: { root: at.one([.275, .2]), front: [[-.012, -.022], [.022, .04], [.062, .092], [.1, .133], [.137, .162], [.158, .172]], trail: [[.1, -.022], [.118, .01], [.108, .036], [.116, .082], [.139, .13], [.158, .172]], droop: .4, thickness: .02 },
    pelvic: { root: at.one([.545, .218]), front: [[0, -.012], [.025, .016], [.052, .034]], trail: [[.045, -.012], [.07, .002], [.058, .016], [.052, .034]], droop: .8 },
    fin: (part, u, v, x, y, under) => {
      if (under || part === 'anal') return mix(BELLY, FLANK, .12);
      if (part === 'tail') {
        const lower = 1 - smoothstep(.18, .42, v), spots = scattered(x / .022, y / .024, 6, .8);
        return lay(mix(BACK, mix(FLANK, BELLY, .45), lower * smoothstep(.2, .7, u) * .9), SPOT, (.13 - spots.near) * .022 - .003 * (1 - smoothstep(.3, .42, v)) - .002 * smoothstep(.7, .8, v), .0012, .85);
      }
      const across = part === 'dorsal' ? .13 : part === 'pectoral' ? .1 : .06, long = part === 'dorsal' ? .085 : part === 'pectoral' ? .2 : .05, cell = part === 'dorsal' ? .0175 : .0125;
      const spots = scattered(u * across / cell, v * long / cell, part === 'dorsal' ? 5 : 4, .7);
      return lay(mix(BACK, FLANK, .4 * u), SPOT, (.17 + .06 * spots.own - spots.near) * cell - (part === 'dorsal' ? .004 * smoothstep(.55, .75, v) : part === 'dorsal2' ? .004 : 0), .001, .9);
    },
    eye: { at: at.one([.115, .1785]), radius: .0066, rings: eyeRings('#87949a', '#15191b', .75), dome: .5 },
    gills: { lines: [at([.226, .144], [.222, .17], [.224, .196]), at([.243, .139], [.2385, .168], [.24, .197]), at([.259, .137], [.255, .165], [.2555, .195]), at([.274, .136], [.27, .163], [.27, .191]), at([.288, .138], [.284, .162], [.284, .187])], width: .0019, color: GILL },
    extra: (fish) => {
      // The mouth, right across the front, with its thick lower lip.
      const lip = at([.0712, .1792], [.078, .1815], [.088, .1835], [.098, .187]);
      drawLine(fish, lip.map(([x, y]) => [x, y - .0045] as const), .0045, mix(BELLY, FLANK, .25), { lift: .001 });
      drawLine(fish, lip, (t) => .0045 * (1 - .5 * t), hex('#1d272c'));
    },
  });
}

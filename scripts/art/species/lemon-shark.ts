/**
 * Lemon shark (Negaprion brevirostris): the yellow-brown shark of mangroves and sand flats. A flat, blunt, short snout and a small yellowish eye;
 * a long, heavy, even body; and two dorsal fins all but the same size, the second standing well back over the tail stock. Broad, curved
 * pectorals; a long, low upper tail lobe. Olive yellow above, cream below, with no markings at all.
 * Traced from two photographs of its side, one swimming depth, one ashore.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep } from './kit';
import { lay, mottle, traced } from './draw';
import { drawnShark, eyeRings, shade, slit, swung } from './shark-kit';

const BACK = hex('#887c59'), FLANK = hex('#b7a97e'), BELLY = hex('#f5f0e2'), FIN = hex('#918763'), DUSK = hex('#544c3a');
const at = traced({ snout: [.02, .142], end: .96, level: [.55, .152] });

const dark = shade(
  at([.02, .153], [.06, .155], [.1, .158], [.15, .164], [.22, .17], [.3, .182], [.4, .19], [.5, .184], [.6, .174], [.7, .164], [.82, .164]),
  at([.02, .141], [.06, .138], [.1, .137], [.15, .14], [.22, .144], [.3, .154], [.4, .158], [.5, .152], [.6, .145], [.7, .142], [.82, .15]),
);

export function buildLemonShark() {
  const up = (...points: [number, number][]) => at(...swung(points, [.79, .155], -24)), low = (...points: [number, number][]) => at(...swung(points, [.79, .165], 22));
  return drawnShark({
    rig: SWIM_RIGS['lemon-shark'] as SharkRig, nose: .4,
    back: at([.02, .142], [.0225, .1355], [.03, .13], [.05, .1205], [.08, .109], [.11, .0985], [.15, .086], [.2, .0775], [.25, .0745], [.3, .0745], [.35, .0765], [.39, .08], [.44, .0855], [.5, .0925], [.55, .1], [.6, .108], [.645, .1165], [.7, .1285], [.74, .1365], [.775, .1405], [.81, .143]),
    belly: at([.02, .142], [.0225, .1485], [.03, .153], [.045, .1585], [.06, .1615], [.074, .1625], [.081, .167], [.1, .1735], [.14, .181], [.2, .189], [.25, .196], [.3, .203], [.35, .2085], [.4, .2115], [.45, .211], [.5, .2075], [.55, .203], [.6, .198], [.65, .192], [.7, .185], [.74, .1795], [.775, .176], [.81, .174]),
    thick: [[0, 0], [.004, .025], [.015, .041], [.035, .054], [.07, .065], [.12, .074], [.2, .08], [.3, .081], [.4, .075], [.5, .062], [.6, .046], [.68, .031], [.74, .021], [.79, .014], [.84, .009]],
    waist: [[0, .5], [.12, .42], [.35, .47], [.84, .5]], above: [[0, 2.3], [.12, 2.2], [.8, 2]], below: [[0, 2.4], [.12, 2.6], [.4, 2.2], [.84, 2]],
    paint: (x, y, high) => mix(BELLY, mix(mix(FLANK, BACK, smoothstep(.45, .92, high)), BACK, .35 * mottle(x * 20, y * 34, 15)), dark(x, y)),
    dorsal: { front: at([.37, .094], [.395, .075], [.42, .054], [.444, .0345], [.461, .025], [.475, .0225]), trail: at([.48, .104], [.499, .0915], [.481, .079], [.4735, .061], [.4755, .041], [.478, .0285], [.475, .0225]) },
    dorsal2: { front: at([.625, .125], [.65, .108], [.675, .0895], [.699, .0745], [.715, .069]), trail: at([.725, .145], [.745, .1365], [.7265, .1235], [.719, .107], [.7195, .088], [.72, .075], [.715, .069]), thickness: .013 },
    anal: { front: at([.655, .187], [.68, .202], [.7, .2125], [.722, .2165]), trail: at([.72, .176], [.7415, .182], [.727, .1955], [.7225, .206], [.722, .2165]) },
    tail: {
      front: [...low([.876, .209], [.85, .206], [.825, .199], [.8, .187], [.782, .175]), ...up([.784, .14], [.808, .129], [.84, .119], [.87, .1125], [.9, .1115], [.93, .114], [.955, .1175], [.972, .1215])],
      trail: [...low([.876, .209], [.872, .197], [.862, .187], [.853, .18], [.85, .174]), ...up([.857, .17], [.87, .163], [.891, .15], [.911, .1375], [.929, .131], [.948, .137], [.963, .1275], [.972, .1215])],
    },
    pectoral: { root: at.one([.222, .174]), front: [[-.012, -.022], [.018, .04], [.052, .09], [.092, .136], [.13, .166], [.152, .175]], trail: [[.11, -.022], [.126, .01], [.112, .036], [.116, .082], [.136, .136], [.152, .175]], droop: .45, thickness: .018 },
    pelvic: { root: at.one([.525, .197]), front: [[0, -.012], [.034, .022], [.068, .046]], trail: [[.064, -.012], [.096, .003], [.079, .022], [.068, .046]], droop: .75 },
    fin: (part, u, v, _x, _y, under) => {
      if (under || part === 'anal') return lay(mix(BELLY, FLANK, under ? .1 : .4), DUSK, v - .95, .12, .4);
      return lay(mix(FIN, FLANK, .2 + .5 * u), DUSK, part === 'tail' ? u - .96 : Math.max(u - .98, v - 1), .1, .45);
    },
    eye: { at: at.one([.0755, .1235]), radius: .0082, rings: eyeRings('#dccf9c', '#a8934f', .6), pupil: slit(1.7), dome: .36 },
    gills: { lines: [at([.176, .118], [.176, .136], [.179, .155]), at([.189, .116], [.188, .136], [.19, .157]), at([.202, .115], [.201, .136], [.202, .158]), at([.215, .116], [.213, .136], [.212, .157]), at([.227, .119], [.224, .135], [.222, .152])], width: .0018, color: hex('#6a5a33') },
    mouth: { line: at([.073, .1615], [.083, .1575], [.098, .1555], [.112, .157], [.123, .1605]), width: .0022, color: hex('#6b5730') },
    nostrils: { lines: [at([.0415, .15], [.0475, .1555])], width: .0026, color: hex('#5f5030') },
  });
}

/**
 * Galapagos shark (Carcharhinus galapagensis): the big, plain shark of oceanic islands. A broad, rounded snout of middling length; a long, slim,
 * high-shouldered body; a very tall, upright first dorsal, nearly straight in front; long, dark pectorals; a long, straight upper tail lobe.
 * No marks: brownish grey above, dull white below with a pale wedge running forward along the flank, every fin plain and dusky toward its tip.
 * Traced from a photograph of its side.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep } from './kit';
import { lay, mottle, traced } from './draw';
import { drawnShark, eyeRings, shade, slit } from './shark-kit';

const BACK = hex('#605b57'), FLANK = hex('#837b75'), BELLY = hex('#efebe3'), FIN = hex('#6a645f'), DUSK = hex('#2a2523');
const at = traced({ snout: [.03, .226], end: .983, level: [.55, .208] });

const dark = shade(
  at([.03, .236], [.06, .239], [.1, .246], [.15, .249], [.23, .246], [.28, .243], [.32, .251], [.4, .247], [.5, .232], [.6, .218], [.7, .214], [.78, .216]),
  at([.03, .224], [.06, .222], [.1, .22], [.15, .218], [.23, .214], [.28, .212], [.32, .226], [.4, .219], [.5, .207], [.6, .201], [.7, .203], [.78, .206]),
);

export function buildGalapagosShark() {
  return drawnShark({
    rig: SWIM_RIGS['galapagos-shark'] as SharkRig, nose: .4,
    back: at([.03, .226], [.034, .22], [.05, .211], [.07, .202], [.1, .189], [.13, .178], [.17, .164], [.21, .154], [.25, .1465], [.3, .139], [.34, .134], [.4, .135], [.44, .139], [.47, .143], [.53, .15], [.59, .16], [.64, .17], [.67, .177], [.71, .186], [.75, .193], [.79, .199]),
    belly: at([.03, .226], [.034, .231], [.05, .2375], [.075, .244], [.092, .248], [.099, .253], [.12, .259], [.15, .264], [.2, .268], [.25, .27], [.3, .268], [.35, .265], [.4, .262], [.45, .259], [.5, .254], [.55, .249], [.6, .243], [.65, .238], [.7, .232], [.74, .228], [.765, .227], [.79, .224]),
    thick: [[0, 0], [.004, .018], [.015, .031], [.035, .044], [.07, .057], [.12, .067], [.2, .075], [.28, .077], [.36, .072], [.46, .059], [.56, .043], [.65, .028], [.72, .018], [.77, .012], [.8, .009]],
    waist: [[0, .5], [.12, .42], [.35, .46], [.8, .5]], above: [[0, 2.1], [.8, 2]], below: [[0, 2.2], [.12, 2.5], [.4, 2.2], [.8, 2]],
    paint: (x, y, up) => mix(BELLY, mix(mix(FLANK, BACK, smoothstep(.45, .9, up)), BACK, .35 * mottle(x * 26, y * 44, 4)), dark(x, y)),
    dorsal: { front: at([.332, .15], [.35, .131], [.365, .112], [.38, .09], [.4, .062], [.415, .046], [.43, .035], [.442, .0315]), trail: at([.455, .152], [.467, .1415], [.45, .127], [.444, .112], [.445, .085], [.448, .055], [.448, .038], [.442, .0315]) },
    dorsal2: { front: at([.64, .18], [.66, .167], [.675, .155], [.688, .1505]), trail: at([.69, .192], [.71, .1855], [.697, .172], [.693, .16], [.692, .152], [.688, .1505]) },
    anal: { front: at([.638, .23], [.66, .245], [.68, .26], [.7, .2645]), trail: at([.69, .224], [.71, .2305], [.695, .24], [.694, .252], [.7, .2645]) },
    tail: {
      front: at([.84, .312], [.82, .302], [.8, .282], [.78, .258], [.765, .239], [.75, .222], [.757, .192], [.79, .176], [.83, .155], [.87, .129], [.915, .099], [.93, .088], [.95, .074], [.983, .06]),
      trail: at([.84, .312], [.836, .294], [.83, .275], [.825, .257], [.822, .245], [.823, .235], [.832, .219], [.853, .2], [.88, .17], [.91, .141], [.94, .111], [.957, .114], [.968, .089], [.983, .06]),
    },
    pectoral: { root: at.one([.268, .252]), front: [[-.01, -.02], [.02, .035], [.058, .088], [.096, .132], [.134, .163], [.156, .175]], trail: [[.095, -.02], [.11, .01], [.099, .032], [.106, .08], [.13, .132], [.156, .175]], droop: .44 },
    pelvic: { root: at.one([.535, .248]), front: [[0, -.012], [.034, .022], [.066, .042]], trail: [[.062, -.012], [.095, .003], [.076, .02], [.066, .042]], droop: .75 },
    fin: (part, u, v, _x, _y, under) => {
      if (part === 'tail') return lay(mix(FIN, FLANK, .4 * smoothstep(.1, .5, u)), DUSK, Math.max(u - .9, .1 - v), .22, .85);
      const plain = under ? mix(BELLY, FLANK, .3) : part === 'anal' ? mix(BELLY, FLANK, .6) : mix(FIN, FLANK, .3 * u * (1 - v));
      return lay(plain, DUSK, v + .2 * u - (part === 'dorsal' ? 1.12 : part === 'pectoral' ? 1.02 : .75), .22, .85);
    },
    eye: { at: at.one([.1125, .2315]), radius: .0096, rings: eyeRings('#d9d2c6', '#a89e8a', .66), pupil: slit(1.6), dome: .36 },
    gills: { lines: [at([.235, .218], [.236, .23], [.239, .243]), at([.249, .217], [.248, .231], [.25, .245]), at([.262, .217], [.261, .231], [.259, .245]), at([.273, .217], [.271, .231], [.267, .243]), at([.283, .221], [.28, .229], [.275, .237])], width: .0018, color: hex('#46403b') },
    mouth: { line: at([.091, .249], [.105, .2475], [.125, .2475], [.146, .2505]), color: hex('#5f564e') },
    nostrils: { lines: [at([.073, .238], [.078, .2425])], width: .0022, color: hex('#4c453f') },
  });
}

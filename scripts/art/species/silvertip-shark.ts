/**
 * Silvertip shark (Carcharhinus albimarginatus): a grey reef shark's bigger cousin of deep drop-offs. A long, moderately pointed snout and a
 * large round eye; a robust, fast body; long, narrow, pointed pectorals. What gives it away is silver: a white cap to the first dorsal, the
 * pectorals and both lobes of the tail, and a crisp white line down every trailing edge. Bronze grey above, white below.
 * Traced from a photograph of its side.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep } from './kit';
import { lay, mottle, stroke, traced } from './draw';
import { drawnShark, eyeRings, shade } from './shark-kit';

const BACK = hex('#67696b'), FLANK = hex('#98938b'), BELLY = hex('#f7f4ee'), FIN = hex('#77787a'), WARM = hex('#b9aa9b'), SILVER = hex('#fdfdfb');
const at = traced({ snout: [.005, .448], end: .912, level: [.5, .408], tilt: 3 });

const dark = shade(
  at([.005, .456], [.05, .457], [.1, .446], [.15, .436], [.2, .432], [.28, .43], [.34, .437], [.42, .432], [.5, .421], [.6, .405], [.7, .392], [.78, .391]),
  at([.005, .441], [.05, .441], [.1, .429], [.15, .418], [.2, .412], [.28, .404], [.34, .402], [.42, .393], [.5, .388], [.6, .381], [.7, .379], [.78, .381]),
);
const sheen = stroke(at([.33, .407], [.45, .4], [.58, .39], [.7, .385]), (t) => .016 * Math.sin(Math.PI * t) - .008);

export function buildSilvertipShark() {
  return drawnShark({
    rig: SWIM_RIGS['silvertip-shark'] as SharkRig, nose: .4,
    back: at([.005, .448], [.01, .4405], [.02, .434], [.04, .425], [.07, .413], [.1, .402], [.14, .386], [.18, .373], [.22, .362], [.26, .352], [.3, .345], [.34, .337], [.375, .332], [.42, .333], [.46, .336], [.5, .34], [.55, .347], [.6, .356], [.65, .363], [.7, .37], [.74, .3755], [.76, .377], [.785, .379]),
    belly: at([.005, .448], [.01, .454], [.02, .457], [.05, .463], [.08, .468], [.11, .472], [.124, .4735], [.13, .4775], [.15, .48], [.2, .481], [.25, .478], [.3, .472], [.35, .467], [.4, .462], [.45, .456], [.5, .449], [.55, .442], [.6, .43], [.65, .42], [.7, .41], [.74, .406], [.76, .404], [.785, .401]),
    thick: [[0, 0], [.004, .013], [.015, .025], [.04, .041], [.08, .056], [.13, .068], [.2, .078], [.28, .082], [.36, .079], [.46, .066], [.56, .048], [.66, .031], [.74, .02], [.79, .013], [.86, .008]],
    waist: [[0, .5], [.12, .4], [.35, .46], [.8, .5]], above: [[0, 2], [.8, 2]], below: [[0, 2.1], [.12, 2.6], [.4, 2.2], [.8, 2]],
    paint: (x, y, up) => {
      const grey = mix(mix(FLANK, BACK, smoothstep(.5, .92, up)), BACK, .25 * mottle(x * 22, y * 40, 9));
      return lay(mix(BELLY, grey, dark(x, y)), mix(BELLY, WARM, .45), sheen(x, y), .008, .5);
    },
    dorsal: { front: at([.352, .35], [.375, .331], [.39, .312], [.405, .291], [.42, .27], [.433, .2545], [.444, .247], [.452, .2455]), trail: at([.48, .35], [.496, .3395], [.477, .328], [.466, .315], [.463, .298], [.463, .274], [.459, .254], [.452, .2455]) },
    dorsal2: { front: at([.65, .376], [.67, .361], [.683, .353], [.693, .35]), trail: at([.69, .382], [.707, .3695], [.696, .361], [.694, .355], [.693, .35]) },
    anal: { front: at([.645, .41], [.665, .422], [.68, .43], [.697, .4335]), trail: at([.695, .403], [.713, .409], [.698, .416], [.694, .424], [.697, .4335]) },
    tail: {
      front: at([.815, .479], [.8, .468], [.782, .451], [.764, .431], [.751, .413], [.745, .392], [.755, .373], [.78, .3565], [.81, .336], [.848, .307], [.878, .283], [.892, .27], [.912, .244]),
      trail: at([.815, .479], [.8145, .461], [.81, .441], [.806, .424], [.804, .412], [.807, .402], [.814, .394], [.83, .377], [.853, .35], [.88, .318], [.899, .294], [.907, .282], [.912, .244]),
    },
    pectoral: { root: at.one([.3, .457]), front: [[-.01, -.02], [.02, .035], [.06, .09], [.1, .138], [.142, .176], [.17, .194]], trail: [[.09, -.02], [.106, .01], [.095, .034], [.104, .082], [.136, .142], [.17, .194]], droop: .44 },
    pelvic: { root: at.one([.565, .434]), front: [[0, -.012], [.03, .02], [.058, .04]], trail: [[.05, -.012], [.078, .002], [.064, .018], [.058, .04]], droop: .75 },
    fin: (part, u, v, _x, _y, under) => {
      const plain = under ? mix(BELLY, FLANK, .3) : mix(FIN, WARM, part === 'dorsal' ? .15 + .5 * smoothstep(.1, .7, u) * (1 - v) : .25 * u);
      if (part === 'tail') return lay(mix(FIN, WARM, .35 * smoothstep(.1, .6, u)), SILVER, Math.max(u - .84, .07 - v, v - .945), .02);
      if (part === 'dorsal') return lay(plain, SILVER, Math.max(u - .93 + .06 * v, v + .22 * u - .94), .02);
      if (part === 'pectoral') return lay(plain, SILVER, Math.max(u - .95, v - .885), .02);
      return lay(part === 'anal' ? mix(BELLY, FLANK, .35) : plain, SILVER, Math.max(u - .88, v - .9), .04);
    },
    eye: { at: at.one([.121, .4495]), radius: .0125, rings: eyeRings('#e6e2d8', '#8f886f', .55), pupil: (x, y) => Math.hypot(x * 1.5, y), dome: .36 },
    gills: { lines: [at([.265, .43], [.265, .446], [.267, .461]), at([.279, .428], [.279, .445], [.281, .46]), at([.292, .427], [.292, .444], [.29, .459]), at([.305, .427], [.303, .442], [.299, .456]), at([.313, .428], [.311, .44], [.307, .45])], width: .0016, color: hex('#5e5a55') },
    mouth: { line: at([.125, .4745], [.14, .4715], [.16, .4715], [.182, .4745]), color: hex('#6b625a') },
    nostrils: { lines: [at([.058, .4575], [.064, .4635])], width: .0022, color: hex('#5f5953') },
  });
}

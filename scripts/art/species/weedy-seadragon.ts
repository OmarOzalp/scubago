/**
 * Weedy seadragon (Phyllopteryx taeniolatus): a long, slender seahorse of southern Australia's kelp. A very long, thin, tubular snout, a small horned head bowed on a narrow
 * neck, a trunk that swells to an arched back, and a long tail; few leaves, small and paddle-shaped, wine red, in pairs on dotted stalks. Rust red above, its
 * flanks golden and stippled all over with yellow points, with upright bars of violet blue down the breast; the snout dark, dotted white.
 * Traced from a photograph of its side.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGBA } from './kit';
import { lay, lumps, rays, scattered, traced } from './draw';
import { fishContext } from './fish';
import { leaf, leaves } from './seadragon-kit';

const RUST = hex('#b8431d'), WINE = hex('#5e1f28'), GOLD = hex('#e8a21e'), YELLOW = hex('#ffe04a'), ORANGE = hex('#ee7a1c'), VIOLET = hex('#6f7be0'), INDIGO = hex('#2b2a63'), WHITE = hex('#fff7ea'), SLATE = hex('#2e2c3c'), ROSE = hex('#b45a5c'), PUPIL = hex('#0a0606');
const rig = SWIM_RIGS['weedy-seadragon'] as SharkRig;
const at = traced({ snout: [.1, .333], end: .935, level: [.6, .3] });

export function buildWeedySeadragon() {
  const place = (x: number, y: number) => at.one([x, y]), [bars] = place(.375, 0), [barsEnd] = place(.53, 0), [neck] = place(.25, 0), [hips] = place(.66, 0);
  const fish = fishContext({
    rig, nose: .45, rings: 50, round: 16, texels: [512, 96],
    back: at([.1, .326], [.12, .318], [.15, .304], [.2, .28], [.236, .262], [.262, .25], [.28, .226], [.298, .211], [.318, .219], [.345, .236], [.385, .254], [.425, .256], [.465, .24], [.515, .222], [.565, .214], [.615, .222], [.655, .25], [.688, .298], [.718, .358], [.75, .428], [.79, .48], [.84, .528], [.88, .56], [.915, .572], [.935, .568]),
    belly: at([.1, .338], [.12, .334], [.15, .32], [.2, .296], [.24, .281], [.28, .279], [.32, .286], [.36, .291], [.4, .306], [.45, .33], [.5, .345], [.55, .351], [.6, .363], [.645, .373], [.68, .392], [.712, .432], [.75, .476], [.79, .512], [.83, .546], [.87, .58], [.905, .588], [.935, .578]),
    thick: [[0, .007], [.03, .009], [.14, .009], [.2, .02], [.24, .026], [.3, .021], [.4, .034], [.52, .042], [.62, .036], [.72, .024], [.85, .013], [.95, .007], [1, .002]],
    above: [[0, 2], [.3, 1.6], [1, 2]], below: [[0, 2], [1, 2]],
    paint: (x, y, up) => {
      const trunk = smoothstep(neck, neck + .06, x) * smoothstep(hips + .1, hips - .02, x);
      let c = mix(ORANGE, RUST, smoothstep(.35, .9, up));
      c = mix(c, mix(GOLD, ORANGE, smoothstep(.55, .85, up)), .9 * trunk);
      c = mix(c, RUST, .9 * trunk * smoothstep(.76, .9, up));
      // The bars down the breast, violet edged with indigo, and a purple glow under the head.
      const beat = (x - bars) / .0245, f = Math.abs(beat - Math.round(beat)), on = smoothstep(bars - .02, bars + .01, x) * smoothstep(barsEnd + .02, barsEnd - .02, x) * smoothstep(.6, .48, up + .18 * (x - bars) / (barsEnd - bars));
      c = mix(c, INDIGO, .9 * on * smoothstep(.36, .3, f));
      c = mix(c, VIOLET, on * smoothstep(.27, .2, f));
      // Stippled with yellow, finest on the flank; white points on the dark snout.
      const { near } = scattered(x / .0098, y / .0098, 3, .3);
      c = lay(c, YELLOW, .3 - near, .1, .95 * trunk * (1 - .8 * on));
      const snout = smoothstep(neck - .03, neck - .075, x), rust = smoothstep(neck - .1, neck + .02, x);
      c = mix(c, mix(SLATE, RUST, .4 * rust), .9 * snout);
      const dots = scattered(x / .0125, y / .0085, 9, .35).near;
      c = lay(c, WHITE, .27 - dots, .1, .95 * snout);
      const head = smoothstep(neck - .06, neck - .02, x) * smoothstep(neck + .08, neck + .03, x);
      c = lay(c, YELLOW, .24 - near, .1, .8 * head);
      // The tail: orange to wine at its tip, a dark line of points along its back.
      c = mix(c, WINE, smoothstep(.86, .97, x) + .35 * smoothstep(.8, .95, up) * smoothstep(hips, hips + .1, x));
      return mix(c, RUST, .22 * smoothstep(0, .5, lumps(x * 18, y * 18, 5)) * (1 - snout));
    },
  });
  fish.body();
  const hang = leaves(fish, (deep, u, v, stalk) => {
    // (the stalks dark, ringed with white)
    if (stalk) return mix(WINE, WHITE, .85 * smoothstep(.55, .8, Math.sin(v * 70)));
    return mix(mix(ROSE, WINE, smoothstep(0, .06, deep)), ROSE, .35 * smoothstep(.1, .2, deep + .05 * lumps(u * 8, v * 8, 2)));
  });
  const one = leaf([[[[0, 0], [.02, .3], [.03, .55]], .06]], [[[-.0, .46], [-.16, .62], [-.2, .8], [-.06, .97], [.12, .98], [.24, .82], [.2, .62], [.08, .47]]], [36, 80]);
  const two = leaf([[[[0, 0], [0, .2], [-.1, .44]], .045], [[[0, .18], [.12, .32], [.18, .44]], .035]], [[[-.12, .38], [-.26, .56], [-.32, .8], [-.2, .97], [-.06, .9], [.0, .66], [-.03, .46]], [[.16, .38], [.14, .56], [.22, .78], [.36, .88], [.44, .74], [.38, .54], [.25, .4]]], [64, 90]);
  const strap = leaf([[[[0, 0], [.03, .4], [0, .95]], .1]], [], [16, 50]);
  hang(one, { at: place(.3, .216), out: .006, long: .105, wide: .06, lean: .42, swing: .28 });
  hang(one, { at: place(.36, .243), out: .006, long: .09, wide: .055, lean: .55, swing: .3 });
  hang(two, { at: place(.592, .22), out: .008, long: .17, wide: .15, lean: .75, swing: .22 });
  hang(one, { at: place(.52, .346), out: .012, long: .15, wide: .06, lean: Math.PI - .85, swing: .3 });
  hang(one, { at: place(.61, .362), out: .01, long: .1, wide: .05, lean: Math.PI - .7, swing: .35 });
  for (const [x, y] of [[.76, .448], [.775, .468], [.822, .512], [.835, .525], [.868, .552]] as const) hang(strap, { at: place(x, y), out: .004, long: .07, wide: .016, lean: 1.3, swing: .3 });
  const clear = (count: number) => (t: number): RGBA => [...mix(GOLD, WHITE, .4), .22 + .45 * rays(t, count)] as RGBA;
  fish.ridge({ from: place(.672, 0)[0], to: place(.74, 0)[0], ripple: true, cols: 10, rows: 2, edge: at([.705, .262], [.725, .275], [.745, .31], [.762, .355], [.772, .4]), paint: clear(14) });
  const pectorals = fish.pair({ root: place(.335, .262), base: [[0, -.018], [0, .018]], edge: [[.03, -.03], [.052, -.016], [.056, .006], [.046, .026], [.024, .032]], out: .8, cols: 8, rows: 2, paint: clear(9), bone: (left) => (left ? 'PectoralL' : 'PectoralR') });
  fish.eye({ at: place(.258, .263), radius: .0125, dome: .7, rings: [[1, WINE], [.84, GOLD], [.5, PUPIL]] });
  fish.spineBones();
  const [s, y] = place(.93, .574), tip = new Vector3(0, y, fish.z(s)), root = place(.7, .32);
  fish.bones.push(
    { name: 'TailUpper', parent: 'Tail', position: tip }, { name: 'TailLower', parent: 'Tail', position: tip.clone() },
    { name: 'Dorsal', parent: rig.dorsalParent, position: new Vector3(0, root[1], fish.z(root[0])) },
    { name: 'PectoralL', parent: 'Root', position: pectorals[0] }, { name: 'PectoralR', parent: 'Root', position: pectorals[1] },
  );
  fish.medianBones();
  return { mesh: fish.mesh, bones: fish.bones };
}

/**
 * Leafy seadragon (Phycodurus eques): a seahorse's cousin from southern Australia, disguised as drifting weed. A long tubular snout held down, a crested, horse-like head on an
 * arched neck, a pot-bellied trunk humped in the middle, a tail hanging behind with no fin to it; and all over it leaves: branching fronds on stalks from the crown,
 * the hump, the belly and the tail, brown-gold with dark hearts and clear edges, with rows of thorns between. Glowing orange, ruled with thin white lines at
 * each bony ring. Tiny, clear fins do its swimming. Traced from a photograph of its side.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGBA } from './kit';
import { lay, lumps, rays, stroke, traced } from './draw';
import { fishContext } from './fish';
import { leaf, leaves, thorn } from './seadragon-kit';

const ORANGE = hex('#ef8a1f'), DEEP = hex('#c85a10'), AMBER = hex('#f8b245'), LINE = hex('#fff0ee'), WINE = hex('#7a2415'), BROWN = hex('#6a4a1f'), OLIVE = hex('#a3822c'), GOLD = hex('#e9c25a'), PUPIL = hex('#0b0705');

const at = traced({ snout: [.125, .378], end: .872, level: [.6, .3] });
const streaks = [
  stroke(at([.27, .235], [.3, .222], [.33, .222], [.355, .235]), .0055), stroke(at([.232, .3], [.25, .272], [.285, .262], [.31, .262]), .006), stroke(at([.19, .345], [.215, .318], [.235, .29]), .004),
];

export function buildLeafySeadragon() {
  const fish = fishContext({
    rig: SWIM_RIGS['leafy-seadragon'] as SharkRig, nose: .45, rings: 54, round: 16, texels: [512, 96],
    back: at([.125, .367], [.15, .36], [.18, .342], [.212, .309], [.24, .268], [.262, .225], [.285, .19], [.312, .173], [.345, .185], [.37, .176], [.395, .158], [.418, .165], [.436, .2], [.448, .25], [.464, .288], [.488, .295], [.515, .275], [.545, .246], [.57, .24], [.6, .258], [.64, .28], [.69, .284], [.73, .294], [.765, .335], [.795, .373], [.825, .39], [.85, .408], [.866, .45], [.872, .48]),
    belly: at([.125, .393], [.142, .398], [.165, .383], [.2, .35], [.228, .322], [.258, .299], [.29, .28], [.325, .272], [.352, .288], [.37, .335], [.388, .368], [.42, .372], [.455, .372], [.485, .395], [.52, .408], [.55, .392], [.58, .354], [.61, .342], [.645, .356], [.675, .36], [.7, .346], [.73, .36], [.762, .4], [.795, .424], [.825, .424], [.848, .44], [.862, .468], [.872, .486]),
    thick: [[0, .008], [.03, .014], [.1, .012], [.18, .024], [.25, .032], [.33, .03], [.42, .036], [.54, .04], [.62, .034], [.72, .026], [.85, .016], [.96, .007], [1, .002]],
    above: [[0, 2], [.3, 1.7], [1, 2]], below: [[0, 2], [1, 2]],
    paint: (x, y, up) => {
      let c = mix(mix(AMBER, ORANGE, smoothstep(.1, .5, up)), DEEP, .55 * smoothstep(.7, 1, up) + .3 * lumps(x * 16, y * 16, 3));
      // The rings of its armour: fine white lines edged with wine, from the neck to the tail, bowed.
      const ring = (x - .3 + .06 * (up - .5) ** 2) / .0255, f = Math.abs(ring - Math.round(ring)) * .0255, on = smoothstep(.318, .335, x) * smoothstep(.8, .74, x) * smoothstep(.04, .16, up) * smoothstep(1, .9, up);
      c = lay(c, WINE, .0042 - f, .002, .5 * on);
      c = lay(c, LINE, .0021 - f, .0014, .95 * on);
      for (const streak of streaks) c = lay(lay(c, WINE, streak(x, y) + .003, .003, .5), LINE, streak(x, y), .002, .9);
      return mix(c, mix(DEEP, WINE, .4), .5 * smoothstep(.03, 0, x));
    },
  });
  fish.body();
  const hang = leaves(fish, (deep, u, v, stalk) => {
    if (stalk) return mix(BROWN, OLIVE, .5);
    let c = mix(GOLD, OLIVE, smoothstep(.0, .05, deep));
    c = mix(c, BROWN, .9 * smoothstep(.045, .13, deep + .03 * lumps(u * 9, v * 9, 4)));
    return mix(c, GOLD, .4 * smoothstep(.02, .0, deep));
  });
  // A great branching frond, a pair of broad hanging leaves, a single paddle, and the fine sprig of the brow and chin.
  const frond = leaf([[[[0, 0], [.02, .2], [-.04, .42], [-.02, .7], [.06, .84]], .03], [[[.0, .3], [.14, .42], [.26, .5]], .022], [[[-.03, .45], [-.18, .52], [-.27, .62]], .022], [[[-.03, .62], [.12, .68], [.24, .74]], .02]],
    [[[.0, .8], [-.07, .86], [-.02, .98], [.08, .99], [.17, .95], [.15, .86], [.09, .8]], [[.18, .43], [.24, .4], [.38, .44], [.43, .52], [.36, .58], [.24, .55]], [[-.2, .5], [-.33, .53], [-.43, .62], [-.41, .72], [-.28, .72], [-.2, .62]], [[.18, .68], [.28, .66], [.4, .7], [.43, .79], [.33, .82], [.21, .78]], [[-.12, .3], [-.02, .26], [.06, .34], [.02, .5], [-.08, .52], [-.14, .42]]], [96, 120]);
  const twin = leaf([[[[0, 0], [.03, .2], [.0, .42]], .035], [[[.02, .28], [.14, .4], [.24, .52]], .028]], [[[.0, .36], [-.12, .5], [-.27, .72], [-.3, .92], [-.17, .98], [-.02, .88], [.04, .68], [.06, .48]], [[.14, .38], [.26, .5], [.4, .68], [.42, .86], [.31, .88], [.2, .72], [.12, .54]]], [72, 90]);
  const paddle = leaf([[[[0, 0], [.02, .25], [0, .5]], .05]], [[[-.06, .4], [-.2, .62], [-.22, .84], [-.06, .98], [.13, .95], [.22, .76], [.14, .56], [.05, .4]]], [40, 80]);
  const sprig = leaf([[[[0, 0], [-.03, .3], [.0, .6], [-.06, .86]], .028], [[[-.02, .3], [.16, .5], [.3, .62]], .02], [[[0, .55], [.14, .72], [.2, .88]], .018], [[[-.02, .38], [-.18, .52], [-.3, .56]], .02]], [[[-.12, .8], [-.02, .8], [.0, .92], [-.08, .99], [-.17, .92]], [[.24, .55], [.36, .55], [.42, .66], [.34, .74], [.24, .68]], [[.13, .82], [.24, .82], [.29, .93], [.2, .99], [.12, .93]], [[-.26, .48], [-.38, .48], [-.43, .6], [-.33, .68], [-.24, .62]]], [72, 80]);
  const place = (x: number, y: number) => at.one([x, y]);
  hang(sprig, { at: place(.275, .205), out: .012, long: .2, wide: .19, lean: -.32, swing: .3 });
  hang(sprig, { at: place(.262, .305), out: .008, long: .13, wide: .12, lean: Math.PI - .15, swing: .35 });
  hang(frond, { at: place(.572, .252), out: .012, long: .32, wide: .28, lean: .72, swing: .28 });
  hang(paddle, { at: place(.5, .3), out: .014, long: .12, wide: .07, lean: -.05, swing: .35 });
  hang(paddle, { at: place(.45, .28), out: .012, long: .1, wide: .055, lean: -.1, swing: .25 });
  hang(twin, { at: place(.375, .345), out: .018, long: .25, wide: .2, lean: Math.PI + .08, swing: .4 });
  hang(paddle, { at: place(.505, .398), out: .015, long: .2, wide: .1, lean: Math.PI - .05, swing: .22 });
  hang(paddle, { at: place(.55, .385), out: .02, long: .16, wide: .11, lean: Math.PI - .3, swing: .45 });
  hang(twin, { at: place(.67, .352), out: .014, long: .24, wide: .15, lean: Math.PI - .12, swing: .3 });
  hang(paddle, { at: place(.7, .29), out: .012, long: .13, wide: .06, lean: .9, swing: .3 });
  hang(paddle, { at: place(.77, .345), out: .008, long: .12, wide: .05, lean: 1, swing: .35 });
  hang(frond, { at: place(.8, .39), out: .006, long: .22, wide: .16, lean: .85, swing: .35 });
  hang(paddle, { at: place(.83, .425), out: .005, long: .11, wide: .05, lean: 1.9, swing: .3 });
  // The crest on its crown, the thorns under the neck and trunk and along the back of the tail.
  for (const [x, dx, dy] of [[.385, .012, .03], [.408, .03, .018], [.33, -.01, .02]] as const) thorn(fish, place(x, 0)[0], fish.back(place(x, 0)[0]) - .006, dx, dy, .011, DEEP);
  for (let i = 0; i < 17; i++) { const s = place(.335 + .021 * i, 0)[0], neck = i < 3; thorn(fish, s, fish.belly(s) + .006, neck ? -.055 : .008, neck ? -.02 + .012 * i : -.05 - .02 * Math.abs(Math.sin(i * 2.1)), .007, mix(DEEP, WINE, .3), .012); }
  for (let i = 0; i < 9; i++) { const s = place(.6 + .024 * i, 0)[0]; thorn(fish, s, fish.back(s) - .004, .022, .028, .006, DEEP, .01); }
  // Its own fins, small and clear: one on the back of the tail's root, two behind the head.
  const clear = (count: number) => (t: number): RGBA => [...mix(GOLD, LINE, .4), .22 + .4 * rays(t, count)] as RGBA;
  fish.ridge({ from: place(.655, 0)[0], to: place(.735, 0)[0], ripple: true, cols: 10, rows: 2, edge: at([.665, .238], [.69, .23], [.72, .236], [.745, .262]), paint: clear(12) });
  const pectorals = fish.pair({ root: place(.372, .26), base: [[0, -.02], [0, .02]], edge: [[.03, -.035], [.055, -.02], [.06, .005], [.05, .03], [.025, .035]], out: .8, cols: 8, rows: 2, paint: clear(9), bone: (left) => (left ? 'PectoralL' : 'PectoralR') });
  fish.eye({ at: place(.285, .243), radius: .0155, dome: .7, rings: [[1, DEEP], [.86, AMBER], [.5, PUPIL]] });
  fish.spineBones();
  const [s, y] = place(.868, .47), tip = new Vector3(0, y, fish.z(s)), root = place(.7, .284);
  fish.bones.push(
    { name: 'TailUpper', parent: 'Tail', position: tip }, { name: 'TailLower', parent: 'Tail', position: tip.clone() },
    { name: 'Dorsal', parent: (SWIM_RIGS['leafy-seadragon'] as SharkRig).dorsalParent, position: new Vector3(0, root[1], fish.z(root[0])) },
    { name: 'PectoralL', parent: 'Root', position: pectorals[0] }, { name: 'PectoralR', parent: 'Root', position: pectorals[1] },
  );
  fish.medianBones();
  return { mesh: fish.mesh, bones: fish.bones };
}

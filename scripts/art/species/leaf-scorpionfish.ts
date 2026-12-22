/**
 * Leaf scorpionfish (Taenianotus triacanthus): a small scorpionfish pressed flat as a leaf that rocks from side to side like one in the swell. The snout is upturned and
 * whiskered, the eye pale; a single tall sail of a dorsal fin springs from right behind the eyes, highest at the front, its edge notched by the
 * spines, and runs down to the tail; the pectorals prop it up. Golden yellow, blotched and barred with brown toward the edges, flecked with white like
 * a leaf grown over. Traced from a photograph of its side.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { lay, lumps, mottle, rays, scattered, stroke, traced } from './draw';
import { fishContext } from './fish';

const GOLD = hex('#f2a512'), AMBER = hex('#dd7d0e'), LEMON = hex('#f3d13a'), OLIVE = hex('#8d7a1c'), BROWN = hex('#5b3310'), FLECK = hex('#f8efdc'), PUPIL = hex('#0d0805'), IRIS = hex('#c98a2b');

const at = traced({ snout: [.155, .405], end: .885, tilt: 4, level: [.72, .5] });
const mouth = stroke(at([.152, .405], [.168, .425], [.19, .445], [.212, .462]), (t) => .0045 * (1 - .5 * t));
const cheek = stroke(at([.345, .36], [.365, .4], [.36, .45], [.335, .49]), .0032);

/** The skin at a place in the side view; `edge` toward the rim of the leaf (0 to 1), where the brown gathers. */
function hide(x: number, y: number, edge: number, seed = 0): RGB {
  let c = mix(GOLD, AMBER, smoothstep(-.1, .45, mottle(x * 8, y * 8, 2 + seed)));
  c = mix(c, LEMON, .8 * smoothstep(.0, .4, mottle(x * 11, y * 11, 12 + seed)));
  c = mix(c, OLIVE, (.25 + .6 * edge) * smoothstep(-.2, .35, mottle(x * 14, y * 14, 5 + seed)));
  c = mix(c, BROWN, (.5 + .45 * edge) * smoothstep(.06, .3, mottle(x * 21, y * 21, 8 + seed) + .25 * edge));
  const { near, own } = scattered(x / .045, y / .045, 3 + seed, .95);
  return lay(c, FLECK, (own > .62 ? .1 + .16 * (own - .6) : 0) + .06 * lumps(x * 80, y * 80, 4) - near, .05, .85);
}

export function buildLeafScorpionfish() {
  const fish = fishContext({
    rig: SWIM_RIGS['leaf-scorpionfish'] as SharkRig, nose: .42, rings: 36, round: 20,
    back: at([.155, .403], [.162, .375], [.185, .355], [.215, .348], [.245, .345], [.275, .335], [.31, .315], [.36, .305], [.42, .315], [.5, .345], [.58, .385], [.66, .43], [.72, .462], [.77, .478]),
    belly: at([.155, .403], [.165, .425], [.19, .458], [.22, .488], [.26, .515], [.31, .532], [.37, .542], [.45, .55], [.53, .553], [.61, .55], [.68, .543], [.73, .537], [.77, .53]),
    thick: [[0, .012], [.02, .026], [.06, .037], [.12, .044], [.2, .045], [.32, .04], [.45, .032], [.6, .024], [.74, .018], [.85, .01]],
    above: [[0, 2], [.3, 1.6], [.85, 1.6]], below: [[0, 2], [.3, 1.8], [.85, 1.7]],
    paint: (x, y, up) => {
      let c = hide(x, y, .45 * Math.max(smoothstep(.7, 1, up), smoothstep(.45, .8, x)));
      // Dark bars fanning from the eye, a line round the gill cover, the upturned mouth.
      c = lay(c, BROWN, cheek(x, y), .003, .5);
      c = lay(c, FLECK, mouth(x, y) + .004, .003, .5);
      return lay(c, BROWN, mouth(x, y), .002);
    },
  });
  const { mesh } = fish;
  fish.body();
  const fin = (count: number, seed: number) => (t: number, v: number, x: number, y: number): RGB => {
    let c = hide(x, y, .45 + .5 * v, seed);
    c = mix(c, LEMON, .55 * rays(t, count) * smoothstep(.1, .4, v));
    return mix(c, FLECK, .75 * smoothstep(.92, .98, v + .05 * lumps(t * 60, 1, seed)));
  };
  // The sail: its front edge straight up from behind the eyes, a notch, then the high spines, each a point in the edge, falling away to the tail.
  const crest = at([.276, .215], [.29, .175], [.312, .185], [.33, .145], [.352, .15], [.379, .108], [.4, .13], [.425, .14], [.448, .132], [.465, .155], [.485, .162], [.512, .182], [.53, .196], [.555, .216], [.578, .232], [.6, .254], [.622, .276], [.65, .306], [.68, .36], [.705, .382], [.745, .378], [.775, .395], [.8, .43], [.808, .472]);
  fish.ridge({ from: at.one([.288, 0])[0], to: at.one([.765, 0])[0], sink: .015, bone: 'Dorsal', cols: 46, rows: 4, bow: .014, edge: crest, paint: fin(17, 1) });
  fish.ridge({ under: true, from: at.one([.56, 0])[0], to: at.one([.735, 0])[0], sink: .015, cols: 14, paint: fin(8, 4), edge: at([.575, .585], [.61, .612], [.65, .622], [.69, .615], [.725, .595], [.75, .57], [.755, .555]) });
  const tail = fish.tail({ at: at.one([.742, 0])[0], half: .037, cols: 18, edge: at([.8, .57], [.84, .585], [.878, .572], [.888, .535], [.885, .5], [.872, .472], [.835, .463], [.8, .468]), paint: fin(11, 6) });
  const pectorals = fish.pair({
    root: at.one([.37, .475]), base: [[-.01, -.045], [.01, .05]], edge: [[-.02, -.17], [.03, -.2], [.085, -.19], [.13, -.15], [.155, -.095], [.155, -.035], [.12, .02], [.07, .055]], out: .5, roll: .1, cols: 20, rows: 4, cup: .06,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'), paint: (t, v, x, y) => fin(10, 9)(t, v, x + .3, y),
  });
  fish.pair({ root: at.one([.34, .53]), base: [[-.02, 0], [.03, 0]], edge: [[-.02, -.09], [.02, -.115], [.06, -.1], [.085, -.05]], out: .2, roll: -.1, cols: 10, rows: 3, paint: (t, v, x, y) => fin(5, 11)(t, v, x + .5, y) });
  // A pale eye crossed by brown bars, a fleshy tag over it, whiskers on the snout and the chin.
  const [ex, ey] = at.one([.268, .378]);
  fish.eye({ at: [ex, ey], radius: .025, rings: [[1, BROWN], [.84, FLECK], [.66, IRIS], [.42, PUPIL]] });
  const tag = (x: number, y: number, dx: number, dy: number, out: number) => {
    for (const side of [1, -1]) {
      const [s, h] = at.one([x, y]), theta = side * fish.angle(s, h), root = fish.surface(s, theta, -.004), weights = fish.skin(s);
      const tip = root.clone().add(new Vector3(side * out, dy, -dx)), across = new Vector3(0, .35, 1).normalize().multiplyScalar(.007);
      mesh.begin();
      const a = mesh.vertex(root.clone().add(across), GOLD, weights), b = mesh.vertex(root.clone().sub(across), GOLD, weights), c = mesh.vertex(root.clone().lerp(tip, .6).add(across), FLECK, weights), d = mesh.vertex(tip, FLECK, weights);
      mesh.tri(a, b, c); mesh.tri(b, d, c);
      mesh.end({ closed: false, outward: () => new Vector3(side, 0, 0) });
    }
  };
  tag(.262, .35, -.012, .05, .02); tag(.19, .36, -.02, .028, .01); tag(.18, .45, -.016, -.03, .008); tag(.215, .485, -.004, -.03, .008);
  return fish.rigBones({ tail, pectorals });
}

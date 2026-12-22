/**
 * Flying gurnard (Dactyloptena orientalis): a bony, box-headed bottom fish that opens a pair of enormous round pectoral fins like wings. A blunt, armoured
 * head with big eyes, one long, dark, blade-like spine standing on the nape, a body tapering to a slim tail. The wings, wider across than the
 * fish is long, are cream with rows of dark brown spots along their rays, a black patch flecked with gold near the root, and an edge
 * ruled with wavy lines of electric blue, the rays' white tips standing out all round it. The body sandy pink, spotted with rust.
 * Traced from photographs of its side and of its wings from above.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { blendSkins, clamp, hex, mix, path, smoothstep, type RGB, type RGBA } from './kit';
import { area, lay, lumps, mottle, rays, scattered, stroke, traced } from './draw';
import { fishContext } from './fish';

const SAND = hex('#e6bf9c'), PINK = hex('#d8937a'), PALE = hex('#fbeddb'), RUST = hex('#b5521f'), BROWN = hex('#4a2415'), SPINE = hex('#4b3626');
const CREAM = hex('#f1ecd6'), MINT = hex('#c9dcc4'), GOLD = hex('#d8b15a'), INK = hex('#1b0f0a'), BLUE = hex('#2a74f2'), NAVY = hex('#1c2f7a'), SKY = hex('#8fc6ff'), WHITE = hex('#ffffff');

const at = traced({ snout: [.105, .395], end: .86, level: [.68, .375] });
const [ex, ey] = at.one([.235, .39]);
const mouth = stroke(at([.1, .398], [.12, .415], [.145, .428]), .0036), gill = stroke(at([.3, .33], [.318, .38], [.312, .43], [.285, .462]), .003);
const cheek = area(at([.11, .4], [.16, .425], [.23, .45], [.3, .455], [.3, .49], [.2, .48], [.12, .44]));

export function buildFlyingGurnard() {
  const fish = fishContext({
    rig: SWIM_RIGS['flying-gurnard'] as SharkRig, nose: .4, rings: 34, round: 22,
    back: at([.105, .392], [.108, .36], [.122, .32], [.145, .29], [.18, .278], [.24, .282], [.3, .29], [.38, .303], [.46, .322], [.55, .343], [.63, .356], [.7, .362]),
    belly: at([.105, .392], [.112, .412], [.135, .432], [.18, .455], [.24, .472], [.3, .474], [.38, .462], [.46, .443], [.55, .418], [.63, .397], [.7, .386]),
    thick: [[0, .02], [.015, .05], [.05, .08], [.12, .1], [.22, .105], [.32, .09], [.45, .062], [.58, .038], [.7, .02], [.8, .011]],
    waist: [[0, .5], [.2, .48], [.8, .5]], above: [[0, 2.4], [.25, 3], [.5, 2.4], [.8, 2]], below: [[0, 2.4], [.25, 2.8], [.8, 2]],
    paint: (x, y, up) => {
      let c = mix(PALE, SAND, smoothstep(.1, .6, up));
      c = mix(c, PINK, .8 * smoothstep(-.1, .4, mottle(x * 14, y * 14, 4)) * smoothstep(.15, .5, up));
      const { near, own } = scattered(x / .062, y / .05, 9, .7);
      c = lay(c, mix(RUST, BROWN, own), .17 + .1 * own - near - .3 * smoothstep(.35, .1, up), .06, .85);
      c = lay(c, BROWN, cheek(x, y), .012, .35 * smoothstep(-.2, .3, mottle(x * 30, y * 30, 6)));
      c = lay(c, BROWN, gill(x, y), .003, .55);
      return lay(c, BROWN, mouth(x, y), .002);
    },
  });
  const { mesh } = fish;
  fish.body();
  // The tall blade on its nape, the short spiny fin and the clear, dotted soft one behind it, the tail.
  fish.blade({ front: at([.29, .33], [.295, .29], [.298, .23], [.315, .16], [.34, .1], [.372, .058]), trail: at([.335, .33], [.33, .29], [.336, .23], [.348, .17], [.366, .11], [.384, .075], [.372, .058]), thickness: .012, stations: 12, chordPoints: 5, bone: 'Dorsal', paint: (u, v) => mix(SPINE, INK, .5 * smoothstep(.55, .9, u) + .25 * lumps(v * 14, u * 3, 2)) });
  const dotted = (count: number, seed: number) => (t: number, v: number): RGB | RGBA => {
    const ray = rays(t, count, .35), { near } = scattered(t * count * .7, v * 6, seed, .3);
    const c = lay(mix(PALE, SAND, .5 * ray), mix(RUST, BROWN, .6), .3 - near, .08, .95);
    return [...c, clamp(.42 + .5 * ray + .6 * smoothstep(.34, .22, near) - .2 * v)] as RGBA;
  };
  fish.ridge({ from: at.one([.36, 0])[0], to: at.one([.5, 0])[0], cols: 12, rows: 3, paint: (t, v) => mix(mix(SAND, BROWN, .35 + .5 * smoothstep(0, .4, lumps(t * 7, v * 5, 3))), PALE, .4 * rays(t, 6)), edge: at([.385, .262], [.41, .24], [.45, .226], [.485, .222], [.51, .232], [.515, .27]) });
  fish.ridge({ from: at.one([.52, 0])[0], to: at.one([.67, 0])[0], cols: 14, rows: 3, paint: dotted(9, 5), edge: at([.56, .235], [.6, .235], [.65, .25], [.69, .275], [.715, .305], [.72, .325]) });
  fish.ridge({ under: true, from: at.one([.52, 0])[0], to: at.one([.65, 0])[0], cols: 12, rows: 3, paint: dotted(7, 8), edge: at([.55, .5], [.59, .502], [.64, .488], [.68, .462], [.7, .435]) });
  const tail = fish.tail({ at: at.one([.692, 0])[0], half: .018, cols: 16, paint: (t, v) => { const band = smoothstep(.3, .55, Math.sin(v * 17 + 1)); return mix(mix(PALE, SAND, rays(t, 9)), RUST, .85 * band); }, edge: at([.83, .452], [.853, .43], [.848, .4], [.835, .375], [.845, .345], [.858, .315], [.84, .29]) });

  // The wings. Each a fan from its root, drawn flat as [back, out] of the root: the front edge first, round to the inner rear corner.
  const [rx, ry] = at.one([.345, .405]), RIM = [[-.075, .13], [-.14, .22], [-.145, .33], [-.08, .43], [.02, .495], [.14, .52], [.26, .5], [.37, .43], [.44, .33], [.455, .22], [.42, .12], [.33, .05]] as const;
  const RAYS = 22, rim = path(RIM.map(([a, b]) => [b, 0, -a] as const));
  let wing: ReturnType<typeof fish.sheet> | undefined;
  const pectorals: Vector3[] = [];
  const patchAt = (t: number, v: number) => { const a = (t - .52) / .3, b = (v - .28) / .24; return 1 - Math.hypot(a, b) + .22 * lumps(t * 14, v * 9, 7); };
  const paint = (t: number, v: number): RGB => {
    const ray = rays(t, RAYS, .3);
    let c = mix(CREAM, MINT, .7 * smoothstep(-.2, .5, mottle(t * 5, v * 4, 2)));
    c = mix(c, PALE, .45 * ray);
    // Rows of spots along the rays, larger outward.
    const row = v * 13, col = t * RAYS * .78 + .5 * (Math.floor(row) & 1), a = col - Math.floor(col) - .5, b = row - Math.floor(row) - .5, size = (.24 + .1 * lumps(Math.floor(col), Math.floor(row), 3)) * smoothstep(.02, .2, v);
    c = lay(c, mix(BROWN, INK, .35), size - Math.hypot(a, b), .09, .92 * smoothstep(.92, .82, v));
    // The black patch by the root, flecked with gold.
    const black = patchAt(t, v);
    c = lay(c, INK, black, .16, .97);
    c = lay(c, mix(GOLD, CREAM, .4), .2 - Math.abs(((v * 26) % 1) - .5) - .16 * (1 - ray), .06, .75 * smoothstep(.05, .2, black) * smoothstep(.12, .3, v) * smoothstep(1, .55, black));
    // Out to the edge: a golden band, then wavy lines of blue on navy, strongest behind.
    const wave = v + .012 * Math.sin(t * 60) + .008 * Math.sin(t * 131), strong = .35 + .65 * smoothstep(.12, .35, t) * smoothstep(1.02, .85, t);
    c = mix(c, GOLD, .75 * smoothstep(.73, .81, wave));
    c = mix(c, NAVY, strong * smoothstep(.82, .87, wave));
    c = lay(c, mix(BLUE, SKY, .25), .2 - Math.abs(((wave * 27) % 1) - .5), .1, (.55 + .45 * strong) * smoothstep(.81, .85, wave));
    return lay(c, WHITE, v - .972, .01, .9);
  };
  for (const side of [1, -1]) {
    const root = fish.surface(rx, side * fish.angle(rx, ry), -.02), bone = side > 0 ? 'PectoralL' : 'PectoralR', own = fish.skin(rx);
    // Level, dished a little and drooping at the rim.
    const lie = (p: Vector3) => { const out = Math.hypot(p.x, p.z); return new Vector3(side * p.x, .05 * Math.sin(Math.PI * clamp(out / .52)) - .11 * (out / .5) ** 2, p.z).add(root); };
    const edge = (t: number) => rim(t), place = (t: number, v: number) => { const e = edge(t), b = new Vector3(.004 + .012 * Math.sin(Math.PI * t), 0, .035 - .2 * t); return lie(b.lerp(e, v)); };
    const scallop = (t: number) => 1 - .045 * (.5 + .5 * Math.cos(t * RAYS * Math.PI * 2)) * 1;
    wing = fish.sheet({
      base: (t) => place(t, 0), edge: (t) => place(t, 1), cols: 44, rows: 8, facing: new Vector3(0, 1, 0), cell: wing, paint,
      bend: (p, t, v) => p.copy(place(t, v * (v > .9 ? scallop(t) : 1))), skin: (_p, v) => blendSkins(own, { [bone]: 1 }, smoothstep(0, .3, v)),
    });
    // The rays' white tips past the edge.
    mesh.begin();
    for (let i = 0; i < RAYS; i++) {
      const t = (i + .5) / RAYS, a = place(t, .95), tip = place(t, 1.075), w = place(t + .004, .95).sub(place(t - .004, .95));
      mesh.tri(mesh.vertex(a.clone().add(w), WHITE, { [bone]: 1 }), mesh.vertex(a.clone().sub(w), WHITE, { [bone]: 1 }), mesh.vertex(tip, WHITE, { [bone]: 1 }));
    }
    mesh.end({ closed: false, outward: () => new Vector3(0, 1, 0) });
    pectorals.push(root);
  }
  // The feelers it walks on: the first rays, free of the wing, bent down in front of it; long pelvics beneath.
  fish.pair({ root: at.one([.345, .45]), base: [[-.02, .01], [.03, .015]], edge: [[-.05, -.1], [-.02, -.125], [.03, -.12], [.07, -.09], [.09, -.05]], out: .55, roll: -.3, cols: 10, rows: 3, paint: (t, v) => lay(mix(PALE, SAND, rays(t, 5)), RUST, .3 - Math.abs(((v * 4) % 1) - .5), .08, .9) });
  const eyeSkin = mix(PINK, BROWN, .35);
  fish.eye({ at: [ex, ey], radius: .054, dome: .4, rings: [[1, eyeSkin], [.88, SAND], [.8, mix(RUST, BROWN, .3)], [.4, hex('#07251f')]] });
  return fish.rigBones({ tail, pectorals, dorsal: new Vector3(0, at.one([.31, .3])[1], fish.z(at.one([.31, .3])[0])) });
}

/**
 * West Indian manatee (Trichechus manatus): the sea cow of warm Atlantic lagoons, springs and mangrove creeks, up to
 * about 3.5 metres. A huge, rotund body arched high over the back, deepest and widest at its middle; a small head
 * set off by folds of skin where there is no neck, ending in a big, blunt, square muzzle, less turned down than a
 * dugong's, whose deep upper lip is split down the middle and bristling with whiskers; two round nostrils on top at
 * the very front; tiny eyes; long, broad, flexible paddle flippers far forward with rounded tips; and a great round,
 * flat paddle of a tail. No dorsal fin. Wrinkled grey-brown skin, a little paler below, often filmed with green
 * algae over the back and crossed by pale scars.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type CetaceanRig } from '../../../src/lib/marine-rigs';
import { blendSkins, fin, hex, mix, noise, smoothstep, type RGB } from './kit';
import { sharkContext, type SharkDesign } from './shark';
import { bendSnout, bristle, circle, paddle, patch, speck } from './dugong';

const BACK = hex('#6e6b66'), FLANK = hex('#86827b'), BELLY = hex('#a29d95'), ALGAE = hex('#566842'), PAD = hex('#8f8880');
const SCAR = hex('#aca79f'), WRINKLE = hex('#64615c'), STUBBLE = hex('#3f3b38'), PAD_EDGE = hex('#6c655f'), WHISKER = hex('#b3aca3');
const FOLD = hex('#5c5853'), LID = hex('#58534e'), NOSTRIL = hex('#1c1a1a'), MOUTH = hex('#433b37'), EYE = hex('#080707');
const PADDLE_UNDER = hex('#8d8881');

const rig = SWIM_RIGS['west-indian-manatee'] as CetaceanRig;

/**
 * The body in side and plan view: axial position, then the top and bottom edges (height above the body axis),
 * the half-width and the section's squareness above and below. A deep, blunt muzzle, a slight waist at the
 * neck folds, the back arching high over the middle, the tail stock flattening into the paddle.
 */
const OUTLINE: readonly (readonly [number, number, number, number, number, number])[] = [
  [0, .03, -.036, .044, 2.4, 2.5],
  [.006, .045, -.062, .053, 2.4, 2.6],
  [.014, .056, -.078, .059, 2.35, 2.6],
  [.025, .064, -.087, .063, 2.3, 2.55],
  [.04, .07, -.089, .065, 2.25, 2.5],
  [.055, .074, -.086, .067, 2.2, 2.4],
  [.07, .078, -.081, .069, 2.15, 2.3],
  [.09, .082, -.079, .071, 2.1, 2.25],
  [.11, .087, -.08, .074, 2.05, 2.2],
  [.13, .095, -.086, .082, 2.05, 2.2],
  [.17, .11, -.1, .098, 2.05, 2.2],
  [.23, .127, -.116, .114, 2.05, 2.2],
  [.3, .139, -.126, .124, 2.05, 2.2],
  [.38, .143, -.13, .127, 2.05, 2.2],
  [.46, .138, -.126, .122, 2.05, 2.15],
  [.54, .124, -.114, .11, 2, 2.1],
  [.61, .105, -.097, .094, 2, 2.05],
  [.67, .084, -.077, .079, 1.95, 2],
  [.72, .062, -.057, .066, 1.9, 1.95],
  [.76, .043, -.04, .058, 1.85, 1.9],
  [.79, .029, -.027, .052, 1.8, 1.85],
  [.82, .018, -.016, .047, 1.8, 1.8],
  [.84, .011, -.01, .042, 1.8, 1.8],
];
const along = (pick: (row: (typeof OUTLINE)[number]) => number): [number, number][] => OUTLINE.map((row) => [row[0], pick(row)]);

/** Skin: grey-brown over the back, paler below, a film of green algae in patches over the back, a paler muzzle. */
function skinColor(s: number, theta: number, p: Vector3): RGB {
  const mottle = (noise(p.z * 30 + p.x * 21 + p.y * 12, 3) + noise(p.x * 33 - p.z * 14 + p.y * 26, 5) + noise(p.y * 29 + p.z * 17 - p.x * 19, 8)) / 3;
  let color = mix(BACK, FLANK, smoothstep(.5, 1.6, theta));
  color = mix(color, BELLY, smoothstep(1.85, 2.8, theta));
  color = mix(color, PAD, .6 * smoothstep(.06, .02, s) * smoothstep(1.4, 2.5, theta));
  // Algae: soft green patches over the back and upper flanks, thinning toward the head.
  const algae = smoothstep(.05, .35, noise(p.z * 11 + p.x * 7, 4) + .25 * noise(p.x * 23 + p.z * 31, 9)) * (1 - smoothstep(.9, 1.6, theta)) * smoothstep(.12, .25, s);
  color = mix(color, ALGAE, .62 * algae);
  return mix(color, mottle > 0 ? FLANK : BACK, .28 * Math.abs(mottle));
}

export const WEST_INDIAN_MANATEE: SharkDesign = {
  rig, nose: .44, bodyEnd: .84, frontDome: .007,
  width: along((r) => r[3]),
  top: along((r) => (r[1] - r[2]) / 2),
  bottom: along((r) => (r[1] - r[2]) / 2),
  center: along((r) => (r[1] + r[2]) / 2),
  squareTop: along((r) => r[4]),
  squareBottom: along((r) => r[5]),
  rings: 46, columnsAbove: 8, columnsBelow: 7,
  boundary: () => 1.6, boundaryGap: .12,
  paint: skinColor,
};

/** The paddle's half-width, the middle of its disc and how far it reaches ahead of and behind that (body lengths). */
const PADDLE = .135, PADDLE_MID = .885, PADDLE_FRONT = .15, PADDLE_BACK = .112;
/** The flipper's length and its chord at the widest (body lengths). */
const FLIPPER = .17, FLIPPER_CHORD = .078;

export function buildWestIndianManatee() {
  const ctx = sharkContext(WEST_INDIAN_MANATEE);
  const { mesh, bones, z } = ctx;
  ctx.body();

  // Long, broad, flexible paddles far forward: an oval blade narrowing a little toward the root, the tip rounded.
  const flippers = paddle(ctx, {
    rootS: .2, theta: 2.0, span: FLIPPER, droop: .75, sweep: .3, thickness: .016, stations: 10,
    half: (v) => FLIPPER_CHORD / 2 * (.72 + .28 * smoothstep(0, .35, v)) * Math.sqrt(Math.max(0, 1 - (Math.max(0, v - .45) / .55) ** 2)),
    mid: (v) => .03 + .024 * v,
    color: (v, _u, face) => (face > 0 ? mix(FLANK, BACK, .3 * v) : mix(BELLY, FLANK, .35 * v)),
  });

  // The great round paddle: a flat disc from the tail stock, one blade from edge to edge; the tail bone carries it.
  const disc = (a: number) => Math.sqrt(Math.max(0, 1 - (a / PADDLE) ** 2));
  const across = (v: number) => PADDLE * (1 - 2 * v);
  const flukeY = ctx.center(.84);
  fin(mesh, {
    stations: 31, rootPoint: true, chordPoints: 7, spacing: (t) => t,
    le: (v) => { const a = Math.abs(across(v)); return new Vector3(across(v), flukeY, z(PADDLE_MID - PADDLE_FRONT * disc(a))); },
    te: (v) => { const a = Math.abs(across(v)); return new Vector3(across(v), flukeY, z(PADDLE_MID + PADDLE_BACK * disc(a))); },
    thickness: (v) => .004 + .03 * Math.max(0, 1 - Math.abs(across(v)) / PADDLE) ** 1.8,
    side: new Vector3(0, 1, 0),
    color: (p, _v, u, face) => mix(face > 0 ? mix(BACK, FLANK, .3 * u) : mix(PADDLE_UNDER, BELLY, .3 * u), SCAR, .18 * Math.max(0, noise(p.x * 60 + p.z * 13, 6) - .55)),
    skin: (p) => blendSkins({ Tail: 1 }, { [p.x >= 0 ? 'FlukeL' : 'FlukeR']: 1 }, smoothstep(.04, .11, Math.abs(p.x))),
  });

  ctx.eyes({ s: .1, theta: 1.45, radius: .0052, color: EYE, sink: .35 });
  for (const side of [1, -1]) {
    ctx.ribbon(circle(ctx, .1, side * 1.45, .0095, -.5, 4.6, 12), (t) => .0014 * Math.sin(Math.PI * (.05 + .9 * t)), LID, .0009);
  }
  // Folds of skin where the head meets the body, and a few soft wrinkles round the body.
  for (const side of [1, -1]) {
    for (const [s0, lean, from, to] of [[.118, -.006, .55, 2.55], [.138, -.008, .7, 2.45], [.158, -.006, .9, 2.25]] as const) {
      const fold = Array.from({ length: 9 }, (_, i) => {
        const t = i / 8;
        return [s0 + .008 * Math.sin(Math.PI * t) + lean * t, side * (from + (to - from) * t)] as const;
      });
      ctx.ribbon(fold, (t) => .0011 * Math.sin(Math.PI * (.05 + .9 * t)), FOLD, .0009);
    }
    for (const [s0, from, to] of [[.3, .5, 1.7], [.56, .55, 1.6]] as const) {
      const wrinkle = Array.from({ length: 7 }, (_, i) => {
        const t = i / 6;
        return [s0 + .006 * Math.sin(Math.PI * t * 2), side * (from + (to - from) * t)] as const;
      });
      ctx.ribbon(wrinkle, (t) => .0007 * Math.sin(Math.PI * (.05 + .9 * t)), WRINKLE, .0008);
    }
  }

  // Two round nostrils, flaps closed, on top of the snout at the very front.
  for (const side of [1, -1]) {
    ctx.spot(.03, side * .24, .0046, NOSTRIL, .4);
  }
  // The deep upper lip: its crease down each side setting it off from the cheek, and the split down its middle.
  for (const side of [1, -1]) {
    const crease = [[.066, 2.2], [.06, 1.9], [.052, 1.6], [.044, 1.3], [.035, 1.0], [.027, .72]] as const;
    ctx.ribbon(crease.map(([s, theta]) => [s, side * theta] as const), (t) => .0012 * Math.sin(Math.PI * (.05 + .9 * t)), FOLD, .0009);
  }
  ctx.ribbon([[.004, Math.PI - .2], [.008, Math.PI - .02], [.014, Math.PI], [.022, Math.PI]], (t) => .0016 * Math.sin(Math.PI * (.08 + .84 * t)), MOUTH, .0012);

  // The bristly pad under the lip, edged darker, with the mouth behind it.
  const rounded = (a: number, p: number) => Math.sign(a) * Math.abs(a) ** p;
  const padOutline = (grow: number) => Array.from({ length: 20 }, (_, i) => {
    const a = Math.PI * 2 * i / 20;
    return [Math.max(.006, .036 + (.026 + grow) * rounded(Math.cos(a), .75)), Math.PI + (.85 + 6 * grow) * rounded(Math.sin(a), .75)] as const;
  });
  patch(ctx, padOutline(.0015), PAD_EDGE, .0009);
  patch(ctx, padOutline(-.0015), PAD, .0014);
  const mouth = Array.from({ length: 13 }, (_, i) => {
    const t = i / 12, a = -1 + 2 * t;
    return [.068 + .014 * a * a, Math.PI + .75 * a] as const;
  });
  ctx.ribbon(mouth, (t) => .002 * (.4 + .6 * Math.sin(Math.PI * t)), MOUTH, .0014);
  // Whiskers all over the front of the lip, and stubble over the face.
  for (let i = 0; i < 16; i++) {
    const a = -1.5 + 3 * i / 15, k = (.3 + .6180339 * i) % 1;
    bristle(ctx, .01 + .008 * Math.cos(a), Math.PI + a, .004 + .003 * k, WHISKER, [-.01, .05 * (k - .5)]);
  }
  for (let i = 0; i < 40; i++) {
    const s = .006 + .07 * ((.3 + .7548776662 * i) % 1);
    const theta = (.6 + 2.4 * ((.2 + .5698402910 * i) % 1)) * (i % 2 ? 1 : -1);
    speck(ctx, s, theta, .0015, STUBBLE);
  }

  // Pale scars: a boat propeller's parallel slashes across the back, and a few single scratches.
  const slashes = (s0: number, theta0: number, count: number, gap: number, span: number) => {
    for (let k = 0; k < count; k++) {
      const line = Array.from({ length: 7 }, (_, i) => {
        const t = i / 6;
        return [s0 + k * gap + .01 * t - .012 * (2 * t - 1) ** 2, theta0 + span * (2 * t - 1)] as const;
      });
      ctx.ribbon(line, (t) => .0013 * Math.sqrt(Math.sin(Math.PI * (.04 + .92 * t))), SCAR, .0011);
    }
  };
  slashes(.5, .15, 3, .035, .55);
  for (let i = 0; i < 9; i++) {
    const s = .2 + .5 * ((.4 + .7548776662 * i) % 1), theta = (.25 + 1.0 * ((.3 + .5698402910 * i) % 1)) * (i % 2 ? 1 : -1);
    const slant = 1.2 * ((.7 + .618034 * i) % 1) - .6, length = .012 + .01 * ((.1 + .3819660 * i) % 1);
    ctx.ribbon([[s, theta], [s + length * .5, theta + slant * .02], [s + length, theta + slant * .05]], (t) => .0009 * Math.sin(Math.PI * (.1 + .8 * t)), SCAR, .001);
  }

  bendSnout(ctx, .11, .1, .2);

  ctx.spineBones();
  const flukeTip = (side: number) => new Vector3(side * .06, flukeY, z(.9));
  bones.push(
    { name: 'FlukeL', parent: 'Tail', position: flukeTip(1) },
    { name: 'FlukeR', parent: 'Tail', position: flukeTip(-1) },
    { name: 'PectoralL', parent: 'Root', position: flippers[0] },
    { name: 'PectoralR', parent: 'Root', position: flippers[1] },
  );
  return { mesh, bones };
}

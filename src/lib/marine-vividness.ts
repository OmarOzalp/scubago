import type { MarineModel } from './swimming';

/**
 * The colour of each species model's back as the camera sees it from above: the mean sRGB vertex colour of the faces turned up toward
 * it (normal y over .6), from its GLB in assets/models/marine. Measured once (docs/island-cast.md says how) and checked in, since
 * nothing here reads a GLB; measured again whenever a model's art changes. The family models (shark, manta, reef-fish) carry no vertex
 * colours: none is vivid. Listed from the greyest to the most colourful.
 */
export const BACK_COLOUR: Readonly<Partial<Record<MarineModel, string>>> = {
  'yellowfin-tuna': '#6f6f75', 'dogtooth-tuna': '#434d55', 'ribbon-eel': '#a78bae', 'garden-eel': '#ccbba3',
  'sperm-whale': '#515152', 'humpback-whale': '#8e9090', 'common-minke-whale': '#4b4f52', 'short-finned-pilot-whale': '#222528', 'oceanic-manta': '#6c6f6e', 'spotted-eagle-ray': '#c0c2bf',
  'leatherback-turtle': '#adb0ad', 'marine-iguana': '#686763', orca: '#222427', 'reef-manta': '#4f5454', 'harbor-seal': '#5f6365',
  'bull-shark': '#81827c', 'whale-shark': '#c2cbc8', 'tiger-shark': '#61645b', 'oceanic-whitetip': '#94938a',
  'giant-trevally': '#6a7474', 'scalloped-hammerhead': '#6e6c61', 'great-hammerhead': '#696c69', 'great-white-shark': '#6c767d', 'shortfin-mako': '#404e7b', 'basking-shark': '#676461', dugong: '#7a6e68', 'west-indian-manatee': '#76746d',
  'king-angelfish': '#ada59b', 'great-barracuda': '#606c72', 'whitetip-reef-shark': '#857e73', 'bumphead-parrotfish': '#778875',
  'galapagos-shark': '#746f61', 'grey-reef-shark': '#7e8891', 'silvertip-shark': '#929698', 'mola-mola': '#748087', 'bottlenose-dolphin': '#59646d', 'common-dolphin': '#2c313b', 'spinner-dolphin': '#393f46',
  tarpon: '#607074', 'sea-otter': '#7e7366', 'bull-ray': '#8a8770', batfish: '#a39f88', 'nurse-shark': '#665c4b',
  sawfish: '#8e8871', 'goliath-grouper': '#746e56', 'giant-sea-bass': '#5f6262', 'bat-ray': '#47443f', 'silky-shark': '#606261', 'angelshark': '#867b66', 'queen-angelfish': '#9eb2bc', 'emperor-angelfish': '#8a939e', 'moorish-idol': '#d8b76d', 'french-angelfish': '#735e2a', 'blue-tang': '#4a53c4', 'bluespotted-ribbontail-ray': '#9b8a82', 'yellow-boxfish': '#ad912a', 'clown-triggerfish': '#75684a', 'porcupinefish': '#736952', 'stoplight-parrotfish': '#73a392', 'oriental-sweetlips': '#e3d0a6', 'star-puffer': '#5b554f', 'queen-triggerfish': '#70857c', 'masked-butterflyfish': '#f4bc2c', 'sea-goldie': '#e77750', 'yellowhead-jawfish': '#cec3b5', 'mandarinfish': '#8b8aa3', 'stonefish': '#8e7e66', 'leaf-scorpionfish': '#dcbc61', 'giant-frogfish': '#d39151', 'crocodilefish': '#a09270', 'flying-gurnard': '#c3b298', 'munks-devil-ray': '#5d5b70', 'marbled-ray': '#666158', 'giant-guitarfish': '#c2b69a', 'marbled-electric-ray': '#826948', 'lingcod': '#848b70', 'pygmy-sweeper': '#cd9655', 'longnose-hawkfish': '#e4beaf', 'trumpetfish': '#998e73', 'titan-triggerfish': '#816b4b', 'picasso-triggerfish': '#b8b898', 'raccoon-butterflyfish': '#cbb43f', 'bluestreak-cleaner-wrasse': '#b0b0ab', 'napoleon-wrasse': '#6e8e74', 'blacktip-reef-shark': '#897e69',
  'southern-stingray': '#766a54', 'giant-moray': '#7b6d54', lionfish: '#c4a49a', 'zebra-shark': '#705c3e',
  'green-turtle': '#7b6d48', 'sand-tiger-shark': '#977f62', sailfish: '#5a7a93', 'california-sea-lion': '#845e47',
  'cownose-ray': '#89704a', 'thresher-shark': '#303e71', 'blue-shark': '#47639d', 'tasselled-wobbegong': '#b29e72', 'giant-cuttlefish': '#b7976f',
  'day-octopus': '#935f4a', 'loggerhead-turtle': '#9b6443', 'olive-ridley-turtle': '#6f6e50', 'lemon-shark': '#bda761', 'leafy-seadragon': '#b9a152', 'weedy-seadragon': '#a66653',
  'hawksbill-turtle': '#b38c47', clownfish: '#e38562', 'common-seahorse': '#e5bb56', 'golden-jellyfish': '#de8f2a', garibaldi: '#f47e1c',
};

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
/**
 * How strong a colour is: its largest sRGB channel less its smallest (0 grey to 1 pure colour), saturation times brightness, so a dark
 * back (the zebra shark's brown, the thresher's navy) or a pale one has little, however saturated.
 */
export function colourStrength(hex: string) {
  const c = channels(hex);
  return Math.max(...c) - Math.min(...c);
}
/** A colour's hue (degrees: 0 red, 60 yellow, 120 green, 180 cyan, 240 blue); 0 for a grey. */
export function hueOf(hex: string) {
  const [r, g, b] = channels(hex), top = Math.max(r, g, b), chroma = top - Math.min(r, g, b);
  if (chroma === 0) return 0;
  const sector = top === r ? ((g - b) / chroma + 6) % 6 : top === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4;
  return sector * 60;
}

/** A back at least this strong pops out of the water: the orange, gold and warm brown animals. */
export const VIVID_STRENGTH = .27;
/**
 * The water's own hues (degrees): its colours (ocean.ts palettes) run from the green-teal shallows (167) to the open ocean's deep blue
 * (215). A back of these hues melts into it, however strong.
 */
export const WATER_HUES = [140, 240] as const;

const VIVID: ReadonlySet<string> = new Set(Object.entries(BACK_COLOUR).filter(([, hex]) => {
  const hue = hueOf(hex!);
  return colourStrength(hex!) >= VIVID_STRENGTH && (hue < WATER_HUES[0] || hue > WATER_HUES[1]);
}).map(([model]) => model));

/** Whether a model's back is vivid (strong enough, and not of the water's hues): the casting director favours these (swimming.ts). */
export function isVivid(model: MarineModel) {
  return VIVID.has(model);
}

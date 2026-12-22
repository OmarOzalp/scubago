import type { MarineModel } from './swimming';

/**
 * The colour of each species model's back as the camera sees it from above: the mean colour (sRGB) of its painted skin over the faces turned up
 * toward it, by area. Written by scripts/art/back-colour.ts, since nothing here reads a model: run it again whenever a model's art changes. The
 * family models (shark, manta, reef-fish) have no skin: none is vivid. Listed from the greyest to the most colourful.
 */
export const BACK_COLOUR: Readonly<Partial<Record<MarineModel, string>>> = {
  'silvertip-shark': '#767677', 'harbor-seal': '#949695', 'sperm-whale': '#5f5c5e', 'oceanic-manta': '#505253', 'grey-reef-shark': '#808484',
  'circular-batfish': '#91938f', 'spotted-eagle-ray': '#615c5b', 'marine-iguana': '#575d59', 'common-minke-whale': '#5b5e61',
  'basking-shark': '#8e8d88', 'giant-grouper': '#626761', 'short-finned-pilot-whale': '#35373c', orca: '#393b40', 'giant-sea-bass': '#414249',
  'leatherback-turtle': '#6c7074', 'marbled-ray': '#454b4d', 'humpback-whale': '#3a3e43', 'reef-manta': '#3d4346', 'bull-shark': '#807d77',
  'great-white-shark': '#5f6468', 'tiger-shark': '#646e6c', 'galapagos-shark': '#655f5b', 'southern-stingray': '#615c56',
  'oceanic-whitetip': '#7e7b73', 'whale-shark': '#6c7477', 'common-dolphin': '#3a3d45', 'star-puffer': '#a9a79d', 'yellowhead-jawfish': '#c8cdc2',
  'potato-cod': '#8d8c82', 'scalloped-hammerhead': '#76716a', 'spinner-dolphin': '#494e56', 'french-angelfish': '#8d9588', 'silky-shark': '#59514b',
  'wolf-eel': '#888a96', 'queen-angelfish': '#9198a0', 'whitetip-reef-shark': '#6b655c', tarpon: '#576765', 'great-hammerhead': '#787268',
  dugong: '#837c72', 'mimic-octopus': '#988c86', 'west-indian-manatee': '#726d60', 'chevron-barracuda': '#6a7a7c', 'california-sea-lion': '#382d26',
  'flying-gurnard': '#bcb1a9', sawfish: '#787364', 'bottlenose-dolphin': '#505b65', 'emperor-angelfish': '#bfbcaa', 'blacktip-reef-shark': '#948a7e',
  'bat-ray': '#3c3125', 'sand-tiger-shark': '#817667', 'dogtooth-tuna': '#32424d', 'great-barracuda': '#51636c', 'picasso-triggerfish': '#beada2',
  'blue-ringed-octopus': '#a68b8b', 'giant-guitarfish': '#948c78', 'queen-triggerfish': '#808f73', 'nurse-shark': '#6b5e4f',
  'flamboyant-cuttlefish': '#bb9ea7', 'munks-devil-ray': '#6e6b8a', 'giant-trevally': '#4f5d6e', 'mola-mola': '#646c83',
  'longnose-hawkfish': '#e0bfbf', 'thresher-shark': '#444f66', 'banded-sea-krait': '#758897', 'giant-moray': '#9a8478',
  'bigfin-reef-squid': '#be9ca6', 'olive-ridley-turtle': '#8d8b68', lionfish: '#c1a19c', 'bowmouth-guitarfish': '#927f6c', 'sea-otter': '#64513f',
  lingcod: '#a1927b', 'stoplight-parrotfish': '#76949d', 'napoleon-wrasse': '#8bb394', 'bumphead-parrotfish': '#779f90', 'blue-tang': '#0c1735',
  'bluestreak-cleaner-wrasse': '#c7bf9e', 'marbled-electric-ray': '#7a644f', 'giant-cuttlefish': '#996e71', crocodilefish: '#b5a887',
  'king-angelfish': '#794a5b', 'lemon-shark': '#928662', 'broadclub-cuttlefish': '#b49884', 'bobtail-squid': '#639193', angelshark: '#968366',
  'tasselled-wobbegong': '#b7a585', 'coconut-octopus': '#7e554c', 'chambered-nautilus': '#c5af92', 'goliath-grouper': '#847850',
  'bull-ray': '#92745e', mandarinfish: '#a0776b', 'green-turtle': '#978361', 'garden-eel': '#d6c69f', porcupinefish: '#c8bb91',
  'shortfin-mako': '#2f3d6c', 'yellowfin-tuna': '#385074', 'bluespotted-ribbontail-ray': '#a78369', 'day-octopus': '#865647', sailfish: '#293a6c',
  'zebra-shark': '#b6a170', trumpetfish: '#906449', 'cownose-ray': '#8f6d47', 'blue-shark': '#43588b', 'epaulette-shark': '#b6966b',
  stonefish: '#b8896c', 'green-moray': '#7e8c3f', 'clown-triggerfish': '#8d763e', 'loggerhead-turtle': '#946744',
  'brownbanded-bamboo-shark': '#a37a53', 'hawksbill-turtle': '#a2844f', 'moorish-idol': '#a77f53', 'titan-triggerfish': '#a98751',
  'ribbon-eel': '#746ccb', 'giant-pacific-octopus': '#90362a', 'pygmy-sweeper': '#a7823a', 'oriental-sweetlips': '#c3a450',
  'golden-jellyfish': '#f4c181', clownfish: '#f38e79', 'giant-frogfish': '#e4805b', 'weedy-seadragon': '#c78136', 'raccoon-butterflyfish': '#a77b11',
  'leafy-seadragon': '#d97b3e', 'common-seahorse': '#e3b343', 'leaf-scorpionfish': '#db9d2d', 'masked-butterflyfish': '#d3aa1a',
  'sea-goldie': '#fc812a', 'yellow-boxfish': '#f2cb18', garibaldi: '#fe6306',
};

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
/**
 * How strong a colour is: its largest sRGB channel less its smallest (0 grey to 1 pure colour), saturation times brightness, so a dark
 * back (the sea lion's brown, the thresher's navy) or a pale one has little, however saturated.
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
export const VIVID_STRENGTH = .31;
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

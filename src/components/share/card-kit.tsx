/**
 * The pieces every share card is built from: a page of the journal (its paper, the wordmark, a footer line), sheets of lighter stock
 * laid on it, a strip of facts, and the type, set for a 1080×1350 picture. The same journal as the app's screens, about 2.7 times
 * the size.
 *
 * A card is a picture, not a screen: it uses the journal's daylight colours (never `useTheme()`), so it comes out the same whether the
 * phone is in light or dark mode, and its text ignores the phone's font size setting (`allowFontScaling={false}`), so the layout is the
 * one that was designed. On the web it is drawn into a picture by html2canvas (src/lib/share.web.ts), which knows neither
 * `object-fit` nor a page's fonts inside an SVG, and draws the `boxShadow` of anything that leans in the wrong place: a picture here is given its own
 * shape, lettering is always text, and a sheet's shadow is laid under it (`SoftShadow`).
 */
import { createContext, useContext, type ReactNode } from 'react';
import { Image, StyleSheet, Text, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';

import { withFigures } from '@/components/ui/figures';
import { Colors, Engraving, Type } from '@/constants/theme';
import { RARITY_COLOR } from '@/lib/rarity';
import type { Rarity } from '@/lib/types';

import { CARD_SIZE } from './card-spec';

const DAY = Colors.light;
/** The journal by daylight, whatever the phone is set to. */
export const CARD_COLORS = {
  paper: DAY.background,
  sheet: DAY.backgroundElement,
  ink: DAY.text,
  soft: DAY.textSecondary,
  rule: DAY.rule,
  stamp: DAY.stamp,
  violet: DAY.violet,
  gold: DAY.fresh,
  /** What is printed on a sheet, and the edge the copper plate pressed into it. */
  print: Engraving.ink,
  edge: Engraving.edge,
} as const;

export type CardTone = 'paper' | 'cloth';

export interface CardPalette {
  tone: CardTone;
  page: string;
  ink: string;
  soft: string;
  rule: string;
  /** Rarity lettering (checked against this page). */
  rarityText: 'light' | 'dark';
}

export const PALETTES: Record<CardTone, CardPalette> = {
  paper: { tone: 'paper', page: CARD_COLORS.paper, ink: CARD_COLORS.ink, soft: CARD_COLORS.soft, rule: CARD_COLORS.rule, rarityText: 'light' },
  // A great find goes on the logbook's cover: its sea-blue cloth, tooled in gold.
  cloth: { tone: 'cloth', page: DAY.twilight, ink: '#F8F0DE', soft: '#CBD3CF', rule: 'rgba(248, 240, 222, 0.26)', rarityText: 'dark' },
};

const PaletteContext = createContext<CardPalette>(PALETTES.paper);
export const useCardPalette = () => useContext(PaletteContext);

/** Text styles at card size. 28 px is the smallest lettering: about 10 pt when the card shows at phone width. */
export const CARD_TEXT = StyleSheet.create({
  title: { fontFamily: Type.display, fontSize: 112, lineHeight: 118, letterSpacing: -1 },
  section: { fontFamily: Type.display, fontSize: 46, lineHeight: 54 },
  note: { fontFamily: Type.displayItalic, fontSize: 40, lineHeight: 50 },
  label: { fontFamily: Type.body, fontSize: 30, lineHeight: 36, fontVariant: ['lining-nums'] },
  figure: { fontFamily: Type.bodyBold, fontSize: 52, lineHeight: 60, fontVariant: ['lining-nums'] },
  unit: { fontFamily: Type.body, fontSize: 36, lineHeight: 60, fontVariant: ['lining-nums'] },
  strong: { fontFamily: Type.bodyBold, fontSize: 38, lineHeight: 46, fontVariant: ['lining-nums'] },
});

type Kind = keyof typeof CARD_TEXT;

/** A line of card text. `tone="soft"` is the quieter ink; the lettering never scales with the phone's text size. A figure in a line of Fell is set in Alegreya, as in the app. */
export function CardText({ kind, tone = 'ink', style, children, ...rest }: TextProps & { kind: Kind; tone?: 'ink' | 'soft' }) {
  const palette = useCardPalette();
  const own = StyleSheet.flatten(style as StyleProp<TextStyle>) ?? {};
  const fell = kind === 'title' || kind === 'section';
  return (
    <Text allowFontScaling={false} {...rest} style={[CARD_TEXT[kind], { color: tone === 'soft' ? palette.soft : palette.ink }, style]}>
      {fell ? withFigures(children, own.fontSize ?? CARD_TEXT[kind].fontSize) : children}
    </Text>
  );
}

/** The page's measures, so a card can size its blocks to the room the canvas leaves them. */
const PAGE = { padX: 76, padTop: 58, padBottom: 50, gap: 26, header: 64, footer: 44 } as const;
/** The room between the head of the page and its foot. */
export const BODY_SIZE = {
  width: CARD_SIZE.width - 2 * PAGE.padX,
  height: CARD_SIZE.height - PAGE.padTop - PAGE.padBottom - PAGE.header - PAGE.footer - 2 * PAGE.gap,
} as const;

/** Em per character of Fell, with room to spare for a name full of wide letters. */
const CHAR = 0.53;

/** How to set a name in Fell: as large as fits on one line (from `min` to `max`), or, for a long name, on two. */
export function nameLayout(name: string, max = 124, room: number = BODY_SIZE.width, min = 76): { size: number; lines: 1 | 2; lineHeight: number } {
  const one = Math.floor(room / (CHAR * Math.max(1, name.length)));
  if (one >= min) return { size: Math.min(max, one), lines: 1, lineHeight: Math.round(Math.min(max, one) * 1.08) };
  const size = Math.max(56, Math.min(92, Math.floor(room / (CHAR * Math.ceil(name.length / 1.7)))));
  return { size, lines: 2, lineHeight: Math.round(size * 1.08) };
}

/** "ScubaGo" in Fell, beside the app's icon. */
export function Wordmark() {
  const palette = useCardPalette();
  return (
    <View style={styles.wordmark} accessibilityLabel="ScubaGo">
      <Image source={require('@/assets/images/mark.webp')} style={styles.mark} accessibilityIgnoresInvertColors />
      <Text allowFontScaling={false} style={[styles.wordmarkText, { color: palette.ink }]}>
        ScubaGo
      </Text>
    </View>
  );
}

const TILES = { page: require('@/assets/images/paper/page-light.jpg'), stock: require('@/assets/images/paper/stock-light.jpg') } as const;
/** The paper's grain, as `Paper` lays it in the app, always by daylight. */
function Grain({ sheet }: { sheet: keyof typeof TILES }) {
  return (
    <View aria-hidden style={[StyleSheet.absoluteFill, { overflow: 'hidden', pointerEvents: 'none' }]}>
      <Image source={TILES[sheet]} resizeMode="repeat" fadeDuration={0} accessibilityIgnoresInvertColors style={{ width: '100%', height: '100%' }} />
    </View>
  );
}

export const FOOTER_LINE = 'Log your dives. Grow your own archipelago.';

/** The card's page, 1080×1350: the wordmark and what the page is at its head, a line at its foot, and `children` between. */
export function CardCanvas({ tone = 'paper', eyebrow, children, gap = 0, style }: { tone?: CardTone; eyebrow: string; children: ReactNode; /** Space between the blocks of the body. */ gap?: number; style?: StyleProp<ViewStyle> }) {
  const palette = PALETTES[tone];
  return (
    <PaletteContext.Provider value={palette}>
      <View style={[styles.canvas, { backgroundColor: palette.page }, style]}>
        {tone === 'cloth' ? (
          <>
            <View aria-hidden style={[styles.tooling, { left: 26, top: 26, right: 26, bottom: 26, borderWidth: 3 }]} />
            <View aria-hidden style={[styles.tooling, { left: 36, top: 36, right: 36, bottom: 36, borderWidth: 1 }]} />
          </>
        ) : (
          <Grain sheet="page" />
        )}
        <View style={styles.page}>
          <View style={styles.header}>
            <Wordmark />
            <CardText kind="note" tone="soft" numberOfLines={1} style={styles.eyebrow}>
              {eyebrow}
            </CardText>
          </View>
          <View style={[styles.body, { gap }]}>{children}</View>
          <CardText kind="note" tone="soft" numberOfLines={1} style={styles.footer}>
            {FOOTER_LINE}
          </CardText>
        </View>
      </View>
    </PaletteContext.Provider>
  );
}

/** How far each layer of a shadow reaches past its sheet, in design pixels: together they fade as a soft shadow does. */
const LAYERS = [-14, -8, -3, 2, 7, 12, 18, 25];
/** The shadow under something laid on the page, `drop` lower than it. */
export function SoftShadow({ drop = 14, scale = 1 }: { drop?: number; scale?: number }) {
  return LAYERS.map((reach) => {
    const out = -reach * scale;
    return <View key={reach} aria-hidden style={[styles.shadow, { left: out, right: out, top: out + drop, bottom: out - drop, borderRadius: Math.max(4, 4 + reach * scale) }]} />;
  });
}

/** A sheet of lighter stock laid on the page, a little crooked. `rarity` runs its colour along the foot, as on a plate in the Field guide. */
export function Sheet({ width, height, lean = 0, rarity, padding = 0, children, style }: { width: number; height: number; lean?: number; rarity?: Rarity; padding?: number; children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={{ width, height, transform: [{ rotate: `${lean}deg` }] }}>
      <SoftShadow />
      <View style={styles.sheet}>
        <Grain sheet="stock" />
        <View style={[{ flex: 1, padding, paddingBottom: padding + (rarity ? BAND : 0) }, style]}>{children}</View>
        {rarity ? <View style={[styles.band, { backgroundColor: RARITY_COLOR[rarity] }]} /> : null}
      </View>
    </View>
  );
}
const BAND = 9;

/** The rubber stamp of a record: round and red, two words one above the other. */
export function CardStamp({ words, size = 200, rotate = -9, style }: { words: [string, string]; size?: number; rotate?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View aria-hidden style={[styles.stamp, { width: size, height: size, borderRadius: size / 2, transform: [{ rotate: `${rotate}deg` }] }, style]}>
      <View style={[styles.stampInner, { borderRadius: size / 2 }]}>
        <Text allowFontScaling={false} style={[styles.stampText, { fontSize: size * 0.2, lineHeight: size * 0.2 }]}>
          {words[0]}
        </Text>
        <Text allowFontScaling={false} style={[styles.stampText, { fontSize: size * 0.2, lineHeight: size * 0.22 }]}>
          {words[1]}
        </Text>
      </View>
    </View>
  );
}

export const FACTS_HEIGHT = 128;
/** Facts side by side between two ruled lines, a label over each value, as the app's own `Facts`. */
export function CardFacts({ facts }: { facts: { label: string; value: string; unit?: string }[] }) {
  const palette = useCardPalette();
  return (
    <View style={[styles.facts, { borderColor: palette.rule }]}>
      {facts.map((fact, i) => (
        <View key={fact.label} style={[styles.fact, i > 0 && { borderLeftWidth: 2, borderColor: palette.rule, paddingLeft: 26 }]}>
          <CardText kind="label" tone="soft" numberOfLines={1}>
            {fact.label}
          </CardText>
          <View style={styles.factValue}>
            <CardText kind="figure" numberOfLines={1}>
              {fact.value}
            </CardText>
            {fact.unit ? (
              <CardText kind="unit" tone="soft" numberOfLines={1}>
                {fact.unit}
              </CardText>
            ) : null}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  canvas: { width: CARD_SIZE.width, height: CARD_SIZE.height, overflow: 'hidden' },
  tooling: { position: 'absolute', borderColor: CARD_COLORS.gold, borderRadius: 6, opacity: 0.75, pointerEvents: 'none' },
  page: { flex: 1, paddingHorizontal: PAGE.padX, paddingTop: PAGE.padTop, paddingBottom: PAGE.padBottom, gap: PAGE.gap },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: PAGE.header },
  eyebrow: { flexShrink: 1, textAlign: 'right', marginLeft: 24 },
  body: { flex: 1 },
  footer: { fontSize: 34, lineHeight: PAGE.footer, height: PAGE.footer, textAlign: 'center' },
  wordmark: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  mark: { width: 60, height: 60 },
  wordmarkText: { fontFamily: Type.display, fontSize: 54, lineHeight: 62, letterSpacing: -0.6 },
  shadow: { position: 'absolute', backgroundColor: 'rgba(42, 34, 26, 0.034)', pointerEvents: 'none' },
  sheet: { flex: 1, backgroundColor: CARD_COLORS.sheet, borderRadius: 4 },
  band: { position: 'absolute', left: 0, right: 0, bottom: 0, height: BAND, borderBottomLeftRadius: 4, borderBottomRightRadius: 4 },
  stamp: { position: 'absolute', borderWidth: 5, borderColor: CARD_COLORS.stamp, padding: 7, opacity: 0.88 },
  stampInner: { flex: 1, borderWidth: 2, borderColor: CARD_COLORS.stamp, alignItems: 'center', justifyContent: 'center' },
  stampText: { fontFamily: Type.display, color: CARD_COLORS.stamp, textAlign: 'center' },
  facts: { flexDirection: 'row', height: FACTS_HEIGHT, borderTopWidth: 2, borderBottomWidth: 2 },
  fact: { flex: 1, minWidth: 0, justifyContent: 'center', gap: 2 },
  factValue: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
});

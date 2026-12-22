import { useEffect, useId, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { IslandArt } from '@/components/home/island-art';
import { HOME_ISLAND, ISLANDS, type IslandId } from '@/lib/archipelago';
import type { Species } from '@/lib/types';

import { ISLAND_COUNT, trimNumber } from './card-data';
import { PlateTile } from './card-tile';
import { BODY_SIZE, CARD_COLORS, CardCanvas, CardFacts, CardText, FACTS_HEIGHT, nameLayout, Sheet, SoftShadow } from './card-kit';

export interface ArchipelagoCardProps {
  /** The diver's name for their island. */
  name: string;
  /** Their rank at this level ("Reef Scout"). */
  rank?: string;
  level: number;
  speciesCount: number;
  /** How many of the archipelago's islands they have found. */
  islandsFound: number;
  islandsTotal?: number;
  sitesDived: number;
  /** Their rarest finds, rarest first; the card shows up to three. */
  rarest: Pick<Species, 'id' | 'commonName' | 'category' | 'rarity'>[];
  /** The islands they have found, for the illustration (Home's first). */
  islands?: IslandId[];
  /**
   * A picture of the 3D scene: an image URI (a `file://` path, `data:` or `blob:` URI) of the island
   * as it looks on Home, about 2.1:1 (the frame is 868×406; 1736×812 or more keeps it sharp). It is cropped to fill the
   * hero frame, centred. Without one, the hero is an illustration composed from the island art.
   */
  snapshot?: string;
  /** The picture is being taken: the hero shows calm water, not the illustration it would then be covered over. */
  framing?: boolean;
  /** Called once the hero is ready to be captured: at once without a snapshot, or when it has loaded (or failed to). */
  onSettled?: () => void;
}

const GAP = 30;
const RANK = 52;
const LABEL_ROW = 58;
const TILE_HEIGHT = 268;
const TILE_GAP = 28;
/** The white border of the print. */
const BORDER = 18;
/** How the three plates lean on the page. */
const LEANS = [-1.2, 0.9, -0.7];

/** The diver's archipelago as a card: a print of the island over its name, how far it has grown, and their three rarest finds. 1080×1350. */
export function ArchipelagoCard({ name, rank, level, speciesCount, islandsFound, islandsTotal = ISLAND_COUNT, sitesDived, rarest, islands = [HOME_ISLAND], snapshot, framing, onSettled }: ArchipelagoCardProps) {
  const finds = rarest.slice(0, 3);
  const title = nameLayout(name, 104);
  const titleHeight = title.lines * title.lineHeight + (rank ? RANK : 0);
  const blocks = [titleHeight, FACTS_HEIGHT, ...(finds.length ? [LABEL_ROW + TILE_HEIGHT] : [])];
  const heroHeight = BODY_SIZE.height - blocks.reduce((sum, h) => sum + h, 0) - blocks.length * GAP;

  return (
    <CardCanvas eyebrow="My archipelago" gap={GAP}>
      <Hero height={heroHeight} islands={islands} snapshot={snapshot} framing={framing} onSettled={onSettled} />

      <View style={{ height: titleHeight }}>
        <CardText kind="title" numberOfLines={title.lines} style={{ fontSize: title.size, lineHeight: title.lineHeight }}>
          {name}
        </CardText>
        {rank ? (
          <CardText kind="note" tone="soft" numberOfLines={1} style={{ lineHeight: RANK }}>
            {rank}
          </CardText>
        ) : null}
      </View>

      <CardFacts
        facts={[
          { label: 'Level', value: String(level) },
          { label: 'Species', value: String(speciesCount) },
          { label: 'Islands', value: String(islandsFound), unit: `of ${islandsTotal}` },
          { label: sitesDived === 1 ? 'Site dived' : 'Sites dived', value: String(sitesDived) },
        ]}
      />

      {finds.length ? (
        <View>
          <CardText kind="section" style={{ height: LABEL_ROW }}>
            My rarest finds
          </CardText>
          <View style={styles.finds}>
            {finds.map((s, i) => (
              <PlateTile key={s.id} species={s} width={(BODY_SIZE.width - 2 * TILE_GAP) / 3} height={TILE_HEIGHT} lean={LEANS[i]} tier />
            ))}
          </View>
        </View>
      ) : null}
    </CardCanvas>
  );
}

// ── The hero ─────────────────────────────────────────────────────────────────────────────────────

/** Where each island's print lies in the illustration (its centre, as shares of the frame), how wide it is (a share of the frame's height) and how it leans (degrees). */
const SLOTS: { x: number; y: number; w: number; lean: number }[] = [
  { x: 0.5, y: 0.5, w: 1.02, lean: -1.5 },
  { x: 0.15, y: 0.36, w: 0.66, lean: -5 },
  { x: 0.85, y: 0.62, w: 0.66, lean: 4 },
  { x: 0.78, y: 0.2, w: 0.5, lean: -3 },
  { x: 0.22, y: 0.84, w: 0.5, lean: 5 },
];

function Hero({ height, islands, snapshot, framing, onSettled }: { height: number; islands: IslandId[]; snapshot?: string; framing?: boolean; onSettled?: () => void }) {
  const id = `hr${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const width = BODY_SIZE.width;
  const innerW = width - 2 * BORDER;
  const innerH = height - 2 * BORDER;
  // A snapshot covers the illustration once it has loaded; if it fails, the illustration stays.
  const [shot, setShot] = useState<'loading' | 'loaded' | 'failed'>(snapshot ? 'loading' : 'failed');
  const [lastShot, setLastShot] = useState(snapshot);
  if (snapshot !== lastShot) {
    setLastShot(snapshot);
    setShot(snapshot ? 'loading' : 'failed');
  }
  useEffect(() => {
    if (shot !== 'loading') onSettled?.();
  }, [shot, onSettled]);

  // The illustration isn't drawn while the picture is being taken or loading, so it doesn't flash under it (it comes back if the picture fails).
  const hideArt = framing || (!!snapshot && shot === 'loading');
  const list = [HOME_ISLAND, ...islands.filter((i) => i !== HOME_ISLAND)].slice(0, SLOTS.length);
  return (
    <Sheet width={width} height={height} lean={-0.8} padding={BORDER}>
      <View style={styles.hero}>
        <Svg width={innerW} height={innerH} style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id={`${id}w`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#D9F2EC" />
              <Stop offset="0.5" stopColor="#A6DCD6" />
              <Stop offset="1" stopColor="#74C2C9" />
            </LinearGradient>
          </Defs>
          <Rect width={innerW} height={innerH} fill={`url(#${id}w)`} />
          <Path
            d={waves(innerW, innerH)}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth={3}
            strokeLinecap="round"
            opacity={0.5}
          />
        </Svg>
        {hideArt ? null : list.length === 1 ? (
          // The picture is square: laid as wide as the print and cut to it.
          <View style={{ position: 'absolute', left: 0, top: (innerH - innerW) / 2, width: innerW, height: innerW }}>
            <IslandArt habitat={ISLANDS[list[0]]} />
          </View>
        ) : list.map((island, i) => {
          // Each island's photograph laid on the page, Home's the biggest, the others tucked round it.
          const slot = SLOTS[i], w = slot.w * innerH;
          return (
            <View key={island} style={[styles.print, { left: slot.x * innerW - w / 2, top: slot.y * innerH - w / 2, width: w, height: w, transform: [{ rotate: `${slot.lean}deg` }] }]}>
              <SoftShadow drop={6} scale={0.7} />
              <View style={styles.printed}>
                <IslandArt habitat={ISLANDS[island]} />
              </View>
            </View>
          );
        })}
        {snapshot && shot !== 'failed' ? (
          <Image
            source={{ uri: snapshot }}
            resizeMode="cover"
            accessibilityIgnoresInvertColors
            onLoad={() => setShot('loaded')}
            onError={() => setShot('failed')}
            style={[StyleSheet.absoluteFill, { opacity: shot === 'loaded' ? 1 : 0 }]}
          />
        ) : null}
      </View>
    </Sheet>
  );
}

/** A few strokes of surf scattered across the water, the same every time. */
function waves(w: number, h: number): string {
  const marks: [number, number][] = [[0.08, 0.2], [0.34, 0.1], [0.62, 0.18], [0.9, 0.12], [0.12, 0.88], [0.46, 0.9], [0.74, 0.86], [0.25, 0.55], [0.7, 0.5], [0.93, 0.5]];
  return marks.map(([x, y]) => `M${trimNumber(x * w)} ${trimNumber(y * h)}q18 -8 36 0 18 8 36 0`).join('');
}

const styles = StyleSheet.create({
  hero: { flex: 1, overflow: 'hidden' },
  print: { position: 'absolute' },
  printed: { flex: 1, padding: 12, backgroundColor: CARD_COLORS.sheet, borderRadius: 3 },
  finds: { flexDirection: 'row', gap: TILE_GAP },
});

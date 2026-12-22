import { StyleSheet, Text, View } from 'react-native';

import { Type } from '@/constants/theme';
import type { Species } from '@/lib/types';

import { cardDate, MAX_DIVE_SPECIES, trimNumber } from './card-data';
import { PlateTile, TILE_NAME } from './card-tile';
import { BODY_SIZE, CARD_COLORS, CardCanvas, CardFacts, CardText, FACTS_HEIGHT, nameLayout, useCardPalette } from './card-kit';

export interface DiveLogCardProps {
  /** The diver's number for this dive. */
  number: number;
  siteName: string;
  /** "Ras Mohammed, Egypt". */
  region?: string;
  /** yyyy-mm-dd. */
  divedOn: string;
  maxDepthM?: number;
  bottomTimeMin?: number;
  waterTempC?: number;
  visibilityM?: number;
  /** Everything seen on the dive, rarest first: the card shows a few as plates and says "+N more". */
  species: Pick<Species, 'id' | 'commonName' | 'category' | 'rarity'>[];
  /** Draws the dive centre's stamp, which says NOT VERIFIED: the app draws it from the name the diver wrote. */
  centreName?: string;
  buddyName?: string;
  /** The dive's own notes. Left off unless the diver chose to share them. */
  notes?: string;
  /** Animals were logged on the dive but are all private and left off: the blank page says so rather than "nothing logged". */
  keptPrivate?: boolean;
}

const GAP = 28;
/** The margin at the right of the title that holds the dive's number, and how tall it is at its biggest. */
const NUMBER = 250;
const NUMBER_HEIGHT = 170;
const LABEL_ROW = 58;
const COLUMNS = 3;
const TILE_GAP = 28;
const LEANS = [-1.1, 0.8, -0.6, 0.9, -0.8, 1.1];

/** The dive log's page, as a card: its number, the site and day, what was measured, the animals seen, and the centre's stamp. 1080×1350. */
export function DiveLogCard(props: DiveLogCardProps) {
  const { number, siteName, region, divedOn, species, centreName, buddyName, keptPrivate } = props;
  const notes = props.notes?.trim();
  const measures = [
    props.maxDepthM !== undefined ? { value: trimNumber(props.maxDepthM), unit: 'm', label: 'Max depth' } : null,
    props.bottomTimeMin !== undefined ? { value: String(props.bottomTimeMin), unit: 'min', label: 'Bottom time' } : null,
    props.waterTempC !== undefined ? { value: trimNumber(props.waterTempC), unit: '°C', label: 'Water temp' } : null,
    props.visibilityM !== undefined ? { value: trimNumber(props.visibilityM), unit: 'm', label: 'Visibility' } : null,
  ].filter((m): m is { value: string; unit: string; label: string } => !!m);

  // Up to six plates; past that the last tile says how many more.
  const more = species.length > MAX_DIVE_SPECIES ? species.length - (MAX_DIVE_SPECIES - 1) : 0;
  const shown = species.slice(0, more ? MAX_DIVE_SPECIES - 1 : species.length);
  const tiles = shown.length + (more ? 1 : 0);
  const rows = Math.max(1, Math.ceil(tiles / COLUMNS));
  const footHeight = centreName ? 176 : buddyName ? 104 : 0;
  const notesHeight = notes ? 132 : 0;

  // The site's name takes one or two lines beside the dive's number.
  const title = nameLayout(siteName, 100, BODY_SIZE.width - NUMBER, 60);
  const titleHeight = Math.max(NUMBER_HEIGHT, title.lines * title.lineHeight + 52);

  const blocks = [titleHeight, ...(measures.length ? [FACTS_HEIGHT] : []), ...(footHeight ? [footHeight] : []), ...(notes ? [notesHeight] : [])];
  const gridHeight = BODY_SIZE.height - blocks.reduce((sum, h) => sum + h, 0) - blocks.length * GAP - LABEL_ROW;
  // Fewer than three animals get bigger plates, so a short page doesn't look empty.
  const columns = Math.max(1, Math.min(COLUMNS, tiles));
  const tileWidth = Math.min(560, (BODY_SIZE.width - (columns - 1) * TILE_GAP) / columns);
  // Two rows of plates have their names printed on the sheets, so the animals keep their size.
  const label = rows > 1;
  const tileHeight = Math.min(Math.floor(tileWidth * 0.74) + (label ? 34 : TILE_NAME), Math.floor((gridHeight - (rows - 1) * TILE_GAP) / rows));

  return (
    <CardCanvas eyebrow="A page of my logbook" gap={GAP}>
      <View style={[styles.title, { height: titleHeight }]}>
        <View style={styles.titleText}>
          <CardText kind="title" numberOfLines={title.lines} style={{ fontSize: title.size, lineHeight: title.lineHeight }}>
            {siteName}
          </CardText>
          <View style={styles.where}>
            {region ? (
              <CardText kind="label" tone="soft" numberOfLines={1} style={styles.region}>
                {region}
              </CardText>
            ) : null}
            <CardText kind="note" tone="soft" numberOfLines={1}>
              {cardDate(divedOn)}
            </CardText>
          </View>
        </View>
        <View style={styles.number}>
          <CardText kind="note" tone="soft">
            Dive
          </CardText>
          <Text allowFontScaling={false} numberOfLines={1} style={[styles.figure, { fontSize: numberSize(number), lineHeight: numberSize(number) }]}>
            {number.toLocaleString('en')}
          </Text>
        </View>
      </View>

      {measures.length ? <CardFacts facts={measures} /> : null}

      <View style={styles.seen}>
        <View style={[styles.labelRow, { height: LABEL_ROW }]}>
          <CardText kind="section">Seen on this dive</CardText>
          {species.length ? (
            <CardText kind="label" tone="soft">
              {`${species.length} ${species.length === 1 ? 'animal' : 'animals'}`}
            </CardText>
          ) : null}
        </View>
        {species.length === 0 ? (
          <BlankPage keptPrivate={keptPrivate} />
        ) : (
          <View style={styles.gridArea}>
            <View style={styles.grid}>
              {shown.map((s, i) => (
                <PlateTile key={s.id + s.commonName} species={s} width={tileWidth} height={tileHeight} lean={LEANS[i]} label={label} />
              ))}
              {more ? <MoreTile count={more} width={tileWidth} height={tileHeight - (label ? 0 : TILE_NAME)} /> : null}
            </View>
          </View>
        )}
      </View>

      {notes ? (
        <CardText kind="note" numberOfLines={3} style={[styles.notes, { height: notesHeight }]}>
          {notes}
        </CardText>
      ) : null}

      {footHeight ? (
        <View style={[styles.foot, { height: footHeight }]}>
          <View style={styles.buddy}>
            {buddyName ? (
              <>
                <CardText kind="label" tone="soft">
                  Dived with
                </CardText>
                <CardText kind="note" numberOfLines={1} style={styles.buddyName}>
                  {buddyName}
                </CardText>
              </>
            ) : null}
          </View>
          {centreName ? <CentreStampMark name={centreName} divedOn={divedOn} number={number} /> : null}
        </View>
      ) : null}
    </CardCanvas>
  );
}

/** The number's size, so even "12,345" fits its margin. */
const numberSize = (n: number) => Math.min(120, Math.floor((NUMBER - 10) / (0.53 * n.toLocaleString('en').length)));

/** A page with nothing on it yet: ruled lines waiting to be written on. */
function BlankPage({ keptPrivate }: { keptPrivate?: boolean }) {
  const palette = useCardPalette();
  return (
    <View style={styles.blank}>
      {Array.from({ length: 6 }, (_, i) => (
        <View key={i} style={[styles.line, { borderColor: palette.rule }]}>
          {i === 0 ? (
            <CardText kind="note" tone="soft">
              {keptPrivate ? 'The animals from this dive are in my private log.' : 'No sightings logged on this page yet.'}
            </CardText>
          ) : null}
        </View>
      ))}
    </View>
  );
}

function MoreTile({ count, width, height }: { count: number; width: number; height: number }) {
  return (
    <View style={[styles.more, { width, height }]} accessibilityLabel={`${count} more`}>
      <Text allowFontScaling={false} style={styles.moreText}>
        {`+${count}`}
      </Text>
      <CardText kind="note" tone="soft">
        more
      </CardText>
    </View>
  );
}

/** A small stable number from text, so a centre's stamp always lands the same way (the same as the app's). */
function hashOf(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (Math.imul(h, 31) + text.charCodeAt(i)) >>> 0;
  return h;
}

/** The look of a centre's stamp for a name: its angle and ink, as the app draws it on the dive's page. */
export function stampLook(name: string): { rotate: number; ink: string } {
  return { rotate: ((hashOf(name.toLowerCase()) % 9) - 4) * 1.1 - 1, ink: CARD_COLORS.violet };
}

const STAMP_MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

/**
 * A dive centre's stamp, as in a passport, drawn from the name the diver wrote: the same stamp the
 * dive's page shows, at card size. It says on its face that it is not verified: no centre stamped it.
 */
function CentreStampMark({ name, divedOn, number }: { name: string; divedOn: string; number: number }) {
  const { rotate, ink } = stampLook(name);
  const [y, m, d] = divedOn.split('-').map(Number);
  const date = `${String(d).padStart(2, '0')} ${STAMP_MONTHS[m - 1]} ${y}`;
  return (
    <View
      accessibilityLabel={`Stamp: ${name}, ${date.toLowerCase()}, dive ${number}. Drawn from the name the diver wrote; not verified by the centre.`}
      style={[styles.stamp, { borderColor: ink, transform: [{ rotate: `${rotate}deg` }] }]}>
      <View style={[styles.stampInner, { borderColor: ink }]}>
        <Text allowFontScaling={false} numberOfLines={2} style={[styles.stampName, { color: ink }]}>
          {name.toUpperCase()}
        </Text>
        <Text allowFontScaling={false} style={[styles.stampLine, { color: ink }]}>
          {date}
        </Text>
        <Text allowFontScaling={false} style={[styles.stampSmall, { color: ink }]}>
          Not verified
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { flexDirection: 'row', alignItems: 'flex-start' },
  titleText: { flex: 1, minWidth: 0 },
  where: { flexDirection: 'row', alignItems: 'baseline', gap: 22 },
  region: { fontSize: 36, lineHeight: 50, flexShrink: 1 },
  number: { width: NUMBER, alignItems: 'flex-end' },
  figure: { fontFamily: Type.numeral, fontVariant: ['lining-nums'], color: CARD_COLORS.ink, letterSpacing: -1 },
  seen: { flex: 1 },
  labelRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  gridArea: { flex: 1, justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: TILE_GAP },
  more: { alignItems: 'center', justifyContent: 'center' },
  moreText: { fontFamily: Type.numeral, fontVariant: ['lining-nums'], fontSize: 84, lineHeight: 88, color: CARD_COLORS.ink },
  blank: { flex: 1, overflow: 'hidden' },
  line: { height: 84, borderBottomWidth: 2, justifyContent: 'flex-end', paddingBottom: 8 },
  notes: { lineHeight: 44 },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  buddy: { flex: 1, maxWidth: 480, gap: 2 },
  buddyName: { fontSize: 54, lineHeight: 64 },
  stamp: { borderWidth: 5, borderRadius: 8, padding: 5, alignSelf: 'center', maxWidth: 480, opacity: 0.88 },
  stampInner: { borderWidth: 2, borderRadius: 4, paddingVertical: 12, paddingHorizontal: 26, alignItems: 'center', gap: 2 },
  stampName: { fontFamily: Type.label, fontSize: 29, lineHeight: 35, letterSpacing: 2.2, textAlign: 'center' },
  stampLine: { fontFamily: Type.label, fontSize: 26, lineHeight: 32, letterSpacing: 1.6, fontVariant: ['lining-nums'] },
  stampSmall: { fontFamily: Type.body, fontSize: 26, lineHeight: 32 },
});

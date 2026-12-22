import { StyleSheet, View } from 'react-native';

import { AREAS, areaOf } from '@/lib/archipelago';
import { RARITY_LABEL, RARITY_ORDER, RARITY_TEXT } from '@/lib/rarity';
import type { Species } from '@/lib/types';

import { CardSpeciesArt } from './card-art';
import { cardDate } from './card-data';
import { BODY_SIZE, CARD_COLORS, CardCanvas, CardStamp, CardText, nameLayout, PALETTES, Sheet } from './card-kit';

export interface DiscoveryCardProps {
  species: Pick<Species, 'id' | 'commonName' | 'scientificName' | 'category' | 'rarity'>;
  /** yyyy-mm-dd the diver first saw it. */
  firstSeenOn: string;
  /** Where they first saw it. */
  siteName?: string;
  /** The order it joined their collection: 1 for the first species. */
  collectionNumber: number;
  /** A line about the species from real data ("Recorded at 4% of Red Sea sites"); left out when absent. */
  observedNote?: string;
  /** 'auto' puts epic and legendary finds on the logbook's cloth cover; the rest are on paper. */
  tone?: 'auto' | 'paper' | 'cloth';
}

const GAP = 30;
const PAD = 34;
const CAPTION = 62;
const TIER = 54;
const NOTE_LINE = 50;
/** Characters of a note that fit one line, with room to spare. */
const NOTE_CHARS = 50;
const linesOf = (text: string) => (text.length > NOTE_CHARS ? 2 : 1);

/**
 * "A new discovery": one species the diver has found, as its plate in the Field guide with the first record's stamp over a corner, its
 * names, tier, when and where they first saw it, and where it sits in their collection. 1080×1350.
 */
export function DiscoveryCard({ species, firstSeenOn, siteName, collectionNumber, observedNote, tone = 'auto' }: DiscoveryCardProps) {
  const great = tone === 'cloth' || (tone === 'auto' && RARITY_ORDER.indexOf(species.rarity) >= RARITY_ORDER.indexOf('epic'));
  const palette = PALETTES[great ? 'cloth' : 'paper'];
  const area = AREAS.find((a) => a.id === areaOf(species.id));
  const note = observedNote?.trim();
  const seen = `First seen ${cardDate(firstSeenOn)}${siteName ? ` · ${siteName}` : ''}`;

  const name = nameLayout(species.commonName);
  const namesHeight = name.lines * name.lineHeight + 8 + TIER;
  const notesHeight = (linesOf(seen) + (note ? linesOf(note) : 0)) * NOTE_LINE + 30;
  // The plate takes what the words leave.
  const sheetHeight = BODY_SIZE.height - namesHeight - notesHeight - 2 * GAP - 12;
  const markHeight = sheetHeight - 2 * PAD - CAPTION;
  const plateWidth = Math.floor(Math.min(BODY_SIZE.width - 2 * PAD - 40, ((markHeight - 44) * 200) / 128));

  return (
    <CardCanvas tone={great ? 'cloth' : 'paper'} eyebrow="A new discovery" gap={GAP}>
      <View style={{ paddingTop: 12 }}>
        <Sheet width={BODY_SIZE.width} height={sheetHeight} lean={0.8} padding={PAD}>
          <View style={[styles.mark, { height: markHeight }]}>
            <CardSpeciesArt species={species} width={plateWidth} />
          </View>
          <View style={styles.caption}>
            <CardText kind="section" style={styles.number}>{`No. ${collectionNumber} in my collection`}</CardText>
            <CardText kind="note" numberOfLines={1} style={styles.latin}>
              {species.scientificName}
            </CardText>
          </View>
        </Sheet>
        <CardStamp words={['First', 'record']} style={great ? styles.inside : styles.stamp} />
      </View>

      <View style={{ height: namesHeight }}>
        <CardText kind="title" numberOfLines={name.lines} style={{ fontSize: name.size, lineHeight: name.lineHeight }}>
          {species.commonName}
        </CardText>
        <View style={styles.tier}>
          <CardText kind="strong" style={{ color: RARITY_TEXT[palette.rarityText][species.rarity] }}>
            {RARITY_LABEL[species.rarity]}
          </CardText>
          {area ? (
            <CardText kind="label" tone="soft" style={styles.area}>
              {`Lives in the ${area.name}`}
            </CardText>
          ) : null}
        </View>
      </View>

      <View style={[styles.notes, { height: notesHeight, borderColor: palette.rule }]}>
        <CardText kind="note" numberOfLines={linesOf(seen)}>
          {seen}
        </CardText>
        {note ? (
          <CardText kind="note" tone="soft" numberOfLines={linesOf(note)}>
            {note}
          </CardText>
        ) : null}
      </View>
    </CardCanvas>
  );
}

const styles = StyleSheet.create({
  // The copper plate's edge, pressed into the sheet.
  mark: { borderWidth: 2, borderColor: CARD_COLORS.edge, alignItems: 'center', justifyContent: 'center' },
  caption: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 24 },
  number: { fontSize: 38, lineHeight: 46, color: CARD_COLORS.print },
  latin: { flexShrink: 1, fontSize: 38, lineHeight: 46, color: CARD_COLORS.print },
  stamp: { top: -14, right: -18 },
  // The red of a stamp is lost on the cover's dark cloth.
  inside: { top: 34, right: 14 },
  tier: { flexDirection: 'row', alignItems: 'baseline', gap: 22, marginTop: 8 },
  area: { fontSize: 38, lineHeight: 46 },
  notes: { borderTopWidth: 2, paddingTop: 24 },
});

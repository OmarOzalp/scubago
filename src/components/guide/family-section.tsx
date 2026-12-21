import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { CARD_GAP } from '@/components/species-card';
import { ThemedText } from '@/components/themed-text';
import { List, ListRow } from '@/components/ui/list';
import { Section } from '@/components/ui/screen';
import { Space } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { CATEGORY_LABEL } from '@/lib/rarity';
import type { Category, Species } from '@/lib/types';

/** What one, and several, of a family are called in a sentence ("1 shark", "23 sharks still to find"). */
const NOUN: Record<Category, readonly [one: string, many: string]> = {
  shark: ['shark', 'sharks'],
  ray: ['ray', 'rays'],
  turtle: ['turtle', 'turtles'],
  mammal: ['mammal', 'mammals'],
  fish: ['fish', 'fish'],
  cephalopod: ['cephalopod', 'cephalopods'],
  macro: ['small animal', 'small animals'],
  reptile: ['reptile', 'reptiles'],
  other: ['other animal', 'other animals'],
};

/** Rows of plates a family shows before it is opened. */
const ROWS_SHOWN = 2;

export type FamilyProps = {
  category: Category;
  /** The family's animals the diver has seen, in the order to show them, and the ones still to find. */
  seen: Species[];
  unseen: Species[];
  columns: number;
  card: (species: Species) => ReactNode;
};

/**
 * A family with animals the diver has seen: their plates (two rows of them), then one line for the rest of it. The line opens the
 * family where it stands, the ones still to find in pencil after the ones seen, and closes it again.
 */
export function FamilySection({ category, seen, unseen, columns, card }: FamilyProps) {
  const [open, setOpen] = useState(false);
  const total = seen.length + unseen.length;
  const shown = open ? [...seen, ...unseen] : seen.slice(0, columns * ROWS_SHOWN);
  const hiddenSeen = seen.length > columns * ROWS_SHOWN;
  const [one, many] = NOUN[category];
  const closed = hiddenSeen ? `All ${total} ${many}` : `${unseen.length} ${unseen.length === 1 ? one : many} still to find`;
  return (
    <Section
      flush
      title={CATEGORY_LABEL[category]}
      accessory={
        <ThemedText type="footnote" themeColor="textSecondary" accessibilityLabel={`${seen.length} of ${total} seen`}>
          {seen.length} of {total}
        </ThemedText>
      }>
      <View style={styles.grid}>{shown.map(card)}</View>
      {total > shown.length || open ? <Disclosure title={open ? `Fewer ${many}` : closed} open={open} onPress={() => setOpen(!open)} /> : null}
    </Section>
  );
}

/** The families the diver has none of yet: a line each ("Rays, 14 to find"), opening to its pencil outlines. */
export function FamilyIndex({ families, card }: { families: { category: Category; unseen: Species[] }[]; card: (species: Species) => ReactNode }) {
  const [open, setOpen] = useState<ReadonlySet<Category>>(new Set());
  const theme = useTheme();
  const toggle = (category: Category) =>
    setOpen((now) => {
      const next = new Set(now);
      if (!next.delete(category)) next.add(category);
      return next;
    });
  return (
    <List>
      {families.flatMap(({ category, unseen }) => {
        const isOpen = open.has(category);
        const row = (
          <ListRow
            key={category}
            title={CATEGORY_LABEL[category]}
            value={`${unseen.length} to find`}
            accessibilityLabel={`${CATEGORY_LABEL[category]}, ${unseen.length} to find`}
            expanded={isOpen}
            trailing={<Icon name="chevronDown" size={16} color={theme.textTertiary} weight="bold" style={isOpen ? styles.flip : undefined} />}
            onPress={() => toggle(category)}
          />
        );
        return isOpen ? [row, <View key={`${category}-plates`} style={[styles.grid, styles.opened]}>{unseen.map(card)}</View>] : [row];
      })}
    </List>
  );
}

/** The line that opens and closes the rest of a family. */
function Disclosure({ title, open, onPress }: { title: string; open: boolean; onPress: () => void }) {
  const theme = useTheme();
  return (
    <List>
      <ListRow
        title={title}
        expanded={open}
        trailing={<Icon name="chevronDown" size={16} color={theme.textTertiary} weight="bold" style={open ? styles.flip : undefined} />}
        onPress={onPress}
      />
    </List>
  );
}

const styles = StyleSheet.create({
  // 12 across; 16 down, since each card ends in a line of text.
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: CARD_GAP,
    rowGap: Space.s4,
  },
  flip: {
    transform: [{ rotate: '180deg' }],
  },
  opened: {
    paddingTop: Space.s1,
    paddingBottom: Space.s5,
  },
});

import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View, type LayoutChangeEvent, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { Icon } from '@/components/icon';
import { SpeciesArt } from '@/components/species-art';
import { mix } from '@/components/ui/color';
import { isHovered, usePressScale } from '@/components/ui/press';
import { Elevation, Engraving, OnFill, Radius, Space, TypeScale } from '@/constants/theme';
import { useSchemeName, useTheme } from '@/hooks/use-theme';
import { RARITY_COLOR, RARITY_LABEL } from '@/lib/rarity';
import type { Species } from '@/lib/types';

/** The space between cards, across and down (the design system's 12 between siblings). */
export const CARD_GAP = Space.s3;

/**
 * How the cards of a grid sit in a column `inner` points wide: three a row on a phone, two when the
 * diver's text size is up by a third or more (a name at that size needs the room), and more on a
 * wide screen.
 */
export function useCardGrid(inner: number): { columns: number; cardWidth: number } {
  const { fontScale } = useWindowDimensions();
  const columns = Math.max(fontScale >= 1.3 ? 2 : 3, Math.min(8, Math.floor(inner / 150)));
  return { columns, cardWidth: cardWidthFor(inner, columns) };
}

/** The width of each of `columns` cards across `inner` points: never less than nothing, however narrow. */
export function cardWidthFor(inner: number, columns: number): number {
  return Math.max(0, Math.floor((inner - CARD_GAP * (columns - 1)) / columns));
}

/**
 * An `onLayout` that hands on the width a grid of cards has. A screen covered by another (the web hides
 * it, and it then measures 0 wide) keeps the width it had: at 0 every card of the field guide was drawn
 * narrower than nothing, 120 "<svg> attribute width: A negative value is not valid (-5.46)" errors, and
 * all of them redrawn for a screen nobody could see.
 */
export function onGridLayout(setInner: (width: number) => void): (event: LayoutChangeEvent) => void {
  return (event) => {
    const width = Math.floor(event.nativeEvent.layout.width);
    if (width > 0) setInner(width);
  };
}

interface Props {
  species: Species;
  width: number;
  /** Times seen; 0 for a species still to find. */
  count: number;
  /** First seen recently: "new" in red italics after the name. */
  isNew?: boolean;
  /** Written there instead ("first", on the page of the dive an animal was first seen on). */
  mark?: string;
  /** The diver has a photo of it: a small camera in the corner of the plate. */
  photo?: boolean;
  /** Lines the name may take before it ends in an ellipsis: 2, or 3 where the card is narrow (a long two-word name). */
  nameLines?: 2 | 3;
  /** Without it the card is a plain, read-only block (the animals just added on the saved screen). */
  onPress?: () => void;
  /** A card that picks (the Log flow's animals): `selected` rings the plate and ticks its corner. */
  selected?: boolean;
  /** How a screen reader takes it: a button (default), or a checkbox when several can be picked. */
  role?: 'button' | 'checkbox';
  /** Read in place of the default sentence ("Reef Manta Ray, uncommon, ...") when the card is for picking. */
  accessibilityLabel?: string;
  /** A line under the name in a colour of its own ("Rare find", in the rarity's text colour). */
  note?: { text: string; color: string };
}

/** A plate's height for its width: the drawings are 200 x 128, with the plate's margin round them. */
const PLATE = 0.74;

/**
 * A species in a grid, as its page in a field guide. Seen: its engraving on a plate of lighter stock laid on the page, with the
 * colour of its rarity along the foot of the plate, like the tab of an identification card. Still to find: only its pencil outline,
 * drawn straight on the page, over a short dash of that colour. The name is under it, two lines at most, always the same height so a grid's rows line up; the words
 * ("Rare, not seen yet", "seen 3 times") are in what a screen reader says.
 */
export function SpeciesCard({ species, width, count, isNew = false, mark = isNew ? 'new' : undefined, photo = false, nameLines = 2, onPress, selected, role = 'button', accessibilityLabel, note }: Props) {
  const scheme = useSchemeName();
  const theme = useTheme();
  const scale = usePressScale();
  const seen = count > 0;
  const rarity = RARITY_LABEL[species.rarity];
  const colour = RARITY_COLOR[species.rarity];
  const label = `${species.commonName}, ${rarity.toLowerCase()}, ${seen ? (count > 1 ? `seen ${count} times` : 'seen once') : 'not seen yet'}${isNew ? ', new' : ''}`;
  // The plates are drawn in ink for paper: at night a seen species still sits on a pale one (lamplit, so it doesn't glare), or a
  // dark animal like a manta would vanish into the page.
  const plate = seen ? (scheme === 'dark' ? mix(theme.text, theme.backgroundElement, 0.24) : theme.backgroundElement) : theme.background;
  const height = Math.round(width * PLATE);
  return (
    <Wrapper
      onPress={onPress}
      accessibilityRole={role}
      aria-checked={role === 'checkbox' ? !!selected : undefined}
      aria-selected={selected}
      accessibilityLabel={accessibilityLabel ?? label}
      style={(state: { pressed: boolean }) => [styles.card, { width }, onPress ? scale(state.pressed, isHovered(state)) : null]}>
      <View testID="plate" style={[styles.plate, { width, height }, seen && { backgroundColor: plate, boxShadow: Elevation.light.card }]}>
        <SpeciesArt species={species} width={Math.round(width * 0.88)} found={seen} paper={plate} />
        <View testID="rarity-edge" style={[styles.edge, !seen && styles.hint, { backgroundColor: colour }]} />
        {photo ? <Icon name="camera" size={14} color={Engraving.ink} style={styles.photo} /> : null}
        {selected ? (
          <>
            <View pointerEvents="none" style={[styles.ring, { borderColor: theme.text }]} />
            <View testID="picked-tick" aria-hidden pointerEvents="none" style={[styles.tick, { backgroundColor: theme.text }]}>
              <Icon name="check" size={14} color={OnFill[scheme].ink} weight="bold" />
            </View>
          </>
        ) : null}
      </View>
      <Text numberOfLines={nameLines} ellipsizeMode="tail" maxFontSizeMultiplier={1.5} style={[styles.name, { color: seen || selected ? theme.text : theme.textSecondary }]}>
        {mark ? [species.commonName, <Text key="mark" style={[styles.mark, { color: theme.stamp }]}> {mark}</Text>] : species.commonName}
      </Text>
      {note ? (
        <Text numberOfLines={1} maxFontSizeMultiplier={1.5} style={[styles.note, { color: note.color }]}>
          {note.text}
        </Text>
      ) : null}
    </Wrapper>
  );
}

/** A button when the card goes somewhere; a plain, readable block when it does not. */
function Wrapper({ onPress, style, children, ...rest }: PressableProps & { style: (state: { pressed: boolean }) => StyleProp<ViewStyle> }) {
  if (onPress) {
    return (
      <Pressable onPress={onPress} style={style} {...rest}>
        {children}
      </Pressable>
    );
  }
  return (
    <View accessible accessibilityLabel={rest.accessibilityLabel} style={style({ pressed: false })}>
      {children as ReactNode}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Space.s2,
  },
  plate: {
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // The colour of its rarity, along the foot of the plate.
  edge: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 3,
    borderBottomLeftRadius: Radius.sm,
    borderBottomRightRadius: Radius.sm,
  },
  // Still to find: a short dash of the same colour, to say what is worth hunting for.
  hint: {
    left: '38%',
    right: '38%',
    height: 2,
  },
  // A picked card: an ink line round the plate, and a tick on its top-right corner.
  ring: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderWidth: 2,
    borderRadius: Radius.sm,
  },
  tick: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 24,
    height: 24,
    borderTopRightRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Written in after the name, in red italics.
  mark: {
    ...TypeScale.scientific,
  },
  photo: {
    position: 'absolute',
    top: Space.s1,
    right: Space.s1,
  },
  note: {
    ...TypeScale.footnoteStrong,
    marginTop: -Space.s1,
  },
  // Two lines are always kept, so every card in a grid is the same height.
  name: {
    ...TypeScale.subheadStrong,
    minHeight: 2 * TypeScale.subheadStrong.lineHeight,
  },
});

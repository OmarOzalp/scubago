import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, Text, View, type AccessibilityState, type StyleProp, type ViewStyle } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { isHovered, pressColorTransition } from '@/components/ui/press';
import { Radius, Size, Space, TypeScale } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Where a row sits in its group: a virtualized list (FlatList) draws the group's corners row by row. */
export type RowPosition = 'only' | 'first' | 'middle' | 'last';

export type ListProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
};

/**
 * Rows ruled straight onto the page, a line above the first, between each and under the last: a ledger, not a card. Put ListRows in
 * it; anything else is laid in as it is. (A long, windowed list gives each ListRow its `position` instead.)
 */
export function List({ children, style }: ListProps) {
  const theme = useTheme();
  const rows = Children.toArray(children).filter(isValidElement) as ReactElement<ListRowProps>[];
  return (
    <View style={[styles.list, { borderColor: theme.rule }, style]}>
      {rows.map((row, index) => (isRow(row) ? cloneElement(row, { separator: index > 0, inGroup: true }) : row))}
    </View>
  );
}

/** A component that draws a ListRow inside (a sighting row) says so with `groupRow = true`, and a List hands it its place. */
function isRow(element: ReactElement<ListRowProps>): boolean {
  return element.type === ListRow || (element.type as { groupRow?: boolean }).groupRow === true;
}

export type ListRowProps = {
  title: string;
  /** The title wraps to two lines where it must (a long name, a link's title); one by default. */
  titleLines?: 1 | 2;
  /** One or two lines under the title (subhead, secondary); up to four for a row that explains something (the help page). */
  subtitle?: string;
  subtitleLines?: 1 | 2 | 3 | 4;
  /** A further short line in a colour of its own (a passport stamp's date, in stamp red). */
  meta?: { text: string; color: string };
  /** An icon tile (40) by icon name, or your own node (a 44 thumbnail). */
  leading?: IconName | ReactNode;
  /** A chevron (default for a row that goes somewhere), a short value, a switch, or nothing. */
  trailing?: 'chevron' | 'none' | ReactNode;
  /** A value on the right ("3 stamps"), before the chevron. */
  value?: string;
  /** The row is a switch: the whole row toggles it, and the switch only shows its state. */
  switchValue?: boolean;
  /** Something under the subtitle (tags saying where a sighting stands). */
  below?: ReactNode;
  onPress?: () => void;
  accessibilityRole?: 'button' | 'link' | 'switch' | 'checkbox' | 'radio';
  /** Defaults to "Title. Subtitle". */
  accessibilityLabel?: string;
  accessibilityHint?: string;
  accessibilityState?: AccessibilityState;
  /** The row opens and closes something under it (a disclosure): read as expanded or collapsed. */
  expanded?: boolean;
  /** Edged in the tint colour (the site whose card is open). */
  selected?: boolean;
  testID?: string;
  /** Set by List: draws the inset hairline above the row. */
  separator?: boolean;
  /** Set by List. */
  inGroup?: boolean;
  /** For a row of a windowed list, outside a List: its place in the group, so it draws the group's corners. */
  position?: RowPosition;
};

/** The one row: leading tile, title (bodyStrong, one line), subtitle, trailing chevron, value or switch. 56 tall at least. */
export function ListRow({
  title,
  titleLines = 1,
  subtitle,
  subtitleLines = 1,
  below,
  meta,
  leading,
  trailing,
  value,
  switchValue,
  onPress,
  accessibilityRole,
  accessibilityLabel,
  accessibilityHint,
  accessibilityState,
  expanded,
  selected = false,
  testID,
  separator = false,
  inGroup = false,
  position,
}: ListRowProps) {
  const theme = useTheme();
  const isSwitch = switchValue !== undefined;
  const tile = typeof leading === 'string' ? <IconTile icon={leading as IconName} /> : (leading ?? null);
  // One slot as wide as a thumbnail (44), so the titles of rows with a tile and rows with a thumbnail line up.
  const lead = tile ? <View style={styles.lead}>{tile}</View> : null;
  const end = isSwitch ? (
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {/* (react-native-web's switch has a knob colour of its own for "on") */}
      <Switch value={switchValue} onValueChange={onPress} trackColor={{ true: theme.textSecondary, false: theme.rule }} thumbColor={theme.backgroundElement} {...({ activeThumbColor: theme.backgroundElement } as object)} />
    </View>
  ) : trailing === 'none' ? null : trailing === undefined || trailing === 'chevron' ? (
    onPress ? <Icon name="chevronRight" size={16} color={theme.textTertiary} weight="bold" /> : null
  ) : (
    trailing
  );
  // On the page (in a List, or a windowed list's row) the words start at the page's own margin, and only a press shows the row's
  // ends, a little past them. In a slip of its own (a search panel, a sheet) a row keeps the slip's margin.
  const onPage = inGroup || position !== undefined;
  const showSeparator = separator || position === 'middle' || position === 'last';
  const body = (
    <>
      {showSeparator ? <View style={[styles.hairline, onPage && styles.hairlineOnPage, { backgroundColor: theme.rule }]} /> : null}
      {lead}
      <View style={styles.text}>
        <Text numberOfLines={titleLines} maxFontSizeMultiplier={1.6} style={[styles.title, { color: theme.text }]}>
          {title}
        </Text>
        {subtitle ? (
          <Text numberOfLines={subtitleLines} maxFontSizeMultiplier={1.6} style={[styles.subtitle, { color: theme.textSecondary }]}>
            {subtitle}
          </Text>
        ) : null}
        {meta ? (
          <Text numberOfLines={1} maxFontSizeMultiplier={1.6} style={[styles.subtitle, { color: meta.color }]}>
            {meta.text}
          </Text>
        ) : null}
        {below}
      </View>
      {value ? (
        <Text numberOfLines={1} style={[styles.value, { color: theme.textSecondary }]}>
          {value}
        </Text>
      ) : null}
      {end}
      {selected ? <View pointerEvents="none" style={[styles.selected, { borderColor: theme.field }]} /> : null}
    </>
  );
  const label = accessibilityLabel ?? (subtitle ? `${title}. ${subtitle}` : title);
  if (!onPress) {
    return (
      <View testID={testID} accessible accessibilityLabel={label} style={[styles.row, onPage && styles.rowOnPage]}>
        {body}
      </View>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      testID={testID}
      accessibilityRole={isSwitch ? 'switch' : (accessibilityRole ?? 'button')}
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      aria-checked={accessibilityRole === 'checkbox' || accessibilityRole === 'radio' ? selected : undefined}
      aria-expanded={expanded}
      accessibilityState={isSwitch ? { checked: switchValue, ...accessibilityState } : { ...(selected ? { selected: true } : null), ...(expanded !== undefined ? { expanded } : null), ...accessibilityState }}
      style={(state) => [
        styles.row,
        onPage && styles.rowOnPage,
        pressColorTransition,
        // Under the mouse (web) a row tints a breath; pressed, it takes the pressed colour.
        { backgroundColor: state.pressed ? theme.backgroundSelected : isHovered(state) ? theme.hover : 'transparent' },
      ]}>
      {body}
    </Pressable>
  );
}

/** The sign at the start of a row, in a 40 slot: the icon alone, drawn on the paper. */
export function IconTile({ icon, tone = 'action', size = Size.iconTile }: { icon: IconName; tone?: 'action' | 'log' | 'fresh' | 'neutral'; size?: number }) {
  const theme = useTheme();
  const ink = tone === 'log' || tone === 'fresh' ? theme.stamp : tone === 'neutral' ? theme.textTertiary : theme.textSecondary;
  return (
    <View aria-hidden style={[styles.tile, { width: size, height: size }]}>
      <Icon name={icon} size={Math.round(size * 0.6)} color={ink} />
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.s3,
    minHeight: Size.rowMin,
    paddingVertical: Space.s3,
    paddingHorizontal: Space.s4,
  },
  rowOnPage: {
    marginHorizontal: -Space.s2,
    paddingHorizontal: Space.s2,
  },
  hairline: {
    position: 'absolute',
    top: 0,
    left: Space.s4,
    right: Space.s4,
    height: 1,
  },
  hairlineOnPage: {
    left: Space.s2,
    right: Space.s2,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...TypeScale.bodyStrong,
  },
  subtitle: {
    ...TypeScale.subhead,
  },
  value: {
    ...TypeScale.subhead,
    flexShrink: 0,
  },
  selected: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderWidth: 2,
  },
  lead: {
    width: Size.thumb,
    alignItems: 'flex-start',
  },
  tile: {
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

/**
 * Field Journal: ScubaGo's design system (v3, docs/design.md). A naturalist's journal still being written: parchment pages,
 * engraved plates and prints on lighter stock, brown-black ink, and one red. The paper and the ink are quiet so that the
 * colour on a screen is the animals' and the island's. The dark scheme is the same journal by lamplight: umber pages, pale ink.
 *
 * Every size on a screen comes from here (TypeScale, Space, Radius, Size, Elevation, Motion); screens never
 * write a literal font size, font family, corner radius, shadow or hex colour (src/__tests__/design-tokens.test.js).
 *
 * Contrast (WCAG AA, 4.5:1 for text), measured with the WCAG formula on each scheme's `background` (page)
 * and `backgroundElement` (stock): the figures are in the comments as page / stock.
 */

import '@/global.css';

import { Platform } from 'react-native';

import { PageColor, PaperColor } from '@/constants/page-color';

export const Colors = {
  light: {
    // ── Paper and ink ─────────────────────────────────────────────────────────────────────────
    /** Brown-black ink: titles and body text (13.0 / 14.8). */
    text: '#2A221A',
    /** Sepia: subtitles, meta, labels, icons at rest (6.5 / 7.4; 5.7 on backgroundSelected). */
    textSecondary: '#6A4B32',
    /** Pencil: placeholders, chevrons, disabled (3.4 / 3.8): never essential text. */
    textTertiary: '#8E7B63',
    /** The page: parchment. Drawn with its grain by `Paper` (src/components/ui/paper.tsx). */
    background: PageColor.light,
    /** Lighter stock laid on the page: prints, plates, slips, inputs, sheets. */
    backgroundElement: PaperColor['stock-light'],
    /** Pressed and selected; sunken fills. */
    backgroundSelected: '#E7DBC1',
    /** The edge of a slip or a quiet outlined button. */
    cardBorder: '#CDBC9C',
    /** Ruled lines between rows and facts. */
    rule: '#CDBC9C',
    /** The edge of a field: a box means "write here" (6.5 / 7.4). */
    field: '#6A4B32',
    // ── What a colour means ───────────────────────────────────────────────────────────────────
    /** Links, selected icons: a warm dark sepia (8.6 / 9.8; 7.9 on actionSoft). */
    tint: '#5A3820',
    /** The one main action on a screen (5.0 / 5.7 against the paper); `OnFill.action` text on it is 5.7:1. */
    action: '#AB3F28',
    /** A soft selection; `tint` text on it is 7.9:1. */
    actionSoft: '#EADFC6',
    /** Progress and highlights (decorative fill, never text). */
    progress: '#6A4B32',
    /** Log a dive: the same red as `action`, never both on one screen. */
    log: '#AB3F28',
    logSoft: '#F3DFD0',
    /** Gold leaf: a star, a completed set (a fill; ink text on it is 7.9:1). What is new says so in `stamp` red. */
    fresh: '#E0AE4C',
    /** Notices; ink text on it is 12.9:1. */
    freshSoft: '#F8E8BF',
    /** The logbook's cloth cover and other dark panels; cream text on it is 10.4:1. */
    twilight: '#23404F',
    /** Deep water panels; cream text on it is 8.7:1. */
    deep: '#1F4F60',
    /** Rubber-stamp ink, and "new" or "first" as text (5.4 / 6.1). */
    stamp: '#A53A26',
    /** The violet of a dive centre's stamp pad (7.0 / 8.0). */
    violet: '#5A4385',
    /** The soft colour inside a duotone icon. */
    wash: '#E2CC9F',
    /** The table the Logbook's book lies on: a shade under the page, so a sheet's edge and shadow show. */
    desk: '#DDCDAC',
    /** A row under the mouse (web): a breath of the pressed colour. */
    hover: '#EBE0C8',
    /** Errors and destructive actions (7.6 / 8.6). */
    danger: '#8C1C1C',
    dangerSoft: '#F2DACF',
  },
  dark: {
    /** (14.5 / 13.0) */
    text: '#F1E7D3',
    /** (8.9 / 8.0) */
    textSecondary: '#CDB492',
    /** (5.1 / 4.5) */
    textTertiary: '#9A866A',
    background: PageColor.dark,
    backgroundElement: PaperColor['stock-dark'],
    backgroundSelected: '#352C22',
    cardBorder: '#4B3F31',
    rule: '#4B3F31',
    field: '#9A866A',
    /** (11.2 / 10.0; 9.0 on actionSoft) */
    tint: '#E7C99A',
    /** `OnFill.action` text on it is 4.9:1. */
    action: '#B9482F',
    actionSoft: '#33291E',
    progress: '#CDB492',
    log: '#B9482F',
    logSoft: '#45281E',
    fresh: '#D9A441',
    /** Pale ink on it is 10.5:1. */
    freshSoft: '#3D3018',
    twilight: '#223C49',
    deep: '#1D4655',
    /** (7.3 / 6.5) */
    stamp: '#F08A6C',
    violet: '#C3B1EA',
    wash: '#5E4A2C',
    /** The Logbook's table: deeper than the page. */
    desk: '#110E0B',
    hover: '#2C241B',
    /** (8.7 / 7.8) */
    danger: '#FF9A8A',
    dangerSoft: '#45211D',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;
export type Scheme = 'light' | 'dark';

/** Text that sits on a coloured fill, per scheme. */
export const OnFill = {
  light: { action: '#FFF8EE', log: '#FFF8EE', fresh: '#2A221A', twilight: '#FFF8EE', deep: '#FFF8EE', ink: '#FCF8EE' },
  dark: { action: '#FFF8EE', log: '#FFF8EE', fresh: '#1B1713', twilight: '#FFF8EE', deep: '#FFF8EE', ink: '#1B1713' },
} as const;

/**
 * The type families (loaded in the root layout). Each weight is its own family, so styles set
 * `fontFamily` and never `fontWeight` (Android would otherwise fall back to a system face).
 */
export const Type = {
  /** IM Fell English: titles, where the journal speaks (a screen's title, a section's, an animal's name). Printed, never handwritten. */
  display: 'IMFellEnglish_400Regular',
  /** The figures inside a Fell title: Fell's own are old style, and its 1 reads as an I. */
  numeral: 'Alegreya_500Medium',
  /** Alegreya italic: what somebody wrote (a note, a caption), scientific names, and "new" or "first" in red. */
  displayItalic: 'Alegreya_500Medium_Italic',
  /** Alegreya Sans: everything you tap or read. */
  body: 'AlegreyaSans_500Medium',
  bodySemiBold: 'AlegreyaSans_700Bold',
  bodyBold: 'AlegreyaSans_700Bold',
  bodyHeavy: 'AlegreyaSans_800ExtraBold',
  /** What a stamp or a code is set in. */
  label: 'AlegreyaSans_800ExtraBold',
} as const;

type TextToken = { fontFamily: string; fontSize: number; lineHeight: number; letterSpacing: number; fontVariant?: ('lining-nums' | 'tabular-nums')[] };
const t = (fontFamily: string, fontSize: number, lineHeight: number, letterSpacing = 0): TextToken => ({ fontFamily, fontSize, lineHeight, letterSpacing });
/** Alegreya Sans with figures as tall as its capitals (its own are old style) and all one width, so columns of them line up. */
const sans = (fontFamily: string, fontSize: number, lineHeight: number, letterSpacing = 0): TextToken => ({ ...t(fontFamily, fontSize, lineHeight, letterSpacing), fontVariant: ['lining-nums', 'tabular-nums'] });

/**
 * The type scale, nothing under 13. Fell for titles, Alegreya Sans for the rest (it runs small, so its sizes are a point
 * or so over a system face's). `hero` is for reward and celebration screens only.
 */
export const TypeScale = {
  hero: t(Type.display, 46, 50, -0.6),
  /** A tab screen's title; the title of a pushed page. */
  display: t(Type.display, 36, 40, -0.4),
  /** The name on a detail hero, sheet titles, reward moments. */
  title: t(Type.display, 26, 30, -0.2),
  /** Printed at the foot of a plate: its number in the guide. */
  plate: t(Type.display, 16, 22),
  /** A section's title. */
  section: t(Type.display, 23, 28, -0.1),
  /** Big numbers (stats). */
  figure: sans(Type.bodyBold, 26, 30),
  /** Bar titles, card titles. */
  headline: sans(Type.bodyBold, 19, 24),
  /** Reading text. */
  body: sans(Type.body, 17, 24),
  /** Row titles; button labels use `button`. */
  bodyStrong: sans(Type.bodySemiBold, 17, 23),
  button: sans(Type.bodyBold, 18, 23),
  /** Secondary reading text in cards. */
  callout: sans(Type.body, 16, 22),
  /** What the diver wrote: a note, in italics. */
  note: t(Type.displayItalic, 18, 26),
  /** Scientific names, and a caption pencilled beside a print. */
  scientific: t(Type.displayItalic, 16, 22),
  /** Row subtitles, helper text. */
  subhead: sans(Type.body, 15, 20),
  /** Segmented labels, species names on cards. */
  subheadStrong: sans(Type.bodySemiBold, 15, 19),
  /** Meta, captions, counts. */
  footnote: sans(Type.body, 14, 19),
  /** Chips, tags, tab labels, field labels. */
  footnoteStrong: sans(Type.bodySemiBold, 14, 18),
  /** A stamp's letters, or a page's "No.": spaced capitals, on stamps and the logbook's numbering only. */
  stamp: sans(Type.label, 13, 17, 0.8),
  /** A code to read out and send (a buddy code): large and spaced. */
  ticket: sans(Type.label, 28, 34, 3),
} as const;
export type TypeName = keyof typeof TypeScale;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

/**
 * The 4-pt grid. Screen gutter s4 (16); between sections s8 (32); a section header sits s3 (12) above its
 * content; between sibling cards s3; card padding s4; row vertical padding s3.
 */
export const Space = {
  s1: 4,
  s2: 8,
  s3: 12,
  s4: 16,
  s5: 20,
  s6: 24,
  s8: 32,
  s12: 48,
} as const;

/** The old spacing names (unmigrated code): kept compiling, on the same grid. */
export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

/**
 * Corner radii: paper is cut, not moulded, so everything is close to square. (`pill`, `xs` and `round` are older names.) The only
 * round thing in the app is a rubber stamp: round means a record.
 */
export const Radius = {
  /** Tags, thumbnails, icon tiles. */
  sm: 2,
  /** Buttons, inputs, slips. */
  md: 3,
  lg: 3,
  /** Sheets and dialogs. */
  xl: 6,
  /** Chips, progress bars: a slip's own corner now. */
  pill: 3,
  xs: 2,
  round: 3,
} as const;

/** Control heights and hit targets. */
export const Size = {
  /** The least a finger is asked to hit. */
  hit: 44,
  buttonLg: 52,
  buttonMd: 44,
  input: 52,
  chip: 36,
  rowMin: 56,
  /** The soft square under a pressed icon button (its hit area is `hit`). */
  iconButton: 40,
  /** The slot for an icon at the start of a row. */
  iconTile: 40,
  /** A thumbnail at the start of a row. */
  thumb: 44,
  /** Icons in rows and buttons; in the tab bar and headers. */
  icon: 22,
  iconBar: 24,
  segmented: 40,
  tag: 24,
  progress: 4,
  /** The Log slip in the tab bar: as wide as this, two thirds as high. */
  tabBarLog: 60,
} as const;

/**
 * Paper on paper: a slip's edge is a hair of shadow, and a little more under its lower edge where it lifts. `raised` is for what
 * floats (the Log button, sheets, controls over the water). In the dark a slip has a hairline instead, and raised a black shadow.
 */
export const Elevation: Record<Scheme, { card: string | undefined; raised: string; cardBorder: boolean }> = {
  light: {
    card: '0px 1px 1px rgba(42, 34, 26, 0.18), 0px 8px 18px -12px rgba(42, 34, 26, 0.45)',
    raised: '0px 2px 3px rgba(42, 34, 26, 0.20), 0px 14px 26px -12px rgba(42, 34, 26, 0.50)',
    cardBorder: false,
  },
  dark: {
    card: undefined,
    raised: '0px 2px 4px rgba(0, 0, 0, 0.45), 0px 14px 28px -10px rgba(0, 0, 0, 0.70)',
    cardBorder: true,
  },
};

/** The old shadow names (unmigrated code), mapped onto Elevation: no more dark outline round the coral button. */
export const Shadow = {
  light: { card: Elevation.light.card as string, raised: Elevation.light.raised, coral: Elevation.light.raised },
  dark: { card: '0px 0px 0px 1px #4B3F31', raised: Elevation.dark.raised, coral: Elevation.dark.raised },
} as const;

/** Calm motion: nothing bounces. Durations in ms; `easing` is cubic-bezier(.2,.8,.2,1). */
export const Motion = {
  press: 120,
  standard: 200,
  easing: [0.2, 0.8, 0.2, 1] as const,
  /** Press feedback for cards and buttons (rows darken to backgroundSelected instead). */
  pressScale: 0.98,
} as const;

/**
 * What is drawn over the island scene's own water (the same in both schemes, src/components/home/three): slips of the journal's
 * stock with its ink, and the paler veil a one-time tip sits on.
 */
export const OnWater = {
  day: { sky: '#8DE5E9', sea: '#078A9D', light: '#FFED9E' },
  sunset: { sky: '#F6A46E', sea: '#285A73', light: '#FFF3B2' },
  night: { sky: '#14234F', sea: '#0B5075', light: '#A0FCF3' },
  ink: '#2A221A',
  veil: 'rgba(252, 248, 238, 0.86)',
  /** A control or toast drawn over the water (the explorer's buttons, a level-up note): nearly opaque, so its text reads on any water. */
  panel: 'rgba(252, 248, 238, 0.97)',
  /** Island names and their connecting lines over bright shallows. */
  marker: 'rgba(8, 32, 52, 0.91)',
  /** A round button on that dark panel (Zen Mode's pause and sound). */
  key: 'rgba(255, 255, 255, 0.12)',
  leader: 'rgba(195, 255, 246, 0.7)',
  /** The ink's quiet partner (sepia), for a second line on a panel. */
  inkSoft: '#6A4B32',
  /** The warm accent of a "New" mark on a panel (text and dot). */
  accent: '#A53A26',
} as const;

/** What is printed on a plate's own pale sheet, the same by day and by lamplight (journal/plate.tsx): its ink, and the edge the copper pressed into it. */
export const Engraving = {
  ink: '#5A4430',
  /** The outline of an animal still to find, on paper and by lamplight. */
  pencil: '#7D7563',
  pencilOnDark: '#9C9381',
  edge: 'rgba(107, 74, 47, 0.24)',
  pressed: 'inset 1.5px 1.5px 2px rgba(42, 34, 26, 0.07)',
} as const;

/** The dimmer behind a dialog (the calendar, a menu): ink at half strength, the same in both schemes. */
export const Scrim = 'rgba(27, 21, 15, 0.55)';

/** Height of the custom tab bar (above the home indicator). */
export const TabBarHeight = 64;
/** How far the raised "Log dive" button reaches above the tab bar: tab screens leave this much room. */
export const TabBarOverhang = 24;
export const MaxContentWidth = 720;

/**
 * The web laid out for the window (docs/design.md, "On the web"). `compact` is a phone (and every native
 * build, whatever its size): the app exactly as it is on a phone. `medium` (a tablet, a small laptop window)
 * and `wide` (a laptop or desktop) get the top bar, wider pages and dialogs.
 */
export const Breakpoints = { medium: 744, wide: 1180 } as const;

/** The page's column, per breakpoint: how wide it may grow, and its side gutter. */
export const PageLayout = {
  compact: { maxWidth: MaxContentWidth, gutter: Space.s4 },
  medium: { maxWidth: 1200, gutter: Space.s6 },
  wide: { maxWidth: 1200, gutter: Space.s8 },
} as const;

/** A page meant to be read (You, help, credits, a badge): a comfortable line length on a wide screen. */
export const ReadingWidth = 720;
/** The web's top bar (medium and wide): its height under the browser's own chrome. */
export const TopBarHeight = 64;
/** A dialog on a wide screen (sign in, a buddy code, a form); the Log flow's is wider, for its grid of animals. */
export const DialogWidth = { regular: 600, wide: 880 } as const;

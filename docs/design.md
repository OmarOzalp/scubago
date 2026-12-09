# Tide: ScubaGo's design system (v2)

ScubaGo should look like a calm, careful product: crisp, consistent and rounded, with the ocean as its
identity (the island, lagoon teal, coral for logging, navy ink). Every screen is built from **one set of
tokens** and **one set of primitives**; a screen never invents its own size, colour or style.

Open **`/design`** (not linked from the app) to see every primitive in its states, in the scheme the
phone is in. Look at it, light and dark, before and after changing a primitive.

## Rules

1. **One of each.** One page colour, one card, one row, one button family, one chip, one input, one
   header pattern. If a screen needs something new, add it to `src/components/ui/` and the gallery.
2. **A surface is lifted by colour and a soft shadow, never a border and a shadow together.** In dark,
   cards have a hairline and no shadow.
3. **Colour carries meaning.** Lagoon = act. Coral = log a dive (only). Sun = new. Rarity colours =
   rarity. Nothing else is coloured.
4. **Serif only where the app speaks as a title**: screen titles, the name on a detail page, big figures.
   Everything you tap or read is Figtree. Italic Fraunces only for scientific names.
5. **A 4-pt grid, and every value from a token.** No literal `fontSize`, `fontFamily`, `borderRadius`,
   hex colour or `boxShadow` in a screen or component: `src/__tests__/design-tokens.test.js` fails on them.
6. **Calm motion.** 120 to 200 ms, eased, nothing bounces; nothing moves under Reduce Motion.
7. **44 to hit**, always (a chip looks 36 and is 44; an icon button looks 40 and is 44).
8. **No text cut mid-word.** Two lines and an ellipsis at the end, or let it wrap.

## Tokens (`src/constants/theme.ts`)

| Token | What |
| --- | --- |
| `Colors[scheme]` | `background` (page: sea mist `#F3F6F8` / night `#0B1524`), `backgroundElement` (cards, rows, inputs, bars), `backgroundSelected` (pressed, sunken fills), `cardBorder` / `rule` (hairlines), `text`, `textSecondary`, `textTertiary` (placeholders, chevrons; never essential text), `tint` (links, coloured text), `lagoon` + `lagoonSoft`, `coral` + `coralSoft`, `sun` + `sunSoft`, `danger` + `dangerSoft`, `turquoise` (progress), `twilight`, `deep`, `stamp`, `wash`. Contrast figures are in the comments. Read them with `useTheme()`. |
| `OnFill[scheme]` | Text on a filled colour (`lagoon`, `coral`, `sun`, `ink` for a navy chip…). |
| `TypeScale` | `display` 30/36 serif, `title` 22/28 serif, `figure` 28/32 serif, `headline` 17/22, `body` 16/22, `bodyStrong` 16/22 (600), `button` (700), `callout` 15/20, `subhead` 14/19, `subheadStrong` 14/18, `footnote` 13/18, `footnoteStrong` 13/18, `scientific` (italic serif, callout size), `hero` (display x1.4, reward screens only), `stamp` (Courier Prime 13, a stamp or a page's "No."), `ticket` (Courier Prime 26, a code to send). Nothing under 13. |
| `Space` | `s1` 4, `s2` 8, `s3` 12, `s4` 16, `s5` 20, `s6` 24, `s8` 32, `s12` 48. Gutter 16; sections 32 apart; a section's header 12 above its content; sibling cards 12 apart; card padding 16; row padding 12. |
| `Radius` | `sm` 10 (tags, thumbnails, icon tiles), `md` 14 (buttons, inputs, art tiles), `lg` 20 (cards, grouped lists), `xl` 28 (sheets, hero panels), `pill`. |
| `Size` | `hit` 44, `buttonLg` 52, `buttonMd` 44, `input` 52, `chip` 36, `rowMin` 56, `iconButton` 40, `iconTile` 40, `thumb` 44, `icon` 22, `iconBar` 24. |
| `Elevation[scheme]` | `card` and `raised` shadows (`raised` for what floats: the Log button, sheets, a card over the map). |
| `Motion` | `press` 120 ms, `standard` 200 ms, the easing, and the 0.98 press scale. |
| `OnWater` | What is drawn over the island scene's own water (the same in both schemes): `ink` and `inkSoft` for text, `veil` for a one-time tip, `panel` for a control or toast (the explorer's buttons and island list, the level-up note, the "New" tag), `accent` for the warm "New" mark. A panel is lifted by `Elevation.light` and has no border. |
| `Scrim` | The dim behind a sheet or dialog (the More menu). |
| `PageColor` | The page colour on its own (`src/constants/page-color.ts`), so the web's HTML shell paints it before the app starts. |

`ThemedText` takes the scale's names (`<ThemedText type="headline">`). The old names still compile and
draw as v2 styles: `small` = subhead, `smallBold` = subheadStrong, `heading` = headline, `caption` =
callout, `label` = footnoteStrong (secondary), `number` = figure, `subtitle` = title. New code uses the
new names.

## Primitives (`src/components/ui/`)

Import each from its own file (`@/components/ui/button`), or several from `@/components/ui`. Each is
typed, named for screen readers, 44 to hit, and drawn for light and dark.

| Primitive | Props (the main ones) | Use |
| --- | --- | --- |
| `Screen` | `kind` `'tab' \| 'pushed' \| 'modal'`, `scroll`, `width` `'reading' \| 'page'` (web only), `contentStyle`, `scrollRef`, ScrollView props | Every screen. Page colour, safe areas, 16 gutter, 16 between blocks, room for the tab bar. On the web at medium and wide, see "On the web". |
| `ScreenTitle` | `title`, `subtitle?`, `actions?` (IconButtons), `accessory?` (beside the title) | A screen's `display` title; actions centre on its first line. A pushed page prints it 8 under the bar. |
| `Section` | `title`, `action?` `{ label, onPress, accessibilityLabel? }`, `accessory?`, `flush?` | A headline over content, 12 above it, 32 from what came before (`flush` drops the extra 16). |
| `Card` | `padded`, `level` `'card' \| 'raised'`, `onPress?`, a11y props, `style` | The one card. With `onPress` it is one button and scales to 0.98. |
| `List`, `ListRow` | Row: `title`, `subtitle?`, `subtitleLines` (1 to 4: a row that explains), `meta?` `{ text, color }`, `leading?` (icon name for a 40 tile, or a 44 thumbnail node), `trailing?` (`'chevron'` default, `'none'`, a node), `value?`, `switchValue?`, `onPress`, `selected`, `position?`, `titleLines?` (2 lets a name or a link's title wrap at a space), `below?` (tags or lines under the subtitle), `expanded?` (a disclosure row), `accessibilityRole` may be `checkbox` or `radio` | One grouped card of rows with inset hairlines. Replaces "a bordered card per row". In a FlatList give each row its `position` (`first`/`middle`/`last`/`only`). A switch row is one switch. |
| `IconTile` | `icon`, `tone` `'lagoon' \| 'coral' \| 'sun' \| 'neutral'`, `size` | The 40 tile at the start of a row (soft fill, icon in tint). |
| `Button` | `title`, `onPress`, `variant` `'primary' \| 'log' \| 'secondary' \| 'plain' \| 'destructive' \| 'destructivePlain'`, `size` `'lg' \| 'md'`, `icon?`, `loading?`, `disabled?` | The one button family. `log` only for logging a dive. Stretches in a column, sizes to its label in a row. |
| `IconButton` | `icon`, `onPress`, `accessibilityLabel` (required), `on` `'page' \| 'bar'`, `disabled?` | 40 round, 44 to hit. `page`: white with a card shadow; `bar`: plain, on a bar or a card. |
| `Chip`, `ChipRow` | Chip: `label`, `selected`, `onPress`, `count?`, `dot?`, `scheme?`, `role?` (`radio` / `checkbox` for a field's choices). Row: `accessibilityLabel`, `fade?`, `centered?`, `wrap?` (wraps instead of scrolling: a website's filter row), `ref` | The one chip (pill 36; selected is filled with the ink colour). A ChipRow scrolls sideways to the screen's edges with a soft fade. |
| `Segmented` | `options`, `value`, `onChange`, `accessibilityLabel`, `kind` `'tabs' \| 'choice'` | Sunken track, white thumb. |
| `TextField` | `label`, `helper?`, `error?`, `invalid?` (danger edge, message shown elsewhere), `labelHidden?`, `labelAccessory?`, `inputStyle?` (the typed text's look: a code, big and centred), TextInput props | Label above, 52 high, tint ring while focused, error announced. |
| `SearchField` | `value`, `onChangeText`, `placeholder`, `onSubmit?`, `onCancel?`, `onPress?` (a button that opens the search) | Sunken, no border, magnifier, a clear button once something is typed. |
| `Tag` | `label`, `tone` `'neutral' \| 'lagoon' \| 'coral' \| 'sun' \| 'danger'`, or `color` + `text` (rarity), `dashed?` | A 24 pill naming a state. "New" is `tone="sun"`. |
| `ProgressBar`, `ProgressRing` | `fraction`, `accessibilityLabel`, `max`, `now` (bar); `label?` (ring) | 6 high, turquoise on a sunken track. |
| `Notice` | `children`, `icon?`, `onDismiss?` | A banner on sunSoft that the diver can close. |
| `EmptyState` | `icon`, `title`, `message?`, `action?` | A 56 tile, a headline, one line, one button. No dashed boxes. |
| `TabBar` | (expo-router's tab bar props) | White bar, hairline, 24 icons, selected in tint with a filled icon, the raised coral Log circle. |
| `SpeciesCard` (`src/components/species-card.tsx`) | `species`, `width`, `count`, `isNew?`, `nameLines?` (2, or 3 in a narrow card), `onPress?` (none: a read-only block), `selected?` + `role?` (a card that picks: lagoon ring and a tick), `note?` (a coloured line under the name) | A square art tile (seen: soft rarity tint, full art; still to find: a white surface with a hairline and the pencil outline, never a grey fill, which reads as loading), the rarity dot, a "New" tag on the corner, and the name in two lines (`nameLines={3}` in a narrow card) that never break inside a word. Grids use `useCardGrid` and `CARD_GAP`. |

The Log flow's own pieces (`src/components/dive/`): `BottomBar` (the pinned action strip: a white surface with a hairline, like the tab bar), `FactRow` (icon, label, value: the rows of a card of facts), `ChoiceChips` (a field's choices as chips), and `FieldLabel` (`form-field.tsx`: the small label over a group of controls). `FormField` is `TextField` under its older name.

| `Grid` (`ui/grid.tsx`) | `columns` `{ compact, medium?, wide? }`, `gap?`, `rowGap?` | Equal columns per breakpoint (Sets' cards: 1, 2, 3 across). |
| `Columns` (`ui/grid.tsx`) | `start`, `end`, `startShare?` (0.42) | A detail page's two columns on a website (a species, a site). |
| `TopBar`, `SiteFooter`, `WebFrame` | (none: the root stack's `screenLayout` draws them) | The website's chrome; see "On the web". |

Helpers: `useSurface()` (the card surface as a style, for a surface that isn't a Card, such as the map's
frame), `usePressScale()` (press feedback for a custom pressable), `continuous` (iOS squircle corners).

The old journal pieces (`journal/chip`, `journal/tag`, `journal/progress-bar`, `journal/paper`, `journal/screen`
(`ScreenHeader`/`SectionHeader`), `journal/link-row`, `journal/tab-bar`, `ocean-button`, the old `segmented`) are gone:
every screen builds from the primitives above. `journal/icon-button`, `Ledger`, `Disclosure`, the stamp and `NewBadge`
remain, as drawn pieces of the logbook rather than shared controls.

## How to build (or migrate) a screen

1. Wrap it in `<Screen kind=…>` and start with a `ScreenTitle` (tab screens and pushed pages) or rely on
   the stack's bar title (modals). Stack options live in `src/app/_layout.tsx`: page-colour bar, no
   shadow, a back chevron, a Figtree headline for a modal's title; a pushed page sets `headerTitle: ''`
   and prints its own `ScreenTitle`.
2. Group content into `Section`s; lists of things are one `List` of `ListRow`s, never a card per row.
3. Use `Button` for actions (one primary per screen at most), `Chip`s in a `ChipRow` for filters,
   `SearchField` / `TextField` for input, `Tag` for states, `EmptyState` when there is nothing yet.
4. Text: `ThemedText` with a scale name, or `TypeScale.x` spread into a style. Colours from `useTheme()`.
   Spacing from `Space`, sizes from `Size`, radii from `Radius`.
5. Take the file off `src/__tests__/design-tokens.allowlist.json` (the test fails while a clean file is
   still listed), keep accessible names and test ids as they were, and run the screen's tests.
6. Look at it: build the web app and screenshot it light and dark (`/design` too). Check alignment to
   the grid, gutters, no text cut mid-word, equal card heights, no border with a shadow, the title's place.

## What stays its own

Drawing code keeps its own fixed sizes and colours and is exempt from the token test: the 3D scenes
(`src/components/home/three/`), the species plates and art (`src/lib/plates/`, `species-art.tsx`,
`island-art.tsx`), the share cards (`src/components/share/card-*`, their fixed `CARD_COLORS` keep the
paper look), the passport stamp motif (`journal/stamp.tsx`), badge emblems and medals.

## Species art

Every species has its own plate, drawn like a hand-tinted engraving (see [species-plates.md](species-plates.md));
a species still to find is the same plate as a pencil outline. On a `SpeciesCard` the plate sits on its
tile; a diver's own species keeps its group's drawing.

## Navigation

Five tabs drawn by the app on a phone (and in a browser window as narrow as one; a website has the top bar instead, see "On the web"): Home, Sites, the raised coral **Log** button, Logbook and
Field guide (`TabBar`). The Logbook keeps its book of paper sheets on a desk
(`src/components/logbook/`); it is drawn, like the stamps, and is not a list screen.

## On the web

ScubaGo is also a website (scuba-go.com, the Expo web build). A browser window as narrow as a phone gets the
phone app exactly as it is; a wider one gets the same screens laid out as a website. Native builds are always
the phone app, whatever the device.

### Breakpoints (`src/hooks/use-layout.ts`, tokens in `theme.ts`)

| Breakpoint | Window | What changes |
| --- | --- | --- |
| `compact` | under 744 (`Breakpoints.medium`), and every native build | Nothing: the tab bar, one 720 column with the 16 gutter, sheets that fill the screen. |
| `medium` | 744 to 1179 | The top bar, no tab bar, pages up to 1200 wide with a 24 gutter, dialogs, the footer. |
| `wide` | 1180 and up (`Breakpoints.wide`) | As medium, with a 32 gutter and room for side columns (Home's side column, Sites' list and pane). |

- `useBreakpoint()`: `'compact' | 'medium' | 'wide'`, following the window. `useLayout()`: `{ breakpoint, desktop
  (medium or wide), wide, gutter, maxWidth }`. `useResponsive({ compact, medium?, wide? })` picks a value (medium
  falls back to compact, wide to medium). `PageLayout`, `ReadingWidth` (720), `TopBarHeight` (64) and `DialogWidth`
  (600, the Log flow and 3D viewer 880) are the tokens.
- The web's pages are pre-rendered for a phone, so React hydrates as `compact` and the real breakpoint follows at
  once; the HTML shell (`+html.tsx`) keeps a wide window's page hidden until `<html data-layout>` is set, so the
  phone layout never flashes on a laptop.
- A screen keeps its place in the React tree at every width (only styles and what is around it change), so a
  resize across a breakpoint, or the page waking up as a website, never starts it over (Home's island stays).

### The frame (`src/components/ui/web-frame.tsx`)

The root stack's `screenLayout` wraps every route on the web (`WebFrame`). At medium and wide:

- **Top bar** (`TopBar`): white surface, hairline, sticky (it sits above the page's own scroll view). The mark
  and wordmark (the wordmark at wide only), the four sections as real links (`<a href>`: a middle or Cmd click
  opens a new tab; a plain click goes back to the section rather than stacking a second copy), the current one
  in tint with a 3 bar under it, then the coral **Log a dive** button and the diver's button (their initial on
  lagoon once signed in). A page belongs to a section by its address (`sectionOf`): a species to the Field
  guide, a site to Sites, a dive to the Logbook. The explorer has no bar: it is the whole window.
- **Pushed pages**: no stack header. `Screen kind="pushed"` starts its column with "‹ Back" (or, opened from a
  link with nothing under it, the section it belongs to, which then takes its place) and whatever the page put in
  `headerRight` on a phone. Which one follows the stack as it is (`useNavigationState`), not as it was when the
  page was first drawn.
- **Dialogs**: the modal routes (`DIALOG_ROUTES`, `src/lib/dialog-routes.ts`: log a dive, sign in, add a site, buddy code, dive edit, sign
  and count, the 3D viewer) are `transparentModal` and drawn as a centred card (`Radius.xl`, raised) over a
  `Scrim`, with the route's title, its `headerLeft`/`headerRight` and a close button in the card's own header.
  Esc, the close button and a click on the scrim close it (a form with work in it still asks first, and so does a
  section link in the top bar under the scrim: Cancel leaves the dialog as it was, Discard closes it on that section). A dialog
  fits what it holds up to the window's height less 48 each side; the Log flow and 3D viewer take that height.
- **Page titles**: every route names itself in the browser tab (`documentTitle`: "Whale Shark · ScubaGo"),
  from its stack `title`, through `expo-router/head`, so the pre-rendered HTML carries it too.
- **Footer** (`SiteFooter`): at the end of a page that scrolls: a hairline, "ScubaGo · year", How ScubaGo
  works and Data & credits.

### Page widths and layouts

`Screen width="reading"` (the default) keeps a page 720 wide on a website, for pages that are read: You, help,
credits, a badge, a set, a dive's page, a sighting. `width="page"` lets it grow to 1200 for a page laid out for
the width:

- **Home**: the island as a large card sized to the window's height (`homeColumns`), beside a side column (the
  progress line, "New on your island" as a grid, "Your ocean" links: explorer, islands, badges, help). An
  Explore button over the water opens the explorer. Under 1000 or so the column goes under the island.
- **Field guide**: the title with Animals / Sets / Badges beside it, then one header row of search and the
  filter chips (wrapping), then grids of five to eight across. Sets are two or three cards across; badges four
  or six.
- **Sites**: the list (440 wide, 360 at medium) and its search on the left, the chosen site's details on the
  right (its animals as cards, what was logged there, Log a dive here, Site details); the "map is in the apps"
  note stays.
- **Logbook**: a spread where two pages fit (960 and up): the contents on the left-hand page, the open page on
  the right; narrower, pages turn one at a time with Contents, as on a phone.
- **Species and site pages**: two `Columns`: the plate, the photo and the 3D link (a site: its facts and Log a
  dive here) on the left; the diver's record, where it is seen and the public records on the right.

### Desktop interaction

Every primitive answers the mouse (react-native-web's `hovered`, read with `isHovered(state)` from
`ui/press.ts`; a phone never sees it): a `Card` with `onPress` and a `SpeciesCard` lift 2 and deepen their
shadow (at night, their hairline brightens); a `ListRow`, `Chip` and `IconButton` tint to `hover`; a filled
`Button` deepens a shade and a plain one gets a soft fill; a `SectionLink` and the footer's links underline.
Tappable things get the pointer cursor (react-native-web). The keyboard's focus shows a 2 ring in `tint`
(`+html.tsx`; text fields draw their own). No page scrolls sideways at any width from 320 to 1920.

# The Field Journal: ScubaGo's design system (v3)

ScubaGo is a diver's own field journal: a page of paper with ink, prints and stamps on it. The island is a print pasted to the
page, an animal is a plate from an old field guide, a dive is a page somebody wrote. It should feel made by a person, warm and
quiet, with the living sea as the one loud thing in it. Every screen is built from **one set of tokens** and **one set of parts**; a
screen never invents its own size, colour or style.

Open **`/design`** (not linked from the app) to see every part in its states, in the scheme the phone is in. Look at it, light and
dark, before and after changing a part.

## Rules

1. **The page is paper, and most things are written straight on it.** Rows are ruled lines, not cards. Lighter stock is for what is
   *laid on* the page: a plate, a print, a box you write in, a sheet over the page.
2. **One red.** `action` / `log` red is for logging a dive and a form's own Save; `stamp` red is for a rubber stamp and for "new" or
   "first" in italics. Links are sepia. Nothing else is red (deleting has its own, darker `danger`).
3. **Boxes only where you write.** A field has a box; a fact that is read never does (`Facts` is a ruled strip).
4. **Few words.** A title, the thing itself, one line if it is needed. Explanations wait behind a row that opens (`expanded`). Each
   screen has a copy budget in its tests.
5. **Fold what isn't the diver's yet.** The Field guide opens on what they have seen; the rest of a family is one line.
6. **Seen is inked, unseen is pencil.** An animal still to find is a dashed pencil outline straight on the page; once logged it is an
   engraving on its plate. The colour along the foot of a plate is its rarity, and the word is what a screen reader hears.
7. **Round means a record.** The first-record stamp and the medals are the round things. A dive centre's stamp is square and violet.
   No circles behind icons, no dots, no black outlines.
8. **Only pasted-in things lean**: the island's print and a species' plate (under 2 degrees), and stamps. Words never do.
9. **Titles in Fell, writing in Alegreya italic, everything you tap or read in Alegreya Sans.** Fell's own figures are old style (its 1
   reads as an I), so a title goes through `TitleText`, which sets its figures in Alegreya.
10. **Every value from a token.** No literal `fontSize`, `fontFamily`, `borderRadius`, hex colour or `boxShadow` in a screen or
    component: `src/__tests__/design-tokens.test.js` fails on them.
11. **Calm motion**: 120 to 200 ms, eased. A stamp lands with a thump; nothing else bounces, and nothing moves under Reduce Motion.
12. **44 to hit**, always. **No text cut mid-word**: two lines and an ellipsis, or let it wrap.
13. **Down opens here, right goes there.** A chevron pointing down opens something in place; one pointing right leaves the page.

At night it is the same journal by lamplight: dark warm paper, pale ink, and the plates and prints still on pale stock, since they are
inked for paper.

## Tokens (`src/constants/theme.ts`)

| Token | What |
| --- | --- |
| `Colors[scheme]` | `background` (the page: `#F2E9D6` / `#1B1713`), `backgroundElement` (lighter stock), `backgroundSelected` (pressed), `rule` and `cardBorder` (ruled lines), `field` (a box's edge), `text`, `textSecondary` (sepia), `textTertiary` (chevrons, never essential text), `tint` (links), `action` / `log` (the red of a button), `actionSoft` / `logSoft`, `stamp` (red ink), `violet` (a dive centre's stamp pad), `fresh` + `freshSoft` (a notice, a bookplate), `danger` + `dangerSoft`, `progress`, `twilight` / `deep` (sea washes), `desk` (the table the Logbook lies on), `hover`. The contrast figures are in the comments; all text is 4.5:1 or more. Read them with `useTheme()`. |
| `PaperColor`, `PageColor` | The page's and the stock's colours on their own (`src/constants/page-color.ts`), so the web's HTML shell paints them before the app starts and `scripts/bake-paper.py` bakes the paper from them. |
| `OnFill[scheme]` | Text on a filled colour. |
| `TypeScale` | Fell: `display` 36/40, `title` 26/30, `section` 23/28, `plate` 16/22, `hero` 46/50 (the saved page only). Alegreya italic: `note` 18/26, `scientific` 16/22. Alegreya Sans: `figure`, `headline` 19/24, `body` 17/24, `bodyStrong`, `button`, `callout` 16/22, `subhead` 15/20, `subheadStrong`, `footnote` 14/19, `footnoteStrong`, `stamp` 13/17 (spaced capitals, on stamps only), `ticket`. Nothing under 13. |
| `Space` | A 4-pt grid: `s1` 4 to `s12` 48. Gutter 16; sections 32 apart; a section's title 12 above its content; sibling plates 12 apart. |
| `Radius` | 2 to 6: paper has corners, not curves. |
| `Size` | `hit` 44, `buttonLg`, `buttonMd`, `input`, `chip` 36, `rowMin` 56, `thumb` 44, `progress` 4, `tabBarLog` 60. |
| `Elevation[scheme]` | `card` (a plate on the page) and `raised` (a print, a sheet, the Log a dive slip). |
| `Engraving` | The ink of the plates, and the edge the copper plate pressed into the sheet. The same in both schemes: a plate is always pale. |
| `OnWater` | What is drawn over the scene's own water: slips of the journal's stock (`panel`, `veil`) with its ink. |
| `Motion`, `Scrim` | Press and standard times; the dim behind a sheet. |

`ThemedText` takes the scale's names. The older names (`small`, `smallBold`, `heading`, `caption`, `label`, `number`, `subtitle`) still
compile; new code uses the new ones.

### The paper

`Paper` (`ui/paper.tsx`) lays one small seamless tile behind the page, or the lighter `stock` in a plate or print. The tiles are baked by
`scripts/bake-paper.py` from a scan of plain paper (ambientCG Paper001, CC0): the scan's own spectrum with fresh phases, so there is no
blemish to see come round again. A tile averages the theme's colour exactly, so a flat fill beside it matches.

## Parts

Import each from its own file. Each is typed, named for screen readers, 44 to hit, and drawn for light and dark.

**The page** (`src/components/ui/`)

| Part | Use |
| --- | --- |
| `Screen` | Every screen: `kind` `'tab' \| 'pushed' \| 'modal'`, `width` `'reading' \| 'page'` (web). Paper, safe areas, gutter, room for the tab bar. |
| `ScreenTitle` | The screen's name in `display`, one line under it (`subtitle`: "56 of 140 species"), actions at the right. |
| `Section` | A Fell title over content; `accessory` for a count at the right, `action` for a link, `flush` in a column of its own spacing. |
| `TitleText`, `withFigures` | Fell with its figures in Alegreya. Any title with a number in it. |
| `List`, `ListRow` | Rows ruled onto the page. `leading` an icon name or a node, `value` at the right, `trailing`, `switchValue`, `expanded` for a row that opens. In a FlatList give each row its `position`. |
| `Button` | `primary` and `log` (red), `secondary` and `destructive` (outlined), `plain`. One red button to a screen. |
| `IconButton`, `Chip` / `ChipRow`, `Segmented` | A bare icon (no disc); a small outlined choice; ruled tabs (`kind="tabs"`) or boxes (`'choice'`). |
| `TextField`, `SearchField` | A box with a sepia edge, its label above it. |
| `Tag`, `ProgressBar`, `Notice`, `EmptyState` | A state in words; a ruled line filled so far, the part just gained in red; a slip the diver can close; nothing here yet. |
| `Card` | Lighter stock laid on the page. For a sheet or something picked up, not for a group of rows. |
| `TabBar`, `TopBar` | The five places: Home, Sites, **Log a dive** (the red slip), Logbook, Field guide, with their own ink icons (`journal/ink-icons.tsx`). |

**What is on it** (`src/components/journal/`, `species-card.tsx`, `src/components/guide/`)

| Part | Use |
| --- | --- |
| `Plate` | A species' engraving, tipped onto the page a little crooked, with its number in the guide and its Latin name. |
| `SpeciesCard` | A small plate in a grid, or a pencil outline if still to find. `mark` writes a word after the name in red italics ("new", "first"), `photo` puts a camera in the corner, `selected` rings it for picking. Grids use `useCardGrid` and `CARD_GAP`. |
| `Print` | A photograph with a white border and kraft corners: the island on Home, a photo of an animal. |
| `RecordStamp`, `Stamp`, `CentreStamp` | The round red stamp of a first record; a square one; a dive centre's, in violet, which says it isn't verified. |
| `Facts` | Three or four facts side by side between two ruled lines. |
| `DepthSketch` | A dive as its diver would sketch it, worked out from the depths and time on the page (`src/lib/depth-sketch.ts`). It carries no figures of its own. |
| `FamilySection`, `FamilyIndex` | The Field guide's families: two rows of plates and a line for the rest; a line each for the ones with nothing seen. |

## The screens

- **Home**: the title, "56 species from 52 dives", the island as a print, a pencilled note about what is new there, then the way to the
  next stage and the newest plates.
- **Field guide**: what to look for next, the families, and Sets and Badges as tabs. "Look for next" (`src/lib/next-finds.ts`) is what the
  last site dived is known for and the diver hasn't logged. It gives the reason, never the odds: the records say where an animal has
  been seen, not what a dive will bring.
- **A species**: its plate, stamped if logged; its name, a sentence, three facts, the diver's sightings, a photo.
- **Log a dive**: one page, titled with the dive's number: the site, the date, depth and time, what you saw, Save. The site and the
  animals open a list over the page and come back to it. Everything else is under "More details". Nothing is greyed out: a tap on Save
  says what is missing and goes to it.
- **Logbook**: a book on a table, a page to a dive: the number, the place, the figures, the sketch, the note, the plates, then conditions
  and gear folded away, and the buddy's name and the centre's stamp at the foot.

## Building a screen

1. Wrap it in `<Screen kind=…>` and start with a `ScreenTitle`. A pushed page sets `headerTitle: ''` and prints its own title; its
   `title` still names the browser tab and what a screen reader calls it.
2. Group content into `Section`s, straight on the page. A list is one `List`.
3. Write as little as you can, then look for something to fold away.
4. Text from `TypeScale` (or `ThemedText`), colours from `useTheme()`, spacing from `Space`.
5. Look at it: build the web app and photograph it at phone and laptop width, light and dark, with a full log and an empty one.

## What stays its own

Drawing code keeps its own fixed sizes and colours and is exempt from the token test: the 3D scenes (`src/components/home/three/`), the
species' plates and art (`species-art.tsx`, `island-art.tsx`; see [species-plates.md](species-plates.md)), the share cards
(`src/components/share/card-*`; [sharing.md](sharing.md)), the stamps, badge emblems and medals.

**The icon and the splash** are the reef manta over the Coral Reef's own lagoon, and its plate on the page: `bash scripts/make-brand-art.sh` makes every size
from two pictures in `assets/brand`. The app opens on the native splash's page and manta, which glides off as the page clears (`splash-overlay.tsx`).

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

- **Top bar** (`TopBar`): the page's paper over a ruled line, sticky (it sits above the page's own scroll view). The islet
  and the wordmark in Fell, the four sections as real links (`<a href>`: a middle or Cmd click
  opens a new tab; a plain click goes back to the section rather than stacking a second copy), the current one
  in ink with a line under it, then the red **Log a dive** button and the diver's button. A page belongs to a section by its address (`sectionOf`): a species to the Field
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

- **Home**: the island as a large print sized to the window's height (`homeColumns`), beside a side column (the
  progress line, "New on your island" as a grid, "Your ocean" links: explorer, islands, badges, help). An
  Explore button over the water opens the explorer. Under 1000 or so the column goes under the island.
- **Field guide**: the title with Animals / Sets / Badges beside it, the search, then grids of five to eight
  across. Sets are two or three across; badges four or six.
- **Sites**: the list (440 wide, 360 at medium) and its search on the left, the chosen site's details on the
  right (its animals as cards, what was logged there, Log a dive here, Site details); the "map is in the apps"
  note stays.
- **Logbook**: a spread where two pages fit (960 and up): the contents on the left-hand page, the open page on
  the right, on the table; narrower, pages turn one at a time with Contents, as on a phone.
- **Species and site pages**: two `Columns`: the plate, the photo and the 3D link (a site: its facts and Log a
  dive here) on the left; the diver's record, where it is seen and the public records on the right.

### Desktop interaction

Every primitive answers the mouse (react-native-web's `hovered`, read with `isHovered(state)` from
`ui/press.ts`; a phone never sees it): a `Card` with `onPress` and a `SpeciesCard` lift 2 and deepen their
shadow (at night, their hairline brightens); a `ListRow`, `Chip` and `IconButton` tint to `hover`; a filled
`Button` deepens a shade and a plain one gets a soft fill; a `SectionLink` and the footer's links underline.
Tappable things get the pointer cursor (react-native-web). The keyboard's focus shows a 2 ring in `tint`
(`+html.tsx`; text fields draw their own). No page scrolls sideways at any width from 320 to 1920.

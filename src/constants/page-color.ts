/**
 * The colours of the paper: the page, and the lighter stock that cards, prints and plates are on. On their own so that the
 * web's HTML shell (src/app/+html.tsx, which runs in Node and cannot load the theme's React Native imports) paints the page
 * before the app starts, and the paper's tiles (scripts/bake-paper.py, assets/images/paper) are baked in the same colours.
 */
export const PaperColor = {
  'page-light': '#F2E9D6',
  'stock-light': '#FCF8EE',
  'page-dark': '#1B1713',
  'stock-dark': '#27211A',
} as const;

/** The page colour in each scheme: `Colors.background`. */
export const PageColor = { light: PaperColor['page-light'], dark: PaperColor['page-dark'] } as const;

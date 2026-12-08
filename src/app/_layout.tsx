// First: the moment the app's own JavaScript starts, for the performance report (src/app/perf.tsx).
import '@/lib/perf-start';
import { CourierPrime_700Bold } from '@expo-google-fonts/courier-prime/700Bold';
import { Figtree_500Medium } from '@expo-google-fonts/figtree/500Medium';
import { Figtree_600SemiBold } from '@expo-google-fonts/figtree/600SemiBold';
import { Figtree_700Bold } from '@expo-google-fonts/figtree/700Bold';
import { Figtree_800ExtraBold } from '@expo-google-fonts/figtree/800ExtraBold';
import { Fraunces_500Medium } from '@expo-google-fonts/fraunces/500Medium';
import { Fraunces_500Medium_Italic } from '@expo-google-fonts/fraunces/500Medium_Italic';
import { Fraunces_600SemiBold } from '@expo-google-fonts/fraunces/600SemiBold';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { LogBox, Platform } from 'react-native';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { DemoFrame } from '@/components/demo/demo-banner';
import { AppError, ScreenError } from '@/components/error-screen';
import { HeaderBack } from '@/components/dive/header-back';
import { startHome } from '@/components/home/home-start';
import { SiteMeta } from '@/components/site-meta/site-meta';
import { StorageProblem } from '@/components/storage-problem';
import { WebFrame } from '@/components/ui/web-frame';
import { Colors, TypeScale } from '@/constants/theme';
import { useBreakpoint, useHydrated } from '@/hooks/use-layout';
import { useSchemeName } from '@/hooks/use-theme';
import { leave } from '@/lib/leave';
import { perfMark } from '@/lib/perf-report';
import { useAppStore } from '@/lib/store';

// Nothing to do if the splash can't be held (it then hides by itself): never an unhandled rejection at start-up.
SplashScreen.preventAutoHideAsync().catch(() => undefined);
startHome();

/**
 * The 3D scenes' renderer (@react-three/fiber) makes a THREE.Clock for every scene, and three.js warns that
 * Clock is deprecated each time: in Expo Go that was a yellow warning bar over the tab bar whenever Home,
 * the explorer or a closer look opened. It is the library's to change, not something the diver can act on.
 */
const IGNORED_WARNINGS = [/THREE\.Clock: This module has been deprecated/];
LogBox.ignoreLogs(IGNORED_WARNINGS);

/**
 * A screen that fails while drawing shows a calm "This page hit a snag" card with Try again, inside the
 * navigator (its back arrow and the tab bar still work), instead of a red screen or the app closing.
 */
export const unstable_settings = { screenErrorBoundary: ScreenError };

/** The app itself failing (this layout, or something outside every screen) shows the same card, whole-screen. */
export function ErrorBoundary(props: ErrorBoundaryProps) {
  return <AppError {...props} />;
}

/** Each weight registers as its own family (see Type in constants/theme). */
const FONTS = {
  Fraunces_500Medium,
  Fraunces_500Medium_Italic,
  Fraunces_600SemiBold,
  Figtree_500Medium,
  Figtree_600SemiBold,
  Figtree_700Bold,
  Figtree_800ExtraBold,
  CourierPrime_700Bold,
};

export default function RootLayout() {
  // The hydration-safe scheme: on the web the page is pre-rendered light, then switches once loaded.
  const scheme = useSchemeName();
  const colors = Colors[scheme];
  const init = useAppStore((s) => s.init);
  // On the web, a window wider than a phone's is laid out as a website (docs/design.md, "On the web").
  const breakpoint = useBreakpoint();
  const desktop = breakpoint !== 'compact';
  const hydrated = useHydrated();
  // If a font can't load, the app carries on in the system faces rather than waiting forever.
  const [fontsLoaded, fontError] = useFonts(FONTS);

  useEffect(() => {
    init();
  }, [init]);
  // A launch milestone for the performance report (the store marks its own, store.ts: the layout does not re-render for it).
  useEffect(() => { if (fontsLoaded || fontError) perfMark('fonts-ready'); }, [fontsLoaded, fontError]);

  // The HTML shell keeps a wide window's pre-rendered (phone) page hidden until the app has laid it out for the width (+html.tsx).
  useEffect(() => {
    if (Platform.OS === 'web' && hydrated && typeof document !== 'undefined') document.documentElement.dataset.layout = breakpoint;
  }, [hydrated, breakpoint]);

  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: {
      ...base.colors,
      background: colors.background,
      card: colors.background,
      text: colors.text,
      border: colors.rule,
      primary: colors.tint,
    },
  };

  // Native waits behind the splash screen. The web build renders at once (its pages are
  // pre-rendered as static HTML) and the faces swap in as they arrive.
  if (!fontsLoaded && !fontError && Platform.OS !== 'web') return null;

  // A modal route on a website: a dialog over the page it opened from (WebFrame draws the scrim and the card).
  const dialog = desktop ? ({ presentation: 'transparentModal', headerShown: false, contentStyle: { backgroundColor: 'transparent' } } as const) : null;

  return (
    <ThemeProvider value={navTheme}>
      {/* Each page's title and link-preview tags on the web, kept right as the diver moves (src/lib/site-meta.ts). */}
      {Platform.OS === 'web' ? <SiteMeta /> : null}
      <AnimatedSplashOverlay />
      {/* The demo log's banner over every screen while it is on (src/components/demo/). */}
      <DemoFrame>
      <Stack
        screenLayout={Platform.OS === 'web' ? (props) => <WebFrame {...props} /> : undefined}
        screenOptions={{
          headerShadowVisible: false,
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
          // A bar title (a modal's) is a headline in Figtree; a pushed page prints its own display title under the bar instead.
          headerTitleStyle: { fontFamily: TypeScale.headline.fontFamily, fontSize: TypeScale.headline.fontSize, color: colors.text },
          headerBackButtonDisplayMode: 'minimal',
          // On a phone the system's own back button is 44 pt. The web's is 30 pt, so there it is drawn at 44 (HeaderBack).
          ...(Platform.OS === 'web' && !desktop
            ? { headerLeft: ({ canGoBack }: { canGoBack?: boolean }) => (canGoBack ? <HeaderBack label="Back" onPress={() => leave('/')} /> : null) }
            : null),
          contentStyle: { backgroundColor: colors.background },
          // A website has its top bar over every page instead (WebFrame), and each page its own back link.
          ...(desktop ? { headerShown: false } : null),
        }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="log/new" options={{ presentation: 'modal', ...dialog, title: 'Log a dive' }} />
        <Stack.Screen name="add-site" options={{ presentation: 'modal', ...dialog, title: 'Add a dive site' }} />
        <Stack.Screen name="auth" options={{ presentation: 'modal', ...dialog, title: 'Back up and sync' }} />
        {/* You and its help page push like any page; each sets its own display title, so the bar shows only the back arrow. */}
        <Stack.Screen name="you" options={{ title: 'You', headerTitle: '' }} />
        <Stack.Screen name="help" options={{ title: 'How ScubaGo works', headerTitle: '' }} />
        <Stack.Screen name="inspect" options={{ presentation: 'modal', ...dialog, title: 'A closer look' }} />
        <Stack.Screen name="verify" options={{ presentation: 'modal', ...dialog, title: 'Buddy code' }} />
        <Stack.Screen name="dive/edit" options={{ presentation: 'modal', ...dialog, title: 'Edit page' }} />
        <Stack.Screen name="dive/sign" options={{ presentation: 'modal', ...dialog, title: 'Buddy signature' }} />
        <Stack.Screen name="dive/count" options={{ presentation: 'modal', ...dialog, title: 'Dives before ScubaGo' }} />
        {/* A page with a display title of its own shows only the back arrow (and its action icons) in the header: the
            same name twice, 19 px over 34 px, was the one thing every one of them said double. The page still sets its
            `title` (the window title and the screen's name for a screen reader); `headerTitle: ''` keeps it out of the bar. */}
        <Stack.Screen name="dive/[id]" options={{ title: '' }} />
        <Stack.Screen name="site/[id]" options={{ title: '', headerTitle: '' }} />
        <Stack.Screen name="species/[id]" options={{ title: '', headerTitle: '' }} />
        <Stack.Screen name="sighting/[id]" options={{ title: '', headerTitle: '' }} />
        <Stack.Screen name="credits" options={{ title: 'Data & credits', headerTitle: '' }} />
        <Stack.Screen name="rewards/index" options={{ title: '' }} />
        <Stack.Screen name="rewards/passport" options={{ title: '' }} />
        <Stack.Screen name="rewards/islands" options={{ title: '' }} />
        <Stack.Screen name="rewards/[badge]" options={{ title: '', headerTitle: '' }} />
        <Stack.Screen name="rewards/collections/[id]" options={{ title: '', headerTitle: '' }} />
        {/* The design system's gallery: not linked from the app (docs/design.md). */}
        <Stack.Screen name="design" options={{ title: 'Design', headerTitle: '' }} />
      </Stack>
      </DemoFrame>
      <StorageProblem />
    </ThemeProvider>
  );
}

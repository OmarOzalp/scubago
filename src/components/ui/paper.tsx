import { Image, StyleSheet, View } from 'react-native';

import { useSchemeName } from '@/hooks/use-theme';

const TILES = {
  page: { light: require('@/assets/images/paper/page-light.jpg'), dark: require('@/assets/images/paper/page-dark.jpg') },
  stock: { light: require('@/assets/images/paper/stock-light.jpg'), dark: require('@/assets/images/paper/stock-dark.jpg') },
};

/**
 * The grain of the paper, behind whatever it is in: the page, or the lighter stock of a print or a plate. A real sheet's (CC0,
 * scripts/bake-paper.py), in one small tile that averages the theme's own colour, so a flat fill of that colour beside it matches.
 */
export function Paper({ sheet = 'page' }: { sheet?: 'page' | 'stock' }) {
  const scheme = useSchemeName();
  return (
    <View aria-hidden pointerEvents="none" style={[StyleSheet.absoluteFill, styles.clip]}>
      <Image source={TILES[sheet][scheme]} resizeMode="repeat" fadeDuration={0} accessibilityIgnoresInvertColors style={styles.tile} />
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  tile: { width: '100%', height: '100%' },
});

import { StyleSheet, View, type ViewStyle } from 'react-native';

import { useSchemeName } from '@/hooks/use-theme';

/**
 * The web's paper (paper.tsx): the same tiles from public/paper, laid by the browser at half their size so they are sharp on a
 * dense screen. Plain addresses, so the HTML drawn ahead and the page that takes it over say the same.
 */
export function Paper({ sheet = 'page' }: { sheet?: 'page' | 'stock' }) {
  const scheme = useSchemeName();
  return <View aria-hidden pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundImage: `url(/paper/${sheet}-${scheme}.jpg)`, backgroundSize: '256px 150px' } as ViewStyle]} />;
}

import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { SpeciesArt } from '@/components/species-art';
import { EmptyState } from '@/components/ui/notice';
import { Space } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { CATALOG_BY_ID } from '@/lib/catalog';

/** What is pencilled on it, waiting to be seen: every diver hopes for a turtle. */
const SKETCH = CATALOG_BY_ID.get('green-turtle')!;

/** The first page of an empty log: a turtle in pencil, still to be met, and the one way to write on it. */
export function BlankPage() {
  const theme = useTheme();
  return (
    <View style={styles.page}>
      <EmptyState
        icon="logbook"
        art={<SpeciesArt species={SKETCH} width={220} found={false} paper={theme.background} style={styles.sketch} />}
        title="Your first page is blank"
        message="Log a dive and what you saw to write it here."
        action={{ title: 'Log a dive', onPress: () => router.push('/log/new'), variant: 'log', icon: 'plus' }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: Space.s6 },
  sketch: { transform: [{ rotate: '-6deg' }] },
});

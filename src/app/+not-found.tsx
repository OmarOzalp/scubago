import { Stack, router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { IconTile } from '@/components/ui/list';
import { Screen } from '@/components/ui/screen';
import { Space, TypeScale } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * An address the app has no page for (the web's 404, also served as 404.html by the host): said
 * plainly, with the way home and the way to the field guide.
 */
export default function NotFoundScreen() {
  const theme = useTheme();
  return (
    <Screen contentStyle={styles.page}>
      <Stack.Screen options={{ title: 'Page not found', headerTitle: '' }} />
      <View style={styles.head}>
        <IconTile icon="island" size={56} />
        <Text accessibilityRole="header" style={[TypeScale.display, styles.center, { color: theme.text }]}>
          Nothing lives here
        </Text>
        <Text style={[TypeScale.callout, styles.center, { color: theme.textSecondary }]}>
          There’s no page at this address. It may have moved, or the link may be mistyped.
        </Text>
      </View>
      <View style={styles.actions}>
        <Button title="Go to your island" icon="home" onPress={() => router.replace('/')} />
        <Button title="Open the field guide" variant="secondary" icon="fieldGuide" onPress={() => router.replace('/field-guide')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, justifyContent: 'center' },
  head: { alignItems: 'center', gap: Space.s3, paddingBottom: Space.s4 },
  center: { textAlign: 'center' },
  actions: { gap: Space.s3, width: '100%', maxWidth: 420, alignSelf: 'center' },
});

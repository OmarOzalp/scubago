import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { ProblemPanel } from '@/components/error-screen';
import { Button } from '@/components/ui/button';
import { Space } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAppStore } from '@/lib/store';

/**
 * Covers the app when the log can't be opened, so nothing pretends the log is empty. On the web,
 * "busy" means a tab still running the version before the IndexedDB log holds the old copy, which
 * this tab must bring across first (old-web-log.web.ts). There "Try again" reloads the page.
 */
export function StorageProblem() {
  const theme = useTheme();
  const problem = useAppStore((s) => s.storageProblem);
  const init = useAppStore((s) => s.init);
  const [trying, setTrying] = useState(false);
  if (!problem) return null;
  const busy = problem === 'busy';
  const web = Platform.OS === 'web';
  const retry = async () => {
    if (web) return window.location.reload();
    setTrying(true);
    await init();
    setTrying(false);
  };
  return (
    <View style={[StyleSheet.absoluteFill, styles.cover, { backgroundColor: theme.background }]}>
      <ProblemPanel
        icon={busy ? 'logbook' : 'warning'}
        title={busy ? 'ScubaGo has been updated' : 'Your log couldn’t be opened'}
        message={
          busy
            ? 'Close your other ScubaGo tabs so this one can bring your log across, then try again.'
            : web
              ? `This browser didn’t let ScubaGo open your log here${__DEV__ ? ` (${problem})` : ''}. Reload the page, or try another browser.`
              : `Nothing has been lost, but the app couldn’t read it just now${__DEV__ ? ` (${problem})` : ''}. Try again, or restart the app.`
        }>
        <Button title={trying ? 'Trying…' : 'Try again'} icon="sync" onPress={retry} disabled={trying} style={styles.button} />
      </ProblemPanel>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: Space.s6,
    zIndex: 10,
  },
  button: {
    alignSelf: 'stretch',
    marginTop: Space.s2,
  },
});

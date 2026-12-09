import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { startOwnLog } from '@/components/demo/demo-banner';
import { Button } from '@/components/ui/button';
import { IconTile } from '@/components/ui/list';
import { Screen } from '@/components/ui/screen';
import { Space, TypeScale } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { leave } from '@/lib/leave';
import { useGoToSection } from '@/lib/sections';
import { useAppStore } from '@/lib/store';

type Purpose = 'sign-in' | 'log' | 'change';

const WORDS: Record<Purpose, { title: string; message: string; go: string }> = {
  'sign-in': {
    title: 'Leave the demo to sign in',
    message: 'You’re exploring a demo log. Signing in opens your own log instead; nothing from the demo comes with you.',
    go: 'Leave the demo and sign in',
  },
  log: {
    title: 'Leave the demo to log a dive',
    message: 'You’re exploring a demo log, which isn’t saved. To log a dive of your own, start your own log; nothing from the demo is kept.',
    go: 'Leave the demo and log a dive',
  },
  change: {
    title: 'The demo log can’t be changed',
    message: 'You’re exploring a demo log: it’s for looking around. Start your own log to log, edit and sign your dives.',
    go: 'Start your own log',
  },
};

/**
 * What a screen that would sign in or change the log shows while the demo is on: it asks to leave the
 * demo first, so a real account or a real dive never meets the demo log. Leaving shows the screen itself
 * ('sign-in' and 'log'), or takes the diver to their own empty log ('change').
 */
export function LeaveDemoFirst({ purpose }: { purpose: Purpose }) {
  const theme = useTheme();
  const leaveDemo = useAppStore((s) => s.leaveDemo);
  const goToSection = useGoToSection();
  const [busy, setBusy] = useState(false);
  const words = WORDS[purpose];
  const go = async () => {
    setBusy(true);
    try {
      // The screen under this one then shows itself, for the diver's own log.
      if (purpose === 'change') await startOwnLog(goToSection);
      else await leaveDemo();
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen kind="modal" contentStyle={styles.page}>
      <View style={styles.head}>
        <IconTile icon="logbook" size={56} />
        <Text accessibilityRole="header" style={[TypeScale.title, styles.center, { color: theme.text }]}>{words.title}</Text>
        <Text style={[TypeScale.callout, styles.center, { color: theme.textSecondary }]}>{words.message}</Text>
      </View>
      {/* Coral is for logging a dive, and only that (docs/design.md). */}
      <Button title={words.go} variant={purpose === 'log' ? 'log' : 'primary'} onPress={() => void go()} loading={busy} testID="leave-demo" />
      <Button title="Keep exploring" variant="secondary" onPress={() => leave('/')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, justifyContent: 'center' },
  head: { alignItems: 'center', gap: Space.s3, paddingBottom: Space.s4 },
  center: { textAlign: 'center' },
});

/** A screen that signs in or changes the log: while the demo is on, it asks to leave the demo first. */
export function DemoGate({ purpose, children }: { purpose: Purpose; children: ReactNode }) {
  const demo = useAppStore((s) => s.demo);
  return demo ? <LeaveDemoFirst purpose={purpose} /> : children;
}

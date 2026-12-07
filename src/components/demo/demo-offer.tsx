import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { Button } from '@/components/ui/button';
import { OnWater, Space, TypeScale } from '@/constants/theme';
import { announce } from '@/lib/announce';
import { useAppStore } from '@/lib/store';

/**
 * "Explore a demo log", beside "Log your first dive" on Home's first run: a sample diver's year, so a
 * first-time visitor can see what every screen becomes. Offered only to someone signed out whose own
 * log is empty (Home shows it only then; the store refuses otherwise), so a diver with a log never sees it.
 */
export function DemoOffer() {
  const user = useAppStore((s) => s.user);
  const demo = useAppStore((s) => s.demo);
  const enterDemo = useAppStore((s) => s.enterDemo);
  const [problem, setProblem] = useState<string | null>(null);
  if (user || demo) return null;
  const open = async () => {
    setProblem(null);
    try {
      await enterDemo();
      announce('Demo log open. Nothing in it is yours, and nothing is saved.');
    } catch (e) {
      const message = e instanceof Error ? e.message : 'The demo log could not open.';
      setProblem(message);
      announce(message);
    }
  };
  return (
    <>
      <Button title="Explore a demo log" variant="secondary" icon="explore" onPress={() => void open()} accessibilityHint="Shows a sample diver’s log. Nothing is saved" testID="demo-offer" style={styles.button} />
      {problem ? <Text style={[TypeScale.subhead, styles.problem]} accessibilityLiveRegion="polite">{problem}</Text> : null}
    </>
  );
}

const styles = StyleSheet.create({
  button: { alignSelf: 'stretch' },
  problem: { color: OnWater.ink, textAlign: 'center', marginTop: Space.s1 },
});

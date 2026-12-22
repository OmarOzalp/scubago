import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

/**
 * The tap of a rubber stamp, felt in the hand. A phone build made before haptics were added has no such module, and asking for it
 * would stop the app: it is looked for first, and there the stamp simply lands without it.
 */
export async function thump(): Promise<void> {
  if (Platform.OS !== 'web' && !requireOptionalNativeModule('ExpoHaptics')) return;
  try {
    const { impactAsync, ImpactFeedbackStyle } = await import('expo-haptics');
    await impactAsync(ImpactFeedbackStyle.Medium);
  } catch {
    // No motor, or the phone's setting is off: nothing to feel, and nothing to say about it.
  }
}

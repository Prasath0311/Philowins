import { Platform, Vibration } from 'react-native';

/**
 * Lightweight haptic feedback wrapper without requiring `expo-haptics`
 * so Expo Go and web previews stay dependency-clean.
 */
function triggerPulse(durationMs: number): void {
  if (Platform.OS === 'web') return;
  try {
    Vibration.vibrate(durationMs);
  } catch {
    // Ignore unsupported devices or permission quirks
  }
}

export const haptics = {
  light: (): void => triggerPulse(10),
  medium: (): void => triggerPulse(18),
  selection: (): void => triggerPulse(8),
  success: (): void => triggerPulse(20),
  warning: (): void => triggerPulse(30),
  error: (): void => triggerPulse(40),
};

export default haptics;

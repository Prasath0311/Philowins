import { Alert, Platform } from 'react-native';

export interface AlertButton {
  text?: string;
  onPress?: () => void;
  style?: 'default' | 'cancel' | 'destructive';
}

// react-native-web leaves Alert.alert as a no-op; map notifications cleanly to browser dialogs on web.
export function showAlert(title: string, message?: string, buttons?: AlertButton[]): void {
  if (Platform.OS !== 'web') {
    Alert.alert(title, message, buttons);
    return;
  }

  const fullText = message ? `${title}\n\n${message}` : title;
  if (typeof window === 'undefined') return;

  const actionButton = buttons?.find((b) => typeof b.onPress === 'function');
  if (actionButton && buttons && buttons.length > 1) {
    const confirmed = window.confirm(`${fullText}\n\nPress OK for "${actionButton.text || 'Continue'}".`);
    if (confirmed) {
      actionButton.onPress?.();
    }
    return;
  }

  window.alert(fullText);
  actionButton?.onPress?.();
}

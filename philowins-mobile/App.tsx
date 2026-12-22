import { Platform, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts, Dosis_600SemiBold, Dosis_700Bold } from '@expo-google-fonts/dosis';
import { AuthProvider } from './src/context/AuthContext';
import { CartProvider } from './src/context/CartContext';
import { RootNavigator } from './src/navigation/RootNavigator';
import { COLORS } from './src/theme/tokens';
import { ConnectionBanner, SplashOverlay, ToastProvider } from './src/ui';

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    Dosis_600SemiBold,
    Dosis_700Bold,
  });

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <CartProvider>
          <StatusBar style="light" />
          <View style={styles.outerFrame}>
            <View style={styles.innerResponsiveFrame}>
              <ToastProvider>
                <RootNavigator />
                <ConnectionBanner />
                <SplashOverlay ready={fontsLoaded || !!fontError} subtitle="Shop smart" />
              </ToastProvider>
            </View>
          </View>
        </CartProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  outerFrame: {
    flex: 1,
    backgroundColor: Platform.OS === 'web' ? '#E5E7EB' : COLORS.background,
    alignItems: 'center',
  },
  innerResponsiveFrame: {
    flex: 1,
    width: '100%',
    maxWidth: Platform.OS === 'web' ? 1200 : undefined,
    backgroundColor: COLORS.background,
  },
});

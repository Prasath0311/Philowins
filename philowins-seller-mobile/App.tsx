import { Platform, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts, Dosis_600SemiBold, Dosis_700Bold } from '@expo-google-fonts/dosis';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { SellerNavigator } from './src/navigation/SellerNavigator';
import { COLORS } from './src/theme/tokens';
import { ConnectionBanner, SplashOverlay, ToastProvider } from './src/ui';

function AppShell() {
  const { loading } = useAuth();
  const [fontsLoaded, fontError] = useFonts({
    Dosis_600SemiBold,
    Dosis_700Bold,
  });

  const ready = !loading && (fontsLoaded || Boolean(fontError));

  return (
    <View style={styles.outerFrame}>
      <View style={styles.innerResponsiveFrame}>
        <ToastProvider>
          <SellerNavigator />
          <ConnectionBanner />
          <SplashOverlay ready={ready} subtitle="Seller Hub" />
        </ToastProvider>
      </View>
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="light" />
        <AppShell />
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
    maxWidth: Platform.OS === 'web' ? 1440 : undefined,
    backgroundColor: COLORS.background,
  },
});

import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { authApi } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import { PhilowinsBrand } from '../../components/common/PhilowinsBrand';
import { COLORS, RADIUS, SPACING } from '../../theme/tokens';
import { showAlert } from '../../utils/alert';

type AuthMode = 'customer_login' | 'customer_register' | 'customer_otp' | 'customer_reset' | 'seller_login' | 'seller_register' | 'seller_otp' | 'seller_reset';

export const AuthScreen: React.FC<{ onGuestContinue?: () => void }> = ({ onGuestContinue }) => {
  const { signIn } = useAuth();
  const [portal, setPortal] = useState<'customer' | 'seller'>('customer');
  const [mode, setMode] = useState<AuthMode>('customer_login');
  const [busy, setBusy] = useState(false);

  const [userName, setUserName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [infoBanner, setInfoBanner] = useState<string | null>(null);

  const switchPortal = (next: 'customer' | 'seller') => {
    setPortal(next);
    setMode(next === 'customer' ? 'customer_login' : 'seller_login');
    setInfoBanner(null);
  };

  const handleSubmit = async () => {
    setBusy(true);
    setInfoBanner(null);
    try {
      if (mode === 'customer_login') {
        const res = await authApi.loginCustomer({ mobile: mobile.trim(), password });
        await signIn(res.token, res.user);
      } else if (mode === 'customer_register') {
        const res = await authApi.registerCustomer({
          email: email.trim(),
          mobile: mobile.trim(),
          password,
        });
        setInfoBanner(
          res.devPreviewOtp
            ? `${res.message} (Dev OTP preview: ${res.devPreviewOtp})`
            : res.message
        );
        setMode('customer_otp');
      } else if (mode === 'customer_otp') {
        await authApi.verifyCustomerOtp({
          email: email.trim(),
          mobile: mobile.trim(),
          otp: otp.trim(),
        });
        showAlert('Verified', 'Your customer account is active. You can now sign in.');
        setMode('customer_login');
      } else if (mode === 'customer_reset') {
        await authApi.resetCustomerPassword({
          mobile: mobile.trim(),
          otp: otp.trim(),
          newPassword: password,
        });
        showAlert('Password Reset', 'Customer password updated. Sign in with your new password.');
        setMode('customer_login');
      } else if (mode === 'seller_login') {
        const res = await authApi.loginSeller({ email: email.trim(), password });
        await signIn(res.token, res.user);
      } else if (mode === 'seller_register') {
        const res = await authApi.registerSeller({
          userName: userName.trim(),
          email: email.trim(),
          mobile: mobile.trim(),
          password,
          confirmPassword,
        });
        setInfoBanner(
          res.devPreviewOtp
            ? `${res.message} (Dev OTP preview: ${res.devPreviewOtp})`
            : res.message
        );
        setMode('seller_otp');
      } else if (mode === 'seller_otp') {
        await authApi.verifySellerOtp({
          email: email.trim(),
          mobile: mobile.trim(),
          otp: otp.trim(),
        });
        showAlert('Verified', 'Seller account activated. Sign in with your email and password.');
        setMode('seller_login');
      } else if (mode === 'seller_reset') {
        await authApi.resetSellerPassword({
          mobile: mobile.trim(),
          otp: otp.trim(),
          newPassword: password,
        });
        showAlert('Password Reset', 'Seller password updated. Please sign in.');
        setMode('seller_login');
      }
    } catch (err) {
      showAlert('Authentication Error', (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleRequestResetOtp = async () => {
    if (!mobile.trim()) {
      showAlert('Enter Mobile', 'Enter your 10-digit registered mobile number first.');
      return;
    }
    setBusy(true);
    try {
      const res =
        portal === 'customer'
          ? await authApi.requestCustomerOtp(mobile.trim())
          : await authApi.requestSellerOtp(mobile.trim());
      setInfoBanner(
        res.devPreviewOtp ? `${res.message} (Dev OTP: ${res.devPreviewOtp})` : res.message
      );
      setMode(portal === 'customer' ? 'customer_reset' : 'seller_reset');
    } catch (err) {
      showAlert('OTP Request Failed', (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.container}>
          <View style={styles.formWrapper}>
            <View style={styles.brandBanner}>
              <PhilowinsBrand />
              <Text style={styles.brandSub}>Multi-Vendor Shopping & Seller Hub</Text>
            </View>

          <View style={styles.portalToggle}>
            <TouchableOpacity
              onPress={() => switchPortal('customer')}
              style={[styles.toggleBtn, portal === 'customer' && styles.toggleActive]}
            >
              <Ionicons
                name="bag-outline"
                size={16}
                color={portal === 'customer' ? COLORS.navyDark : COLORS.textSecondary}
              />
              <Text style={[styles.toggleText, portal === 'customer' && styles.toggleTextActive]}>
                Buyer Account
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => switchPortal('seller')}
              style={[styles.toggleBtn, portal === 'seller' && styles.toggleActive]}
            >
              <Ionicons
                name="storefront-outline"
                size={16}
                color={portal === 'seller' ? COLORS.navyDark : COLORS.textSecondary}
              />
              <Text style={[styles.toggleText, portal === 'seller' && styles.toggleTextActive]}>
                Seller Portal
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.card}>
            <View style={styles.subTabs}>
              <TouchableOpacity
                onPress={() =>
                  setMode(portal === 'customer' ? 'customer_login' : 'seller_login')
                }
              >
                <Text
                  style={[
                    styles.subTab,
                    mode.endsWith('_login') && styles.subTabActive,
                  ]}
                >
                  Sign In
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() =>
                  setMode(portal === 'customer' ? 'customer_register' : 'seller_register')
                }
              >
                <Text
                  style={[
                    styles.subTab,
                    mode.endsWith('_register') && styles.subTabActive,
                  ]}
                >
                  Create Account
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setMode(portal === 'customer' ? 'customer_otp' : 'seller_otp')}
              >
                <Text
                  style={[
                    styles.subTab,
                    mode.endsWith('_otp') && styles.subTabActive,
                  ]}
                >
                  Verify OTP
                </Text>
              </TouchableOpacity>
            </View>

            {infoBanner ? (
              <View style={styles.infoBox}>
                <Text style={styles.infoText}>{infoBanner}</Text>
              </View>
            ) : null}

            {mode === 'seller_register' && (
              <>
                <Text style={styles.label}>Store / User Name (max 25 chars)</Text>
                <TextInput
                  value={userName}
                  onChangeText={setUserName}
                  maxLength={25}
                  placeholder="Seller name"
                  style={styles.input}
                />
              </>
            )}

            {(mode === 'customer_register' ||
              mode === 'customer_otp' ||
              mode === 'seller_login' ||
              mode === 'seller_register' ||
              mode === 'seller_otp') && (
              <>
                <Text style={styles.label}>Email Address (max 30 chars)</Text>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  maxLength={30}
                  placeholder="you@example.com"
                  style={styles.input}
                />
              </>
            )}

            {mode !== 'seller_login' && (
              <>
                <Text style={styles.label}>Mobile Number</Text>
                <TextInput
                  value={mobile}
                  onChangeText={setMobile}
                  keyboardType="phone-pad"
                  maxLength={15}
                  placeholder="10-digit mobile number"
                  style={styles.input}
                />
              </>
            )}

            {(mode.endsWith('_otp') || mode.endsWith('_reset')) && (
              <>
                <Text style={styles.label}>OTP Code</Text>
                <TextInput
                  value={otp}
                  onChangeText={setOtp}
                  keyboardType="number-pad"
                  maxLength={10}
                  placeholder="6-digit OTP"
                  style={styles.input}
                />
              </>
            )}

            {!mode.endsWith('_otp') && (
              <>
                <Text style={styles.label}>
                  {mode.endsWith('_reset') ? 'New Password' : 'Password'}
                  {portal === 'customer' ? ' (max 13 chars)' : ''}
                </Text>
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  maxLength={portal === 'customer' ? 13 : 50}
                  placeholder="Enter password"
                  style={styles.input}
                />
              </>
            )}

            {mode === 'seller_register' && (
              <>
                <Text style={styles.label}>Confirm Password</Text>
                <TextInput
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  secureTextEntry
                  maxLength={50}
                  placeholder="Re-enter password"
                  style={styles.input}
                />
              </>
            )}

            <TouchableOpacity
              onPress={handleSubmit}
              disabled={busy}
              style={styles.primaryBtn}
              activeOpacity={0.85}
            >
              {busy ? (
                <ActivityIndicator color={COLORS.navyDark} />
              ) : (
                <Text style={styles.primaryBtnText}>
                  {mode.endsWith('_login')
                    ? 'Sign In'
                    : mode.endsWith('_register')
                      ? 'Register & Send OTP'
                      : mode.endsWith('_otp')
                        ? 'Verify & Activate'
                        : 'Update Password'}
                </Text>
              )}
            </TouchableOpacity>

            {mode.endsWith('_login') && (
              <TouchableOpacity onPress={handleRequestResetOtp} style={styles.linkBtn}>
                <Text style={styles.linkText}>Forgot password? Request OTP via mobile</Text>
              </TouchableOpacity>
            )}
          </View>

          {onGuestContinue && (
            <TouchableOpacity onPress={onGuestContinue} style={styles.guestBtn}>
              <Text style={styles.guestBtnText}>Browse Catalog as Guest →</Text>
            </TouchableOpacity>
          )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  container: { padding: SPACING.lg, paddingBottom: 32, alignItems: 'center' },
  formWrapper: { width: '100%', maxWidth: 520 },
  brandBanner: {
    backgroundColor: COLORS.charcoalDark,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  brandSub: { fontSize: 12, color: '#E5E7EB', marginTop: 6 },
  portalToggle: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: 4,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  toggleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: RADIUS.sm,
  },
  toggleActive: { backgroundColor: COLORS.goldGradientTop },
  toggleText: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
  toggleTextActive: { color: COLORS.navyDark, fontWeight: '800' },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  subTabs: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingBottom: 10,
  },
  subTab: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
  subTabActive: {
    color: COLORS.navyDark,
    fontWeight: '800',
    textDecorationLine: 'underline',
  },
  infoBox: {
    backgroundColor: '#FEF3C7',
    borderColor: COLORS.goldBorder,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    padding: 10,
    marginBottom: SPACING.md,
  },
  infoText: { fontSize: 12.5, color: COLORS.navyDark },
  label: { fontSize: 12, fontWeight: '700', color: COLORS.textPrimary, marginTop: 10, marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    backgroundColor: COLORS.surfaceMuted,
    color: COLORS.textPrimary,
  },
  primaryBtn: {
    marginTop: SPACING.lg,
    backgroundColor: COLORS.amberCta,
    borderRadius: RADIUS.pill,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryBtnText: { fontSize: 15, fontWeight: '800', color: COLORS.navyDark },
  linkBtn: { marginTop: SPACING.md, alignItems: 'center' },
  linkText: { fontSize: 12.5, color: '#1D4ED8', fontWeight: '600' },
  guestBtn: { marginTop: SPACING.lg, alignItems: 'center', paddingVertical: 10 },
  guestBtnText: { fontSize: 14, fontWeight: '700', color: COLORS.navySub },
});

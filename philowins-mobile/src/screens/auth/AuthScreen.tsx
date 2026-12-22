import React, { useRef, useState } from 'react';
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
import { SafeAreaView } from 'react-native-safe-area-context';
import { authApi } from '../../api/endpoints';
import { PhilowinsBrand } from '../../components/common/PhilowinsBrand';
import { useAuth } from '../../context/AuthContext';
import { COLORS, SPACING } from '../../theme/tokens';
import { showAlert } from '../../utils/alert';

type CustomerAuthMode = 'login' | 'register' | 'otp' | 'reset';

export const AuthScreen: React.FC<{
  onGuestContinue?: () => void;
  onAuthSuccess?: () => void;
}> = ({ onGuestContinue, onAuthSuccess }) => {
  const { signIn } = useAuth();
  const [mode, setMode] = useState<CustomerAuthMode>('login');
  const [busy, setBusy] = useState(false);
  const submitLock = useRef(false);

  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [infoBanner, setInfoBanner] = useState<string | null>(null);
  const [focusedField, setFocusedField] = useState<string | null>(null);

  const switchMode = (next: CustomerAuthMode) => {
    setMode(next);
    setInfoBanner(null);
  };

  const handleSubmit = async () => {
    if (submitLock.current) return;
    submitLock.current = true;
    setBusy(true);
    setInfoBanner(null);
    try {
      if (mode === 'login') {
        const res = await authApi.loginCustomer({ mobile: mobile.trim(), password });
        await signIn(res.token, res.user);
        onAuthSuccess?.();
      } else if (mode === 'register') {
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
        setMode('otp');
      } else if (mode === 'otp') {
        await authApi.verifyCustomerOtp({
          email: email.trim(),
          mobile: mobile.trim(),
          otp: otp.trim(),
        });
        showAlert('Verified', 'Your account is active. Please sign in.');
        setMode('login');
      } else if (mode === 'reset') {
        await authApi.resetCustomerPassword({
          mobile: mobile.trim(),
          otp: otp.trim(),
          newPassword: password,
        });
        showAlert('Password Updated', 'Sign in with your new password.');
        setMode('login');
      }
    } catch (err) {
      showAlert('Authentication Error', (err as Error).message);
    } finally {
      submitLock.current = false;
      setBusy(false);
    }
  };

  const handleRequestResetOtp = async () => {
    if (submitLock.current) return;
    if (!mobile.trim()) {
      showAlert('Enter Mobile Number', 'Enter your 10-digit registered mobile number first.');
      switchMode('reset');
      return;
    }
    submitLock.current = true;
    setBusy(true);
    try {
      const res = await authApi.requestCustomerOtp(mobile.trim());
      setInfoBanner(
        res.devPreviewOtp ? `${res.message} (Dev OTP: ${res.devPreviewOtp})` : res.message
      );
      setMode('reset');
    } catch (err) {
      showAlert('OTP Request Failed', (err as Error).message);
    } finally {
      submitLock.current = false;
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
          <View style={styles.card}>
            <View style={styles.brandHeader}>
              <PhilowinsBrand compact />
            </View>

            <Text style={styles.heading}>
              {mode === 'login'
                ? 'Sign in'
                : mode === 'register'
                  ? 'Create account'
                  : mode === 'otp'
                    ? 'Verify OTP'
                    : 'Reset password'}
            </Text>

            {infoBanner ? (
              <View style={styles.infoBox}>
                <Text style={styles.infoText}>{infoBanner}</Text>
              </View>
            ) : null}

            {(mode === 'register' || mode === 'otp') && (
              <TextInput
                value={email}
                onChangeText={setEmail}
                onFocus={() => setFocusedField('email')}
                onBlur={() => setFocusedField(null)}
                autoCapitalize="none"
                keyboardType="email-address"
                maxLength={30}
                placeholder="Email address (max 30 chars)"
                placeholderTextColor="#6B7280"
                style={[styles.input, focusedField === 'email' && styles.inputFocused]}
              />
            )}

            <TextInput
              value={mobile}
              onChangeText={setMobile}
              onFocus={() => setFocusedField('mobile')}
              onBlur={() => setFocusedField(null)}
              keyboardType="phone-pad"
              maxLength={15}
              placeholder="Mobile number"
              placeholderTextColor="#6B7280"
              style={[styles.input, focusedField === 'mobile' && styles.inputFocused]}
            />

            {(mode === 'otp' || mode === 'reset') && (
              <TextInput
                value={otp}
                onChangeText={setOtp}
                onFocus={() => setFocusedField('otp')}
                onBlur={() => setFocusedField(null)}
                keyboardType="number-pad"
                maxLength={10}
                placeholder="OTP code"
                placeholderTextColor="#6B7280"
                style={[styles.input, focusedField === 'otp' && styles.inputFocused]}
              />
            )}

            {mode !== 'otp' && (
              <TextInput
                value={password}
                onChangeText={setPassword}
                onFocus={() => setFocusedField('password')}
                onBlur={() => setFocusedField(null)}
                secureTextEntry
                maxLength={13}
                placeholder={mode === 'reset' ? 'New password (max 13 chars)' : 'Password'}
                placeholderTextColor="#6B7280"
                style={[styles.input, focusedField === 'password' && styles.inputFocused]}
              />
            )}

            {mode === 'login' && (
              <TouchableOpacity
                onPress={() => void handleRequestResetOtp()}
                style={styles.forgotWrap}
              >
                <Text style={styles.forgotText}>Forgot password?</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              onPress={() => void handleSubmit()}
              disabled={busy}
              style={styles.continueBtn}
              activeOpacity={0.86}
            >
              {busy ? (
                <ActivityIndicator color={COLORS.textInverse} />
              ) : (
                <Text style={styles.continueText}>
                  {mode === 'login'
                    ? 'Continue'
                    : mode === 'register'
                      ? 'Continue'
                      : mode === 'otp'
                        ? 'Verify & Continue'
                        : 'Update Password'}
                </Text>
              )}
            </TouchableOpacity>

            <View style={styles.bottomLinks}>
              {mode === 'login' ? (
                <>
                  <TouchableOpacity onPress={() => switchMode('register')}>
                    <Text style={styles.bottomLinkText}>New User</Text>
                  </TouchableOpacity>
                  {onGuestContinue && (
                    <>
                      <Text style={styles.bottomSep}>|</Text>
                      <TouchableOpacity onPress={onGuestContinue}>
                        <Text style={styles.bottomLinkText}>Back to Home</Text>
                      </TouchableOpacity>
                    </>
                  )}
                </>
              ) : (
                <>
                  <TouchableOpacity onPress={() => switchMode('login')}>
                    <Text style={styles.bottomLinkText}>Sign in</Text>
                  </TouchableOpacity>
                  <Text style={styles.bottomSep}>|</Text>
                  <TouchableOpacity onPress={() => switchMode(mode === 'otp' ? 'register' : 'otp')}>
                    <Text style={styles.bottomLinkText}>
                      {mode === 'otp' ? 'New User' : 'Verify OTP'}
                    </Text>
                  </TouchableOpacity>
                  {onGuestContinue && (
                    <>
                      <Text style={styles.bottomSep}>|</Text>
                      <TouchableOpacity onPress={onGuestContinue}>
                        <Text style={styles.bottomLinkText}>Back to Home</Text>
                      </TouchableOpacity>
                    </>
                  )}
                </>
              )}
            </View>

            <Text style={styles.copyright}>
              Copyright © 2024–2026 Philowins.com{'\n'}All Rights Reserved.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F3F4F6' },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.lg,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#211D3A',
    borderRadius: 16,
    paddingHorizontal: 26,
    paddingVertical: 28,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  brandHeader: {
    alignItems: 'center',
    marginBottom: 14,
  },
  heading: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textInverse,
    textAlign: 'center',
    marginBottom: 18,
  },
  infoBox: {
    backgroundColor: 'rgba(59, 130, 246, 0.18)',
    borderWidth: 1,
    borderColor: '#60A5FA',
    borderRadius: 8,
    padding: 10,
    marginBottom: 12,
  },
  infoText: {
    color: '#DBEAFE',
    fontSize: 12.5,
    textAlign: 'center',
  },
  input: {
    height: 46,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    paddingHorizontal: 14,
    fontSize: 14.5,
    color: '#111827',
    marginBottom: 12,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  inputFocused: {
    borderColor: '#2563EB',
  },
  forgotWrap: {
    alignSelf: 'flex-end',
    marginBottom: 14,
  },
  forgotText: {
    fontSize: 12.5,
    color: '#E5E7EB',
    fontWeight: '600',
  },
  continueBtn: {
    height: 46,
    backgroundColor: '#0D6EFD',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  continueText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  bottomLinks: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 18,
  },
  bottomLinkText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  bottomSep: {
    color: '#9CA3AF',
    fontSize: 13,
  },
  copyright: {
    marginTop: 14,
    fontSize: 11.5,
    color: '#9CA3AF',
    textAlign: 'center',
    lineHeight: 16,
  },
});

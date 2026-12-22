import React, { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { customerApi } from '../../api/endpoints';
import { ErrorView } from '../../components/common/StateViews';
import { useAuth } from '../../context/AuthContext';
import { COLORS, RADIUS, SPACING } from '../../theme/tokens';
import type { DeliveryAddress } from '../../types/api.types';
import { showAlert } from '../../utils/alert';

export const AddressBookScreen: React.FC<{
  onRequireAuth: () => void;
  onDone?: () => void;
}> = ({ onRequireAuth, onDone }) => {
  const { user } = useAuth();
  const [addresses, setAddresses] = useState<DeliveryAddress[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyAddressId, setBusyAddressId] = useState<number | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const actionLock = useRef(false);

  const [name, setName] = useState('');
  const [houseNo, setHouseNo] = useState('');
  const [street, setStreet] = useState('');
  const [village, setVillage] = useState('');
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [stateName, setStateName] = useState('');
  const [country, setCountry] = useState('India');
  const [phone1, setPhone1] = useState(user?.mobile || '');
  const [pincode, setPincode] = useState('');
  const [isDefault, setIsDefault] = useState(true);

  const loadAddresses = useCallback(async () => {
    if (!user || user.role !== 'customer') return;
    setLoading(true);
    setLoadError(null);
    try {
      const list = await customerApi.listAddresses();
      setAddresses(list);
    } catch (err) {
      const msg = (err as Error).message || 'Could not load saved addresses.';
      setLoadError(msg);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      void loadAddresses();
    }, [loadAddresses])
  );

  if (!user || user.role !== 'customer') {
    return (
      <View style={styles.center}>
        <Text style={styles.heading}>Customer login required to manage addresses.</Text>
        <TouchableOpacity onPress={onRequireAuth} style={styles.btn}>
          <Text style={styles.btnText}>Sign In</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const validateClientSide = (): {
    cleanPhone: string;
    cleanPincode: string;
    error: string | null;
  } => {
    const cleanPhone = phone1.replace(/\D/g, '');
    const cleanPincode = pincode.replace(/\D/g, '');

    if (name.trim().length < 2) return { cleanPhone, cleanPincode, error: 'Recipient Name must be at least 2 characters.' };
    if (!houseNo.trim()) return { cleanPhone, cleanPincode, error: 'House / Flat No is required.' };
    if (!street.trim()) return { cleanPhone, cleanPincode, error: 'Street is required.' };
    if (!city.trim()) return { cleanPhone, cleanPincode, error: 'City is required.' };
    if (!district.trim()) return { cleanPhone, cleanPincode, error: 'District is required.' };
    if (!stateName.trim()) return { cleanPhone, cleanPincode, error: 'State is required.' };
    if (country.trim().length < 2) return { cleanPhone, cleanPincode, error: 'Country must be at least 2 characters.' };
    if (!/^[0-9]{10,15}$/.test(cleanPhone)) {
      return { cleanPhone, cleanPincode, error: 'Phone number must be 10 to 15 digits (no spaces or +).' };
    }
    if (!/^[0-9]{5,10}$/.test(cleanPincode)) {
      return { cleanPhone, cleanPincode, error: 'Pincode must be 5 to 10 digits.' };
    }
    return { cleanPhone, cleanPincode, error: null };
  };

  const handleSetDefault = async (addressId: number) => {
    if (actionLock.current || saving || busyAddressId !== null) return;
    actionLock.current = true;
    setBusyAddressId(addressId);
    try {
      const updated = await customerApi.setDefaultAddress(addressId);
      setAddresses(updated);
      showAlert('Default Updated', 'Selected address is now your single default delivery address.');
    } catch (err) {
      showAlert('Update Failed', (err as Error).message);
    } finally {
      actionLock.current = false;
      setBusyAddressId(null);
    }
  };

  const handleDelete = async (addressId: number) => {
    if (actionLock.current || saving || busyAddressId !== null) return;
    actionLock.current = true;
    setBusyAddressId(addressId);
    try {
      const updated = await customerApi.deleteAddress(addressId);
      setAddresses(updated);
      showAlert('Deleted', 'Delivery address removed.');
    } catch (err) {
      showAlert('Delete Failed', (err as Error).message);
    } finally {
      actionLock.current = false;
      setBusyAddressId(null);
    }
  };

  const confirmDelete = (addr: DeliveryAddress) => {
    showAlert(
      'Delete Address',
      `Delete delivery address for ${addr.name} (${addr.houseNo}, ${addr.city} - ${addr.pincode})?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => void handleDelete(addr.id) },
      ]
    );
  };

  const handleAdd = async () => {
    if (actionLock.current || saving || busyAddressId !== null) return;
    setFormError(null);
    const { cleanPhone, cleanPincode, error: clientErr } = validateClientSide();
    if (clientErr) {
      setFormError(clientErr);
      showAlert('Check Address Fields', clientErr);
      return;
    }

    actionLock.current = true;
    setSaving(true);
    try {
      const updated = await customerApi.addAddress({
        name: name.trim(),
        houseNo: houseNo.trim(),
        street: street.trim(),
        village: village.trim(),
        city: city.trim(),
        district: district.trim(),
        state: stateName.trim(),
        country: country.trim() || 'India',
        phone1: cleanPhone,
        phone2: '',
        pincode: cleanPincode,
        isDefault,
      });
      setAddresses(updated);
      setName('');
      setHouseNo('');
      setStreet('');
      setVillage('');
      setCity('');
      setDistrict('');
      setStateName('');
      setPincode('');
      if (onDone) {
        showAlert('Saved', 'Delivery address added.', [
          { text: 'Add Another', style: 'cancel' },
          { text: 'Continue', onPress: onDone },
        ]);
      } else {
        showAlert('Saved', 'Delivery address added.');
      }
    } catch (err) {
      const typedErr = err as Error & { status?: number };
      const title =
        typedErr.status === 400
          ? 'Validation Error'
          : !typedErr.status
            ? 'Network Error'
            : 'Unable to Save Address';
      setFormError(typedErr.message);
      showAlert(title, typedErr.message);
    } finally {
      actionLock.current = false;
      setSaving(false);
    }
  };

  const defaultCount = addresses.filter((a) => a.isDefault).length;

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.container}>
      <View style={styles.innerWrap}>
        <View style={styles.headerRow}>
          <Text style={styles.heading}>Saved Delivery Addresses</Text>
          {onDone && addresses.length > 0 && (
            <TouchableOpacity onPress={onDone} style={styles.doneBtn}>
              <Text style={styles.doneBtnText}>Use & Continue</Text>
            </TouchableOpacity>
          )}
        </View>

        {defaultCount > 1 && (
          <View style={styles.warnBanner}>
            <Text style={styles.warnBannerText}>
              Multiple addresses are currently marked default. Tap &quot;Set as Default&quot; on one address or delete extras to keep a single default.
            </Text>
          </View>
        )}

        {loading ? (
          <ActivityIndicator color={COLORS.charcoalDark} style={{ marginVertical: 16 }} />
        ) : loadError && addresses.length === 0 ? (
          <ErrorView
            title="Could not load addresses"
            message={loadError}
            onRetry={() => void loadAddresses()}
            retryLabel="Try again"
          />
        ) : addresses.length === 0 ? (
          <Text style={styles.muted}>No saved delivery address yet. Add one below.</Text>
        ) : (
          addresses.map((a, idx) => {
            const rowBusy = busyAddressId === a.id;
            const showSetDefault = !a.isDefault || defaultCount > 1;
            return (
              <View key={`${a.id}_${idx}`} style={styles.card}>
                <View style={styles.cardTop}>
                  <Text style={styles.cardName}>{a.name}</Text>
                  {a.isDefault && <Text style={styles.defaultBadge}>DEFAULT</Text>}
                </View>
                <Text style={styles.cardText}>
                  {a.houseNo}, {a.street} {a.village ? `, ${a.village}` : ''}
                </Text>
                <Text style={styles.cardText}>
                  {a.city}, {a.district}, {a.state} - {a.pincode}
                </Text>
                <Text style={styles.cardText}>Phone: {a.phone1}</Text>

                <View style={styles.cardActions}>
                  {showSetDefault && (
                    <TouchableOpacity
                      onPress={() => void handleSetDefault(a.id)}
                      disabled={saving || busyAddressId !== null}
                      style={[
                        styles.defaultActionBtn,
                        (saving || busyAddressId !== null) && styles.btnDisabled,
                      ]}
                    >
                      {rowBusy ? (
                        <ActivityIndicator size="small" color="#1D4ED8" />
                      ) : (
                        <Text style={styles.defaultActionText}>Set as Default</Text>
                      )}
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity
                    onPress={() => confirmDelete(a)}
                    disabled={saving || busyAddressId !== null}
                    style={[
                      styles.deleteActionBtn,
                      (saving || busyAddressId !== null) && styles.btnDisabled,
                    ]}
                  >
                    <Text style={styles.deleteActionText}>Delete</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}

        <View style={styles.card}>
          <Text style={styles.heading}>Add New Address</Text>
          <Text style={styles.helper}>Matches existing SQL column limits cleanly.</Text>

          {formError ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorBannerText}>{formError}</Text>
            </View>
          ) : null}

          <TextInput value={name} onChangeText={setName} maxLength={30} placeholder="Recipient Name (2–30 chars) *" style={styles.input} />
          <TextInput value={houseNo} onChangeText={setHouseNo} maxLength={10} placeholder="House / Flat No (1–10 chars) *" style={styles.input} />
          <TextInput value={street} onChangeText={setStreet} maxLength={20} placeholder="Street (1–20 chars) *" style={styles.input} />
          <TextInput value={village} onChangeText={setVillage} maxLength={20} placeholder="Locality / Area (optional, max 20)" style={styles.input} />
          <TextInput value={city} onChangeText={setCity} maxLength={20} placeholder="City (1–20 chars) *" style={styles.input} />
          <TextInput value={district} onChangeText={setDistrict} maxLength={20} placeholder="District (1–20 chars) *" style={styles.input} />
          <TextInput value={stateName} onChangeText={setStateName} maxLength={20} placeholder="State (1–20 chars) *" style={styles.input} />
          <TextInput value={country} onChangeText={setCountry} maxLength={10} placeholder="Country (2–10 chars) *" style={styles.input} />
          <TextInput value={phone1} onChangeText={setPhone1} maxLength={15} keyboardType="phone-pad" placeholder="Phone Number (10–15 digits) *" style={styles.input} />
          <TextInput value={pincode} onChangeText={setPincode} maxLength={10} keyboardType="number-pad" placeholder="Pincode (5–10 digits) *" style={styles.input} />

          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Set as Default Address (replaces previous default)</Text>
            <Switch value={isDefault} onValueChange={setIsDefault} />
          </View>

          <TouchableOpacity
            onPress={() => void handleAdd()}
            disabled={saving || busyAddressId !== null}
            style={[styles.btn, (saving || busyAddressId !== null) && styles.btnDisabled]}
          >
            {saving ? (
              <ActivityIndicator color={COLORS.textInverse} />
            ) : (
              <Text style={styles.btnText}>Save Address</Text>
            )}
          </TouchableOpacity>

          <Text style={styles.dbNote}>
            Only one address stays active as Default. You can switch your default or delete saved addresses anytime.
          </Text>
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  container: { padding: SPACING.md, paddingBottom: 32, alignItems: 'center' },
  innerWrap: { width: '100%', maxWidth: 640, gap: 12 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  doneBtn: {
    backgroundColor: COLORS.charcoalDark,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
  },
  doneBtnText: { fontSize: 12.5, fontWeight: '800', color: COLORS.textInverse },
  warnBanner: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FCD34D',
    borderRadius: RADIUS.sm,
    padding: 10,
  },
  warnBannerText: { fontSize: 12.5, color: '#92400E', fontWeight: '600' },
  heading: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary },
  helper: { fontSize: 12, color: COLORS.textSecondary, marginBottom: 8 },
  muted: { fontSize: 13, color: COLORS.textSecondary },
  errorBanner: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: RADIUS.sm,
    padding: 10,
    marginBottom: 8,
  },
  errorBannerText: { fontSize: 12.5, color: COLORS.dangerRed, fontWeight: '600' },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  cardName: { fontSize: 15, fontWeight: '800', color: COLORS.textPrimary },
  defaultBadge: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.successGreen,
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  cardText: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
  },
  defaultActionBtn: {
    minHeight: 44,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADIUS.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  defaultActionText: { fontSize: 12, fontWeight: '700', color: '#1D4ED8' },
  deleteActionBtn: {
    minHeight: 44,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADIUS.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  deleteActionText: { fontSize: 12, fontWeight: '700', color: COLORS.dangerRed },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginTop: 8,
    backgroundColor: COLORS.surfaceMuted,
    fontSize: 13.5,
    color: COLORS.textPrimary,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    gap: 8,
  },
  switchLabel: { flex: 1, fontSize: 13.5, fontWeight: '600', color: COLORS.textPrimary },
  btn: {
    marginTop: 14,
    backgroundColor: COLORS.brandAmber,
    borderRadius: RADIUS.pill,
    paddingVertical: 12,
    alignItems: 'center',
  },
  btnDisabled: { opacity: 0.6 },
  btnText: { fontSize: 14, fontWeight: '800', color: COLORS.textPrimary },
  dbNote: { fontSize: 11, color: COLORS.textSecondary, marginTop: 10, fontStyle: 'italic' },
});

import React, { useCallback, useEffect, useState } from 'react';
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
import { useAuth } from '../../context/AuthContext';
import { COLORS, RADIUS, SPACING } from '../../theme/tokens';
import type { DeliveryAddress } from '../../types/api.types';
import { showAlert } from '../../utils/alert';

export const AddressBookScreen: React.FC<{ onRequireAuth: () => void }> = ({ onRequireAuth }) => {
  const { user } = useAuth();
  const [addresses, setAddresses] = useState<DeliveryAddress[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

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
    try {
      const list = await customerApi.listAddresses();
      setAddresses(list);
    } catch (err) {
      showAlert('Load Failed', (err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadAddresses();
  }, [loadAddresses]);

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

  const handleAdd = async () => {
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
        phone1: phone1.trim(),
        phone2: '',
        pincode: pincode.trim(),
        isDefault,
      });
      setAddresses(updated);
      showAlert('Saved', 'Delivery address added.');
      setName('');
      setHouseNo('');
      setStreet('');
      setVillage('');
      setCity('');
      setDistrict('');
      setStateName('');
      setPincode('');
    } catch (err) {
      showAlert('Validation Error', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.container}>
      <Text style={styles.heading}>Saved Delivery Addresses</Text>
      {loading ? (
        <ActivityIndicator color={COLORS.navyDark} style={{ marginVertical: 16 }} />
      ) : addresses.length === 0 ? (
        <Text style={styles.muted}>No saved delivery address yet. Add one below.</Text>
      ) : (
        addresses.map((a, idx) => (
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
          </View>
        ))
      )}

      <View style={styles.card}>
        <Text style={styles.heading}>Add New Address</Text>
        <Text style={styles.helper}>Matches existing SQL column limits cleanly.</Text>

        <TextInput value={name} onChangeText={setName} maxLength={30} placeholder="Recipient Name (max 30)" style={styles.input} />
        <TextInput value={houseNo} onChangeText={setHouseNo} maxLength={10} placeholder="House / Flat No (max 10)" style={styles.input} />
        <TextInput value={street} onChangeText={setStreet} maxLength={20} placeholder="Street (max 20)" style={styles.input} />
        <TextInput value={village} onChangeText={setVillage} maxLength={20} placeholder="Locality / Area (max 20)" style={styles.input} />
        <TextInput value={city} onChangeText={setCity} maxLength={20} placeholder="City (max 20)" style={styles.input} />
        <TextInput value={district} onChangeText={setDistrict} maxLength={20} placeholder="District (max 20)" style={styles.input} />
        <TextInput value={stateName} onChangeText={setStateName} maxLength={20} placeholder="State (max 20)" style={styles.input} />
        <TextInput value={country} onChangeText={setCountry} maxLength={10} placeholder="Country (max 10)" style={styles.input} />
        <TextInput value={phone1} onChangeText={setPhone1} maxLength={15} keyboardType="phone-pad" placeholder="Phone Number" style={styles.input} />
        <TextInput value={pincode} onChangeText={setPincode} maxLength={10} keyboardType="number-pad" placeholder="Pincode" style={styles.input} />

        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>Set as Default Address</Text>
          <Switch value={isDefault} onValueChange={setIsDefault} />
        </View>

        <TouchableOpacity onPress={() => void handleAdd()} disabled={saving} style={styles.btn}>
          <Text style={styles.btnText}>{saving ? 'Saving...' : 'Save Address'}</Text>
        </TouchableOpacity>

        <Text style={styles.dbNote}>
          Note: Address edit/delete requires new SP approval (`SP_InsertDeliveryAddress` is insert-only).
        </Text>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  container: { padding: SPACING.md, gap: 12, paddingBottom: 32 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  heading: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary },
  helper: { fontSize: 12, color: COLORS.textSecondary, marginBottom: 8 },
  muted: { fontSize: 13, color: COLORS.textSecondary },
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
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginTop: 8,
    backgroundColor: COLORS.surfaceMuted,
    fontSize: 13.5,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  switchLabel: { fontSize: 13.5, fontWeight: '600', color: COLORS.textPrimary },
  btn: {
    marginTop: 14,
    backgroundColor: COLORS.amberCta,
    borderRadius: RADIUS.pill,
    paddingVertical: 12,
    alignItems: 'center',
  },
  btnText: { fontSize: 14, fontWeight: '800', color: COLORS.navyDark },
  dbNote: { fontSize: 11, color: COLORS.textSecondary, marginTop: 10, fontStyle: 'italic' },
});

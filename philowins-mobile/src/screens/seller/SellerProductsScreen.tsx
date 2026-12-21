import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { sellerApi } from '../../api/endpoints';
import { SmartProductImage } from '../../components/common/SmartProductImage';
import { COLORS, RADIUS, SPACING } from '../../theme/tokens';
import type { CatalogSegment, SellerProductSummary } from '../../types/api.types';
import { showAlert } from '../../utils/alert';
import { formatInr } from '../../utils/currency';

const SEGMENTS: CatalogSegment[] = ['womens', 'mens', 'girls', 'boys', 'electronics'];

export const SellerProductsScreen: React.FC = () => {
  const [segment, setSegment] = useState<CatalogSegment>('womens');
  const [items, setItems] = useState<SellerProductSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const loadProducts = useCallback(async (seg: CatalogSegment) => {
    setLoading(true);
    try {
      const res = await sellerApi.listProducts(seg, 1, 25);
      setItems(res.items || []);
    } catch (err) {
      showAlert('Load Error', (err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProducts(segment);
  }, [segment, loadProducts]);

  const handleUploadPrimaryImage = async (categoryId: string) => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      showAlert('Permission Required', 'Allow photo library access to upload images.');
      return;
    }
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
    });
    if (picked.canceled || !picked.assets[0]) return;
    const asset = picked.assets[0];
    try {
      await sellerApi.uploadImage(categoryId, 1, asset.uri, asset.mimeType || 'image/jpeg');
      showAlert('Uploaded', `Slot 1 image updated for ${categoryId}.`);
      void loadProducts(segment);
    } catch (err) {
      showAlert('Upload Failed', (err as Error).message);
    }
  };

  return (
    <SafeAreaView edges={['top']} style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Your Catalog</Text>
      </View>

      <View style={styles.segRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.segScroll}>
          {SEGMENTS.map((s) => (
            <TouchableOpacity
              key={s}
              onPress={() => setSegment(s)}
              style={[styles.segChip, segment === s && styles.segChipActive]}
            >
              <Text style={[styles.segText, segment === s && styles.segTextActive]}>
                {s.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.navyDark} />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.categoryId}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.muted}>No active listings in {segment}.</Text>
            </View>
          }
          renderItem={({ item }) => (
            <View style={styles.card}>
              <SmartProductImage uri={item.imageUrl} style={styles.img} resizeMode="contain" />
              <View style={styles.body}>
                <Text style={styles.code}>{item.categoryId}</Text>
                <Text style={styles.title} numberOfLines={2}>
                  {item.productName}
                </Text>
                <Text style={styles.price}>{formatInr(item.finalPrice)} · Stock: {item.totalStock}</Text>
                <TouchableOpacity
                  onPress={() => void handleUploadPrimaryImage(item.categoryId)}
                  style={styles.uploadBtn}
                >
                  <Text style={styles.uploadText}>Update Slot 1 Image</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
          ListFooterComponent={
            <Text style={styles.dbNote}>
              Note: Product edit/deactivate by CategoryID awaits new SP approval in DB01/DB04.
            </Text>
          }
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  header: { backgroundColor: COLORS.navyDark, padding: SPACING.md },
  headerTitle: { color: COLORS.textInverse, fontSize: 17, fontWeight: '800' },
  segRow: { backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  segScroll: { padding: SPACING.sm, gap: 8 },
  segChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  segChipActive: { backgroundColor: COLORS.navyDark, borderColor: COLORS.navyDark },
  segText: { fontSize: 12, fontWeight: '700', color: COLORS.textPrimary },
  segTextActive: { color: COLORS.textInverse },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30 },
  list: { padding: SPACING.md, gap: 10 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: 12,
    flexDirection: 'row',
    gap: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  img: { width: 76, height: 86, backgroundColor: COLORS.surfaceMuted, borderRadius: 6 },
  body: { flex: 1 },
  code: { fontSize: 11, fontWeight: '800', color: COLORS.warningAmber },
  title: { fontSize: 14, fontWeight: '700', color: COLORS.textPrimary, marginTop: 2 },
  price: { fontSize: 13, fontWeight: '700', color: COLORS.textSecondary, marginTop: 4 },
  uploadBtn: {
    alignSelf: 'flex-start',
    marginTop: 8,
    backgroundColor: COLORS.amberAccent,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
  },
  uploadText: { fontSize: 11.5, fontWeight: '800', color: COLORS.navyDark },
  muted: { fontSize: 13.5, color: COLORS.textSecondary },
  dbNote: { fontSize: 11, color: COLORS.textSecondary, textAlign: 'center', marginTop: 12 },
});

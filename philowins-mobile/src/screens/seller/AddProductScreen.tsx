import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { sellerApi } from '../../api/endpoints';
import { COLORS, RADIUS, SPACING } from '../../theme/tokens';
import type { CatalogSegment } from '../../types/api.types';
import { showAlert } from '../../utils/alert';

export const AddProductScreen: React.FC = () => {
  const [segment, setSegment] = useState<CatalogSegment>('womens');
  const [categoryName, setCategoryName] = useState('Kurtis');
  const [productName, setProductName] = useState('');
  const [brandName, setBrandName] = useState('');
  const [color, setColor] = useState('Black');
  const [price, setPrice] = useState('');
  const [discount, setDiscount] = useState('10');
  const [finalPrice, setFinalPrice] = useState('');
  const [stockQty, setStockQty] = useState('10');
  const [description, setDescription] = useState('');
  const [selectedUris, setSelectedUris] = useState<Array<{ uri: string; mimeType?: string }>>([]);
  const [submitting, setSubmitting] = useState(false);

  const pickImages = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      showAlert('Permission Required', 'Allow gallery permission to pick images.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: 5,
      quality: 0.8,
    });
    if (!res.canceled) {
      setSelectedUris(
        res.assets.slice(0, 5).map((a) => ({ uri: a.uri, mimeType: a.mimeType || 'image/jpeg' }))
      );
    }
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      const payload =
        segment === 'electronics'
          ? {
              segment: 'electronics',
              categoryType: categoryName.trim(),
              productList: categoryName.trim(),
              productType: 'Audio',
              productName: productName.trim(),
              brandName: brandName.trim(),
              color: color.trim(),
              description: description.trim(),
              mrpPrice: Number(price),
              discount: Number(discount || 0),
              finalPrice: Number(finalPrice),
              totalStock: Number(stockQty || 10),
            }
          : {
              segment,
              categoryName: categoryName.trim(),
              productName: productName.trim(),
              brandName: brandName.trim(),
              color: color.trim(),
              price: Number(price),
              discount: Number(discount || 0),
              finalPrice: Number(finalPrice),
              description: description.trim(),
              gender: segment === 'mens' ? 'Men' : segment === 'boys' ? 'Boys' : 'Women',
              stock: { M: Number(stockQty || 10), L: Number(stockQty || 10) },
            };

      const created = await sellerApi.createProduct(payload);

      for (let i = 0; i < selectedUris.length; i += 1) {
        await sellerApi.uploadImage(
          created.categoryId,
          i + 1,
          selectedUris[i].uri,
          selectedUris[i].mimeType
        );
      }

      showAlert(
        'Product Published',
        `Created ${created.categoryId} with ${selectedUris.length} image(s).`
      );
      setProductName('');
      setBrandName('');
      setPrice('');
      setFinalPrice('');
      setDescription('');
      setSelectedUris([]);
    } catch (err) {
      showAlert('Create Failed', (err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView edges={['top']} style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Add New Product</Text>
      </View>

      <ScrollView contentContainerStyle={styles.form}>
        <Text style={styles.label}>Segment</Text>
        <View style={styles.segGrid}>
          {(['womens', 'mens', 'girls', 'boys', 'electronics'] as const).map((s) => (
            <TouchableOpacity
              key={s}
              onPress={() => setSegment(s)}
              style={[styles.chip, segment === s && styles.chipActive]}
            >
              <Text style={[styles.chipText, segment === s && styles.chipTextActive]}>
                {s.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>Category Type</Text>
        <TextInput value={categoryName} onChangeText={setCategoryName} style={styles.input} />

        <Text style={styles.label}>
          Product Name {segment !== 'electronics' ? '(max 50 chars)' : ''}
        </Text>
        <TextInput
          value={productName}
          onChangeText={setProductName}
          maxLength={segment === 'electronics' ? 200 : 50}
          placeholder="Product title"
          style={styles.input}
        />

        <Text style={styles.label}>Brand Name</Text>
        <TextInput value={brandName} onChangeText={setBrandName} placeholder="Brand" style={styles.input} />

        <Text style={styles.label}>Color</Text>
        <TextInput value={color} onChangeText={setColor} style={styles.input} />

        <Text style={styles.label}>MRP Price (₹)</Text>
        <TextInput value={price} onChangeText={setPrice} keyboardType="numeric" style={styles.input} />

        <Text style={styles.label}>Discount (%)</Text>
        <TextInput value={discount} onChangeText={setDiscount} keyboardType="numeric" style={styles.input} />

        <Text style={styles.label}>Final Selling Price (₹)</Text>
        <TextInput value={finalPrice} onChangeText={setFinalPrice} keyboardType="numeric" style={styles.input} />

        <Text style={styles.label}>Initial Stock</Text>
        <TextInput value={stockQty} onChangeText={setStockQty} keyboardType="numeric" style={styles.input} />

        <Text style={styles.label}>Description</Text>
        <TextInput
          value={description}
          onChangeText={setDescription}
          multiline
          numberOfLines={3}
          placeholder="Product details..."
          style={[styles.input, { minHeight: 74, textAlignVertical: 'top' }]}
        />

        <TouchableOpacity onPress={() => void pickImages()} style={styles.pickBtn}>
          <Text style={styles.pickText}>Pick Product Images ({selectedUris.length}/5)</Text>
        </TouchableOpacity>

        {selectedUris.length > 0 && (
          <View style={styles.previewRow}>
            {selectedUris.map((img, i) => (
              <Image key={`${img.uri}_${i}`} source={{ uri: img.uri }} style={styles.previewImg} />
            ))}
          </View>
        )}

        <TouchableOpacity onPress={() => void handleSubmit()} disabled={submitting} style={styles.submitBtn}>
          {submitting ? (
            <ActivityIndicator color={COLORS.navyDark} />
          ) : (
            <Text style={styles.submitText}>Publish Product</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  header: { backgroundColor: COLORS.navyDark, padding: SPACING.md },
  headerTitle: { color: COLORS.textInverse, fontSize: 17, fontWeight: '800' },
  form: { padding: SPACING.md, paddingBottom: 36 },
  label: { fontSize: 12, fontWeight: '700', color: COLORS.textPrimary, marginTop: 10, marginBottom: 4 },
  segGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: { backgroundColor: COLORS.navyDark, borderColor: COLORS.navyDark },
  chipText: { fontSize: 11.5, fontWeight: '700', color: COLORS.textPrimary },
  chipTextActive: { color: COLORS.textInverse },
  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
  },
  pickBtn: {
    marginTop: 14,
    paddingVertical: 11,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.navyDark,
    alignItems: 'center',
    backgroundColor: COLORS.surface,
  },
  pickText: { fontWeight: '700', color: COLORS.navyDark },
  previewRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  previewImg: { width: 54, height: 54, borderRadius: 6, borderWidth: 1, borderColor: COLORS.border },
  submitBtn: {
    marginTop: 16,
    backgroundColor: COLORS.amberCta,
    borderRadius: RADIUS.pill,
    paddingVertical: 13,
    alignItems: 'center',
  },
  submitText: { fontSize: 15, fontWeight: '900', color: COLORS.navyDark },
});

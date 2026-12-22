import React, { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SPACING } from '../../theme/tokens';
import { PressableScale } from '../../ui';

export interface PickerOption {
  label: string;
  value?: string;
  count?: number;
}

interface SelectPickerModalProps {
  visible: boolean;
  title: string;
  options: PickerOption[];
  selectedValue: string;
  allowCustom?: boolean;
  allowClear?: boolean;
  customPlaceholder?: string;
  onSelect: (value: string) => void;
  onClose: () => void;
}

export const SelectPickerModal: React.FC<SelectPickerModalProps> = ({
  visible,
  title,
  options,
  selectedValue,
  allowCustom = true,
  allowClear = true,
  customPlaceholder = 'Enter custom value...',
  onSelect,
  onClose,
}) => {
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (visible) setSearch('');
  }, [visible]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, search]);

  const trimmed = search.trim();
  const exactMatch = useMemo(
    () => options.some((o) => o.label.toLowerCase() === trimmed.toLowerCase()),
    [options, trimmed]
  );

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={styles.sheet}>
        <View style={styles.grabber} />
        <View style={styles.head}>
          <Text style={styles.title}>{title}</Text>
          <View style={styles.headRight}>
            {allowClear && selectedValue ? (
              <TouchableOpacity
                onPress={() => {
                  onSelect('');
                  onClose();
                }}
                style={styles.clearValBtn}
              >
                <Text style={styles.clearValText}>Clear</Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} hitSlop={8}>
              <Ionicons name="close" size={22} color={COLORS.textPrimary} />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.searchWrap}>
          <Ionicons name="search-outline" size={16} color={COLORS.textSecondary} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder={allowCustom ? `Search or type (${customPlaceholder})` : `Search ${title.toLowerCase()}...`}
            placeholderTextColor="#94A3B8"
            style={styles.searchInput}
          />
          {search ? (
            <TouchableOpacity onPress={() => setSearch('')} hitSlop={8}>
              <Ionicons name="close-circle" size={17} color="#94A3B8" />
            </TouchableOpacity>
          ) : null}
        </View>

        {allowCustom && trimmed.length > 0 && !exactMatch ? (
          <PressableScale
            haptic="selection"
            onPress={() => {
              onSelect(trimmed);
              onClose();
            }}
            style={styles.customRow}
          >
            <Ionicons name="add-circle-outline" size={18} color={COLORS.navyPill} />
            <Text style={styles.customText}>Use &quot;{trimmed}&quot;</Text>
          </PressableScale>
        ) : null}

        <FlatList
          data={filtered}
          keyExtractor={(item, idx) => `${item.label}_${idx}`}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <Text style={styles.emptyText}>
              {allowCustom
                ? 'No database options available yet. Type a value above and tap Use.'
                : 'No matching options found.'}
            </Text>
          }
          renderItem={({ item }) => {
            const val = item.value || item.label;
            const active = val.toLowerCase() === (selectedValue || '').trim().toLowerCase();
            return (
              <TouchableOpacity
                onPress={() => {
                  onSelect(val);
                  onClose();
                }}
                style={[styles.optionRow, active && styles.optionRowActive]}
              >
                <Text style={[styles.optionLabel, active && styles.optionLabelActive]}>
                  {item.label}
                </Text>
                {item.count !== undefined ? (
                  <Text style={styles.countBadge}>{item.count}</Text>
                ) : null}
                {active ? (
                  <Ionicons name="checkmark-circle" size={18} color={COLORS.charcoalDark} />
                ) : null}
              </TouchableOpacity>
            );
          }}
        />
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: '78%',
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: RADIUS.lg,
    borderTopRightRadius: RADIUS.lg,
    padding: SPACING.lg,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  grabber: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.border,
    marginBottom: SPACING.md,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.sm,
  },
  title: { fontSize: 17, fontWeight: '800', color: COLORS.textPrimary },
  headRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  clearValBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: '#FEE2E2',
  },
  clearValText: { fontSize: 12, fontWeight: '700', color: COLORS.dangerRed },
  closeBtn: { padding: 4 },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    minHeight: 44,
    marginBottom: SPACING.sm,
  },
  searchInput: { flex: 1, fontSize: 14, color: COLORS.textPrimary },
  customRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 11,
    marginBottom: SPACING.sm,
  },
  customText: { fontSize: 13.5, fontWeight: '700', color: COLORS.navyPill },
  list: { paddingBottom: SPACING.lg },
  optionRow: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: RADIUS.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  optionRowActive: { backgroundColor: '#FEF9C3' },
  optionLabel: { flex: 1, fontSize: 14, fontWeight: '600', color: COLORS.textPrimary },
  optionLabelActive: { fontWeight: '800', color: COLORS.charcoalDark },
  countBadge: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary },
  emptyText: {
    textAlign: 'center',
    paddingVertical: 24,
    fontSize: 13,
    color: COLORS.textSecondary,
  },
});

import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SPACING } from '../../theme/tokens';

export interface FilterChoice {
  id: string;
  label: string;
}

export interface FilterSectionConfig {
  key: string;
  title: string;
  value: string;
  options: FilterChoice[];
}

interface AmazonFilterModalProps {
  visible: boolean;
  title?: string;
  sections: FilterSectionConfig[];
  onApply: (nextValues: Record<string, string>) => void;
  onResetAll: () => void;
  onClose: () => void;
}

export const AmazonFilterModal: React.FC<AmazonFilterModalProps> = ({
  visible,
  title = 'Filters & Sort',
  sections,
  onApply,
  onResetAll,
  onClose,
}) => {
  const [draft, setDraft] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!visible) return;
    const init: Record<string, string> = {};
    for (const sec of sections) {
      init[sec.key] = sec.value;
    }
    setDraft(init);
  }, [visible, sections]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={styles.sheet}>
        <View style={styles.grabber} />
        <View style={styles.header}>
          <View style={styles.titleWrap}>
            <Ionicons name="options-outline" size={19} color={COLORS.charcoalDark} />
            <Text style={styles.title}>{title}</Text>
          </View>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn} hitSlop={8}>
            <Ionicons name="close" size={22} color={COLORS.textPrimary} />
          </TouchableOpacity>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
          {sections.map((sec) => {
            const activeVal = draft[sec.key] ?? sec.value;
            return (
              <View key={sec.key} style={styles.sectionBlock}>
                <Text style={styles.sectionTitle}>{sec.title}</Text>
                <View style={styles.choicesWrap}>
                  {sec.options.map((opt) => {
                    const selected = activeVal === opt.id;
                    return (
                      <TouchableOpacity
                        key={opt.id}
                        onPress={() =>
                          setDraft((prev) => ({
                            ...prev,
                            [sec.key]: opt.id,
                          }))
                        }
                        style={[styles.choicePill, selected && styles.choicePillActive]}
                        activeOpacity={0.82}
                      >
                        {selected ? (
                          <Ionicons
                            name="checkmark-circle"
                            size={15}
                            color={COLORS.charcoalDark}
                          />
                        ) : null}
                        <Text
                          style={[styles.choiceText, selected && styles.choiceTextActive]}
                        >
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            );
          })}
        </ScrollView>

        <View style={styles.footer}>
          <TouchableOpacity
            onPress={() => {
              onResetAll();
              onClose();
            }}
            style={styles.resetBtn}
            activeOpacity={0.85}
          >
            <Text style={styles.resetBtnText}>Clear all</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              onApply(draft);
              onClose();
            }}
            style={styles.applyBtn}
            activeOpacity={0.88}
          >
            <Text style={styles.applyBtnText}>Show Results</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

interface AmazonPickerSheetProps {
  visible: boolean;
  title: string;
  options: FilterChoice[];
  selectedId: string;
  onSelect: (id: string) => void;
  onClose: () => void;
}

export const AmazonPickerSheet: React.FC<AmazonPickerSheetProps> = ({
  visible,
  title,
  options,
  selectedId,
  onSelect,
  onClose,
}) => (
  <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
    <Pressable style={styles.backdrop} onPress={onClose} />
    <View style={styles.pickerSheet}>
      <View style={styles.grabber} />
      <View style={styles.header}>
        <Text style={styles.title}>{title}</Text>
        <TouchableOpacity onPress={onClose} style={styles.closeBtn} hitSlop={8}>
          <Ionicons name="close" size={22} color={COLORS.textPrimary} />
        </TouchableOpacity>
      </View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.pickerList}>
        {options.map((opt) => {
          const active = opt.id === selectedId;
          return (
            <TouchableOpacity
              key={opt.id}
              onPress={() => {
                onSelect(opt.id);
                onClose();
              }}
              style={[styles.pickerRow, active && styles.pickerRowActive]}
              activeOpacity={0.82}
            >
              <Text style={[styles.pickerRowText, active && styles.pickerRowTextActive]}>
                {opt.label}
              </Text>
              {active ? (
                <Ionicons name="checkmark-circle" size={19} color="#0F766E" />
              ) : null}
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  </Modal>
);

const styles = StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.48)',
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: '80%',
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: RADIUS.lg + 4,
    borderTopRightRadius: RADIUS.lg + 4,
    paddingHorizontal: SPACING.md,
    paddingTop: 10,
    paddingBottom: 16,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  pickerSheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: '55%',
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: RADIUS.lg + 4,
    borderTopRightRadius: RADIUS.lg + 4,
    paddingHorizontal: SPACING.md,
    paddingTop: 10,
    paddingBottom: 16,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  grabber: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
    marginBottom: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  titleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 16.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  closeBtn: {
    padding: 4,
  },
  body: {
    paddingVertical: 12,
    gap: 16,
  },
  sectionBlock: {
    gap: 8,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#334155',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  choicesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  choicePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
  },
  choicePillActive: {
    backgroundColor: '#FEF3C7',
    borderColor: '#D97706',
  },
  choiceText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  choiceTextActive: {
    color: COLORS.charcoalDark,
    fontWeight: '800',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  resetBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#334155',
  },
  applyBtn: {
    flex: 2,
    minHeight: 44,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.brandAmber,
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyBtnText: {
    fontSize: 14,
    fontWeight: '900',
    color: COLORS.charcoalDark,
  },
  pickerList: {
    paddingVertical: 8,
    gap: 4,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: RADIUS.md,
  },
  pickerRowActive: {
    backgroundColor: '#F0FDF4',
  },
  pickerRowText: {
    fontSize: 14.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  pickerRowTextActive: {
    color: '#0F766E',
    fontWeight: '800',
  },
});

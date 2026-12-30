import React, { useEffect, useRef, useState } from 'react';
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

export interface SellerFilterOption {
  id: string;
  label: string;
  count?: number;
}

export interface SellerFilterSection {
  key: string;
  title: string;
  value: string;
  options: SellerFilterOption[];
}

export interface SellerDateFilterConfig {
  title?: string;
  selectedDate: string | null;
  onOpenCalendar: () => void;
  onQuickDate: (isoDate: string | null) => void;
}

interface AmazonFilterModalProps {
  visible: boolean;
  title?: string;
  sections: SellerFilterSection[];
  dateConfig?: SellerDateFilterConfig;
  onApply: (nextValues: Record<string, string>) => void;
  onResetAll: () => void;
  onClose: () => void;
}

function formatIsoDisplay(isoDate: string | null): string {
  if (!isoDate) return 'All Dates';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!m) return isoDate;
  return `${m[3]}-${m[2]}-${m[1]}`;
}

export const AmazonFilterModal: React.FC<AmazonFilterModalProps> = ({
  visible,
  title = 'Filters & Sort',
  sections,
  dateConfig,
  onApply,
  onResetAll,
  onClose,
}) => {
  const [draft, setDraft] = useState<Record<string, string>>({});
  const wasVisibleRef = useRef(false);

  useEffect(() => {
    const justOpened = visible && !wasVisibleRef.current;
    wasVisibleRef.current = visible;
    if (!justOpened) return;
    const init: Record<string, string> = {};
    for (const sec of sections) {
      init[sec.key] = sec.value;
    }
    setDraft(init);
  }, [visible, sections]);

  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={styles.sheet}>
        <View style={styles.grabber} />
        <View style={styles.header}>
          <View style={styles.titleRow}>
            <Ionicons name="options-outline" size={19} color="#0F172A" />
            <Text style={styles.title}>{title}</Text>
          </View>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn} hitSlop={8}>
            <Ionicons name="close" size={22} color="#0F172A" />
          </TouchableOpacity>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
          {dateConfig ? (
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionTitle}>{dateConfig.title || 'Order Date'}</Text>
              <View style={styles.choicesWrap}>
                <TouchableOpacity
                  onPress={() => dateConfig.onQuickDate(null)}
                  style={[
                    styles.choicePill,
                    !dateConfig.selectedDate && styles.choicePillActive,
                  ]}
                  activeOpacity={0.82}
                >
                  {!dateConfig.selectedDate ? (
                    <Ionicons name="checkmark-circle" size={15} color="#0F172A" />
                  ) : null}
                  <Text
                    style={[
                      styles.choiceText,
                      !dateConfig.selectedDate && styles.choiceTextActive,
                    ]}
                  >
                    All Dates
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => dateConfig.onQuickDate(todayIso)}
                  style={[
                    styles.choicePill,
                    dateConfig.selectedDate === todayIso && styles.choicePillActive,
                  ]}
                  activeOpacity={0.82}
                >
                  {dateConfig.selectedDate === todayIso ? (
                    <Ionicons name="checkmark-circle" size={15} color="#0F172A" />
                  ) : null}
                  <Text
                    style={[
                      styles.choiceText,
                      dateConfig.selectedDate === todayIso && styles.choiceTextActive,
                    ]}
                  >
                    Today
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => {
                    onClose();
                    dateConfig.onOpenCalendar();
                  }}
                  style={[
                    styles.choicePill,
                    Boolean(dateConfig.selectedDate && dateConfig.selectedDate !== todayIso) &&
                      styles.choicePillActive,
                  ]}
                  activeOpacity={0.82}
                >
                  <Ionicons name="calendar-outline" size={14} color="#1D4ED8" />
                  <Text style={styles.calendarText}>
                    {dateConfig.selectedDate && dateConfig.selectedDate !== todayIso
                      ? formatIsoDisplay(dateConfig.selectedDate)
                      : 'Choose Date'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : null}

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
                          <Ionicons name="checkmark-circle" size={15} color="#0F172A" />
                        ) : null}
                        <Text
                          style={[styles.choiceText, selected && styles.choiceTextActive]}
                        >
                          {opt.label}
                          {opt.count !== undefined ? ` (${opt.count})` : ''}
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
    maxHeight: '82%',
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: RADIUS.lg + 4,
    borderTopRightRadius: RADIUS.lg + 4,
    paddingHorizontal: SPACING.md,
    paddingTop: 10,
    paddingBottom: 16,
    width: '100%',
    maxWidth: 640,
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
    borderBottomColor: '#E2E8F0',
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 16.5, fontWeight: '800', color: '#0F172A' },
  closeBtn: { padding: 4 },
  body: { paddingVertical: 12, gap: 16 },
  sectionBlock: { gap: 8 },
  sectionTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  choicesWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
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
  choiceText: { fontSize: 13, fontWeight: '600', color: '#334155' },
  choiceTextActive: { color: '#0F172A', fontWeight: '800' },
  calendarText: { fontSize: 13, fontWeight: '700', color: '#1D4ED8' },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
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
  resetBtnText: { fontSize: 13.5, fontWeight: '700', color: '#334155' },
  applyBtn: {
    flex: 2,
    minHeight: 44,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.brandAmber,
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyBtnText: { fontSize: 14, fontWeight: '900', color: '#0F172A' },
});

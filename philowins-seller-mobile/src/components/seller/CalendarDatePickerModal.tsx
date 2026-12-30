import React, { useEffect, useMemo, useState } from 'react';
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
import { COLORS, RADIUS } from '../../theme/tokens';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function parseIsoParts(iso?: string | null): { year: number; month: number; day: number } | null {
  if (!iso) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]) - 1;
  const day = Number(m[3]);
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;
  return { year, month, day };
}

function toIso(year: number, monthIndex: number, day: number): string {
  const mm = String(monthIndex + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

interface CalendarDatePickerModalProps {
  visible: boolean;
  title?: string;
  selectedDate: string | null;
  allowClear?: boolean;
  onSelectDate: (isoDate: string) => void;
  onClear?: () => void;
  onClose: () => void;
}

export const CalendarDatePickerModal: React.FC<CalendarDatePickerModalProps> = ({
  visible,
  title = 'Select Date',
  selectedDate,
  allowClear = false,
  onSelectDate,
  onClear,
  onClose,
}) => {
  const todayIso = useMemo(() => {
    const now = new Date();
    return toIso(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const initialParts = useMemo(
    () => parseIsoParts(selectedDate) || parseIsoParts(todayIso)!,
    [selectedDate, todayIso]
  );

  const [viewYear, setViewYear] = useState(initialParts.year);
  const [viewMonth, setViewMonth] = useState(initialParts.month);
  const [pickerMode, setPickerMode] = useState<'days' | 'monthYear'>('days');

  const yearList = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const list: number[] = [];
    for (let y = currentYear + 1; y >= 1950; y -= 1) {
      list.push(y);
    }
    return list;
  }, []);

  useEffect(() => {
    if (visible) {
      const target = parseIsoParts(selectedDate) || parseIsoParts(todayIso)!;
      setViewYear(target.year);
      setViewMonth(target.month);
      setPickerMode('days');
    }
  }, [visible, selectedDate, todayIso]);

  const cells = useMemo(() => {
    const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const list: Array<{ day: number | null; iso: string | null }> = [];
    for (let i = 0; i < firstWeekday; i += 1) {
      list.push({ day: null, iso: null });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      list.push({ day: d, iso: toIso(viewYear, viewMonth, d) });
    }
    while (list.length % 7 !== 0) {
      list.push({ day: null, iso: null });
    }
    return list;
  }, [viewYear, viewMonth]);

  const stepMonth = (delta: number) => {
    const dt = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={styles.backdropTouch} onPress={onClose} />
        <View style={styles.card}>
          <View style={styles.topHeader}>
            <Text style={styles.title}>{title}</Text>
            <TouchableOpacity onPress={onClose} hitSlop={8}>
              <Ionicons name="close" size={20} color="#475569" />
            </TouchableOpacity>
          </View>

          {/* Month & Year Navigation */}
          <View style={styles.navBar}>
            <View style={styles.navBtnGroup}>
              <TouchableOpacity
                onPress={() => setViewYear((y) => y - 1)}
                style={styles.navBtn}
                accessibilityLabel="Previous year"
              >
                <Ionicons name="play-back" size={14} color="#334155" />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => stepMonth(-1)}
                style={styles.navBtn}
                accessibilityLabel="Previous month"
              >
                <Ionicons name="chevron-back" size={17} color="#334155" />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              onPress={() => setPickerMode((m) => (m === 'days' ? 'monthYear' : 'days'))}
              style={styles.monthToggleBtn}
              activeOpacity={0.8}
            >
              <Text style={styles.monthLabel}>
                {MONTH_NAMES[viewMonth]} {viewYear}
              </Text>
              <Ionicons
                name={pickerMode === 'monthYear' ? 'chevron-up' : 'chevron-down'}
                size={14}
                color="#1D4ED8"
              />
            </TouchableOpacity>

            <View style={styles.navBtnGroup}>
              <TouchableOpacity
                onPress={() => stepMonth(1)}
                style={styles.navBtn}
                accessibilityLabel="Next month"
              >
                <Ionicons name="chevron-forward" size={17} color="#334155" />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setViewYear((y) => y + 1)}
                style={styles.navBtn}
                accessibilityLabel="Next year"
              >
                <Ionicons name="play-forward" size={14} color="#334155" />
              </TouchableOpacity>
            </View>
          </View>

          {pickerMode === 'monthYear' ? (
            <View style={styles.ymPanel}>
              <Text style={styles.ymSubLabel}>Select Month</Text>
              <View style={styles.ymGrid}>
                {MONTH_NAMES.map((mName, idx) => {
                  const active = idx === viewMonth;
                  return (
                    <TouchableOpacity
                      key={mName}
                      onPress={() => setViewMonth(idx)}
                      style={[styles.ymChip, active && styles.ymChipActive]}
                    >
                      <Text style={[styles.ymChipTxt, active && styles.ymChipTxtActive]}>
                        {mName.slice(0, 3)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.ymSubLabel, { marginTop: 8 }]}>Select Year</Text>
              <ScrollView style={styles.yearScroll} contentContainerStyle={styles.ymGrid}>
                {yearList.map((yr) => {
                  const active = yr === viewYear;
                  return (
                    <TouchableOpacity
                      key={yr}
                      onPress={() => {
                        setViewYear(yr);
                        setPickerMode('days');
                      }}
                      style={[styles.ymChip, active && styles.ymChipActive]}
                    >
                      <Text style={[styles.ymChipTxt, active && styles.ymChipTxtActive]}>
                        {yr}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          ) : (
            <>
              {/* Weekday Headers */}
              <View style={styles.weekRow}>
                {WEEKDAYS.map((wd) => (
                  <View key={wd} style={styles.weekCell}>
                    <Text style={styles.weekTxt}>{wd}</Text>
                  </View>
                ))}
              </View>

              {/* Day Grid */}
              <View style={styles.grid}>
                {cells.map((cell, idx) => {
                  if (!cell.day || !cell.iso) {
                    return <View key={`empty_${idx}`} style={styles.daySlot} />;
                  }
                  const isSelected = selectedDate === cell.iso;
                  const isToday = todayIso === cell.iso;
                  return (
                    <TouchableOpacity
                      key={cell.iso}
                      onPress={() => {
                        onSelectDate(cell.iso!);
                        onClose();
                      }}
                      style={[
                        styles.daySlot,
                        styles.dayBtn,
                        isToday && !isSelected && styles.dayToday,
                        isSelected && styles.daySelected,
                      ]}
                      activeOpacity={0.8}
                    >
                      <Text
                        style={[
                          styles.dayTxt,
                          isToday && !isSelected && styles.dayTodayTxt,
                          isSelected && styles.daySelectedTxt,
                        ]}
                      >
                        {cell.day}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          )}

          {/* Footer Shortcuts */}
          <View style={styles.footerRow}>
            <TouchableOpacity
              onPress={() => {
                onSelectDate(todayIso);
                onClose();
              }}
              style={styles.todayBtn}
            >
              <Text style={styles.todayBtnTxt}>Today</Text>
            </TouchableOpacity>

            <View style={styles.footerRight}>
              {allowClear && onClear ? (
                <TouchableOpacity
                  onPress={() => {
                    onClear();
                    onClose();
                  }}
                  style={styles.clearBtn}
                >
                  <Text style={styles.clearBtnTxt}>All Dates</Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                <Text style={styles.closeBtnTxt}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  backdropTouch: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  card: {
    width: '100%',
    maxWidth: 356,
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS.lg,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: RADIUS.md,
    paddingHorizontal: 6,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  navBtnGroup: { flexDirection: 'row', gap: 4 },
  navBtn: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.sm,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
    backgroundColor: '#EFF6FF',
  },
  monthLabel: { fontSize: 13.5, fontWeight: '800', color: '#0F172A' },
  ymPanel: { gap: 6 },
  ymSubLabel: { fontSize: 11.5, fontWeight: '800', color: '#475569' },
  yearScroll: { maxHeight: 160 },
  ymGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  ymChip: {
    width: '23%',
    paddingVertical: 7,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
  },
  ymChipActive: { backgroundColor: COLORS.charcoalDark, borderColor: COLORS.charcoalDark },
  ymChipTxt: { fontSize: 12, fontWeight: '700', color: '#334155' },
  ymChipTxtActive: { color: COLORS.brandYellow, fontWeight: '800' },
  weekRow: {
    flexDirection: 'row',
  },
  weekCell: {
    width: '14.2857%',
    alignItems: 'center',
    paddingVertical: 4,
  },
  weekTxt: { fontSize: 12, fontWeight: '700', color: '#64748B' },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  daySlot: {
    width: '14.2857%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 1,
  },
  dayBtn: {
    borderRadius: 999,
  },
  dayToday: {
    borderWidth: 1.5,
    borderColor: '#2563EB',
    backgroundColor: '#EFF6FF',
  },
  daySelected: {
    backgroundColor: COLORS.charcoalDark,
  },
  dayTxt: { fontSize: 13.5, fontWeight: '600', color: '#1E293B' },
  dayTodayTxt: { color: '#1D4ED8', fontWeight: '800' },
  daySelectedTxt: { color: COLORS.brandYellow, fontWeight: '900' },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 10,
  },
  footerRight: { flexDirection: 'row', gap: 8 },
  todayBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.sm,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  todayBtnTxt: { fontSize: 12.5, fontWeight: '800', color: '#1D4ED8' },
  clearBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.sm,
    backgroundColor: '#F1F5F9',
  },
  clearBtnTxt: { fontSize: 12.5, fontWeight: '700', color: '#334155' },
  closeBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.charcoalDark,
  },
  closeBtnTxt: { fontSize: 12.5, fontWeight: '700', color: '#FFFFFF' },
});

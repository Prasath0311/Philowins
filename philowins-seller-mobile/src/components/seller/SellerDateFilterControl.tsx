import React, { useState } from 'react';
import {
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { RADIUS } from '../../theme/tokens';
import { CalendarDatePickerModal } from './CalendarDatePickerModal';

function isoToDisplay(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return 'dd-mm-yyyy';
  return `${match[3]}-${match[2]}-${match[1]}`;
}

function shiftIsoDate(isoDate: string, days: number): string {
  const base = new Date(`${isoDate}T00:00:00.000Z`);
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}

interface SellerDateFilterControlProps {
  selectedDate: string;
  filterProductsByDate: boolean;
  onChangeDate: (nextIsoDate: string) => void;
  onToggleFilterProducts: (val: boolean) => void;
  onResetToday: () => void;
}

export const SellerDateFilterControl: React.FC<SellerDateFilterControlProps> = ({
  selectedDate,
  filterProductsByDate,
  onChangeDate,
  onToggleFilterProducts,
  onResetToday,
}) => {
  const [calendarOpen, setCalendarOpen] = useState(false);

  return (
    <View style={styles.wrap}>
      <View style={styles.inputBarRow}>
        <TouchableOpacity
          onPress={() => onChangeDate(shiftIsoDate(selectedDate, -1))}
          style={styles.stepBtn}
          accessibilityLabel="Previous day"
        >
          <Ionicons name="chevron-back" size={16} color="#334155" />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setCalendarOpen(true)}
          style={styles.dateBox}
          activeOpacity={0.8}
        >
          <Text style={styles.dateDisplayText}>{isoToDisplay(selectedDate)}</Text>
          <Ionicons name="calendar-outline" size={18} color="#334155" />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => onChangeDate(shiftIsoDate(selectedDate, 1))}
          style={styles.stepBtn}
          accessibilityLabel="Next day"
        >
          <Ionicons name="chevron-forward" size={16} color="#334155" />
        </TouchableOpacity>

        <TouchableOpacity onPress={onResetToday} style={styles.todayChip}>
          <Text style={styles.todayText}>Today</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.toggleRow}>
        <Text style={styles.toggleLabel}>
          Filter Active Products by {isoToDisplay(selectedDate)}
        </Text>
        <Switch value={filterProductsByDate} onValueChange={onToggleFilterProducts} />
      </View>

      <CalendarDatePickerModal
        visible={calendarOpen}
        title="Select Dashboard Date"
        selectedDate={selectedDate}
        onSelectDate={onChangeDate}
        onClose={() => setCalendarOpen(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { gap: 8, minWidth: 250 },
  inputBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stepBtn: {
    width: 34,
    height: 38,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateBox: {
    flex: 1,
    minWidth: 145,
    height: 38,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dateDisplayText: { fontSize: 13.5, fontWeight: '600', color: '#1E293B' },
  todayChip: {
    paddingHorizontal: 10,
    height: 38,
    borderRadius: RADIUS.sm,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    justifyContent: 'center',
  },
  todayText: { fontSize: 12, fontWeight: '700', color: '#1D4ED8' },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
  },
  toggleLabel: { fontSize: 11.5, color: '#475569', fontWeight: '600' },
});

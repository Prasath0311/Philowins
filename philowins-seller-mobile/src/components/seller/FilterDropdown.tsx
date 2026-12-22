import { useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS } from '../../theme/tokens';
import { SelectPickerModal, type PickerOption } from './SelectPickerModal';

export interface FilterDropdownOption<T extends string = string> {
  id: T;
  label: string;
  count?: number;
}

interface FilterDropdownProps<T extends string = string> {
  label: string;
  modalTitle?: string;
  value: T;
  defaultValue?: T;
  options: Array<FilterDropdownOption<T>>;
  onChange: (nextValue: T) => void;
}

export function FilterDropdown<T extends string = string>({
  label,
  modalTitle,
  value,
  defaultValue,
  options,
  onChange,
}: FilterDropdownProps<T>) {
  const [open, setOpen] = useState(false);

  const pickerOptions = useMemo<PickerOption[]>(
    () =>
      options.map((o) => ({
        label: o.label,
        value: o.id,
        count: o.count,
      })),
    [options]
  );

  const activeOpt = options.find((o) => o.id === value) || options[0];
  const isModified = defaultValue !== undefined && value !== defaultValue;

  return (
    <>
      <TouchableOpacity
        onPress={() => setOpen(true)}
        activeOpacity={0.85}
        style={[styles.trigger, isModified && styles.triggerActive]}
      >
        <Text style={[styles.labelTxt, isModified && styles.labelTxtActive]}>{label}:</Text>
        <Text style={[styles.valTxt, isModified && styles.valTxtActive]} numberOfLines={1}>
          {activeOpt ? activeOpt.label : value}
          {activeOpt?.count !== undefined ? ` (${activeOpt.count})` : ''}
        </Text>
        <Ionicons
          name="chevron-down"
          size={14}
          color={isModified ? COLORS.brandYellow : '#475569'}
        />
      </TouchableOpacity>

      <SelectPickerModal
        visible={open}
        title={modalTitle || `Filter by ${label}`}
        options={pickerOptions}
        selectedValue={value}
        allowCustom={false}
        allowClear={false}
        onSelect={(picked) => {
          if (picked) onChange(picked as T);
        }}
        onClose={() => setOpen(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 34,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  triggerActive: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  labelTxt: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#64748B',
  },
  labelTxtActive: {
    color: '#CBD5E1',
  },
  valTxt: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
    maxWidth: 150,
  },
  valTxtActive: {
    color: COLORS.brandYellow,
  },
});

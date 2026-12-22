import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS } from '../../theme/tokens';
import { SelectPickerModal, type PickerOption } from './SelectPickerModal';

type PageToken = number | 'left-dots' | 'right-dots';

function buildPageTokens(current: number, total: number): PageToken[] {
  if (total <= 5) {
    return Array.from({ length: total }, (_, idx) => idx + 1);
  }
  if (current <= 2) {
    return [1, 2, 3, 'right-dots', total];
  }
  if (current >= total - 1) {
    return [1, 'left-dots', total - 2, total - 1, total];
  }
  return [1, 'left-dots', current, 'right-dots', total];
}

interface PaginationBarProps {
  pageIndex: number;
  pageSize: number;
  totalRecords: number;
  loadedCount: number;
  loading?: boolean;
  onChangePage: (nextPage: number) => void;
  pageSizeOptions?: number[];
  onChangePageSize?: (nextSize: number) => void;
  sticky?: boolean;
}

export const PaginationBar: React.FC<PaginationBarProps> = ({
  pageIndex,
  pageSize,
  totalRecords,
  loadedCount,
  loading = false,
  onChangePage,
  pageSizeOptions,
  onChangePageSize,
  sticky = false,
}) => {
  const [sizeModalOpen, setSizeModalOpen] = useState(false);

  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
  const safePageIndex = Math.min(Math.max(1, pageIndex), totalPages);
  const pageTokens = useMemo(
    () => buildPageTokens(safePageIndex, totalPages),
    [safePageIndex, totalPages]
  );

  const pickerOptions = useMemo<PickerOption[]>(
    () =>
      (pageSizeOptions || []).map((opt) => ({
        label: `${opt} per page`,
        value: String(opt),
      })),
    [pageSizeOptions]
  );

  const rangeStart = totalRecords === 0 ? 0 : (safePageIndex - 1) * pageSize + 1;
  const rangeEnd = totalRecords === 0 ? 0 : Math.min(totalRecords, rangeStart + loadedCount - 1);

  const prevDisabled = safePageIndex <= 1 || loading || totalRecords === 0;
  const nextDisabled = safePageIndex >= totalPages || loading || totalRecords === 0;

  return (
    <View style={[styles.paginationRow, sticky && styles.stickyFooter]}>
      <View style={styles.metaGroup}>
        <Text style={styles.pageSummary} numberOfLines={1}>
          {totalRecords > 0 ? `${rangeStart}–${rangeEnd} of ${totalRecords}` : '0 items'}
        </Text>

        {pageSizeOptions?.length && onChangePageSize ? (
          <>
            <TouchableOpacity
              disabled={loading}
              onPress={() => setSizeModalOpen(true)}
              style={styles.sizeDropdownBtn}
              activeOpacity={0.85}
              accessibilityLabel="Select rows per page"
            >
              <Text style={styles.sizeDropdownLabel}>Show:</Text>
              <Text style={styles.sizeDropdownVal}>{pageSize}</Text>
              <Ionicons name="chevron-down" size={13} color="#334155" />
            </TouchableOpacity>

            <SelectPickerModal
              visible={sizeModalOpen}
              title="Items Per Page"
              options={pickerOptions}
              selectedValue={String(pageSize)}
              allowCustom={false}
              allowClear={false}
              onSelect={(picked) => {
                const next = Number(picked);
                if (next && next !== pageSize) {
                  onChangePageSize(next);
                }
              }}
              onClose={() => setSizeModalOpen(false)}
            />
          </>
        ) : null}
      </View>

      <View style={styles.pageBtns}>
        <TouchableOpacity
          disabled={prevDisabled}
          onPress={() => onChangePage(safePageIndex - 1)}
          style={[
            styles.navBtn,
            styles.prevBtn,
            prevDisabled && styles.navBtnDisabled,
          ]}
          activeOpacity={0.85}
        >
          <Text style={[styles.prevBtnText, prevDisabled && styles.navBtnTextDisabled]}>
            ‹ Prev
          </Text>
        </TouchableOpacity>

        {pageTokens.map((tok, idx) =>
          typeof tok === 'number' ? (
            <TouchableOpacity
              key={tok}
              disabled={loading || tok === safePageIndex || totalRecords === 0}
              onPress={() => onChangePage(tok)}
              style={[styles.pageNumBtn, tok === safePageIndex && styles.pageNumBtnActive]}
            >
              <Text
                style={[styles.pageNumText, tok === safePageIndex && styles.pageNumTextActive]}
              >
                {tok}
              </Text>
            </TouchableOpacity>
          ) : (
            <Text key={`${tok}_${idx}`} style={styles.pageEllipsis}>
              ..
            </Text>
          )
        )}

        <TouchableOpacity
          disabled={nextDisabled}
          onPress={() => onChangePage(safePageIndex + 1)}
          style={[
            styles.navBtn,
            styles.nextBtn,
            nextDisabled && styles.navBtnDisabled,
          ]}
          activeOpacity={0.85}
        >
          <Text style={[styles.nextBtnText, nextDisabled && styles.navBtnTextDisabled]}>
            Next ›
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  stickyFooter: {
    flexShrink: 0,
    borderBottomLeftRadius: RADIUS.sm,
    borderBottomRightRadius: RADIUS.sm,
  },
  metaGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  pageSummary: { fontSize: 11.5, fontWeight: '700', color: '#475569' },
  sizeDropdownBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 28,
    paddingHorizontal: 9,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
  },
  sizeDropdownLabel: { fontSize: 11, fontWeight: '600', color: '#64748B' },
  sizeDropdownVal: { fontSize: 11.5, fontWeight: '800', color: '#0F172A' },

  pageBtns: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 4 },
  navBtn: {
    height: 28,
    paddingHorizontal: 10,
    borderRadius: 6,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  prevBtn: {
    backgroundColor: '#EFF6FF',
    borderColor: '#93C5FD',
  },
  nextBtn: {
    backgroundColor: '#2563EB',
    borderColor: '#2563EB',
  },
  navBtnDisabled: {
    backgroundColor: '#F1F5F9',
    borderColor: '#E2E8F0',
  },
  prevBtnText: { color: '#1D4ED8', fontSize: 11.5, fontWeight: '800' },
  nextBtnText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  navBtnTextDisabled: { color: '#94A3B8' },
  pageNumBtn: {
    minWidth: 28,
    height: 28,
    paddingHorizontal: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageNumBtnActive: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  pageNumText: { fontSize: 11.5, fontWeight: '700', color: '#1E293B' },
  pageNumTextActive: { color: COLORS.brandYellow, fontWeight: '800' },
  pageEllipsis: { paddingHorizontal: 2, fontSize: 11.5, fontWeight: '700', color: '#64748B' },
});

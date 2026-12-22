import React, { useMemo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS, RADIUS } from '../../theme/tokens';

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
  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
  const safePageIndex = Math.min(Math.max(1, pageIndex), totalPages);
  const pageTokens = useMemo(
    () => buildPageTokens(safePageIndex, totalPages),
    [safePageIndex, totalPages]
  );

  const rangeStart = totalRecords === 0 ? 0 : (safePageIndex - 1) * pageSize + 1;
  const rangeEnd = totalRecords === 0 ? 0 : Math.min(totalRecords, rangeStart + loadedCount - 1);

  return (
    <View style={[styles.paginationRow, sticky && styles.stickyFooter]}>
      <View style={styles.metaGroup}>
        <Text style={styles.pageSummary} numberOfLines={1}>
          {totalRecords > 0
            ? `${rangeStart}–${rangeEnd} / ${totalRecords} · P${safePageIndex}/${totalPages}`
            : '0 items · P1/1'}
        </Text>

        {pageSizeOptions?.length && onChangePageSize ? (
          <View style={styles.sizeRow}>
            <Text style={styles.sizeLabel}>Rows</Text>
            {pageSizeOptions.map((opt) => {
              const selected = opt === pageSize;
              return (
                <TouchableOpacity
                  key={opt}
                  disabled={loading}
                  onPress={() => {
                    if (opt !== pageSize) onChangePageSize(opt);
                  }}
                  style={[styles.sizeBtn, selected && styles.sizeBtnActive]}
                  accessibilityLabel={`Show ${opt} rows per page`}
                >
                  <Text style={[styles.sizeBtnTxt, selected && styles.sizeBtnTxtActive]}>
                    {opt}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        ) : null}
      </View>

      <View style={styles.pageBtns}>
        <TouchableOpacity
          disabled={safePageIndex <= 1 || loading || totalRecords === 0}
          onPress={() => onChangePage(safePageIndex - 1)}
          style={[
            styles.pageBtn,
            (safePageIndex <= 1 || loading || totalRecords === 0) && styles.pageBtnDisabled,
          ]}
        >
          <Text style={styles.pageBtnText}>‹ Prev</Text>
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
          disabled={safePageIndex >= totalPages || loading || totalRecords === 0}
          onPress={() => onChangePage(safePageIndex + 1)}
          style={[
            styles.pageBtn,
            (safePageIndex >= totalPages || loading || totalRecords === 0) &&
              styles.pageBtnDisabled,
          ]}
        >
          <Text style={styles.pageBtnText}>Next ›</Text>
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
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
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
  pageSummary: { fontSize: 11, fontWeight: '700', color: '#475569' },
  sizeRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  sizeLabel: { fontSize: 10.5, fontWeight: '700', color: '#64748B', marginRight: 1 },
  sizeBtn: {
    minWidth: 25,
    height: 22,
    paddingHorizontal: 5,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sizeBtnActive: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  sizeBtnTxt: { fontSize: 10.5, fontWeight: '700', color: '#334155' },
  sizeBtnTxtActive: { color: COLORS.brandYellow, fontWeight: '800' },

  pageBtns: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 3 },
  pageBtn: {
    height: 24,
    paddingHorizontal: 7,
    borderRadius: 4,
    backgroundColor: '#0F172A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  pageBtnDisabled: { opacity: 0.38 },
  pageBtnText: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '700' },
  pageNumBtn: {
    minWidth: 24,
    height: 24,
    paddingHorizontal: 5,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageNumBtnActive: {
    backgroundColor: '#2563EB',
    borderColor: '#2563EB',
  },
  pageNumText: { fontSize: 10.5, fontWeight: '700', color: '#1E293B' },
  pageNumTextActive: { color: '#FFFFFF', fontWeight: '800' },
  pageEllipsis: { paddingHorizontal: 2, fontSize: 11, fontWeight: '700', color: '#64748B' },
});

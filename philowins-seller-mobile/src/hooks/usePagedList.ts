import { useCallback, useEffect, useRef, useState } from 'react';

interface Page<T> {
  items: T[];
  totalRecords: number;
}

export function usePagedList<T>(
  key: string,
  fetchPage: (page: number) => Promise<Page<T>>,
  getItemKey?: (item: T) => string
) {
  const [items, setItems] = useState<T[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pageRef = useRef(1);
  const requestId = useRef(0);
  const loadingMoreRef = useRef(false);
  const fetchRef = useRef(fetchPage);
  const keyFnRef = useRef(getItemKey);
  fetchRef.current = fetchPage;
  keyFnRef.current = getItemKey;

  const dedupeList = useCallback((rows: T[]) => {
    const keyFn = keyFnRef.current;
    if (!keyFn) return rows;
    const seen = new Set<string>();
    const out: T[] = [];
    for (const row of rows) {
      const itemKey = keyFn(row);
      if (!seen.has(itemKey)) {
        seen.add(itemKey);
        out.push(row);
      }
    }
    return out;
  }, []);

  const load = useCallback(
    async (mode: 'initial' | 'refresh') => {
      const id = ++requestId.current;
      pageRef.current = 1;
      loadingMoreRef.current = false;
      setLoadingMore(false);
      if (mode === 'refresh') setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await fetchRef.current(1);
        if (id !== requestId.current) return;
        setItems(dedupeList(res.items || []));
        setTotal(res.totalRecords || 0);
      } catch (err) {
        if (id !== requestId.current) return;
        setError((err as Error).message);
        if (mode === 'initial') setItems([]);
      } finally {
        if (id === requestId.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [dedupeList]
  );

  useEffect(() => {
    void load('initial');
  }, [key, load]);

  const loadMore = useCallback(async () => {
    if (loading || loadingMore || loadingMoreRef.current || refreshing || items.length >= total) {
      return;
    }
    const id = requestId.current;
    const next = pageRef.current + 1;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    try {
      const res = await fetchRef.current(next);
      if (id !== requestId.current) return;
      const incoming = res.items || [];
      pageRef.current = next;
      setItems((prev) => dedupeList([...prev, ...incoming]));
      if (incoming.length === 0) {
        setTotal((prevTotal) => Math.min(prevTotal, items.length));
      } else {
        setTotal(res.totalRecords || 0);
      }
    } catch (err) {
      if (id === requestId.current) setError((err as Error).message);
    } finally {
      if (id === requestId.current) {
        loadingMoreRef.current = false;
        setLoadingMore(false);
      }
    }
  }, [loading, loadingMore, refreshing, items.length, total, dedupeList]);

  const mutate = useCallback((fn: (current: T[]) => T[], totalDelta = 0) => {
    setItems(fn);
    if (totalDelta) setTotal((t) => Math.max(0, t + totalDelta));
  }, []);

  return {
    items,
    mutate,
    total,
    loading,
    refreshing,
    loadingMore,
    error,
    hasMore: items.length < total,
    reload: () => load('initial'),
    refresh: () => load('refresh'),
    loadMore,
  };
}

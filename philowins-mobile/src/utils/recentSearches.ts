import { deleteStorageItem, getStorageItem, setStorageItem } from './storage';

const RECENT_SEARCHES_KEY = 'philowins_recent_searches_v1';
const MAX_RECENT = 8;

export async function loadRecentSearches(): Promise<string[]> {
  try {
    const raw = await getStorageItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => String(item || '').trim())
      .filter(Boolean)
      .slice(0, MAX_RECENT);
  } catch {
    return [];
  }
}

export async function saveRecentSearch(term: string): Promise<string[]> {
  const clean = term.trim();
  if (!clean) return loadRecentSearches();
  const current = await loadRecentSearches();
  const next = [
    clean,
    ...current.filter((item) => item.toLowerCase() !== clean.toLowerCase()),
  ].slice(0, MAX_RECENT);
  try {
    await setStorageItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage write failures
  }
  return next;
}

export async function removeRecentSearch(term: string): Promise<string[]> {
  const current = await loadRecentSearches();
  const next = current.filter((item) => item.toLowerCase() !== term.trim().toLowerCase());
  try {
    await setStorageItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage write failures
  }
  return next;
}

export async function clearRecentSearches(): Promise<string[]> {
  try {
    await deleteStorageItem(RECENT_SEARCHES_KEY);
  } catch {
    // Ignore storage delete failures
  }
  return [];
}

const PROGRESS_KEY = 'koma_progress_v1';
const SETTINGS_KEY = 'koma_settings_v1';
const FAVORITES_KEY = 'koma_favorites_v1';
const STATUSES_KEY = 'koma_statuses_v1';
const MANGA_SETTINGS_KEY = 'koma_manga_settings_v1';
const BOOKMARKS_KEY = 'koma_bookmarks_v1';
const STATS_KEY = 'koma_stats_v1';
const OFFLINE_KEY = 'koma_offline_v1';

export const DEFAULT_SETTINGS = {
  mode: 'cascade', // 'cascade' | 'rtl' | 'ltr' | 'double-rtl' | 'double-ltr'
  fit: 'width', // 'width' | 'screen' | 'height' | 'original'
  zoom: 100, // 50 - 150
  bg: 'oled', // 'oled' | 'ink' | 'sepia'
  gap: true, // gap between pages in cascade mode
  brightness: 100, // 35 - 100
  warmth: 0, // 0 - 60 (warm / blue-light filter overlay)
  coverOffset: true, // offset page 0 standalone in double-page mode
  chapterTransition: true, // show end-of-chapter card in paged modes
  cleanMode: false, // hide floating page badge & bottom progress hairline
  cropMargins: false, // gentle CSS margin crop
  tapZoneMode: 'standard', // 'standard' | 'l-shape' | 'disabled'
};

export const DEFAULT_STATS = {
  pagesViewed: 0,
  chaptersCompleted: 0,
  activeDays: [],
  lastActivityAt: null,
};

export const VALID_STATUSES = ['reading', 'plan', 'completed', 'paused'];

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

function getTodayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function normalizeSettings(raw) {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SETTINGS };
  const merged = { ...DEFAULT_SETTINGS, ...raw };
  // Migrate legacy spread flag into dedicated double-page modes
  if (raw.spread === true) {
    if (raw.mode === 'rtl') merged.mode = 'double-rtl';
    else if (raw.mode === 'ltr') merged.mode = 'double-ltr';
  }
  delete merged.spread;
  return merged;
}

// ---------------------------------------------------------------------------
// Global & per-manga settings
// ---------------------------------------------------------------------------
export function loadSettings() {
  const saved = readJson(SETTINGS_KEY, null);
  return normalizeSettings(saved);
}

export function saveSettings(settings) {
  writeJson(SETTINGS_KEY, normalizeSettings(settings));
}

export function loadAllMangaSettings() {
  const saved = readJson(MANGA_SETTINGS_KEY, {});
  return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
}

export function getEffectiveSettings(globalSettings, mangaSettingsMap, mangaId) {
  const base = normalizeSettings(globalSettings);
  if (!mangaId) return base;
  const override = mangaSettingsMap?.[mangaId];
  if (!override || typeof override !== 'object') return base;
  return normalizeSettings({ ...base, ...override });
}

export function saveMangaSettings(mangaId, partial) {
  if (!mangaId) return loadAllMangaSettings();
  const all = loadAllMangaSettings();
  all[mangaId] = { ...(all[mangaId] || {}), ...partial };
  writeJson(MANGA_SETTINGS_KEY, all);
  return all;
}

export function clearMangaSettings(mangaId) {
  const all = loadAllMangaSettings();
  if (mangaId && mangaId in all) {
    delete all[mangaId];
    writeJson(MANGA_SETTINGS_KEY, all);
  }
  return all;
}

// ---------------------------------------------------------------------------
// Favorites & Reading Statuses
// ---------------------------------------------------------------------------
export function loadFavorites() {
  const parsed = readJson(FAVORITES_KEY, []);
  return Array.isArray(parsed) ? parsed : [];
}

export function toggleFavoriteManga(mangaId) {
  const current = new Set(loadFavorites());
  if (current.has(mangaId)) {
    current.delete(mangaId);
  } else {
    current.add(mangaId);
  }
  const next = Array.from(current);
  writeJson(FAVORITES_KEY, next);
  return next;
}

export function removeFavoriteManga(mangaId) {
  const next = loadFavorites().filter((id) => id !== mangaId);
  writeJson(FAVORITES_KEY, next);
  return next;
}

export function loadMangaStatuses() {
  const saved = readJson(STATUSES_KEY, {});
  return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
}

export function setMangaStatus(mangaId, statusOrNull) {
  if (!mangaId) return loadMangaStatuses();
  const all = loadMangaStatuses();
  if (!statusOrNull || !VALID_STATUSES.includes(statusOrNull)) {
    delete all[mangaId];
  } else {
    all[mangaId] = statusOrNull;
  }
  writeJson(STATUSES_KEY, all);
  return all;
}

// ---------------------------------------------------------------------------
// Stats
// ---------------------------------------------------------------------------
export function loadStats() {
  const saved = readJson(STATS_KEY, null);
  if (!saved || typeof saved !== 'object') return { ...DEFAULT_STATS, activeDays: [] };
  return {
    pagesViewed: Number(saved.pagesViewed) || 0,
    chaptersCompleted: Number(saved.chaptersCompleted) || 0,
    activeDays: Array.isArray(saved.activeDays) ? saved.activeDays : [],
    lastActivityAt: saved.lastActivityAt || null,
  };
}

function addTodayToActiveDays(activeDays) {
  const today = getTodayKey();
  if (activeDays.includes(today)) return activeDays;
  return [...activeDays, today].sort().slice(-365);
}

export function recordPageView() {
  const stats = loadStats();
  const next = {
    ...stats,
    pagesViewed: stats.pagesViewed + 1,
    activeDays: addTodayToActiveDays(stats.activeDays),
    lastActivityAt: Date.now(),
  };
  writeJson(STATS_KEY, next);
  return next;
}

function recordChapterCompleted() {
  const stats = loadStats();
  const next = {
    ...stats,
    chaptersCompleted: stats.chaptersCompleted + 1,
    activeDays: addTodayToActiveDays(stats.activeDays),
    lastActivityAt: Date.now(),
  };
  writeJson(STATS_KEY, next);
  return next;
}

export function computeReadingStreak(activeDays) {
  if (!Array.isArray(activeDays) || activeDays.length === 0) return 0;
  const daySet = new Set(activeDays);
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);

  if (!daySet.has(getTodayKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
    if (!daySet.has(getTodayKey(cursor))) {
      return 0;
    }
  }

  let streak = 0;
  while (daySet.has(getTodayKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

// ---------------------------------------------------------------------------
// Progress & Batch Operations
// ---------------------------------------------------------------------------
export function loadAllProgress() {
  const saved = readJson(PROGRESS_KEY, {});
  return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
}

export function saveReadingProgress(mangaId, chapterId, pageIndex, totalPages) {
  if (!mangaId) return { progressMap: loadAllProgress(), stats: loadStats() };
  const all = loadAllProgress();
  const prev = all[mangaId] || { readChapters: [] };
  const readSet = new Set(prev.readChapters || []);
  let newlyCompleted = false;

  if (totalPages > 0 && pageIndex >= totalPages - 1 && !readSet.has(chapterId)) {
    readSet.add(chapterId);
    newlyCompleted = true;
  }

  all[mangaId] = {
    chapterId,
    pageIndex,
    totalPages,
    updatedAt: Date.now(),
    readChapters: Array.from(readSet),
  };
  writeJson(PROGRESS_KEY, all);

  const stats = newlyCompleted ? recordChapterCompleted() : loadStats();
  return { progressMap: all, stats };
}

export function removeMangaProgress(mangaId) {
  const all = loadAllProgress();
  if (mangaId && mangaId in all) {
    delete all[mangaId];
    writeJson(PROGRESS_KEY, all);
  }
  return all;
}

export function toggleChapterReadStatus(mangaId, chapterId) {
  if (!mangaId) return loadAllProgress();
  const all = loadAllProgress();
  const prev = all[mangaId] || { readChapters: [] };
  const readSet = new Set(prev.readChapters || []);
  if (readSet.has(chapterId)) {
    readSet.delete(chapterId);
  } else {
    readSet.add(chapterId);
  }
  all[mangaId] = {
    ...prev,
    readChapters: Array.from(readSet),
  };
  writeJson(PROGRESS_KEY, all);
  return all;
}

export function markChaptersReadUpTo(mangaId, chapterIdsUpTo) {
  if (!mangaId) return loadAllProgress();
  const all = loadAllProgress();
  const prev = all[mangaId] || { readChapters: [] };
  const readSet = new Set(prev.readChapters || []);
  for (const id of chapterIdsUpTo || []) {
    readSet.add(id);
  }
  all[mangaId] = {
    ...prev,
    readChapters: Array.from(readSet),
  };
  writeJson(PROGRESS_KEY, all);
  return all;
}

export function setAllChaptersRead(mangaId, allChapterIds, readBool) {
  if (!mangaId) return loadAllProgress();
  const all = loadAllProgress();
  const prev = all[mangaId] || { readChapters: [] };
  all[mangaId] = {
    ...prev,
    readChapters: readBool ? Array.from(new Set(allChapterIds || [])) : [],
  };
  writeJson(PROGRESS_KEY, all);
  return all;
}

export function getLastReadManga(progressMap, availableIds) {
  const idSet = availableIds ? new Set(availableIds) : null;
  const entries = Object.entries(progressMap || {}).filter(
    ([id, data]) => data && data.chapterId && (!idSet || idSet.has(id))
  );
  if (entries.length === 0) return null;
  entries.sort((a, b) => (b[1].updatedAt || 0) - (a[1].updatedAt || 0));
  return { mangaId: entries[0][0], ...entries[0][1] };
}

// ---------------------------------------------------------------------------
// Bookmarks
// ---------------------------------------------------------------------------
export function loadBookmarks() {
  const saved = readJson(BOOKMARKS_KEY, []);
  return Array.isArray(saved) ? saved : [];
}

export function addBookmark({ mangaId, mangaTitle = '', chapterId, chapterTitle = '', pageIndex = 0, note = '' }) {
  if (!mangaId) return loadBookmarks();
  const list = loadBookmarks();
  const exists = list.find(
    (b) => b.mangaId === mangaId && b.chapterId === chapterId && b.pageIndex === pageIndex
  );
  if (exists) return list;

  const entry = {
    id: `bm-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    mangaId,
    mangaTitle,
    chapterId,
    chapterTitle,
    pageIndex,
    note,
    createdAt: Date.now(),
  };
  const next = [entry, ...list];
  writeJson(BOOKMARKS_KEY, next);
  return next;
}

export function removeBookmark(bookmarkId) {
  const list = loadBookmarks();
  const next = list.filter((b) => b.id !== bookmarkId);
  writeJson(BOOKMARKS_KEY, next);
  return next;
}

export function togglePageBookmark({ mangaId, mangaTitle = '', chapterId, chapterTitle = '', pageIndex = 0 }) {
  if (!mangaId) return { bookmarks: loadBookmarks(), added: false };
  const list = loadBookmarks();
  const existing = list.find(
    (b) => b.mangaId === mangaId && b.chapterId === chapterId && b.pageIndex === pageIndex
  );
  if (existing) {
    return { bookmarks: removeBookmark(existing.id), added: false };
  }
  return {
    bookmarks: addBookmark({ mangaId, mangaTitle, chapterId, chapterTitle, pageIndex }),
    added: true,
  };
}

export function cleanupDeletedSeriesData(mangaId) {
  const progressMap = removeMangaProgress(mangaId);
  const favorites = removeFavoriteManga(mangaId);
  const statuses = setMangaStatus(mangaId, null);
  const mangaSettingsMap = clearMangaSettings(mangaId);
  const bookmarks = loadBookmarks().filter((b) => b.mangaId !== mangaId);
  writeJson(BOOKMARKS_KEY, bookmarks);
  return { progressMap, favorites, statuses, mangaSettingsMap, bookmarks };
}

// ---------------------------------------------------------------------------
// Offline chapter index
// ---------------------------------------------------------------------------
export function loadOfflineIndex() {
  const saved = readJson(OFFLINE_KEY, {});
  return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
}

export function saveOfflineChapterRecord(mangaId, chapterId, record) {
  const all = loadOfflineIndex();
  if (!all[mangaId]) all[mangaId] = {};
  all[mangaId][chapterId] = {
    cachedAt: Date.now(),
    urls: Array.isArray(record.urls) ? record.urls : [],
    title: record.title || chapterId,
  };
  writeJson(OFFLINE_KEY, all);
  return all;
}

export function removeOfflineChapterRecord(mangaId, chapterId) {
  const all = loadOfflineIndex();
  if (all[mangaId]?.[chapterId]) {
    delete all[mangaId][chapterId];
    if (Object.keys(all[mangaId]).length === 0) {
      delete all[mangaId];
    }
    writeJson(OFFLINE_KEY, all);
  }
  return all;
}

export function clearOfflineIndex() {
  writeJson(OFFLINE_KEY, {});
  return {};
}

// ---------------------------------------------------------------------------
// Backup Export / Import (JSON + UTF-8 safe Base64 code)
// ---------------------------------------------------------------------------
export function exportBackupPayload() {
  return {
    app: 'koma-reader',
    version: 2,
    exportedAt: new Date().toISOString(),
    data: {
      progress: loadAllProgress(),
      settings: loadSettings(),
      mangaSettings: loadAllMangaSettings(),
      favorites: loadFavorites(),
      statuses: loadMangaStatuses(),
      bookmarks: loadBookmarks(),
      stats: loadStats(),
    },
  };
}

export function encodeBackupCode(payload) {
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function decodeBackupCode(code) {
  const trimmed = String(code || '').trim().replace(/\s+/g, '');
  if (!trimmed) {
    throw new Error('Pega un código de respaldo válido.');
  }
  const binary = atob(trimmed);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const json = new TextDecoder().decode(bytes);
  return JSON.parse(json);
}

function validateBackupPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('El respaldo no tiene un formato JSON válido.');
  }
  const data = payload.data && typeof payload.data === 'object' ? payload.data : payload;
  if (
    typeof data.progress !== 'object' &&
    typeof data.favorites !== 'object' &&
    typeof data.settings !== 'object' &&
    typeof data.bookmarks !== 'object' &&
    typeof data.statuses !== 'object'
  ) {
    throw new Error('No se encontraron datos de Koma en el respaldo.');
  }
  return data;
}

export function importBackupPayload(payload, mode = 'merge') {
  const incoming = validateBackupPayload(payload);

  const curProgress = loadAllProgress();
  const curSettings = loadSettings();
  const curMangaSettings = loadAllMangaSettings();
  const curFavorites = loadFavorites();
  const curStatuses = loadMangaStatuses();
  const curBookmarks = loadBookmarks();
  const curStats = loadStats();

  const inProgress = incoming.progress && typeof incoming.progress === 'object' ? incoming.progress : {};
  const inSettings = incoming.settings && typeof incoming.settings === 'object' ? incoming.settings : {};
  const inMangaSettings =
    incoming.mangaSettings && typeof incoming.mangaSettings === 'object' ? incoming.mangaSettings : {};
  const inFavorites = Array.isArray(incoming.favorites) ? incoming.favorites : [];
  const inStatuses = incoming.statuses && typeof incoming.statuses === 'object' ? incoming.statuses : {};
  const inBookmarks = Array.isArray(incoming.bookmarks) ? incoming.bookmarks : [];
  const inStats = incoming.stats && typeof incoming.stats === 'object' ? incoming.stats : {};

  let nextProgress;
  let nextSettings;
  let nextMangaSettings;
  let nextFavorites;
  let nextStatuses;
  let nextBookmarks;
  let nextStats;

  if (mode === 'replace') {
    nextProgress = inProgress;
    nextSettings = normalizeSettings(inSettings);
    nextMangaSettings = inMangaSettings;
    nextFavorites = Array.from(new Set(inFavorites));
    nextStatuses = Object.fromEntries(
      Object.entries(inStatuses).filter(([, v]) => VALID_STATUSES.includes(v))
    );
    nextBookmarks = inBookmarks;
    nextStats = {
      pagesViewed: Number(inStats.pagesViewed) || 0,
      chaptersCompleted: Number(inStats.chaptersCompleted) || 0,
      activeDays: Array.isArray(inStats.activeDays) ? Array.from(new Set(inStats.activeDays)).sort() : [],
      lastActivityAt: inStats.lastActivityAt || null,
    };
  } else {
    nextProgress = { ...curProgress };
    for (const [mangaId, data] of Object.entries(inProgress)) {
      if (!data || typeof data !== 'object') continue;
      const existing = nextProgress[mangaId];
      if (!existing) {
        nextProgress[mangaId] = {
          ...data,
          readChapters: Array.isArray(data.readChapters) ? Array.from(new Set(data.readChapters)) : [],
        };
      } else {
        const readSet = new Set([
          ...(Array.isArray(existing.readChapters) ? existing.readChapters : []),
          ...(Array.isArray(data.readChapters) ? data.readChapters : []),
        ]);
        const useIncoming = (data.updatedAt || 0) > (existing.updatedAt || 0);
        nextProgress[mangaId] = {
          ...(useIncoming ? data : existing),
          readChapters: Array.from(readSet),
        };
      }
    }

    nextSettings = normalizeSettings({ ...curSettings, ...inSettings });
    nextMangaSettings = { ...curMangaSettings };
    for (const [mangaId, ov] of Object.entries(inMangaSettings)) {
      if (ov && typeof ov === 'object') {
        nextMangaSettings[mangaId] = { ...(nextMangaSettings[mangaId] || {}), ...ov };
      }
    }

    nextFavorites = Array.from(new Set([...curFavorites, ...inFavorites]));

    nextStatuses = { ...curStatuses };
    for (const [mangaId, status] of Object.entries(inStatuses)) {
      if (VALID_STATUSES.includes(status)) {
        nextStatuses[mangaId] = status;
      }
    }

    const bmMap = new Map();
    for (const bm of [...curBookmarks, ...inBookmarks]) {
      if (!bm || !bm.mangaId || !bm.chapterId) continue;
      const key = `${bm.mangaId}::${bm.chapterId}::${bm.pageIndex ?? 0}`;
      if (!bmMap.has(key)) bmMap.set(key, bm);
    }
    nextBookmarks = Array.from(bmMap.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

    const mergedDays = Array.from(
      new Set([
        ...(Array.isArray(curStats.activeDays) ? curStats.activeDays : []),
        ...(Array.isArray(inStats.activeDays) ? inStats.activeDays : []),
      ])
    )
      .sort()
      .slice(-365);

    nextStats = {
      pagesViewed: Math.max(curStats.pagesViewed, Number(inStats.pagesViewed) || 0),
      chaptersCompleted: Math.max(curStats.chaptersCompleted, Number(inStats.chaptersCompleted) || 0),
      activeDays: mergedDays,
      lastActivityAt: Math.max(curStats.lastActivityAt || 0, Number(inStats.lastActivityAt) || 0) || null,
    };
  }

  writeJson(PROGRESS_KEY, nextProgress);
  writeJson(SETTINGS_KEY, nextSettings);
  writeJson(MANGA_SETTINGS_KEY, nextMangaSettings);
  writeJson(FAVORITES_KEY, nextFavorites);
  writeJson(STATUSES_KEY, nextStatuses);
  writeJson(BOOKMARKS_KEY, nextBookmarks);
  writeJson(STATS_KEY, nextStats);

  return {
    progressMap: nextProgress,
    settings: nextSettings,
    mangaSettingsMap: nextMangaSettings,
    favorites: nextFavorites,
    statuses: nextStatuses,
    bookmarks: nextBookmarks,
    stats: nextStats,
  };
}

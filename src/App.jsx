import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import LibraryView from './components/LibraryView';
import MangaDetailView from './components/MangaDetailView';
import ReaderView from './components/ReaderView';
import {
  cleanupDeletedSeriesData,
  clearMangaSettings,
  getEffectiveSettings,
  loadAllMangaSettings,
  loadAllProgress,
  loadBookmarks,
  loadFavorites,
  loadMangaStatuses,
  loadOfflineIndex,
  loadSettings,
  loadStats,
  markChaptersReadUpTo,
  recordPageView,
  removeBookmark,
  saveMangaSettings,
  saveSettings,
  setAllChaptersRead,
  setMangaStatus,
  toggleChapterReadStatus,
  toggleFavoriteManga,
  togglePageBookmark,
} from './utils/storage';
import {
  appendChaptersToLocalSeries,
  deleteLocalSeries,
  getLocalStorageUsage,
  importFilesToLocalLibrary,
  loadLocalSeriesList,
  updateLocalSeriesMeta,
} from './utils/localLibrary';
import { createSampleManga } from './utils/sampleVolume';

const SAMPLE_DISMISSED_KEY = 'koma_sample_dismissed_v1';

function buildHash(view, mangaId, chapterId) {
  if (view === 'detail' && mangaId) {
    return `#/manga/${encodeURIComponent(mangaId)}`;
  }
  if (view === 'reader' && mangaId) {
    if (chapterId) {
      return `#/manga/${encodeURIComponent(mangaId)}/${encodeURIComponent(chapterId)}`;
    }
    return `#/manga/${encodeURIComponent(mangaId)}`;
  }
  return '#/';
}

function parseHash(hashStr) {
  const cleaned = String(hashStr || '').replace(/^#\/?/, '');
  if (!cleaned) return { view: 'library' };
  const parts = cleaned.split('/').filter(Boolean);
  if (parts[0] === 'manga' && parts[1]) {
    let mangaId = parts[1];
    try {
      mangaId = decodeURIComponent(parts[1]);
    } catch {
      // Keep raw
    }
    if (parts[2]) {
      let chapterId = parts[2];
      try {
        chapterId = decodeURIComponent(parts[2]);
      } catch {
        // Keep raw
      }
      return { view: 'reader', mangaId, chapterId };
    }
    return { view: 'detail', mangaId };
  }
  return { view: 'library' };
}

export default function App() {
  const [hostedMangas, setHostedMangas] = useState([]);
  const [localMangas, setLocalMangas] = useState([]);
  const [loadingLibrary, setLoadingLibrary] = useState(true);
  const [sampleDismissed, setSampleDismissed] = useState(() => {
    try {
      return localStorage.getItem(SAMPLE_DISMISSED_KEY) === '1';
    } catch {
      return false;
    }
  });

  const [progressMap, setProgressMap] = useState(() => loadAllProgress());
  const [favorites, setFavorites] = useState(() => loadFavorites());
  const [statuses, setStatuses] = useState(() => loadMangaStatuses());
  const [settings, setSettings] = useState(() => loadSettings());
  const [mangaSettingsMap, setMangaSettingsMap] = useState(() => loadAllMangaSettings());
  const [bookmarks, setBookmarks] = useState(() => loadBookmarks());
  const [stats, setStats] = useState(() => loadStats());
  const [offlineIndex, setOfflineIndex] = useState(() => loadOfflineIndex());
  const [storageUsage, setStorageUsage] = useState(null);

  // Navigation state: 'library' | 'detail' | 'reader'
  const [view, setView] = useState('library');
  const [activeMangaId, setActiveMangaId] = useState(null);
  const [activeChapterIndex, setActiveChapterIndex] = useState(0);
  const [initialPage, setInitialPage] = useState(0);

  // Import state
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState(null);

  const localBlobCoversRef = useRef([]);
  const pendingPageRef = useRef(null);
  const progressMapRef = useRef(progressMap);
  const sampleManga = useMemo(() => createSampleManga(), []);

  useEffect(() => {
    progressMapRef.current = progressMap;
  }, [progressMap]);

  const refreshStorageUsage = useCallback(async () => {
    const estimate = await getLocalStorageUsage();
    setStorageUsage(estimate);
  }, []);

  const reloadLocalSeries = useCallback(async () => {
    const nextList = await loadLocalSeriesList();
    localBlobCoversRef.current.forEach((url) => URL.revokeObjectURL(url));
    localBlobCoversRef.current = nextList
      .filter((m) => m.coverIsBlob && m.cover)
      .map((m) => m.cover);
    setLocalMangas(nextList);
    refreshStorageUsage();
    return nextList;
  }, [refreshStorageUsage]);

  useEffect(() => {
    let active = true;

    async function init() {
      try {
        const [catalogResult, localResult] = await Promise.allSettled([
          fetch('./mangas/catalog.json', { cache: 'no-cache' }).then((r) =>
            r.ok ? r.json() : { mangas: [] }
          ),
          loadLocalSeriesList(),
        ]);

        if (!active) return;

        if (catalogResult.status === 'fulfilled') {
          const entries = Array.isArray(catalogResult.value?.mangas)
            ? catalogResult.value.mangas
            : [];
          setHostedMangas(entries);
        }

        if (localResult.status === 'fulfilled') {
          const list = localResult.value;
          localBlobCoversRef.current = list
            .filter((m) => m.coverIsBlob && m.cover)
            .map((m) => m.cover);
          setLocalMangas(list);
        }

        refreshStorageUsage();
      } finally {
        if (active) setLoadingLibrary(false);
      }
    }

    init();

    return () => {
      active = false;
      localBlobCoversRef.current.forEach((url) => URL.revokeObjectURL(url));
      localBlobCoversRef.current = [];
    };
  }, [refreshStorageUsage]);

  const allMangas = useMemo(() => {
    const list = [...localMangas, ...hostedMangas];
    if (!sampleDismissed) {
      list.push(sampleManga);
    }
    return list;
  }, [localMangas, hostedMangas, sampleDismissed, sampleManga]);

  const activeManga = useMemo(
    () => allMangas.find((m) => m.id === activeMangaId) || null,
    [allMangas, activeMangaId]
  );

  // Sync React state with URL hash
  const syncFromHash = useCallback((catalog) => {
    const route = parseHash(window.location.hash);

    if (route.view === 'library') {
      setView('library');
      return;
    }

    const found = catalog.find((m) => m.id === route.mangaId);
    if (!found) {
      window.history.replaceState(null, '', '#/');
      setActiveMangaId(null);
      setView('library');
      return;
    }

    if (route.view === 'detail') {
      setActiveMangaId(found.id);
      setView('detail');
      return;
    }

    if (route.view === 'reader') {
      const chIdx = found.chapters.findIndex((c) => c.id === route.chapterId);
      if (chIdx < 0) {
        setActiveMangaId(found.id);
        setView('detail');
        window.history.replaceState(null, '', buildHash('detail', found.id));
        return;
      }

      let targetPage = 0;
      if (
        pendingPageRef.current &&
        pendingPageRef.current.mangaId === found.id &&
        pendingPageRef.current.chapterId === route.chapterId
      ) {
        targetPage = pendingPageRef.current.page;
        pendingPageRef.current = null;
      } else {
        const saved = progressMapRef.current?.[found.id];
        if (saved?.chapterId === route.chapterId) {
          targetPage = saved.pageIndex || 0;
        }
      }

      setActiveMangaId(found.id);
      setActiveChapterIndex(chIdx);
      setInitialPage(targetPage);
      setView('reader');
    }
  }, []);

  useEffect(() => {
    if (loadingLibrary) return;
    syncFromHash(allMangas);

    const onHashChange = () => syncFromHash(allMangas);
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [loadingLibrary, allMangas, syncFromHash]);

  const refreshProgress = useCallback(() => {
    setProgressMap(loadAllProgress());
    setStats(loadStats());
  }, []);

  const handleToggleFavorite = useCallback((mangaId) => {
    setFavorites(toggleFavoriteManga(mangaId));
  }, []);

  const handleSetStatus = useCallback((mangaId, statusOrNull) => {
    setStatuses(setMangaStatus(mangaId, statusOrNull));
  }, []);

  const handleToggleChapterRead = useCallback((mangaId, chapterId) => {
    setProgressMap(toggleChapterReadStatus(mangaId, chapterId));
  }, []);

  const handleMarkChaptersUpTo = useCallback((mangaId, chapterIdsUpTo) => {
    setProgressMap(markChaptersReadUpTo(mangaId, chapterIdsUpTo));
  }, []);

  const handleSetAllChaptersRead = useCallback((mangaId, allChapterIds, readBool) => {
    setProgressMap(setAllChaptersRead(mangaId, allChapterIds, readBool));
  }, []);

  const handleUpdateSettings = useCallback((partial) => {
    setSettings((prev) => {
      const next = { ...prev, ...partial };
      saveSettings(next);
      return next;
    });
  }, []);

  const handleUpdateMangaSettings = useCallback((mangaId, partial) => {
    setMangaSettingsMap(saveMangaSettings(mangaId, partial));
  }, []);

  const handleClearMangaSettings = useCallback((mangaId) => {
    setMangaSettingsMap(clearMangaSettings(mangaId));
  }, []);

  const handleToggleBookmark = useCallback((payload) => {
    const result = togglePageBookmark(payload);
    setBookmarks(result.bookmarks);
    return result.added;
  }, []);

  const handleRemoveBookmark = useCallback((bookmarkId) => {
    setBookmarks(removeBookmark(bookmarkId));
  }, []);

  const handleRecordPageView = useCallback(() => {
    setStats(recordPageView());
  }, []);

  const handleImportBackup = useCallback((result) => {
    if (!result) return;
    setProgressMap(result.progressMap);
    setSettings(result.settings);
    setMangaSettingsMap(result.mangaSettingsMap);
    setFavorites(result.favorites);
    setStatuses(result.statuses);
    setBookmarks(result.bookmarks);
    setStats(result.stats);
  }, []);

  const handleOfflineChange = useCallback((nextIndex) => {
    setOfflineIndex(nextIndex ?? loadOfflineIndex());
  }, []);

  const handleSelectManga = (manga) => {
    setActiveMangaId(manga.id);
    setView('detail');
    window.scrollTo({ top: 0, behavior: 'auto' });
    const nextHash = buildHash('detail', manga.id);
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
  };

  const handleReadChapter = (manga, chapterIdx, startPage = 0) => {
    const ch = manga.chapters[chapterIdx];
    if (!ch) return;
    pendingPageRef.current = { mangaId: manga.id, chapterId: ch.id, page: startPage };
    setActiveMangaId(manga.id);
    setActiveChapterIndex(chapterIdx);
    setInitialPage(startPage);
    setView('reader');
    window.scrollTo({ top: 0, behavior: 'auto' });
    const nextHash = buildHash('reader', manga.id, ch.id);
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
  };

  const handleChangeChapter = (newIdx, startPage = 0) => {
    const ch = activeManga?.chapters?.[newIdx];
    if (!activeManga || !ch) return;
    setActiveChapterIndex(newIdx);
    setInitialPage(startPage);
    window.history.replaceState(null, '', buildHash('reader', activeManga.id, ch.id));
  };

  const handleImportFiles = async (files) => {
    setImporting(true);
    setImportError(null);
    try {
      const newSeriesId = await importFilesToLocalLibrary(files);
      const updated = await reloadLocalSeries();
      const created = updated.find((m) => m.id === newSeriesId);
      if (created) {
        setActiveMangaId(created.id);
        if (created.chapters.length === 1) {
          const ch = created.chapters[0];
          pendingPageRef.current = { mangaId: created.id, chapterId: ch.id, page: 0 };
          setActiveChapterIndex(0);
          setInitialPage(0);
          setView('reader');
          window.location.hash = buildHash('reader', created.id, ch.id);
        } else {
          setView('detail');
          window.location.hash = buildHash('detail', created.id);
        }
      }
    } catch (err) {
      setImportError(err.message || 'No se pudieron importar los archivos.');
    } finally {
      setImporting(false);
    }
  };

  const handleAppendChapters = async (seriesId, files) => {
    setImporting(true);
    setImportError(null);
    try {
      await appendChaptersToLocalSeries(seriesId, files);
      await reloadLocalSeries();
    } catch (err) {
      setImportError(err.message || 'No se pudieron añadir los capítulos.');
    } finally {
      setImporting(false);
    }
  };

  const handleUpdateSeriesMeta = async (seriesId, updates) => {
    await updateLocalSeriesMeta(seriesId, updates);
    await reloadLocalSeries();
  };

  const handleDeleteSeries = async (seriesId) => {
    if (seriesId === sampleManga.id) {
      try {
        localStorage.setItem(SAMPLE_DISMISSED_KEY, '1');
      } catch {
        // Ignore
      }
      setSampleDismissed(true);
      setView('library');
      setActiveMangaId(null);
      window.history.replaceState(null, '', '#/');
      return;
    }

    await deleteLocalSeries(seriesId);
    const cleaned = cleanupDeletedSeriesData(seriesId);
    setProgressMap(cleaned.progressMap);
    setFavorites(cleaned.favorites);
    setStatuses(cleaned.statuses);
    setMangaSettingsMap(cleaned.mangaSettingsMap);
    setBookmarks(cleaned.bookmarks);
    await reloadLocalSeries();
    setView('library');
    setActiveMangaId(null);
    window.history.replaceState(null, '', '#/');
  };

  const handleRestoreSample = () => {
    try {
      localStorage.removeItem(SAMPLE_DISMISSED_KEY);
    } catch {
      // Ignore
    }
    setSampleDismissed(false);
  };

  const handleBackToLibrary = () => {
    setImportError(null);
    setView('library');
    window.scrollTo({ top: 0, behavior: 'auto' });
    if (window.location.hash !== '#/' && window.location.hash !== '') {
      window.location.hash = '#/';
    }
  };

  const handleExitReader = () => {
    if (activeManga) {
      setView('detail');
      const detailHash = buildHash('detail', activeManga.id);
      if (window.location.hash !== detailHash) {
        window.history.replaceState(null, '', detailHash);
      }
    } else {
      setView('library');
      window.history.replaceState(null, '', '#/');
    }
    refreshProgress();
  };

  const effectiveSettings = useMemo(
    () => getEffectiveSettings(settings, mangaSettingsMap, activeManga?.id),
    [settings, mangaSettingsMap, activeManga?.id]
  );

  const hasMangaOverride = Boolean(
    activeManga?.id &&
      mangaSettingsMap?.[activeManga.id] &&
      Object.keys(mangaSettingsMap[activeManga.id]).length > 0
  );

  if (loadingLibrary) {
    return (
      <div className="min-h-screen bg-ink-950 flex flex-col items-center justify-center gap-3 text-paper-400">
        <Loader2 className="w-7 h-7 text-vermilion-500 animate-spin" />
        <p className="text-sm font-medium">Cargando biblioteca local…</p>
      </div>
    );
  }

  if (view === 'reader' && activeManga) {
    return (
      <ReaderView
        manga={activeManga}
        chapterIndex={activeChapterIndex}
        initialPage={initialPage}
        settings={effectiveSettings}
        hasMangaOverride={hasMangaOverride}
        onUpdateSettings={handleUpdateSettings}
        onUpdateMangaSettings={(partial) => handleUpdateMangaSettings(activeManga.id, partial)}
        onClearMangaSettings={() => handleClearMangaSettings(activeManga.id)}
        bookmarks={bookmarks}
        onToggleBookmark={handleToggleBookmark}
        onRecordPageView={handleRecordPageView}
        onChangeChapter={handleChangeChapter}
        onExit={handleExitReader}
        onProgressSaved={refreshProgress}
      />
    );
  }

  if (view === 'detail' && activeManga) {
    return (
      <MangaDetailView
        manga={activeManga}
        progress={progressMap[activeManga.id]}
        status={statuses[activeManga.id] || ''}
        isFavorite={favorites.includes(activeManga.id)}
        bookmarks={bookmarks}
        offlineChapters={offlineIndex[activeManga.id] || {}}
        importing={importing}
        importError={importError}
        onClearImportError={() => setImportError(null)}
        onSetStatus={(nextStatus) => handleSetStatus(activeManga.id, nextStatus)}
        onToggleFavorite={handleToggleFavorite}
        onToggleChapterRead={handleToggleChapterRead}
        onMarkChaptersUpTo={handleMarkChaptersUpTo}
        onSetAllChaptersRead={handleSetAllChaptersRead}
        onRemoveBookmark={handleRemoveBookmark}
        onOfflineChange={handleOfflineChange}
        onAppendChapters={(files) => handleAppendChapters(activeManga.id, files)}
        onUpdateMeta={(updates) => handleUpdateSeriesMeta(activeManga.id, updates)}
        onDeleteSeries={() => handleDeleteSeries(activeManga.id)}
        onBack={handleBackToLibrary}
        onReadChapter={(chapterIdx, startPage) =>
          handleReadChapter(activeManga, chapterIdx, startPage)
        }
      />
    );
  }

  return (
    <LibraryView
      mangas={allMangas}
      localCount={localMangas.length}
      sampleDismissed={sampleDismissed}
      onRestoreSample={handleRestoreSample}
      progressMap={progressMap}
      favorites={favorites}
      statuses={statuses}
      stats={stats}
      offlineIndex={offlineIndex}
      storageUsage={storageUsage}
      onToggleFavorite={handleToggleFavorite}
      onSelectManga={handleSelectManga}
      onContinueReading={handleReadChapter}
      onImportFiles={handleImportFiles}
      onImportBackup={handleImportBackup}
      onOfflineChange={handleOfflineChange}
      importing={importing}
      importError={importError}
      onClearImportError={() => setImportError(null)}
    />
  );
}

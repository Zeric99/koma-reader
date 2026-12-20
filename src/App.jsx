import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import LibraryView from './components/LibraryView';
import MangaDetailView from './components/MangaDetailView';
import ReaderView from './components/ReaderView';
import {
  loadAllProgress,
  loadFavorites,
  loadSettings,
  removeFavoriteManga,
  removeMangaProgress,
  saveSettings,
  toggleChapterReadStatus,
  toggleFavoriteManga,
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
  const [settings, setSettings] = useState(() => loadSettings());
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
  const sampleManga = useMemo(() => createSampleManga(), []);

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

  const refreshProgress = useCallback(() => {
    setProgressMap(loadAllProgress());
  }, []);

  const handleToggleFavorite = useCallback((mangaId) => {
    setFavorites(toggleFavoriteManga(mangaId));
  }, []);

  const handleToggleChapterRead = useCallback((mangaId, chapterId) => {
    setProgressMap(toggleChapterReadStatus(mangaId, chapterId));
  }, []);

  const handleUpdateSettings = useCallback((partial) => {
    setSettings((prev) => {
      const next = { ...prev, ...partial };
      saveSettings(next);
      return next;
    });
  }, []);

  const handleSelectManga = (manga) => {
    setActiveMangaId(manga.id);
    setView('detail');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleReadChapter = (manga, chapterIdx, startPage = 0) => {
    setActiveMangaId(manga.id);
    setActiveChapterIndex(chapterIdx);
    setInitialPage(startPage);
    setView('reader');
    window.scrollTo({ top: 0, behavior: 'auto' });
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
          setActiveChapterIndex(0);
          setInitialPage(0);
          setView('reader');
        } else {
          setView('detail');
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
      return;
    }

    await deleteLocalSeries(seriesId);
    setProgressMap(removeMangaProgress(seriesId));
    setFavorites(removeFavoriteManga(seriesId));
    await reloadLocalSeries();
    setView('library');
    setActiveMangaId(null);
  };

  const handleRestoreSample = () => {
    try {
      localStorage.removeItem(SAMPLE_DISMISSED_KEY);
    } catch {
      // Ignore
    }
    setSampleDismissed(false);
  };

  const handleExitReader = () => {
    setView('detail');
    refreshProgress();
  };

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
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        onChangeChapter={(newIdx, startPage = 0) => {
          setActiveChapterIndex(newIdx);
          setInitialPage(startPage);
        }}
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
        isFavorite={favorites.includes(activeManga.id)}
        importing={importing}
        importError={importError}
        onClearImportError={() => setImportError(null)}
        onToggleFavorite={handleToggleFavorite}
        onToggleChapterRead={handleToggleChapterRead}
        onAppendChapters={(files) => handleAppendChapters(activeManga.id, files)}
        onUpdateMeta={(updates) => handleUpdateSeriesMeta(activeManga.id, updates)}
        onDeleteSeries={() => handleDeleteSeries(activeManga.id)}
        onBack={() => {
          setImportError(null);
          setView('library');
        }}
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
      storageUsage={storageUsage}
      onToggleFavorite={handleToggleFavorite}
      onSelectManga={handleSelectManga}
      onContinueReading={handleReadChapter}
      onImportFiles={handleImportFiles}
      importing={importing}
      importError={importError}
      onClearImportError={() => setImportError(null)}
    />
  );
}

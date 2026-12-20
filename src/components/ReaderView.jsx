import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  SlidersHorizontal,
  Maximize2,
  Minimize2,
  X,
  Loader2,
  AlertCircle,
  ScrollText,
  BookOpen,
  Columns2,
  Sun,
  Flame,
  Bookmark,
  Search,
  RotateCcw,
} from 'lucide-react';
import { loadArchiveUrlPages } from '../utils/archiveLoader';
import { loadLocalChapterPages } from '../utils/localLibrary';
import { saveReadingProgress } from '../utils/storage';
import ReaderImage from './ReaderImage';

const BG_CLASSES = {
  oled: 'bg-black',
  ink: 'bg-[#121214]',
  sepia: 'bg-[#1d1a16]',
};

const READING_MODES = [
  {
    id: 'cascade',
    label: 'Cascada / Webtoon',
    desc: 'Scroll vertical continuo',
    icon: ScrollText,
  },
  {
    id: 'rtl',
    label: 'Manga (Derecha → Izquierda)',
    desc: 'Paginado japonés tradicional',
    icon: BookOpen,
  },
  {
    id: 'ltr',
    label: 'Cómic (Izquierda → Derecha)',
    desc: 'Paginado occidental',
    icon: BookOpen,
  },
  {
    id: 'double-rtl',
    label: 'Doble página Manga (Der → Izq)',
    desc: 'Pliegos inteligentes para escritorio',
    icon: Columns2,
  },
  {
    id: 'double-ltr',
    label: 'Doble página Cómic (Izq → Der)',
    desc: 'Pliegos occidentales inteligentes',
    icon: Columns2,
  },
];

export default function ReaderView({
  manga,
  chapterIndex,
  initialPage = 0,
  settings,
  hasMangaOverride = false,
  onUpdateSettings,
  onUpdateMangaSettings,
  onClearMangaSettings,
  bookmarks = [],
  onToggleBookmark,
  onRecordPageView,
  onChangeChapter,
  onExit,
  onProgressSaved,
}) {
  const chapter = manga.chapters[chapterIndex];
  const isCascade = settings.mode === 'cascade';
  const isDouble = settings.mode === 'double-rtl' || settings.mode === 'double-ltr';
  const isRtl = settings.mode === 'rtl' || settings.mode === 'double-rtl';

  const [pages, setPages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [currentPage, setCurrentPage] = useState(0);
  const [showHud, setShowHud] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [showChapterPicker, setShowChapterPicker] = useState(false);
  const [chapterPickerQuery, setChapterPickerQuery] = useState('');
  const [settingsScope, setSettingsScope] = useState(hasMangaOverride ? 'manga' : 'global');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showEndCard, setShowEndCard] = useState(false);
  const [spreadMap, setSpreadMap] = useState({});
  const [toast, setToast] = useState(null);

  const [isScrubbing, setIsScrubbing] = useState(false);
  const [scrubPage, setScrubPage] = useState(0);

  const [tapZoom, setTapZoom] = useState({
    scale: 1,
    originX: 50,
    originY: 50,
    panX: 0,
    panY: 0,
  });

  const pageRefs = useRef([]);
  const createdBlobUrlsRef = useRef([]);
  const lastScrollYRef = useRef(0);
  const touchStartRef = useRef(null);
  const lastTapRef = useRef({ time: 0, x: 0, y: 0 });
  const singleTapTimerRef = useRef(null);
  const panStartRef = useRef(null);
  const didPanRef = useRef(false);
  const viewedPagesRef = useRef(new Set());
  const preloadedChapterRef = useRef(null);
  const toastTimerRef = useRef(null);
  const activeChapterBtnRef = useRef(null);
  const resolvedInitialPageRef = useRef(0);

  const hasPrevChapter = chapterIndex > 0;
  const hasNextChapter = chapterIndex < manga.chapters.length - 1;

  const showToast = useCallback((msg) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 1800);
  }, []);

  useEffect(() => {
    return () => {
      if (singleTapTimerRef.current) clearTimeout(singleTapTimerRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const applySetting = useCallback(
    (partial) => {
      if (settingsScope === 'manga') {
        onUpdateMangaSettings?.(partial);
      } else {
        onUpdateSettings?.(partial);
      }
    },
    [settingsScope, onUpdateMangaSettings, onUpdateSettings]
  );

  useEffect(() => {
    setShowEndCard(false);
    setSpreadMap({});
    setTapZoom({ scale: 1, originX: 50, originY: 50, panX: 0, panY: 0 });
  }, [chapterIndex]);

  useEffect(() => {
    setTapZoom({ scale: 1, originX: 50, originY: 50, panX: 0, panY: 0 });
  }, [currentPage]);

  // Load chapter pages (IndexedDB local payload, remote archive, or direct/sample URLs)
  useEffect(() => {
    let cancelled = false;

    const cleanupBlobs = () => {
      createdBlobUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      createdBlobUrlsRef.current = [];
    };

    async function loadChapter() {
      cleanupBlobs();
      setLoading(true);
      setError(null);
      setPages([]);

      try {
        let list = [];
        if (chapter.type === 'idb-archive' || chapter.type === 'idb-images') {
          const extracted = await loadLocalChapterPages(manga.id, chapter.id);
          if (cancelled) {
            extracted.forEach((url) => URL.revokeObjectURL(url));
            return;
          }
          createdBlobUrlsRef.current = extracted;
          list = extracted;
        } else if (chapter.type === 'archive' && chapter.archiveUrl) {
          const extracted = await loadArchiveUrlPages(chapter.archiveUrl);
          if (cancelled) {
            extracted.forEach((url) => URL.revokeObjectURL(url));
            return;
          }
          createdBlobUrlsRef.current = extracted;
          list = extracted;
        } else {
          list = chapter.pages || [];
        }

        const resolvedPage =
          initialPage === 'last'
            ? Math.max(0, list.length - 1)
            : Math.max(0, Math.min(Number(initialPage) || 0, Math.max(0, list.length - 1)));

        resolvedInitialPageRef.current = resolvedPage;
        setPages(list);
        setCurrentPage(resolvedPage);
        setScrubPage(resolvedPage);
      } catch (err) {
        if (!cancelled) {
          setError(err.message || 'No se pudieron cargar las páginas del capítulo.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadChapter();

    return () => {
      cancelled = true;
      cleanupBlobs();
    };
  }, [manga.id, chapter, initialPage]);

  const handleImageDimensions = useCallback((pageIdx, width, height) => {
    if (!width || !height) return;
    const isSpread = width > height * 1.15;
    setSpreadMap((prev) => {
      if (prev[pageIdx] === isSpread) return prev;
      return { ...prev, [pageIdx]: isSpread };
    });
  }, []);

  // Pre-scanner for nearby pages in double-page mode
  useEffect(() => {
    if (!isDouble || loading || pages.length === 0) return;
    const start = Math.max(0, currentPage - 2);
    const end = Math.min(pages.length - 1, currentPage + 6);
    for (let idx = start; idx <= end; idx += 1) {
      if (idx in spreadMap) continue;
      const img = new Image();
      img.onload = () => {
        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
          handleImageDimensions(idx, img.naturalWidth, img.naturalHeight);
        }
      };
      img.src = pages[idx];
    }
  }, [isDouble, loading, pages, currentPage, spreadMap, handleImageDimensions]);

  const pageGroups = useMemo(() => {
    if (!isDouble || pages.length === 0) {
      return pages.map((_, idx) => [idx]);
    }
    const groups = [];
    let i = 0;
    if (settings.coverOffset !== false && pages.length > 0) {
      groups.push([0]);
      i = 1;
    }
    while (i < pages.length) {
      if (spreadMap[i]) {
        groups.push([i]);
        i += 1;
      } else if (i + 1 < pages.length && !spreadMap[i + 1]) {
        groups.push([i, i + 1]);
        i += 2;
      } else {
        groups.push([i]);
        i += 1;
      }
    }
    return groups;
  }, [isDouble, pages, spreadMap, settings.coverOffset]);

  const activeGroupIndex = useMemo(() => {
    if (pageGroups.length === 0) return 0;
    const idx = pageGroups.findIndex((g) => g.includes(currentPage));
    return idx >= 0 ? idx : 0;
  }, [pageGroups, currentPage]);

  const activeGroup = pageGroups[activeGroupIndex] || [];

  // Save reading progress
  useEffect(() => {
    if (!loading && pages.length > 0) {
      const effectivePage =
        isDouble && activeGroup.length === 2
          ? activeGroup[activeGroup.length - 1]
          : currentPage;
      saveReadingProgress(manga.id, chapter.id, effectivePage, pages.length);
      onProgressSaved?.();
    }
  }, [manga.id, chapter.id, currentPage, activeGroup, pages.length, loading, isDouble, onProgressSaved]);

  // Deduplicated page view stats
  useEffect(() => {
    if (!loading && pages.length > 0) {
      const key = `${manga.id}::${chapter.id}::${currentPage}`;
      if (!viewedPagesRef.current.has(key)) {
        viewedPagesRef.current.add(key);
        onRecordPageView?.();
      }
    }
  }, [manga.id, chapter.id, currentPage, loading, pages.length, onRecordPageView]);

  // Auto-hide HUD on downward scroll in cascade mode
  useEffect(() => {
    if (!isCascade) return;

    const handleScroll = () => {
      const y = window.scrollY;
      if (y > 60 && y - lastScrollYRef.current > 24) {
        setShowHud(false);
      }
      lastScrollYRef.current = y;
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isCascade]);

  // Prefetch next 4 pages in paged / double mode
  useEffect(() => {
    if (isCascade || pages.length === 0) return;
    for (let offset = 1; offset <= 4; offset += 1) {
      const nextIdx = currentPage + offset;
      if (nextIdx < pages.length) {
        const img = new Image();
        img.src = pages[nextIdx];
      }
    }
  }, [currentPage, pages, isCascade]);

  // Preload first 4 images of next chapter when approaching the end
  useEffect(() => {
    if (loading || pages.length === 0 || !hasNextChapter) return;
    if (currentPage < Math.max(0, pages.length - 3)) return;
    const nextChapter = manga.chapters[chapterIndex + 1];
    if (!nextChapter || nextChapter.type !== 'images' || !Array.isArray(nextChapter.pages)) return;
    if (preloadedChapterRef.current === nextChapter.id) return;
    preloadedChapterRef.current = nextChapter.id;

    nextChapter.pages.slice(0, 4).forEach((url) => {
      const img = new Image();
      img.src = url;
    });
  }, [loading, pages.length, hasNextChapter, currentPage, manga.chapters, chapterIndex]);

  // Scroll to initialPage in cascade mode
  useEffect(() => {
    if (!isCascade || loading || pages.length === 0) return;
    const targetIdx = resolvedInitialPageRef.current;
    if (targetIdx > 0) {
      const target = pageRefs.current[targetIdx];
      if (target) {
        setTimeout(() => {
          target.scrollIntoView({
            behavior: 'auto',
            block: initialPage === 'last' ? 'end' : 'start',
          });
        }, 60);
      }
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [loading, pages.length, isCascade, chapterIndex, initialPage]);

  // Track visible page in cascade mode
  useEffect(() => {
    if (!isCascade || loading || pages.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        let bestEntry = null;
        for (const entry of entries) {
          if (entry.isIntersecting) {
            if (!bestEntry || entry.intersectionRatio > bestEntry.intersectionRatio) {
              bestEntry = entry;
            }
          }
        }
        if (bestEntry) {
          const idx = Number(bestEntry.target.dataset.pageIndex);
          if (!Number.isNaN(idx)) {
            setCurrentPage(idx);
          }
        }
      },
      {
        rootMargin: '-25% 0px -25% 0px',
        threshold: [0.1, 0.4, 0.7],
      }
    );

    pageRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [isCascade, loading, pages]);

  useEffect(() => {
    if (showChapterPicker && activeChapterBtnRef.current) {
      setTimeout(() => {
        activeChapterBtnRef.current?.scrollIntoView({ block: 'center', behavior: 'auto' });
      }, 40);
    }
  }, [showChapterPicker]);

  const goToPage = useCallback(
    (targetIdx) => {
      const clamped = Math.max(0, Math.min(pages.length - 1, targetIdx));
      setShowEndCard(false);
      setCurrentPage(clamped);
      if (isCascade) {
        const el = pageRefs.current[clamped];
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      } else {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    },
    [pages.length, isCascade]
  );

  const goNextPage = useCallback(() => {
    if (showEndCard) {
      if (hasNextChapter) {
        onChangeChapter(chapterIndex + 1, 0);
      } else {
        onExit();
      }
      return;
    }

    if (isDouble) {
      if (activeGroupIndex < pageGroups.length - 1) {
        goToPage(pageGroups[activeGroupIndex + 1][0]);
        return;
      }
    } else if (currentPage < pages.length - 1) {
      goToPage(currentPage + 1);
      return;
    }

    if (settings.chapterTransition !== false) {
      setShowEndCard(true);
    } else if (hasNextChapter) {
      onChangeChapter(chapterIndex + 1, 0);
    } else {
      onExit();
    }
  }, [
    showEndCard,
    isDouble,
    activeGroupIndex,
    pageGroups,
    currentPage,
    pages.length,
    settings.chapterTransition,
    hasNextChapter,
    onChangeChapter,
    chapterIndex,
    goToPage,
    onExit,
  ]);

  const goPrevPage = useCallback(() => {
    if (showEndCard) {
      setShowEndCard(false);
      return;
    }
    if (isDouble) {
      if (activeGroupIndex > 0) {
        goToPage(pageGroups[activeGroupIndex - 1][0]);
        return;
      }
    } else if (currentPage > 0) {
      goToPage(currentPage - 1);
      return;
    }

    if (hasPrevChapter) {
      onChangeChapter(chapterIndex - 1, 'last');
    }
  }, [
    showEndCard,
    isDouble,
    activeGroupIndex,
    pageGroups,
    currentPage,
    hasPrevChapter,
    onChangeChapter,
    chapterIndex,
    goToPage,
  ]);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const isCurrentBookmarked = useMemo(
    () =>
      (bookmarks || []).some(
        (b) => b.mangaId === manga.id && b.chapterId === chapter.id && b.pageIndex === currentPage
      ),
    [bookmarks, manga.id, chapter.id, currentPage]
  );

  const handleToggleBookmark = useCallback(() => {
    const added = onToggleBookmark?.({
      mangaId: manga.id,
      mangaTitle: manga.title,
      chapterId: chapter.id,
      chapterTitle: chapter.title,
      pageIndex: currentPage,
    });
    showToast(added ? `Marcador guardado (Pág. ${currentPage + 1})` : 'Marcador eliminado');
  }, [onToggleBookmark, manga.id, manga.title, chapter.id, chapter.title, currentPage, showToast]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
        return;
      }

      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        toggleFullscreen();
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        setShowHud((v) => !v);
        return;
      }
      if (e.key === 'b' || e.key === 'B') {
        e.preventDefault();
        handleToggleBookmark();
        return;
      }
      if (e.key === '[' || (e.shiftKey && e.key === 'ArrowLeft')) {
        if (hasPrevChapter) {
          e.preventDefault();
          onChangeChapter(chapterIndex - 1, 0);
        }
        return;
      }
      if (e.key === ']' || (e.shiftKey && e.key === 'ArrowRight')) {
        if (hasNextChapter) {
          e.preventDefault();
          onChangeChapter(chapterIndex + 1, 0);
        }
        return;
      }
      if (e.key === 'Escape') {
        if (showChapterPicker) {
          setShowChapterPicker(false);
        } else if (showSettings) {
          setShowSettings(false);
        } else if (tapZoom.scale > 1) {
          setTapZoom({ scale: 1, originX: 50, originY: 50, panX: 0, panY: 0 });
        } else if (!document.fullscreenElement) {
          onExit();
        }
        return;
      }
      if (e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        window.scrollBy({ top: -Math.round(window.innerHeight * 0.45), behavior: 'smooth' });
        return;
      }
      if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        window.scrollBy({ top: Math.round(window.innerHeight * 0.45), behavior: 'smooth' });
        return;
      }

      if (!isCascade) {
        if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
          e.preventDefault();
          isRtl ? goPrevPage() : goNextPage();
        } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
          e.preventDefault();
          isRtl ? goNextPage() : goPrevPage();
        } else if (e.key === ' ') {
          e.preventDefault();
          goNextPage();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isCascade,
    isRtl,
    goNextPage,
    goPrevPage,
    toggleFullscreen,
    handleToggleBookmark,
    showChapterPicker,
    showSettings,
    tapZoom.scale,
    hasPrevChapter,
    hasNextChapter,
    chapterIndex,
    onChangeChapter,
    onExit,
  ]);

  const toggleDoubleTapZoom = useCallback((clientX, clientY, rect) => {
    setTapZoom((prev) => {
      if (prev.scale > 1) {
        return { scale: 1, originX: 50, originY: 50, panX: 0, panY: 0 };
      }
      const originX = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
      const originY = Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100));
      return { scale: 1.8, originX, originY, panX: 0, panY: 0 };
    });
  }, []);

  const handleTouchStart = (e) => {
    if (e.touches.length !== 1) {
      touchStartRef.current = null;
      panStartRef.current = null;
      return;
    }
    const t = e.touches[0];
    didPanRef.current = false;
    if (tapZoom.scale > 1) {
      panStartRef.current = {
        x: t.clientX,
        y: t.clientY,
        panX: tapZoom.panX,
        panY: tapZoom.panY,
      };
      return;
    }
    touchStartRef.current = { x: t.clientX, y: t.clientY, time: Date.now() };
  };

  const handleTouchMove = (e) => {
    if (tapZoom.scale <= 1 || !panStartRef.current || e.touches.length !== 1) return;
    const t = e.touches[0];
    const dx = t.clientX - panStartRef.current.x;
    const dy = t.clientY - panStartRef.current.y;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) didPanRef.current = true;
    const maxPanX = window.innerWidth * 0.45;
    const maxPanY = window.innerHeight * 0.45;
    setTapZoom((prev) => ({
      ...prev,
      panX: Math.max(-maxPanX, Math.min(maxPanX, panStartRef.current.panX + dx)),
      panY: Math.max(-maxPanY, Math.min(maxPanY, panStartRef.current.panY + dy)),
    }));
  };

  const handleTouchEnd = (e) => {
    panStartRef.current = null;
    if (tapZoom.scale > 1) return;
    if (!touchStartRef.current || e.changedTouches.length !== 1) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStartRef.current.x;
    const dy = t.clientY - touchStartRef.current.y;
    const dt = Date.now() - touchStartRef.current.time;
    touchStartRef.current = null;

    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4 && dt < 500) {
      if (dx > 0) {
        isRtl ? goNextPage() : goPrevPage();
      } else {
        isRtl ? goPrevPage() : goNextPage();
      }
    }
  };

  const handleMouseDown = (e) => {
    if (tapZoom.scale <= 1) return;
    didPanRef.current = false;
    panStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: tapZoom.panX,
      panY: tapZoom.panY,
    };
  };

  const handleMouseMove = (e) => {
    if (tapZoom.scale <= 1 || !panStartRef.current) return;
    const dx = e.clientX - panStartRef.current.x;
    const dy = e.clientY - panStartRef.current.y;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) didPanRef.current = true;
    const maxPanX = window.innerWidth * 0.45;
    const maxPanY = window.innerHeight * 0.45;
    setTapZoom((prev) => ({
      ...prev,
      panX: Math.max(-maxPanX, Math.min(maxPanX, panStartRef.current.panX + dx)),
      panY: Math.max(-maxPanY, Math.min(maxPanY, panStartRef.current.panY + dy)),
    }));
  };

  const handleMouseUp = () => {
    panStartRef.current = null;
  };

  const executePagedSingleTap = useCallback(
    (relX, relY) => {
      const mode = settings.tapZoneMode || 'standard';
      if (mode === 'disabled') {
        setShowHud((v) => !v);
        return;
      }
      if (mode === 'l-shape') {
        if (relY > 0.5) goNextPage();
        else if (relX < 0.32) goPrevPage();
        else if (relX > 0.68) goNextPage();
        else setShowHud((v) => !v);
        return;
      }
      if (relX < 0.28) {
        isRtl ? goNextPage() : goPrevPage();
      } else if (relX > 0.72) {
        isRtl ? goPrevPage() : goNextPage();
      } else {
        setShowHud((v) => !v);
      }
    },
    [settings.tapZoneMode, goNextPage, goPrevPage, isRtl]
  );

  const handlePagedClick = (e) => {
    if (didPanRef.current) {
      didPanRef.current = false;
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const now = Date.now();
    const prev = lastTapRef.current;
    const dist = Math.hypot(e.clientX - prev.x, e.clientY - prev.y);

    if (now - prev.time < 260 && dist < 36) {
      if (singleTapTimerRef.current) {
        clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      lastTapRef.current = { time: 0, x: 0, y: 0 };
      toggleDoubleTapZoom(e.clientX, e.clientY, rect);
      return;
    }

    lastTapRef.current = { time: now, x: e.clientX, y: e.clientY };
    if (tapZoom.scale > 1) return;

    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;
    if (singleTapTimerRef.current) clearTimeout(singleTapTimerRef.current);
    singleTapTimerRef.current = setTimeout(() => {
      executePagedSingleTap(relX, relY);
      singleTapTimerRef.current = null;
    }, 210);
  };

  const handleCascadeClick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const now = Date.now();
    const prev = lastTapRef.current;
    const dist = Math.hypot(e.clientX - prev.x, e.clientY - prev.y);

    if (now - prev.time < 260 && dist < 36) {
      if (singleTapTimerRef.current) {
        clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      lastTapRef.current = { time: 0, x: 0, y: 0 };
      toggleDoubleTapZoom(e.clientX, e.clientY, rect);
      return;
    }

    lastTapRef.current = { time: now, x: e.clientX, y: e.clientY };
    if (singleTapTimerRef.current) clearTimeout(singleTapTimerRef.current);
    singleTapTimerRef.current = setTimeout(() => {
      setShowHud((v) => !v);
      singleTapTimerRef.current = null;
    }, 210);
  };

  const getImageStyle = (isSpreadMember = false) => {
    const brightnessFilter =
      settings.brightness && settings.brightness < 100
        ? `brightness(${settings.brightness}%)`
        : undefined;

    if (isCascade) {
      const maxWidthPx = Math.round((860 * settings.zoom) / 100);
      return {
        width: '100%',
        maxWidth: `${maxWidthPx}px`,
        filter: brightnessFilter,
      };
    }

    if (isDouble) {
      return {
        maxHeight: '100dvh',
        maxWidth: isSpreadMember ? '50vw' : '100vw',
        width: 'auto',
        height: 'auto',
        objectFit: 'contain',
        filter: brightnessFilter,
      };
    }

    if (settings.fit === 'screen') {
      return {
        maxHeight: '100dvh',
        maxWidth: '100vw',
        width: 'auto',
        height: 'auto',
        objectFit: 'contain',
        filter: brightnessFilter,
      };
    }

    if (settings.fit === 'height') {
      return {
        height: '100dvh',
        width: 'auto',
        maxWidth: 'none',
        filter: brightnessFilter,
      };
    }

    if (settings.fit === 'original') {
      return {
        width: 'auto',
        maxWidth: 'none',
        filter: brightnessFilter,
      };
    }

    const maxWidthPx = Math.round((960 * settings.zoom) / 100);
    return {
      width: '100%',
      maxWidth: `${maxWidthPx}px`,
      height: 'auto',
      filter: brightnessFilter,
    };
  };

  const displayPageLabel = () => {
    if (pages.length === 0) return '0 / 0';
    if (isScrubbing) return `${scrubPage + 1} / ${pages.length}`;
    if (isDouble && activeGroup.length === 2) {
      return `${activeGroup[0] + 1}–${activeGroup[1] + 1} / ${pages.length}`;
    }
    return `${currentPage + 1} / ${pages.length}`;
  };

  const progressPercent =
    pages.length > 0
      ? Math.min(
          100,
          Math.round(
            (((isDouble && activeGroup.length === 2
              ? activeGroup[activeGroup.length - 1]
              : currentPage) +
              1) /
              pages.length) *
              100
          )
        )
      : 0;

  const bgClass = BG_CLASSES[settings.bg] || BG_CLASSES.oled;
  const warmthOpacity = settings.warmth ? Math.min(0.6, settings.warmth / 100) : 0;

  const filteredPickerChapters = useMemo(() => {
    const q = chapterPickerQuery.trim().toLowerCase();
    return manga.chapters
      .map((ch, idx) => ({ ch, idx }))
      .filter(({ ch }) => !q || ch.title.toLowerCase().includes(q) || ch.id.toLowerCase().includes(q));
  }, [manga.chapters, chapterPickerQuery]);

  const scrubPercent = pages.length > 1 ? (scrubPage / (pages.length - 1)) * 100 : 0;

  const handleScrubStart = () => {
    setIsScrubbing(true);
    setScrubPage(currentPage);
  };

  const handleScrubChange = (e) => {
    const val = Number(e.target.value);
    setScrubPage(val);
    if (!isCascade) {
      setShowEndCard(false);
      setCurrentPage(val);
    }
  };

  const handleScrubEnd = () => {
    if (isScrubbing) {
      setIsScrubbing(false);
      goToPage(scrubPage);
    }
  };

  const zoomTransformStyle =
    tapZoom.scale > 1
      ? {
          transform: `translate3d(${tapZoom.panX}px, ${tapZoom.panY}px, 0) scale(${tapZoom.scale})`,
          transformOrigin: `${tapZoom.originX}% ${tapZoom.originY}%`,
          transition: panStartRef.current ? 'none' : 'transform 0.18s ease-out',
        }
      : {
          transform: 'none',
          transition: 'transform 0.18s ease-out',
        };

  return (
    <div className={`min-h-[100dvh] ${bgClass} text-paper-100 select-none relative overflow-x-hidden`}>
      {/* Warm / blue-light filter overlay */}
      {warmthOpacity > 0 && (
        <div
          className="fixed inset-0 pointer-events-none z-20"
          style={{
            backgroundColor: `rgba(255, 175, 75, ${warmthOpacity})`,
            mixBlendMode: 'multiply',
          }}
        />
      )}

      {/* Brief toast feedback */}
      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-ink-900/95 border border-white/[0.12] text-xs font-semibold text-paper-100 shadow-2xl pointer-events-none">
          {toast}
        </div>
      )}

      {/* Top Floating Bar */}
      <header
        className={`fixed top-0 inset-x-0 z-40 transition-transform duration-200 ${
          showHud ? 'translate-y-0' : '-translate-y-full'
        }`}
      >
        <div className="bg-ink-950/95 backdrop-blur-md border-b border-white/[0.08] safe-pt">
          <div className="px-2 sm:px-5 h-14 flex items-center justify-between gap-1.5 sm:gap-2">
            <div className="flex items-center gap-1 sm:gap-2 min-w-0 flex-1">
              <button
                onClick={onExit}
                className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-lg hover:bg-white/[0.08] text-paper-100 transition shrink-0"
                title="Volver (Esc)"
                aria-label="Volver"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>

              <button
                onClick={() => manga.chapters.length > 1 && setShowChapterPicker(true)}
                className={`min-w-0 text-left px-2 py-1 rounded-lg transition ${
                  manga.chapters.length > 1
                    ? 'hover:bg-white/[0.08] cursor-pointer'
                    : 'cursor-default'
                }`}
                title={manga.chapters.length > 1 ? 'Cambiar capítulo' : undefined}
              >
                <p className="text-xs sm:text-sm font-semibold text-paper-100 truncate">
                  {manga.title}
                </p>
                <p className="text-[11px] text-paper-400 truncate flex items-center gap-1">
                  <span className="truncate">{chapter.title}</span>
                  {manga.chapters.length > 1 && (
                    <ChevronDown className="w-3 h-3 text-vermilion-400 shrink-0" />
                  )}
                </p>
              </button>
            </div>

            <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
              <button
                onClick={handleToggleBookmark}
                className={`min-w-[42px] min-h-[42px] flex items-center justify-center rounded-lg hover:bg-white/[0.08] transition ${
                  isCurrentBookmarked ? 'text-vermilion-400' : 'text-paper-100'
                }`}
                title={
                  isCurrentBookmarked
                    ? 'Quitar marcador de esta página (B)'
                    : 'Guardar marcador en esta página (B)'
                }
                aria-label={isCurrentBookmarked ? 'Quitar marcador' : 'Guardar marcador'}
              >
                <Bookmark
                  className={`w-4 h-4 ${isCurrentBookmarked ? 'fill-current' : ''}`}
                />
              </button>

              <button
                onClick={() => setShowSettings(true)}
                className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-lg hover:bg-white/[0.08] text-paper-100 transition relative"
                title="Ajustes"
                aria-label="Ajustes de lectura"
              >
                <SlidersHorizontal className="w-4 h-4" />
                {hasMangaOverride && (
                  <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-vermilion-500" />
                )}
              </button>

              <button
                onClick={toggleFullscreen}
                className="hidden sm:flex min-w-[42px] min-h-[42px] items-center justify-center rounded-lg hover:bg-white/[0.08] text-paper-100 transition"
                title="Pantalla completa (F)"
                aria-label="Pantalla completa"
              >
                {isFullscreen ? (
                  <Minimize2 className="w-4 h-4" />
                ) : (
                  <Maximize2 className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      {loading ? (
        <div className="min-h-[100dvh] flex flex-col items-center justify-center gap-3 p-6">
          <Loader2 className="w-8 h-8 text-vermilion-500 animate-spin" />
          <p className="text-sm text-paper-400">Cargando páginas…</p>
        </div>
      ) : error ? (
        <div className="min-h-[100dvh] flex flex-col items-center justify-center gap-4 p-6 text-center">
          <AlertCircle className="w-10 h-10 text-vermilion-500" />
          <h3 className="text-base font-semibold text-paper-100">
            Error al cargar el capítulo
          </h3>
          <p className="text-sm text-paper-400 max-w-md">{error}</p>
          <button
            onClick={onExit}
            className="px-4 py-2.5 rounded-lg bg-vermilion-500 hover:bg-vermilion-600 text-sm font-semibold text-paper-100 transition"
          >
            Volver
          </button>
        </div>
      ) : isCascade ? (
        <div
          className={`flex flex-col items-center pb-28 ${
            settings.gap ? 'gap-1.5 sm:gap-3' : 'gap-0'
          }`}
          onClick={handleCascadeClick}
          style={zoomTransformStyle}
        >
          {pages.map((src, idx) => (
            <div
              key={`${chapter.id}-${idx}`}
              ref={(el) => {
                pageRefs.current[idx] = el;
              }}
              data-page-index={idx}
              className="w-full flex justify-center"
            >
              <ReaderImage
                src={src}
                alt={`Página ${idx + 1}`}
                pageIndex={idx}
                loading={idx < 3 ? 'eager' : 'lazy'}
                style={getImageStyle(false)}
                className="block"
                onDimensions={handleImageDimensions}
                cropMargins={settings.cropMargins}
              />
            </div>
          ))}

          <div
            className="w-full max-w-lg mx-auto px-4 mt-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="rounded-xl bg-ink-900 border border-white/[0.08] p-5 text-center space-y-4">
              <p className="font-mono text-xs text-paper-400">
                Fin de {chapter.title}
              </p>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5">
                {hasPrevChapter && (
                  <button
                    onClick={() => onChangeChapter(chapterIndex - 1, 0)}
                    className="px-4 py-2.5 rounded-lg bg-ink-800 hover:bg-ink-700 border border-white/[0.08] text-sm font-medium text-paper-100 transition"
                  >
                    Capítulo anterior
                  </button>
                )}
                {hasNextChapter ? (
                  <button
                    onClick={() => onChangeChapter(chapterIndex + 1, 0)}
                    className="px-5 py-2.5 rounded-lg bg-vermilion-500 hover:bg-vermilion-600 text-sm font-semibold text-paper-100 transition"
                  >
                    Siguiente capítulo
                  </button>
                ) : (
                  <button
                    onClick={onExit}
                    className="px-5 py-2.5 rounded-lg bg-ink-800 hover:bg-ink-700 border border-white/[0.08] text-sm font-semibold text-paper-100 transition"
                  >
                    Volver a la ficha
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : showEndCard ? (
        <div
          className="min-h-[100dvh] w-full flex items-center justify-center p-6"
          onClick={() => setShowHud((v) => !v)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-ink-900 border border-white/[0.09] p-6 text-center space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="font-mono text-xs uppercase tracking-wider text-vermilion-400">
              Fin del capítulo
            </p>
            <h3 className="text-xl font-bold text-paper-100">{chapter.title}</h3>
            <div className="flex flex-col gap-2.5">
              {hasNextChapter && (
                <button
                  onClick={() => onChangeChapter(chapterIndex + 1, 0)}
                  className="w-full px-5 py-3 rounded-lg bg-vermilion-500 hover:bg-vermilion-600 text-sm font-semibold text-paper-100 transition active:scale-[0.98]"
                >
                  Siguiente capítulo →
                </button>
              )}
              <button
                onClick={() => setShowEndCard(false)}
                className="w-full px-4 py-2.5 rounded-lg bg-ink-800 hover:bg-ink-700 border border-white/[0.08] text-sm font-medium text-paper-100 transition"
              >
                Volver a la última página
              </button>
              <button
                onClick={onExit}
                className="w-full px-4 py-2.5 rounded-lg bg-ink-850 hover:bg-ink-700 text-sm font-medium text-paper-400 hover:text-paper-100 transition"
              >
                Volver a la ficha
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div
          className={`min-h-[100dvh] w-full flex items-center justify-center overflow-auto ${
            tapZoom.scale > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
          }`}
          onClick={handlePagedClick}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
        >
          <div
            className={`flex items-center justify-center ${
              isDouble && activeGroup.length === 2
                ? isRtl
                  ? 'flex-row-reverse'
                  : 'flex-row'
                : ''
            }`}
            style={zoomTransformStyle}
          >
            {activeGroup.map((pageIdx) => (
              <ReaderImage
                key={`${chapter.id}-${pageIdx}`}
                src={pages[pageIdx]}
                alt={`Página ${pageIdx + 1}`}
                pageIndex={pageIdx}
                loading="eager"
                style={getImageStyle(activeGroup.length === 2)}
                className="block"
                onDimensions={handleImageDimensions}
                cropMargins={settings.cropMargins}
              />
            ))}
          </div>
        </div>
      )}

      {/* Minimal indicator & progress hairline when HUD is hidden (unless cleanMode) */}
      {!showHud && !loading && pages.length > 0 && !settings.cleanMode && (
        <>
          <div
            className="fixed bottom-3 right-3 z-30 px-2.5 py-1 rounded-md bg-ink-950/80 border border-white/10 font-mono tabular-nums text-[11px] text-paper-300 pointer-events-none"
            style={{ marginBottom: 'env(safe-area-inset-bottom, 0px)' }}
          >
            {displayPageLabel()}
          </div>
          <div className="fixed bottom-0 inset-x-0 z-30 h-[2px] bg-white/10 pointer-events-none">
            <div
              className="h-full bg-vermilion-500 transition-all duration-200"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </>
      )}

      {/* Bottom Floating Bar with Thumbnail Preview */}
      <footer
        className={`fixed bottom-0 inset-x-0 z-40 transition-transform duration-200 ${
          showHud ? 'translate-y-0' : 'translate-y-full'
        }`}
      >
        <div className="bg-ink-950/95 backdrop-blur-md border-t border-white/[0.08] px-3 sm:px-6 pt-2.5 pb-3 safe-pb">
          <div className="max-w-3xl mx-auto flex items-center gap-2.5 sm:gap-4">
            <button
              onClick={() => hasPrevChapter && onChangeChapter(chapterIndex - 1, 0)}
              disabled={!hasPrevChapter}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg bg-ink-900 hover:bg-ink-800 border border-white/[0.08] disabled:opacity-30 text-paper-100 transition shrink-0"
              title="Capítulo anterior ([)"
              aria-label="Capítulo anterior"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <div className="flex-1 flex items-center gap-3">
              <span className="font-mono text-xs text-paper-300 tabular-nums min-w-[56px] text-right shrink-0">
                {displayPageLabel()}
              </span>

              <div className="relative flex-1 flex items-center">
                {isScrubbing && pages[scrubPage] && (
                  <div
                    className="absolute bottom-full mb-4 -translate-x-1/2 pointer-events-none flex flex-col items-center gap-1.5 z-50"
                    style={{
                      left: `${Math.max(10, Math.min(90, scrubPercent))}%`,
                    }}
                  >
                    <div className="p-1 rounded-lg bg-ink-900 border border-white/20 shadow-2xl">
                      <img
                        src={pages[scrubPage]}
                        alt={`Vista previa ${scrubPage + 1}`}
                        className="w-20 h-28 object-cover rounded bg-ink-850"
                      />
                    </div>
                    <span className="px-2 py-0.5 rounded bg-ink-900 border border-white/[0.12] font-mono text-[11px] text-paper-100 tabular-nums shadow">
                      Pág. {scrubPage + 1} / {pages.length}
                    </span>
                  </div>
                )}

                <input
                  type="range"
                  min={0}
                  max={Math.max(0, pages.length - 1)}
                  value={isScrubbing ? scrubPage : currentPage}
                  onPointerDown={handleScrubStart}
                  onTouchStart={handleScrubStart}
                  onChange={handleScrubChange}
                  onPointerUp={handleScrubEnd}
                  onTouchEnd={handleScrubEnd}
                  onPointerCancel={handleScrubEnd}
                  disabled={pages.length <= 1}
                  className="reader-range flex-1"
                  aria-label="Ir a página"
                />
              </div>
            </div>

            <button
              onClick={() => hasNextChapter && onChangeChapter(chapterIndex + 1, 0)}
              disabled={!hasNextChapter}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg bg-ink-900 hover:bg-ink-800 border border-white/[0.08] disabled:opacity-30 text-paper-100 transition shrink-0"
              title="Siguiente capítulo (])"
              aria-label="Siguiente capítulo"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      </footer>

      {/* Quick Chapter Picker Modal */}
      {showChapterPicker && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowChapterPicker(false)}
        >
          <div
            className="w-full sm:max-w-md max-h-[80dvh] flex flex-col bg-ink-900 border border-white/[0.1] rounded-t-2xl sm:rounded-2xl p-4 sm:p-5 safe-pb gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-9 h-1 rounded-full bg-white/20 mx-auto sm:hidden" />
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-paper-100">
                Capítulos ({manga.chapters.length})
              </h3>
              <button
                onClick={() => setShowChapterPicker(false)}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg hover:bg-white/[0.08] text-paper-400 hover:text-paper-100 transition"
                aria-label="Cerrar selector"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {manga.chapters.length > 8 && (
              <div className="relative">
                <Search className="w-4 h-4 text-paper-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={chapterPickerQuery}
                  onChange={(e) => setChapterPickerQuery(e.target.value)}
                  placeholder="Buscar capítulo…"
                  className="w-full pl-9 pr-3 py-2 rounded-lg bg-ink-950 border border-white/[0.1] focus:border-vermilion-500 focus:outline-none text-sm text-paper-100 placeholder-paper-500"
                />
              </div>
            )}

            <div className="overflow-y-auto space-y-1.5 pr-1">
              {filteredPickerChapters.map(({ ch, idx }) => {
                const isActive = idx === chapterIndex;
                return (
                  <button
                    key={ch.id}
                    ref={isActive ? activeChapterBtnRef : null}
                    onClick={() => {
                      onChangeChapter(idx, 0);
                      setShowChapterPicker(false);
                      setChapterPickerQuery('');
                    }}
                    className={`w-full text-left px-3.5 py-2.5 rounded-lg border text-sm font-medium transition ${
                      isActive
                        ? 'bg-vermilion-500/12 border-vermilion-500 text-paper-100'
                        : 'bg-ink-850 border-white/[0.07] text-paper-300 hover:border-white/[0.16]'
                    }`}
                  >
                    {ch.title}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Settings Drawer / Bottom Sheet */}
      {showSettings && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-stretch sm:justify-end"
          onClick={() => setShowSettings(false)}
        >
          <div
            className="w-full sm:max-w-sm bg-ink-900 border-t sm:border-t-0 sm:border-l border-white/[0.09] rounded-t-2xl sm:rounded-none max-h-[88dvh] sm:max-h-full sm:h-full overflow-y-auto px-5 pt-3 pb-8 sm:p-6 safe-pb space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-9 h-1 rounded-full bg-white/20 mx-auto sm:hidden" />

            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-paper-100">
                Ajustes de lectura
              </h3>
              <button
                onClick={() => setShowSettings(false)}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg hover:bg-white/[0.08] text-paper-400 hover:text-paper-100 transition"
                aria-label="Cerrar ajustes"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scope Toggle: Global vs Solo este manga */}
            <div className="rounded-xl bg-ink-850 border border-white/[0.08] p-2 space-y-2">
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { id: 'global', label: 'Global' },
                  { id: 'manga', label: 'Solo este manga' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => setSettingsScope(opt.id)}
                    className={`py-2 px-2 rounded-lg text-xs font-semibold transition ${
                      settingsScope === opt.id
                        ? 'bg-vermilion-500 text-paper-100'
                        : 'text-paper-400 hover:text-paper-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {hasMangaOverride && (
                <button
                  onClick={() => {
                    onClearMangaSettings?.();
                    setSettingsScope('global');
                    showToast('Ajustes globales restaurados para esta serie');
                  }}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 rounded-md text-[11px] font-medium text-paper-300 hover:text-vermilion-400 hover:bg-white/[0.04] transition"
                >
                  <RotateCcw className="w-3 h-3" />
                  Usar ajustes globales
                </button>
              )}
            </div>

            {/* Reading Mode */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-paper-400">
                Modo de lectura
              </label>
              <div className="grid grid-cols-1 gap-2">
                {READING_MODES.map((opt) => {
                  const Icon = opt.icon;
                  const active = settings.mode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      onClick={() => applySetting({ mode: opt.id })}
                      className={`flex items-center gap-3 p-3 rounded-lg border text-left transition ${
                        active
                          ? 'bg-vermilion-500/12 border-vermilion-500 text-paper-100'
                          : 'bg-ink-850 border-white/[0.07] text-paper-300 hover:border-white/[0.16]'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          active ? 'text-vermilion-400' : 'text-paper-500'
                        }`}
                      />
                      <div>
                        <p className="text-sm font-medium">{opt.label}</p>
                        <p className="text-xs text-paper-400">{opt.desc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {isDouble && (
              <ToggleRow
                label="Desplazar portada (+1)"
                desc="Muestra la pág. 1 sola para alinear pliegos"
                checked={settings.coverOffset !== false}
                onChange={() => applySetting({ coverOffset: !(settings.coverOffset !== false) })}
              />
            )}

            {!isCascade && !isDouble && (
              <div className="space-y-2">
                <label className="text-xs font-medium text-paper-400">
                  Ajuste de imagen
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {[
                    { id: 'screen', label: 'Pantalla', cls: '' },
                    { id: 'width', label: 'Ancho', cls: '' },
                    { id: 'height', label: 'Alto', cls: '' },
                    { id: 'original', label: 'Original', cls: 'hidden sm:flex items-center justify-center' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => applySetting({ fit: opt.id })}
                      className={`py-2 px-2 rounded-lg border text-xs font-medium transition ${opt.cls} ${
                        settings.fit === opt.id
                          ? 'bg-vermilion-500/12 border-vermilion-500 text-paper-100'
                          : 'bg-ink-850 border-white/[0.07] text-paper-300 hover:border-white/[0.16]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {!isCascade && (
              <div className="space-y-2">
                <label className="text-xs font-medium text-paper-400">
                  Zonas de toque
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'standard', label: 'Estándar' },
                    { id: 'l-shape', label: 'Una mano' },
                    { id: 'disabled', label: 'Solo swipe' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => applySetting({ tapZoneMode: opt.id })}
                      className={`py-2 px-2 rounded-lg border text-xs font-medium transition ${
                        (settings.tapZoneMode || 'standard') === opt.id
                          ? 'bg-vermilion-500/12 border-vermilion-500 text-paper-100'
                          : 'bg-ink-850 border-white/[0.07] text-paper-300 hover:border-white/[0.16]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {(isCascade || (!isDouble && settings.fit === 'width')) && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-paper-400">
                    Tamaño / Zoom
                  </label>
                  <span className="font-mono text-xs text-vermilion-400 tabular-nums">
                    {settings.zoom}%
                  </span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={150}
                  step={5}
                  value={settings.zoom}
                  onChange={(e) => applySetting({ zoom: Number(e.target.value) })}
                  className="reader-range w-full"
                />
              </div>
            )}

            <div className="space-y-3">
              {isCascade && (
                <ToggleRow
                  label="Separación entre páginas"
                  desc="Desactívalo para webtoons continuos"
                  checked={Boolean(settings.gap)}
                  onChange={() => applySetting({ gap: !settings.gap })}
                />
              )}

              {!isCascade && (
                <ToggleRow
                  label="Pantalla de fin de capítulo"
                  desc="Evita saltos accidentales al terminar"
                  checked={settings.chapterTransition !== false}
                  onChange={() =>
                    applySetting({ chapterTransition: !(settings.chapterTransition !== false) })
                  }
                />
              )}

              <ToggleRow
                label="Recortar márgenes blancos"
                desc="Amplía suavemente para aprovechar pantalla"
                checked={Boolean(settings.cropMargins)}
                onChange={() => applySetting({ cropMargins: !settings.cropMargins })}
              />

              <ToggleRow
                label="Modo limpio (ocultar indicadores)"
                desc="Oculta el número y la línea de progreso"
                checked={Boolean(settings.cleanMode)}
                onChange={() => applySetting({ cleanMode: !settings.cleanMode })}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-paper-400 inline-flex items-center gap-1.5">
                  <Sun className="w-3.5 h-3.5 text-vermilion-400" />
                  Brillo nocturno
                </label>
                <span className="font-mono text-xs text-vermilion-400 tabular-nums">
                  {settings.brightness ?? 100}%
                </span>
              </div>
              <input
                type="range"
                min={35}
                max={100}
                step={5}
                value={settings.brightness ?? 100}
                onChange={(e) => applySetting({ brightness: Number(e.target.value) })}
                className="reader-range w-full"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-paper-400 inline-flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5 text-amber-400" />
                  Filtro cálido (luz azul)
                </label>
                <span className="font-mono text-xs text-amber-400 tabular-nums">
                  {settings.warmth ?? 0}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={60}
                step={5}
                value={settings.warmth ?? 0}
                onChange={(e) => applySetting({ warmth: Number(e.target.value) })}
                className="reader-range w-full"
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-paper-400">
                Fondo del visor
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'oled', label: 'OLED', swatch: 'bg-black' },
                  { id: 'ink', label: 'Tinta', swatch: 'bg-[#121214]' },
                  { id: 'sepia', label: 'Sepia', swatch: 'bg-[#1d1a16]' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => applySetting({ bg: opt.id })}
                    className={`flex flex-col items-center gap-1.5 p-3 rounded-lg border text-xs font-medium transition ${
                      settings.bg === opt.id
                        ? 'bg-vermilion-500/12 border-vermilion-500 text-paper-100'
                        : 'bg-ink-850 border-white/[0.07] text-paper-300 hover:border-white/[0.16]'
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-full border border-white/20 ${opt.swatch}`}
                    />
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="hidden sm:block rounded-xl bg-ink-950/70 border border-white/[0.06] p-3.5 text-[11px] text-paper-400 space-y-1">
              <p className="font-semibold text-paper-300 mb-1">Atajos de teclado</p>
              <p><kbd className="px-1 rounded bg-white/10 text-paper-200 font-mono">← →</kbd> / <kbd className="px-1 rounded bg-white/10 text-paper-200 font-mono">A D</kbd> Página · <kbd className="px-1 rounded bg-white/10 text-paper-200 font-mono">W S</kbd> Scroll</p>
              <p><kbd className="px-1 rounded bg-white/10 text-paper-200 font-mono">[ ]</kbd> Capítulo · <kbd className="px-1 rounded bg-white/10 text-paper-200 font-mono">B</kbd> Marcador · <kbd className="px-1 rounded bg-white/10 text-paper-200 font-mono">H</kbd> HUD · <kbd className="px-1 rounded bg-white/10 text-paper-200 font-mono">F</kbd> Pantalla completa</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ToggleRow({ label, desc, checked, onChange }) {
  return (
    <div className="flex items-center justify-between gap-3 py-0.5">
      <div>
        <p className="text-sm font-medium text-paper-100">{label}</p>
        {desc && <p className="text-xs text-paper-400">{desc}</p>}
      </div>
      <button
        type="button"
        onClick={onChange}
        aria-pressed={checked}
        className={`w-11 h-6 rounded-full transition relative shrink-0 ${
          checked ? 'bg-vermilion-500' : 'bg-ink-700'
        }`}
      >
        <span
          className={`absolute top-0.5 w-5 h-5 rounded-full bg-paper-100 transition-all ${
            checked ? 'left-5' : 'left-0.5'
          }`}
        />
      </button>
    </div>
  );
}

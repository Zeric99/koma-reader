import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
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
} from 'lucide-react';
import { loadArchiveUrlPages } from '../utils/archiveLoader';
import { loadLocalChapterPages } from '../utils/localLibrary';
import { saveReadingProgress } from '../utils/storage';

const BG_CLASSES = {
  oled: 'bg-black',
  ink: 'bg-[#121214]',
  sepia: 'bg-[#1d1a16]',
};

export default function ReaderView({
  manga,
  chapterIndex,
  initialPage = 0,
  settings,
  onUpdateSettings,
  onChangeChapter,
  onExit,
  onProgressSaved,
}) {
  const chapter = manga.chapters[chapterIndex];
  const [pages, setPages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [showHud, setShowHud] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isWideViewport, setIsWideViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 900 : false
  );

  const pageRefs = useRef([]);
  const createdBlobUrlsRef = useRef([]);
  const lastScrollYRef = useRef(0);
  const touchStartRef = useRef(null);

  const hasPrevChapter = chapterIndex > 0;
  const hasNextChapter = chapterIndex < manga.chapters.length - 1;
  const useSpread =
    settings.mode !== 'cascade' && Boolean(settings.spread) && isWideViewport;
  const pageStep = useSpread ? 2 : 1;

  useEffect(() => {
    const onResize = () => setIsWideViewport(window.innerWidth >= 900);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Load chapter pages (IndexedDB local payload, remote archive, or direct URLs)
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
        if (chapter.type === 'idb-archive' || chapter.type === 'idb-images') {
          const extracted = await loadLocalChapterPages(manga.id, chapter.id);
          if (cancelled) {
            extracted.forEach((url) => URL.revokeObjectURL(url));
            return;
          }
          createdBlobUrlsRef.current = extracted;
          setPages(extracted);
          setCurrentPage(Math.min(initialPage, Math.max(0, extracted.length - 1)));
        } else if (chapter.type === 'archive' && chapter.archiveUrl) {
          const extracted = await loadArchiveUrlPages(chapter.archiveUrl);
          if (cancelled) {
            extracted.forEach((url) => URL.revokeObjectURL(url));
            return;
          }
          createdBlobUrlsRef.current = extracted;
          setPages(extracted);
          setCurrentPage(Math.min(initialPage, Math.max(0, extracted.length - 1)));
        } else {
          const list = chapter.pages || [];
          setPages(list);
          setCurrentPage(Math.min(initialPage, Math.max(0, list.length - 1)));
        }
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

  // Save reading progress
  useEffect(() => {
    if (!loading && pages.length > 0) {
      const effectivePage = useSpread
        ? Math.min(pages.length - 1, currentPage + 1)
        : currentPage;
      saveReadingProgress(manga.id, chapter.id, effectivePage, pages.length);
      onProgressSaved?.();
    }
  }, [manga.id, chapter.id, currentPage, pages.length, loading, useSpread, onProgressSaved]);

  // Auto-hide HUD on downward scroll in cascade mode
  useEffect(() => {
    if (settings.mode !== 'cascade') return;

    const handleScroll = () => {
      const y = window.scrollY;
      if (y > 60 && y - lastScrollYRef.current > 24) {
        setShowHud(false);
      }
      lastScrollYRef.current = y;
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [settings.mode]);

  // Prefetch next pages in paged mode
  useEffect(() => {
    if (settings.mode === 'cascade' || pages.length === 0) return;
    for (let offset = 1; offset <= 4; offset++) {
      const nextIdx = currentPage + offset;
      if (nextIdx < pages.length) {
        const img = new Image();
        img.src = pages[nextIdx];
      }
    }
  }, [currentPage, pages, settings.mode]);

  // Scroll to initialPage in cascade mode
  useEffect(() => {
    if (settings.mode === 'cascade' && !loading && pages.length > 0 && initialPage > 0) {
      const target = pageRefs.current[initialPage];
      if (target) {
        setTimeout(() => target.scrollIntoView({ behavior: 'auto', block: 'start' }), 60);
      }
    } else if (settings.mode === 'cascade' && !loading && initialPage === 0) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [loading, pages.length, settings.mode, initialPage, chapterIndex]);

  // Track visible page in cascade mode
  useEffect(() => {
    if (settings.mode !== 'cascade' || loading || pages.length === 0) return;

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
  }, [settings.mode, loading, pages]);

  const goToPage = useCallback(
    (targetIdx) => {
      const clamped = Math.max(0, Math.min(pages.length - 1, targetIdx));
      setCurrentPage(clamped);
      if (settings.mode === 'cascade') {
        const el = pageRefs.current[clamped];
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      } else {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    },
    [pages.length, settings.mode]
  );

  const goNextPage = useCallback(() => {
    if (currentPage + pageStep < pages.length) {
      goToPage(currentPage + pageStep);
    } else if (currentPage < pages.length - 1 && !useSpread) {
      goToPage(pages.length - 1);
    } else if (hasNextChapter) {
      onChangeChapter(chapterIndex + 1, 0);
    }
  }, [
    currentPage,
    pageStep,
    pages.length,
    useSpread,
    hasNextChapter,
    onChangeChapter,
    chapterIndex,
    goToPage,
  ]);

  const goPrevPage = useCallback(() => {
    if (currentPage > 0) {
      goToPage(Math.max(0, currentPage - pageStep));
    } else if (hasPrevChapter) {
      onChangeChapter(chapterIndex - 1, 0);
    }
  }, [currentPage, pageStep, hasPrevChapter, onChangeChapter, chapterIndex, goToPage]);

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

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT') return;

      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        toggleFullscreen();
      } else if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        setShowSettings((v) => !v);
      } else if (e.key === 'Escape') {
        if (showSettings) {
          setShowSettings(false);
        } else if (!document.fullscreenElement) {
          onExit();
        }
      } else if (settings.mode !== 'cascade') {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          settings.mode === 'rtl' ? goPrevPage() : goNextPage();
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          settings.mode === 'rtl' ? goNextPage() : goPrevPage();
        } else if (e.key === ' ') {
          e.preventDefault();
          goNextPage();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [settings.mode, goNextPage, goPrevPage, toggleFullscreen, showSettings, onExit]);

  // Touch swipe handlers
  const handleTouchStart = (e) => {
    if (e.touches.length !== 1) {
      touchStartRef.current = null;
      return;
    }
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY, time: Date.now() };
  };

  const handleTouchEnd = (e) => {
    if (!touchStartRef.current || e.changedTouches.length !== 1) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStartRef.current.x;
    const dy = t.clientY - touchStartRef.current.y;
    const dt = Date.now() - touchStartRef.current.time;
    touchStartRef.current = null;

    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4 && dt < 500) {
      if (dx > 0) {
        settings.mode === 'rtl' ? goNextPage() : goPrevPage();
      } else {
        settings.mode === 'rtl' ? goPrevPage() : goNextPage();
      }
    }
  };

  const handlePagedClick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;

    if (relX < 0.28) {
      settings.mode === 'rtl' ? goNextPage() : goPrevPage();
    } else if (relX > 0.72) {
      settings.mode === 'rtl' ? goPrevPage() : goNextPage();
    } else {
      setShowHud((v) => !v);
    }
  };

  const getImageStyle = () => {
    const brightnessFilter =
      settings.brightness && settings.brightness < 100
        ? `brightness(${settings.brightness}%)`
        : undefined;

    if (settings.mode === 'cascade') {
      const maxWidthPx = Math.round((860 * settings.zoom) / 100);
      return {
        width: '100%',
        maxWidth: `${maxWidthPx}px`,
        filter: brightnessFilter,
      };
    }

    if (useSpread) {
      return {
        maxHeight: '100dvh',
        maxWidth: 'calc(50vw - 2px)',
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
    if (useSpread && currentPage + 1 < pages.length) {
      return `${currentPage + 1}–${currentPage + 2} / ${pages.length}`;
    }
    return `${currentPage + 1} / ${pages.length}`;
  };

  const progressPercent =
    pages.length > 0
      ? Math.min(
          100,
          Math.round((((useSpread ? Math.min(pages.length - 1, currentPage + 1) : currentPage) + 1) / pages.length) * 100)
        )
      : 0;

  const bgClass = BG_CLASSES[settings.bg] || BG_CLASSES.oled;

  // Spread pages ordered according to reading direction
  const spreadPages = (() => {
    const first = pages[currentPage];
    const second = useSpread ? pages[currentPage + 1] : null;
    if (!first) return [];
    if (!second) return [{ src: first, idx: currentPage }];
    return settings.mode === 'rtl'
      ? [
          { src: second, idx: currentPage + 1 },
          { src: first, idx: currentPage },
        ]
      : [
          { src: first, idx: currentPage },
          { src: second, idx: currentPage + 1 },
        ];
  })();

  return (
    <div className={`min-h-[100dvh] ${bgClass} text-paper-100 select-none relative`}>
      {/* Top Floating Bar */}
      <header
        className={`fixed top-0 inset-x-0 z-40 transition-transform duration-200 ${
          showHud ? 'translate-y-0' : '-translate-y-full'
        }`}
      >
        <div className="bg-ink-950/95 backdrop-blur-md border-b border-white/[0.08] safe-pt">
          <div className="px-2.5 sm:px-5 h-14 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
              <button
                onClick={onExit}
                className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-lg hover:bg-white/[0.08] text-paper-100 transition shrink-0"
                title="Volver (Esc)"
                aria-label="Volver"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-semibold text-paper-100 truncate">
                  {manga.title}
                </p>
                <p className="text-[11px] text-paper-400 truncate">
                  {chapter.title}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 sm:gap-2 shrink-0">
              {manga.chapters.length > 1 && (
                <select
                  value={chapterIndex}
                  onChange={(e) => onChangeChapter(Number(e.target.value), 0)}
                  className="hidden md:block max-w-[200px] px-2.5 py-1.5 rounded-lg bg-ink-900 border border-white/[0.1] text-xs font-medium text-paper-100 focus:outline-none focus:border-vermilion-500"
                >
                  {manga.chapters.map((ch, idx) => (
                    <option key={ch.id} value={idx}>
                      {ch.title}
                    </option>
                  ))}
                </select>
              )}

              <button
                onClick={() => setShowSettings(true)}
                className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-lg hover:bg-white/[0.08] text-paper-100 transition"
                title="Ajustes (S)"
                aria-label="Ajustes de lectura"
              >
                <SlidersHorizontal className="w-4 h-4" />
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
      ) : settings.mode === 'cascade' ? (
        <div
          className={`flex flex-col items-center pb-28 ${
            settings.gap ? 'gap-1.5 sm:gap-3' : 'gap-0'
          }`}
          onClick={() => setShowHud((v) => !v)}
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
              <img
                src={src}
                alt={`Página ${idx + 1}`}
                loading={idx < 3 ? 'eager' : 'lazy'}
                decoding="async"
                style={getImageStyle()}
                className="block"
              />
            </div>
          ))}

          {/* End of chapter navigation */}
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
      ) : (
        /* PAGED MODE (RTL Manga / LTR Comic) with optional 2-page spread */
        <div
          className="min-h-[100dvh] w-full flex items-center justify-center cursor-pointer overflow-auto"
          onClick={handlePagedClick}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <div className="flex items-center justify-center gap-0.5">
            {spreadPages.map((p) => (
              <img
                key={`${chapter.id}-${p.idx}`}
                src={p.src}
                alt={`Página ${p.idx + 1}`}
                style={getImageStyle()}
                className="block"
              />
            ))}
          </div>
        </div>
      )}

      {/* Minimal indicator & progress hairline when HUD is hidden */}
      {!showHud && !loading && pages.length > 0 && (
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

      {/* Bottom Floating Bar */}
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
              title="Capítulo anterior"
              aria-label="Capítulo anterior"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <div className="flex-1 flex items-center gap-3">
              <span className="font-mono text-xs text-paper-300 tabular-nums min-w-[54px] text-right shrink-0">
                {displayPageLabel()}
              </span>
              <input
                type="range"
                min={0}
                max={Math.max(0, pages.length - 1)}
                value={currentPage}
                onChange={(e) => goToPage(Number(e.target.value))}
                disabled={pages.length <= 1}
                className="reader-range flex-1"
                aria-label="Ir a página"
              />
            </div>

            <button
              onClick={() => hasNextChapter && onChangeChapter(chapterIndex + 1, 0)}
              disabled={!hasNextChapter}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg bg-ink-900 hover:bg-ink-800 border border-white/[0.08] disabled:opacity-30 text-paper-100 transition shrink-0"
              title="Siguiente capítulo"
              aria-label="Siguiente capítulo"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      </footer>

      {/* Settings Drawer / Bottom Sheet */}
      {showSettings && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-stretch sm:justify-end"
          onClick={() => setShowSettings(false)}
        >
          <div
            className="w-full sm:max-w-sm bg-ink-900 border-t sm:border-t-0 sm:border-l border-white/[0.09] rounded-t-2xl sm:rounded-none max-h-[85dvh] sm:max-h-full sm:h-full overflow-y-auto px-5 pt-3 pb-8 sm:p-6 safe-pb space-y-5"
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

            {/* Reading Mode */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-paper-400">
                Modo de lectura
              </label>
              <div className="grid grid-cols-1 gap-2">
                {[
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
                ].map((opt) => {
                  const Icon = opt.icon;
                  const active = settings.mode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      onClick={() => onUpdateSettings({ mode: opt.id })}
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

            {/* Two-page spread toggle (paged modes on desktop) */}
            {settings.mode !== 'cascade' && (
              <div className="flex items-center justify-between py-1">
                <div className="flex items-center gap-2.5">
                  <Columns2 className="w-4 h-4 text-paper-400" />
                  <div>
                    <p className="text-sm font-medium text-paper-100">
                      Doble página
                    </p>
                    <p className="text-xs text-paper-400">
                      En pantallas de escritorio
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => onUpdateSettings({ spread: !settings.spread })}
                  className={`w-11 h-6 rounded-full transition relative shrink-0 ${
                    settings.spread ? 'bg-vermilion-500' : 'bg-ink-700'
                  }`}
                  aria-pressed={Boolean(settings.spread)}
                >
                  <span
                    className={`absolute top-0.5 w-5 h-5 rounded-full bg-paper-100 transition-all ${
                      settings.spread ? 'left-5' : 'left-0.5'
                    }`}
                  />
                </button>
              </div>
            )}

            {/* Image Fit */}
            {settings.mode !== 'cascade' && !useSpread && (
              <div className="space-y-2">
                <label className="text-xs font-medium text-paper-400">
                  Ajuste de imagen
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'screen', label: 'Pantalla' },
                    { id: 'width', label: 'Ancho' },
                    { id: 'original', label: 'Original' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => onUpdateSettings({ fit: opt.id })}
                      className={`py-2 px-2 rounded-lg border text-xs font-medium transition ${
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

            {/* Zoom */}
            {(settings.mode === 'cascade' || (settings.fit === 'width' && !useSpread)) && (
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-paper-400">
                    Ancho / Zoom
                  </label>
                  <span className="font-mono tabular-nums text-xs text-paper-300">
                    {settings.zoom}%
                  </span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={150}
                  step={5}
                  value={settings.zoom}
                  onChange={(e) =>
                    onUpdateSettings({ zoom: Number(e.target.value) })
                  }
                  className="reader-range w-full"
                />
              </div>
            )}

            {/* Cascade Gap */}
            {settings.mode === 'cascade' && (
              <div className="flex items-center justify-between py-1">
                <div>
                  <p className="text-sm font-medium text-paper-100">
                    Separación entre páginas
                  </p>
                  <p className="text-xs text-paper-400">
                    Desactívalo para webtoons continuos
                  </p>
                </div>
                <button
                  onClick={() => onUpdateSettings({ gap: !settings.gap })}
                  className={`w-11 h-6 rounded-full transition relative shrink-0 ${
                    settings.gap ? 'bg-vermilion-500' : 'bg-ink-700'
                  }`}
                  aria-pressed={Boolean(settings.gap)}
                >
                  <span
                    className={`absolute top-0.5 w-5 h-5 rounded-full bg-paper-100 transition-all ${
                      settings.gap ? 'left-5' : 'left-0.5'
                    }`}
                  />
                </button>
              </div>
            )}

            {/* Night Brightness */}
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-paper-400 inline-flex items-center gap-1.5">
                  <Sun className="w-3.5 h-3.5 text-paper-400" />
                  Brillo nocturno
                </label>
                <span className="font-mono tabular-nums text-xs text-paper-300">
                  {settings.brightness ?? 100}%
                </span>
              </div>
              <input
                type="range"
                min={35}
                max={100}
                step={5}
                value={settings.brightness ?? 100}
                onChange={(e) =>
                  onUpdateSettings({ brightness: Number(e.target.value) })
                }
                className="reader-range w-full"
              />
            </div>

            {/* Viewer Background */}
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
                    onClick={() => onUpdateSettings({ bg: opt.id })}
                    className={`flex flex-col items-center gap-1.5 p-2.5 rounded-lg border text-xs font-medium transition ${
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

            {/* Mobile Chapter Selector */}
            {manga.chapters.length > 1 && (
              <div className="space-y-1.5 md:hidden">
                <label className="text-xs font-medium text-paper-400">
                  Ir al capítulo
                </label>
                <select
                  value={chapterIndex}
                  onChange={(e) => {
                    onChangeChapter(Number(e.target.value), 0);
                    setShowSettings(false);
                  }}
                  className="w-full px-3 py-2.5 rounded-lg bg-ink-850 border border-white/[0.1] text-sm text-paper-100 focus:outline-none focus:border-vermilion-500"
                >
                  {manga.chapters.map((ch, idx) => (
                    <option key={ch.id} value={idx}>
                      {ch.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Keyboard shortcuts reference */}
            <div className="hidden sm:block pt-3 border-t border-white/[0.08]">
              <p className="text-xs font-medium text-paper-400 mb-2">
                Atajos de teclado
              </p>
              <div className="grid grid-cols-2 gap-y-1.5 gap-x-3 text-xs text-paper-400">
                <div className="flex items-center justify-between">
                  <span>Páginas</span>
                  <kbd className="font-mono px-1.5 py-0.5 rounded bg-ink-850 border border-white/[0.08] text-paper-300">
                    ← →
                  </kbd>
                </div>
                <div className="flex items-center justify-between">
                  <span>Avanzar</span>
                  <kbd className="font-mono px-1.5 py-0.5 rounded bg-ink-850 border border-white/[0.08] text-paper-300">
                    Space
                  </kbd>
                </div>
                <div className="flex items-center justify-between">
                  <span>Ajustes</span>
                  <kbd className="font-mono px-1.5 py-0.5 rounded bg-ink-850 border border-white/[0.08] text-paper-300">
                    S
                  </kbd>
                </div>
                <div className="flex items-center justify-between">
                  <span>Completa</span>
                  <kbd className="font-mono px-1.5 py-0.5 rounded bg-ink-850 border border-white/[0.08] text-paper-300">
                    F
                  </kbd>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

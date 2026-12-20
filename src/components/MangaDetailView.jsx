import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Play,
  ArrowUpDown,
  CheckCircle2,
  Circle,
  CheckCheck,
  BookOpen,
  FileArchive,
  Images,
  Search,
  Heart,
  Plus,
  Pencil,
  Trash2,
  X,
  Check,
  Bookmark,
  Download,
  CloudOff,
  Loader2,
  HardDrive,
} from 'lucide-react';
import { formatBytes } from '../utils/localLibrary';
import {
  clearMangaOfflineChapters,
  isOfflineSupported,
  removeChapterOffline,
  saveChapterOffline,
} from '../utils/offlineCache';

const STATUS_OPTIONS = [
  { value: '', label: 'Sin estado' },
  { value: 'reading', label: 'Leyendo' },
  { value: 'plan', label: 'Pendiente' },
  { value: 'completed', label: 'Completado' },
  { value: 'paused', label: 'En pausa' },
];

function formatRelativeDate(ts) {
  if (!ts) return '';
  const diffMin = Math.floor((Date.now() - ts) / 60000);
  if (diffMin < 1) return 'Hace un momento';
  if (diffMin < 60) return `Hace ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `Hace ${diffHours} h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `Hace ${diffDays} d`;
  return new Date(ts).toLocaleDateString('es-ES');
}

export default function MangaDetailView({
  manga,
  progress,
  status = '',
  isFavorite,
  bookmarks = [],
  offlineChapters = {},
  importing,
  importError,
  onClearImportError,
  onSetStatus,
  onToggleFavorite,
  onToggleChapterRead,
  onMarkChaptersUpTo,
  onSetAllChaptersRead,
  onRemoveBookmark,
  onOfflineChange,
  onAppendChapters,
  onUpdateMeta,
  onDeleteSeries,
  onBack,
  onReadChapter,
}) {
  const [activeTab, setActiveTab] = useState('chapters'); // 'chapters' | 'bookmarks'
  const [descending, setDescending] = useState(false);
  const [chapterQuery, setChapterQuery] = useState('');
  const [readFilter, setReadFilter] = useState('all'); // 'all' | 'unread' | 'read'
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [downloadingMap, setDownloadingMap] = useState({});
  const [offlineError, setOfflineError] = useState(null);
  const [clearingMangaOffline, setClearingMangaOffline] = useState(false);

  const [draftTitle, setDraftTitle] = useState(manga.title);
  const [draftAuthor, setDraftAuthor] = useState(manga.author || '');
  const [draftStatus, setDraftStatus] = useState(manga.status || 'En lectura');
  const [draftDesc, setDraftDesc] = useState(manga.description || '');

  const addChapterInputRef = useRef(null);

  const isLocal = manga.source === 'local';
  const isSample = manga.source === 'sample';
  const offlineSupported = isOfflineSupported();
  const offlineCount = Object.keys(offlineChapters || {}).length;

  const readSet = useMemo(
    () => new Set(progress?.readChapters || []),
    [progress]
  );

  const mangaBookmarks = useMemo(
    () =>
      (bookmarks || [])
        .filter((b) => b.mangaId === manga.id)
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)),
    [bookmarks, manga.id]
  );

  const savedChapterIdx = progress?.chapterId
    ? manga.chapters.findIndex((c) => c.id === progress.chapterId)
    : -1;

  const startChapterIdx = savedChapterIdx >= 0 ? savedChapterIdx : 0;
  const startPageIdx = savedChapterIdx >= 0 ? progress.pageIndex || 0 : 0;

  const displayedChapters = useMemo(() => {
    const q = chapterQuery.trim().toLowerCase();
    const list = manga.chapters
      .map((chapter, index) => ({ chapter, index }))
      .filter(({ chapter }) => {
        const isRead = readSet.has(chapter.id);
        if (readFilter === 'unread' && isRead) return false;
        if (readFilter === 'read' && !isRead) return false;
        if (
          q &&
          !chapter.title.toLowerCase().includes(q) &&
          !chapter.id.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      });
    return descending ? list.reverse() : list;
  }, [manga.chapters, chapterQuery, readFilter, descending, readSet]);

  const handleSaveMeta = async (e) => {
    e.preventDefault();
    await onUpdateMeta({
      title: draftTitle,
      author: draftAuthor,
      status: draftStatus,
      description: draftDesc,
    });
    setEditing(false);
  };

  const handleMarkUpTo = (originalIndex) => {
    const ids = manga.chapters.slice(0, originalIndex + 1).map((c) => c.id);
    onMarkChaptersUpTo?.(manga.id, ids);
  };

  const handleMarkAll = (readBool) => {
    const ids = manga.chapters.map((c) => c.id);
    onSetAllChaptersRead?.(manga.id, ids, readBool);
  };

  const handleToggleOfflineChapter = async (chapter) => {
    setOfflineError(null);
    const isCached = Boolean(offlineChapters?.[chapter.id]);
    if (isCached) {
      const next = await removeChapterOffline(
        manga.id,
        chapter,
        offlineChapters[chapter.id]
      );
      onOfflineChange?.(next);
      return;
    }

    setDownloadingMap((prev) => ({
      ...prev,
      [chapter.id]: { done: 0, total: 1 },
    }));
    try {
      const next = await saveChapterOffline(manga.id, chapter, (done, total) => {
        setDownloadingMap((prev) => ({
          ...prev,
          [chapter.id]: { done, total },
        }));
      });
      onOfflineChange?.(next);
    } catch (err) {
      setOfflineError(
        err.message || `No se pudo guardar "${chapter.title}" sin conexión.`
      );
    } finally {
      setDownloadingMap((prev) => {
        const copy = { ...prev };
        delete copy[chapter.id];
        return copy;
      });
    }
  };

  const handleClearMangaOffline = async () => {
    setClearingMangaOffline(true);
    setOfflineError(null);
    try {
      const next = await clearMangaOfflineChapters(manga.id, offlineChapters);
      onOfflineChange?.(next);
    } finally {
      setClearingMangaOffline(false);
    }
  };

  return (
    <div className="min-h-screen bg-ink-950 text-paper-100 pb-20">
      <input
        ref={addChapterInputRef}
        type="file"
        multiple
        accept=".cbz,.zip,image/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) {
            onAppendChapters(e.target.files);
            e.target.value = '';
          }
        }}
      />

      {/* Top Navigation & Series Header */}
      <div className="border-b border-white/[0.08] bg-ink-900/60 safe-pt">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-4 pb-8">
          <div className="flex items-center justify-between gap-2 mb-6">
            <button
              onClick={onBack}
              className="inline-flex items-center gap-2 px-3 py-2 min-h-[40px] rounded-lg bg-ink-900 hover:bg-ink-800 border border-white/[0.09] text-sm font-medium text-paper-100 transition active:scale-[0.98]"
            >
              <ArrowLeft className="w-4 h-4" />
              Biblioteca
            </button>

            <div className="flex items-center gap-2">
              {isLocal && (
                <button
                  onClick={() => {
                    setDraftTitle(manga.title);
                    setDraftAuthor(manga.author || '');
                    setDraftStatus(manga.status || 'En lectura');
                    setDraftDesc(manga.description || '');
                    setEditing((v) => !v);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg bg-ink-900 hover:bg-ink-800 border border-white/[0.09] text-xs sm:text-sm font-medium text-paper-300 hover:text-paper-100 transition"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Editar</span>
                </button>
              )}

              {(isLocal || isSample) && (
                <button
                  onClick={() => {
                    if (confirmDelete) {
                      onDeleteSeries();
                    } else {
                      setConfirmDelete(true);
                      setTimeout(() => setConfirmDelete(false), 4000);
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg border text-xs sm:text-sm font-medium transition ${
                    confirmDelete
                      ? 'bg-vermilion-500 border-vermilion-400 text-paper-100'
                      : 'bg-ink-900 hover:bg-ink-800 border-white/[0.09] text-paper-400 hover:text-vermilion-400'
                  }`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>
                    {confirmDelete
                      ? isSample
                        ? 'Ocultar muestra'
                        : 'Confirmar borrado'
                      : isSample
                      ? 'Ocultar'
                      : 'Eliminar'}
                  </span>
                </button>
              )}

              <button
                onClick={() => onToggleFavorite(manga.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg border text-xs sm:text-sm font-medium transition active:scale-[0.98] ${
                  isFavorite
                    ? 'bg-vermilion-500/15 border-vermilion-500/60 text-vermilion-400'
                    : 'bg-ink-900 hover:bg-ink-800 border-white/[0.09] text-paper-300'
                }`}
              >
                <Heart className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} />
                <span className="hidden sm:inline">
                  {isFavorite ? 'Favorito' : 'Guardar'}
                </span>
              </button>
            </div>
          </div>

          {importError && (
            <div className="mb-5 flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-vermilion-500/10 border border-vermilion-500/35 text-paper-100 text-sm">
              <span>{importError}</span>
              <button
                onClick={onClearImportError}
                className="p-1 hover:bg-white/10 rounded-md transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-6 sm:gap-8 items-start">
            <div className="w-36 sm:w-48 aspect-[2/3] rounded-xl overflow-hidden bg-ink-850 border border-white/[0.09] shrink-0 mx-auto sm:mx-0">
              {manga.cover ? (
                <img
                  src={manga.cover}
                  alt={manga.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-paper-500">
                  <BookOpen className="w-10 h-10" />
                </div>
              )}
            </div>

            <div className="flex-1 w-full">
              {editing ? (
                <form
                  onSubmit={handleSaveMeta}
                  className="space-y-3 max-w-xl bg-ink-900 border border-white/[0.08] rounded-xl p-4"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-paper-400 mb-1">
                        Título
                      </label>
                      <input
                        type="text"
                        value={draftTitle}
                        onChange={(e) => setDraftTitle(e.target.value)}
                        required
                        className="w-full px-3 py-2 rounded-lg bg-ink-950 border border-white/[0.1] focus:border-vermilion-500 focus:outline-none text-sm text-paper-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-paper-400 mb-1">
                        Autor
                      </label>
                      <input
                        type="text"
                        value={draftAuthor}
                        onChange={(e) => setDraftAuthor(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-ink-950 border border-white/[0.1] focus:border-vermilion-500 focus:outline-none text-sm text-paper-100"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-paper-400 mb-1">
                      Estado
                    </label>
                    <select
                      value={draftStatus}
                      onChange={(e) => setDraftStatus(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-ink-950 border border-white/[0.1] focus:border-vermilion-500 focus:outline-none text-sm text-paper-100"
                    >
                      <option value="En lectura">En lectura</option>
                      <option value="Completado">Completado</option>
                      <option value="En pausa">En pausa</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-paper-400 mb-1">
                      Notas o sinopsis
                    </label>
                    <textarea
                      rows={2}
                      value={draftDesc}
                      onChange={(e) => setDraftDesc(e.target.value)}
                      placeholder="Añade una breve descripción opcional…"
                      className="w-full px-3 py-2 rounded-lg bg-ink-950 border border-white/[0.1] focus:border-vermilion-500 focus:outline-none text-sm text-paper-100"
                    />
                  </div>
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setEditing(false)}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium text-paper-400 hover:text-paper-100"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-vermilion-500 hover:bg-vermilion-600 text-xs font-semibold text-paper-100"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Guardar cambios
                    </button>
                  </div>
                </form>
              ) : (
                <div className="text-center sm:text-left">
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mb-3">
                    <span className="px-2.5 py-0.5 rounded-md bg-white/[0.06] border border-white/[0.08] text-xs font-medium text-paper-300">
                      {manga.status}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-md bg-white/[0.06] border border-white/[0.08] font-mono tabular-nums text-xs text-paper-300">
                      {readSet.size}/{manga.chapters.length} leídos
                    </span>
                    {isLocal && manga.byteSize > 0 && (
                      <span className="px-2.5 py-0.5 rounded-md bg-white/[0.06] border border-white/[0.08] font-mono tabular-nums text-xs text-paper-400">
                        {formatBytes(manga.byteSize)}
                      </span>
                    )}
                    {offlineCount > 0 && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-xs font-medium text-emerald-300">
                        <HardDrive className="w-3 h-3" />
                        {offlineCount} offline
                      </span>
                    )}
                  </div>

                  <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-paper-100">
                    {manga.title}
                  </h1>
                  <p className="text-sm text-paper-400 mt-1">
                    {manga.author}
                  </p>

                  {manga.description && (
                    <p className="text-sm text-paper-300 leading-relaxed mt-3.5 max-w-2xl">
                      {manga.description}
                    </p>
                  )}

                  <div className="mt-6 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-center sm:justify-start gap-2.5">
                    <button
                      onClick={() => onReadChapter(startChapterIdx, startPageIdx)}
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-lg bg-vermilion-500 hover:bg-vermilion-600 text-paper-100 font-semibold text-sm transition active:scale-[0.98]"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      {savedChapterIdx >= 0
                        ? `Continuar: ${manga.chapters[savedChapterIdx].title}`
                        : 'Empezar a leer'}
                    </button>

                    <select
                      value={status || ''}
                      onChange={(e) => onSetStatus?.(e.target.value || null)}
                      aria-label="Estado de lectura"
                      className="px-3.5 py-2.5 min-h-[44px] rounded-lg bg-ink-900 hover:bg-ink-800 border border-white/[0.09] text-sm font-medium text-paper-200 focus:outline-none focus:border-vermilion-500 transition cursor-pointer"
                    >
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          Estado: {opt.label}
                        </option>
                      ))}
                    </select>

                    {isLocal && (
                      <button
                        onClick={() => addChapterInputRef.current?.click()}
                        disabled={importing}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg bg-ink-850 hover:bg-ink-800 border border-white/[0.09] text-paper-100 font-medium text-sm transition active:scale-[0.98] disabled:opacity-50"
                      >
                        <Plus className="w-4 h-4" />
                        {importing ? 'Añadiendo…' : 'Añadir capítulos'}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Tabs: Chapters & Bookmarks */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
          <div className="inline-flex p-0.5 rounded-lg bg-ink-900 border border-white/[0.08]">
            <button
              onClick={() => setActiveTab('chapters')}
              className={`px-3.5 py-1.5 rounded-md text-xs sm:text-sm font-semibold transition ${
                activeTab === 'chapters'
                  ? 'bg-ink-700 text-paper-100'
                  : 'text-paper-400 hover:text-paper-100'
              }`}
            >
              Capítulos ({manga.chapters.length})
            </button>
            <button
              onClick={() => setActiveTab('bookmarks')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs sm:text-sm font-semibold transition ${
                activeTab === 'bookmarks'
                  ? 'bg-ink-700 text-paper-100'
                  : 'text-paper-400 hover:text-paper-100'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              Marcadores
              {mangaBookmarks.length > 0 && (
                <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-white/[0.08] text-paper-200 tabular-nums">
                  {mangaBookmarks.length}
                </span>
              )}
            </button>
          </div>

          {activeTab === 'chapters' && offlineCount > 0 && (
            <button
              onClick={handleClearMangaOffline}
              disabled={clearingMangaOffline}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-lg bg-ink-900 hover:bg-vermilion-500/15 border border-white/[0.08] hover:border-vermilion-500/40 text-xs font-medium text-paper-300 transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {clearingMangaOffline ? 'Limpiando…' : 'Limpiar offline'}
            </button>
          )}
        </div>

        {offlineError && (
          <div className="px-4 py-3 rounded-xl bg-vermilion-500/10 border border-vermilion-500/35 text-paper-100 text-xs sm:text-sm">
            {offlineError}
          </div>
        )}

        {activeTab === 'bookmarks' ? (
          mangaBookmarks.length === 0 ? (
            <div className="rounded-xl bg-ink-900 border border-white/[0.08] p-10 text-center space-y-2">
              <Bookmark className="w-8 h-8 text-paper-500 mx-auto" />
              <p className="text-sm font-semibold text-paper-100">
                Sin marcadores en esta serie
              </p>
              <p className="text-xs text-paper-400 max-w-sm mx-auto">
                Pulsa el icono de marcador en la barra superior del visor (o la tecla B en PC) para guardar tus páginas y viñetas favoritas.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06] rounded-xl bg-ink-900 border border-white/[0.08] overflow-hidden">
              {mangaBookmarks.map((bm) => {
                const chapterIdx = manga.chapters.findIndex(
                  (c) => c.id === bm.chapterId
                );
                const exists = chapterIdx >= 0;
                return (
                  <div
                    key={bm.id}
                    onClick={() => exists && onReadChapter(chapterIdx, bm.pageIndex || 0)}
                    role={exists ? 'button' : undefined}
                    tabIndex={exists ? 0 : undefined}
                    onKeyDown={(e) => {
                      if (exists && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        onReadChapter(chapterIdx, bm.pageIndex || 0);
                      }
                    }}
                    className={`flex items-center justify-between gap-3 px-4 py-3.5 transition ${
                      exists
                        ? 'cursor-pointer hover:bg-white/[0.03]'
                        : 'opacity-50'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-vermilion-500/15 text-vermilion-400 flex items-center justify-center shrink-0">
                        <Bookmark className="w-4 h-4 fill-current" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-sm text-paper-100 truncate">
                          {bm.chapterTitle || bm.chapterId}
                        </p>
                        <p className="text-xs text-paper-500 font-mono tabular-nums mt-0.5">
                          Página {(bm.pageIndex || 0) + 1}
                          {bm.createdAt ? ` · ${formatRelativeDate(bm.createdAt)}` : ''}
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveBookmark?.(bm.id);
                      }}
                      className="p-2 rounded-lg text-paper-500 hover:text-vermilion-400 hover:bg-vermilion-500/10 transition shrink-0"
                      title="Eliminar marcador"
                      aria-label="Eliminar marcador"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )
        ) : (
          <>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex p-0.5 rounded-lg bg-ink-900 border border-white/[0.08]">
                  {[
                    { id: 'all', label: 'Todos' },
                    { id: 'unread', label: 'No leídos' },
                    { id: 'read', label: 'Leídos' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setReadFilter(tab.id)}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold transition ${
                        readFilter === tab.id
                          ? 'bg-ink-700 text-paper-100'
                          : 'text-paper-400 hover:text-paper-100'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <button
                  onClick={() => setDescending((d) => !d)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-lg bg-ink-900 hover:bg-ink-800 border border-white/[0.08] text-xs font-medium text-paper-300 transition"
                >
                  <ArrowUpDown className="w-3.5 h-3.5 text-paper-400" />
                  {descending ? 'Nuevos primero' : 'Orden natural'}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {readSet.size < manga.chapters.length && (
                  <button
                    onClick={() => handleMarkAll(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-lg bg-ink-900 hover:bg-emerald-500/15 border border-white/[0.08] hover:border-emerald-500/40 text-xs font-medium text-paper-300 hover:text-emerald-300 transition"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    Marcar todos leídos
                  </button>
                )}
                {readSet.size > 0 && (
                  <button
                    onClick={() => handleMarkAll(false)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-lg bg-ink-900 hover:bg-ink-800 border border-white/[0.08] text-xs font-medium text-paper-400 hover:text-paper-100 transition"
                  >
                    Desmarcar todos
                  </button>
                )}
              </div>
            </div>

            {manga.chapters.length > 8 && (
              <div className="relative">
                <Search className="w-4 h-4 text-paper-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={chapterQuery}
                  onChange={(e) => setChapterQuery(e.target.value)}
                  placeholder="Filtrar capítulos…"
                  className="w-full pl-9 pr-4 py-2 rounded-lg bg-ink-900 border border-white/[0.08] focus:border-vermilion-500/70 focus:outline-none text-sm text-paper-100 placeholder-paper-500 transition"
                />
              </div>
            )}

            {displayedChapters.length === 0 ? (
              <div className="rounded-xl bg-ink-900 border border-white/[0.08] p-8 text-center text-sm text-paper-400">
                No hay capítulos que coincidan con este filtro.
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06] rounded-xl bg-ink-900 border border-white/[0.08] overflow-hidden">
                {displayedChapters.map(({ chapter, index }) => {
                  const isRead = readSet.has(chapter.id);
                  const isCurrent = progress?.chapterId === chapter.id;
                  const isArchive =
                    chapter.type === 'archive' || chapter.type === 'idb-archive';
                  const canOfflineSave =
                    offlineSupported &&
                    !isSample &&
                    (chapter.type === 'archive' || chapter.type === 'images');
                  const isCached = Boolean(offlineChapters?.[chapter.id]);
                  const dlState = downloadingMap[chapter.id];

                  return (
                    <div
                      key={chapter.id}
                      onClick={() =>
                        onReadChapter(index, isCurrent ? progress.pageIndex || 0 : 0)
                      }
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onReadChapter(index, isCurrent ? progress.pageIndex || 0 : 0);
                        }
                      }}
                      className={`w-full cursor-pointer flex items-center justify-between gap-2 sm:gap-3 px-3.5 sm:px-4 py-3.5 transition text-left ${
                        isCurrent
                          ? 'bg-vermilion-500/[0.08] hover:bg-vermilion-500/[0.12]'
                          : 'hover:bg-white/[0.03]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            isCurrent
                              ? 'bg-vermilion-500/20 text-vermilion-400'
                              : isRead
                              ? 'bg-white/[0.04] text-paper-500'
                              : 'bg-ink-800 text-paper-300'
                          }`}
                        >
                          {isArchive ? (
                            <FileArchive className="w-4 h-4" />
                          ) : (
                            <Images className="w-4 h-4" />
                          )}
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2 min-w-0">
                            <p
                              className={`font-medium text-sm truncate ${
                                isRead ? 'text-paper-500' : 'text-paper-100'
                              }`}
                            >
                              {chapter.title}
                            </p>
                            {isCached && (
                              <span className="shrink-0 px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-medium text-emerald-300">
                                Offline
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-paper-500 font-mono tabular-nums mt-0.5">
                            {chapter.pageCount
                              ? `${chapter.pageCount} págs.`
                              : '.CBZ / .ZIP'}
                            {chapter.byteSize ? ` · ${formatBytes(chapter.byteSize)}` : ''}
                            {isCurrent &&
                              ` · Pág. ${(progress.pageIndex || 0) + 1}`}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {canOfflineSave && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!dlState) handleToggleOfflineChapter(chapter);
                            }}
                            disabled={Boolean(dlState)}
                            className={`p-2 rounded-lg transition active:scale-90 ${
                              isCached
                                ? 'text-emerald-400 hover:bg-vermilion-500/15 hover:text-vermilion-400'
                                : 'text-paper-500 hover:text-paper-100 hover:bg-white/[0.06]'
                            }`}
                            title={
                              dlState
                                ? `Descargando ${dlState.done}/${dlState.total}…`
                                : isCached
                                ? 'Quitar capítulo offline'
                                : 'Guardar capítulo offline'
                            }
                            aria-label={isCached ? 'Quitar offline' : 'Guardar offline'}
                          >
                            {dlState ? (
                              <Loader2 className="w-4 h-4 animate-spin text-vermilion-400" />
                            ) : isCached ? (
                              <CloudOff className="w-4 h-4" />
                            ) : (
                              <Download className="w-4 h-4" />
                            )}
                          </button>
                        )}

                        {index > 0 && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleMarkUpTo(index);
                            }}
                            className="p-2 rounded-lg text-paper-500 hover:text-emerald-400 hover:bg-emerald-500/10 transition active:scale-90"
                            title="Marcar este y los anteriores como leídos"
                            aria-label="Marcar este y los anteriores como leídos"
                          >
                            <CheckCheck className="w-4 h-4" />
                          </button>
                        )}

                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleChapterRead(manga.id, chapter.id);
                          }}
                          className={`p-2 rounded-lg transition active:scale-90 shrink-0 ${
                            isRead
                              ? 'text-vermilion-400 hover:bg-vermilion-500/15'
                              : 'text-paper-500 hover:text-paper-100 hover:bg-white/[0.06]'
                          }`}
                          title={isRead ? 'Marcar como no leído' : 'Marcar como leído'}
                          aria-label={isRead ? 'Marcar como no leído' : 'Marcar como leído'}
                        >
                          {isRead ? (
                            <CheckCircle2 className="w-4 h-4" />
                          ) : (
                            <Circle className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}

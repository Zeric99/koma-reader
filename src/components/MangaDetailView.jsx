import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Play,
  ArrowUpDown,
  CheckCircle2,
  Circle,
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
} from 'lucide-react';
import { formatBytes } from '../utils/localLibrary';

export default function MangaDetailView({
  manga,
  progress,
  isFavorite,
  importing,
  importError,
  onClearImportError,
  onToggleFavorite,
  onToggleChapterRead,
  onAppendChapters,
  onUpdateMeta,
  onDeleteSeries,
  onBack,
  onReadChapter,
}) {
  const [descending, setDescending] = useState(false);
  const [chapterQuery, setChapterQuery] = useState('');
  const [readFilter, setReadFilter] = useState('all'); // 'all' | 'unread' | 'read'
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [draftTitle, setDraftTitle] = useState(manga.title);
  const [draftAuthor, setDraftAuthor] = useState(manga.author || '');
  const [draftStatus, setDraftStatus] = useState(manga.status || 'En lectura');
  const [draftDesc, setDraftDesc] = useState(manga.description || '');

  const addChapterInputRef = useRef(null);

  const isLocal = manga.source === 'local';
  const isSample = manga.source === 'sample';

  const readSet = useMemo(
    () => new Set(progress?.readChapters || []),
    [progress]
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
            {/* Cover */}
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

            {/* Info or Inline Metadata Editor */}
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

                  <div className="mt-6 flex flex-wrap justify-center sm:justify-start gap-2.5">
                    <button
                      onClick={() => onReadChapter(startChapterIdx, startPageIdx)}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-lg bg-vermilion-500 hover:bg-vermilion-600 text-paper-100 font-semibold text-sm transition active:scale-[0.98]"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      {savedChapterIdx >= 0
                        ? `Continuar: ${manga.chapters[savedChapterIdx].title}`
                        : 'Empezar a leer'}
                    </button>

                    {isLocal && (
                      <button
                        onClick={() => addChapterInputRef.current?.click()}
                        disabled={importing}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg bg-ink-850 hover:bg-ink-800 border border-white/[0.09] text-paper-100 font-medium text-sm transition active:scale-[0.98] disabled:opacity-50"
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

      {/* Chapters List & Controls */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-baseline gap-2.5">
            <h2 className="text-lg font-bold tracking-[-0.02em] text-paper-100">
              Capítulos
            </h2>
            <span className="font-mono tabular-nums text-xs text-paper-400">
              {displayedChapters.length}
              {displayedChapters.length !== manga.chapters.length
                ? ` / ${manga.chapters.length}`
                : ''}
            </span>
          </div>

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
                  className={`w-full cursor-pointer flex items-center justify-between gap-3 px-4 py-3.5 transition text-left ${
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
                      <p
                        className={`font-medium text-sm truncate ${
                          isRead ? 'text-paper-500' : 'text-paper-100'
                        }`}
                      >
                        {chapter.title}
                      </p>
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
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

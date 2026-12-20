import React, { useRef, useState } from 'react';
import {
  BookOpen,
  Search,
  Upload,
  FolderPlus,
  Play,
  Heart,
  X,
  HardDrive,
  FileArchive,
  RotateCcw,
} from 'lucide-react';
import { getLastReadManga } from '../utils/storage';
import { collectDroppedFiles } from '../utils/archiveLoader';
import { formatBytes } from '../utils/localLibrary';

function KomaMark({ className = 'w-8 h-8' }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="#17171a" stroke="rgba(243,241,236,0.12)" strokeWidth="2" />
      <rect x="13" y="12" width="38" height="17" rx="2.5" fill="#f3f1ec" />
      <rect x="13" y="33" width="16" height="19" rx="2.5" fill="#d9483b" />
      <rect x="33" y="33" width="18" height="19" rx="2.5" fill="#f3f1ec" />
    </svg>
  );
}

export default function LibraryView({
  mangas,
  localCount,
  sampleDismissed,
  onRestoreSample,
  progressMap,
  favorites,
  storageUsage,
  onToggleFavorite,
  onSelectManga,
  onContinueReading,
  onImportFiles,
  importing,
  importError,
  onClearImportError,
}) {
  const [query, setQuery] = useState('');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef(null);
  const folderInputRef = useRef(null);
  const dragDepthRef = useRef(0);

  const favSet = new Set(favorites || []);

  const lastRead = getLastReadManga(
    progressMap,
    mangas.map((m) => m.id)
  );
  const lastReadManga = lastRead
    ? mangas.find((m) => m.id === lastRead.mangaId)
    : null;
  const lastReadChapterIndex = lastReadManga
    ? lastReadManga.chapters.findIndex((c) => c.id === lastRead.chapterId)
    : -1;

  const filteredMangas = mangas
    .filter((manga) => {
      if (onlyFavorites && !favSet.has(manga.id)) return false;
      const q = query.trim().toLowerCase();
      if (!q) return true;
      return (
        manga.title.toLowerCase().includes(q) ||
        (manga.author || '').toLowerCase().includes(q) ||
        (manga.genres || []).some((g) => g.toLowerCase().includes(q))
      );
    })
    .sort((a, b) => {
      const aFav = favSet.has(a.id) ? 1 : 0;
      const bFav = favSet.has(b.id) ? 1 : 0;
      if (bFav !== aFav) return bFav - aFav;
      // Keep user's local series above the sample volume
      if (a.source === 'sample' && b.source !== 'sample') return 1;
      if (b.source === 'sample' && a.source !== 'sample') return -1;
      return 0;
    });

  const handleDragEnter = (e) => {
    e.preventDefault();
    dragDepthRef.current += 1;
    setDragActive(true);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    dragDepthRef.current -= 1;
    if (dragDepthRef.current <= 0) {
      dragDepthRef.current = 0;
      setDragActive(false);
    }
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    dragDepthRef.current = 0;
    setDragActive(false);
    const files = await collectDroppedFiles(e.dataTransfer);
    if (files.length > 0) {
      onImportFiles(files);
    }
  };

  const lastReadPct =
    lastRead?.totalPages > 0
      ? Math.min(100, Math.round((((lastRead.pageIndex || 0) + 1) / lastRead.totalPages) * 100))
      : 0;

  return (
    <div
      className="min-h-screen bg-ink-950 text-paper-100 flex flex-col"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Hidden inputs for files & folders */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".cbz,.zip,image/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) {
            onImportFiles(e.target.files);
            e.target.value = '';
          }
        }}
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        webkitdirectory=""
        directory=""
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) {
            onImportFiles(e.target.files);
            e.target.value = '';
          }
        }}
      />

      {/* Drag & Drop Overlay */}
      {dragActive && (
        <div className="fixed inset-0 z-50 bg-ink-950/90 backdrop-blur-sm flex items-center justify-center p-6 pointer-events-none">
          <div className="border-2 border-dashed border-vermilion-500 rounded-xl p-10 text-center max-w-md bg-ink-900">
            <FileArchive className="w-10 h-10 text-vermilion-500 mx-auto mb-3" />
            <h3 className="text-lg font-semibold text-paper-100">
              Suelta tus archivos aquí
            </h3>
            <p className="text-sm text-paper-400 mt-1.5">
              Compatible con <span className="font-mono text-paper-100">.cbz</span>,{' '}
              <span className="font-mono text-paper-100">.zip</span>, imágenes o carpetas completas de capítulos.
            </p>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="sticky top-0 z-30 bg-ink-950/95 backdrop-blur-md border-b border-white/[0.08] safe-pt">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <KomaMark className="w-8 h-8 shrink-0" />
            <div className="leading-none">
              <h1 className="text-[17px] font-bold tracking-[-0.02em] text-paper-100">
                Koma
              </h1>
              <p className="text-[11px] text-paper-400 mt-0.5">
                Lector local de manga
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => folderInputRef.current?.click()}
              disabled={importing}
              className="hidden sm:inline-flex items-center gap-2 px-3 py-2 min-h-[38px] rounded-lg bg-ink-900 hover:bg-ink-800 border border-white/[0.09] text-xs font-medium text-paper-100 transition active:scale-[0.98] disabled:opacity-50"
            >
              <FolderPlus className="w-4 h-4 text-paper-400" />
              Carpeta
            </button>
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={importing}
              className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[38px] rounded-lg bg-vermilion-500 hover:bg-vermilion-600 text-xs sm:text-sm font-semibold text-paper-100 transition active:scale-[0.98] disabled:opacity-50"
            >
              <Upload className="w-4 h-4" />
              <span>{importing ? 'Importando…' : 'Importar .CBZ'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-16 space-y-8">
        {/* Error banner */}
        {importError && (
          <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-vermilion-500/10 border border-vermilion-500/35 text-paper-100 text-sm">
            <span>{importError}</span>
            <button
              onClick={onClearImportError}
              className="p-1 hover:bg-white/10 rounded-md transition"
              aria-label="Cerrar aviso"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Continue Reading Strip */}
        {lastReadManga && lastReadChapterIndex >= 0 && (
          <section className="rounded-xl bg-ink-900 border border-white/[0.08] p-4 sm:p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                {lastReadManga.cover && (
                  <img
                    src={lastReadManga.cover}
                    alt={lastReadManga.title}
                    className="w-12 h-[72px] object-cover rounded-lg border border-white/[0.08] shrink-0"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-vermilion-400">
                    Continuar lectura
                  </p>
                  <h2 className="text-base sm:text-lg font-bold tracking-[-0.02em] text-paper-100 truncate mt-0.5">
                    {lastReadManga.title}
                  </h2>
                  <div className="flex items-center gap-3 mt-1.5">
                    <span className="text-xs text-paper-400 truncate">
                      {lastReadManga.chapters[lastReadChapterIndex].title}
                    </span>
                    <span className="font-mono tabular-nums text-xs text-paper-300 shrink-0">
                      {(lastRead.pageIndex || 0) + 1}
                      {lastRead.totalPages ? ` / ${lastRead.totalPages}` : ''}
                    </span>
                  </div>
                  <div className="mt-2 h-1 w-full max-w-xs rounded-full bg-white/[0.08] overflow-hidden">
                    <div
                      className="h-full bg-vermilion-500 transition-all"
                      style={{ width: `${lastReadPct}%` }}
                    />
                  </div>
                </div>
              </div>

              <button
                onClick={() =>
                  onContinueReading(
                    lastReadManga,
                    lastReadChapterIndex,
                    lastRead.pageIndex || 0
                  )
                }
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-lg bg-paper-100 hover:bg-white text-ink-950 font-semibold text-sm transition active:scale-[0.98] shrink-0"
              >
                <Play className="w-4 h-4 fill-current" />
                Retomar
              </button>
            </div>
          </section>
        )}

        {/* First-run local import dropzone when user has 0 personal series yet */}
        {localCount === 0 && (
          <section className="rounded-xl border border-dashed border-white/[0.14] bg-ink-900/60 p-5 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="max-w-xl">
              <h2 className="text-lg sm:text-xl font-bold tracking-[-0.02em] text-paper-100">
                Tu biblioteca personal, guardada en tu navegador
              </h2>
              <p className="text-sm text-paper-400 mt-1.5 leading-relaxed">
                Arrastra archivos <span className="font-mono text-paper-300">.cbz</span>,{' '}
                <span className="font-mono text-paper-300">.zip</span> o carpetas con capítulos.
                Todo se almacena localmente con IndexedDB sin subir nada a ningún servidor.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={importing}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-vermilion-500 hover:bg-vermilion-600 text-sm font-semibold text-paper-100 transition active:scale-[0.98]"
              >
                <Upload className="w-4 h-4" />
                Elegir archivos
              </button>
              <button
                onClick={() => folderInputRef.current?.click()}
                disabled={importing}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-ink-800 hover:bg-ink-700 border border-white/[0.09] text-sm font-medium text-paper-100 transition active:scale-[0.98]"
              >
                <FolderPlus className="w-4 h-4 text-paper-300" />
                Elegir carpeta
              </button>
            </div>
          </section>
        )}

        {/* Library Toolbar */}
        <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center justify-between sm:justify-start gap-4">
            <div className="flex items-baseline gap-2.5">
              <h2 className="text-xl font-bold tracking-[-0.02em] text-paper-100">
                Biblioteca
              </h2>
              <span className="font-mono tabular-nums text-xs text-paper-400">
                {filteredMangas.length}
              </span>
            </div>

            <div className="inline-flex p-0.5 rounded-lg bg-ink-900 border border-white/[0.08]">
              <button
                onClick={() => setOnlyFavorites(false)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition ${
                  !onlyFavorites
                    ? 'bg-ink-700 text-paper-100'
                    : 'text-paper-400 hover:text-paper-100'
                }`}
              >
                Todos
              </button>
              <button
                onClick={() => setOnlyFavorites(true)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition ${
                  onlyFavorites
                    ? 'bg-ink-700 text-paper-100'
                    : 'text-paper-400 hover:text-paper-100'
                }`}
              >
                <Heart className="w-3.5 h-3.5" />
                Favoritos
              </button>
            </div>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-paper-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar título o autor…"
              className="w-full pl-9 pr-3.5 py-2 rounded-lg bg-ink-900 border border-white/[0.08] focus:border-vermilion-500/70 focus:outline-none text-sm text-paper-100 placeholder-paper-500 transition"
            />
          </div>
        </section>

        {/* Manga Grid */}
        {filteredMangas.length === 0 ? (
          <div className="rounded-xl bg-ink-900 border border-white/[0.08] p-10 text-center">
            <BookOpen className="w-9 h-9 text-paper-500 mx-auto mb-3" />
            <h3 className="text-base font-semibold text-paper-100">
              {onlyFavorites
                ? 'Sin favoritos todavía'
                : query
                ? 'Sin resultados'
                : 'Tu biblioteca está vacía'}
            </h3>
            <p className="text-sm text-paper-400 mt-1 max-w-md mx-auto">
              {onlyFavorites
                ? 'Pulsa el icono de corazón en cualquier serie para fijarla aquí.'
                : query
                ? 'Prueba con otro término de búsqueda.'
                : 'Importa archivos .cbz, .zip o carpetas de imágenes desde tu dispositivo.'}
            </p>
            {sampleDismissed && !onlyFavorites && !query && (
              <button
                onClick={onRestoreSample}
                className="mt-4 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-ink-800 hover:bg-ink-700 border border-white/[0.08] text-xs font-medium text-paper-300 transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restaurar volumen de muestra
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-5">
            {filteredMangas.map((manga) => {
              const prog = progressMap[manga.id];
              const readCount = prog?.readChapters?.length || 0;
              const isFav = favSet.has(manga.id);
              const pct =
                manga.chapterCount > 0
                  ? Math.round((readCount / manga.chapterCount) * 100)
                  : 0;

              return (
                <div
                  key={manga.id}
                  onClick={() => onSelectManga(manga)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectManga(manga);
                    }
                  }}
                  className="group cursor-pointer text-left flex flex-col rounded-xl bg-ink-900 border border-white/[0.07] hover:border-white/[0.2] overflow-hidden transition-colors duration-200"
                >
                  <div className="relative aspect-[2/3] w-full overflow-hidden bg-ink-850">
                    {manga.cover ? (
                      <img
                        src={manga.cover}
                        alt={manga.title}
                        loading="lazy"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-paper-500">
                        <BookOpen className="w-9 h-9" />
                      </div>
                    )}

                    {/* Favorite button */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavorite(manga.id);
                      }}
                      className={`absolute top-2 left-2 w-8 h-8 rounded-lg border flex items-center justify-center transition active:scale-90 ${
                        isFav
                          ? 'bg-vermilion-500 border-vermilion-400 text-paper-100'
                          : 'bg-ink-950/75 border-white/15 text-paper-300 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 hover:text-paper-100'
                      }`}
                      title={isFav ? 'Quitar de favoritos' : 'Añadir a favoritos'}
                      aria-label={isFav ? 'Quitar de favoritos' : 'Añadir a favoritos'}
                    >
                      <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
                    </button>

                    {/* Chapter count badge */}
                    <div className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-ink-950/85 border border-white/10 font-mono tabular-nums text-[11px] font-medium text-paper-100">
                      {manga.chapterCount} cap.
                    </div>

                    {/* Sample tag */}
                    {manga.source === 'sample' && (
                      <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-ink-950/85 border border-white/15 text-[10px] font-medium text-paper-300">
                        Muestra
                      </div>
                    )}

                    {/* Bottom progress hairline */}
                    {pct > 0 && (
                      <div className="absolute inset-x-0 bottom-0 h-1 bg-ink-950/70">
                        <div
                          className="h-full bg-vermilion-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    )}
                  </div>

                  <div className="p-3 flex-1 flex flex-col justify-between gap-1">
                    <h3 className="font-semibold text-sm text-paper-100 group-hover:text-white transition line-clamp-2 leading-snug">
                      {manga.title}
                    </h3>
                    <div className="flex items-center justify-between gap-2 text-xs text-paper-400">
                      <span className="truncate">{manga.author}</span>
                      {readCount > 0 && (
                        <span className="font-mono tabular-nums text-[11px] text-vermilion-400 shrink-0">
                          {readCount}/{manga.chapterCount}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Subtle footer with local storage info */}
      <footer className="border-t border-white/[0.06] py-5 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-paper-500">
          <div className="flex items-center gap-2">
            <HardDrive className="w-3.5 h-3.5" />
            <span>
              Almacenamiento local (IndexedDB)
              {storageUsage ? (
                <>
                  {' · '}
                  <span className="font-mono tabular-nums text-paper-400">
                    {formatBytes(storageUsage.usage)}
                  </span>
                </>
              ) : null}
            </span>
          </div>
          <div className="flex items-center gap-4">
            {sampleDismissed && (
              <button
                onClick={onRestoreSample}
                className="hover:text-paper-300 transition"
              >
                Mostrar guía de prueba
              </button>
            )}
            <span>Koma · Local-First Manga Reader</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

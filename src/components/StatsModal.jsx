import React, { useMemo, useState } from 'react';
import {
  X,
  BarChart3,
  BookCheck,
  FileText,
  Flame,
  CalendarDays,
  Trash2,
  HardDrive,
} from 'lucide-react';
import { computeReadingStreak } from '../utils/storage';
import { clearAllOfflineChapters } from '../utils/offlineCache';
import { formatBytes } from '../utils/localLibrary';

export default function StatsModal({
  mangas,
  progressMap,
  statuses,
  stats,
  storageUsage,
  offlineIndex,
  onOfflineCleared,
  onClose,
}) {
  const [clearing, setClearing] = useState(false);

  const computed = useMemo(() => {
    const libraryReadCount = Object.values(progressMap || {}).reduce(
      (sum, entry) => sum + (Array.isArray(entry?.readChapters) ? entry.readChapters.length : 0),
      0
    );
    const totalChaptersRead = Math.max(libraryReadCount, stats?.chaptersCompleted || 0);
    const pagesViewed = stats?.pagesViewed || 0;
    const activeDays = Array.isArray(stats?.activeDays) ? stats.activeDays : [];
    const streak = computeReadingStreak(activeDays);

    const statusCounts = {
      reading: 0,
      plan: 0,
      completed: 0,
      paused: 0,
    };
    for (const manga of mangas || []) {
      const manual = statuses?.[manga.id];
      const prog = progressMap?.[manga.id];
      const readCount = prog?.readChapters?.length || 0;
      if (manual && manual in statusCounts) {
        statusCounts[manual] += 1;
      } else if (manga.chapterCount > 0 && readCount >= manga.chapterCount) {
        statusCounts.completed += 1;
      } else if (readCount > 0 || prog?.chapterId) {
        statusCounts.reading += 1;
      }
    }

    const offlineCount = Object.values(offlineIndex || {}).reduce(
      (sum, chapterMap) => sum + Object.keys(chapterMap || {}).length,
      0
    );

    return {
      totalChaptersRead,
      pagesViewed,
      streak,
      activeDaysCount: activeDays.length,
      statusCounts,
      offlineCount,
    };
  }, [mangas, progressMap, statuses, stats, offlineIndex]);

  const handleClearOffline = async () => {
    setClearing(true);
    try {
      const next = await clearAllOfflineChapters();
      onOfflineCleared?.(next);
    } finally {
      setClearing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[90dvh] overflow-y-auto bg-ink-900 border border-white/[0.1] rounded-t-2xl sm:rounded-2xl p-5 sm:p-6 safe-pb space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-9 h-1 rounded-full bg-white/20 mx-auto sm:hidden" />

        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-vermilion-500/15 border border-vermilion-500/35 flex items-center justify-center text-vermilion-400 shrink-0">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-paper-100 leading-tight">
                Estadísticas de lectura
              </h3>
              <p className="text-xs text-paper-400 mt-0.5">
                Actividad guardada localmente en este dispositivo
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg hover:bg-white/[0.08] text-paper-400 hover:text-paper-100 transition"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {[
            {
              label: 'Capítulos leídos',
              value: computed.totalChaptersRead,
              icon: BookCheck,
              accent: 'text-emerald-400',
            },
            {
              label: 'Páginas vistas',
              value: computed.pagesViewed,
              icon: FileText,
              accent: 'text-vermilion-400',
            },
            {
              label: 'Racha actual',
              value: `${computed.streak} ${computed.streak === 1 ? 'día' : 'días'}`,
              icon: Flame,
              accent: 'text-amber-400',
            },
            {
              label: 'Días activos',
              value: computed.activeDaysCount,
              icon: CalendarDays,
              accent: 'text-sky-400',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="rounded-xl bg-ink-850 border border-white/[0.07] p-4"
              >
                <Icon className={`w-4 h-4 ${item.accent} mb-2`} />
                <p className="text-2xl font-bold text-paper-100 font-mono tabular-nums">
                  {item.value}
                </p>
                <p className="text-xs text-paper-400 mt-0.5">{item.label}</p>
              </div>
            );
          })}
        </div>

        <div className="rounded-xl bg-ink-850 border border-white/[0.07] p-4 space-y-3">
          <p className="text-xs font-semibold text-paper-300 uppercase tracking-wider">
            Resumen de biblioteca
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
            {[
              { label: 'Leyendo', val: computed.statusCounts.reading, cls: 'text-vermilion-400' },
              { label: 'Pendiente', val: computed.statusCounts.plan, cls: 'text-sky-400' },
              { label: 'Completado', val: computed.statusCounts.completed, cls: 'text-emerald-400' },
              { label: 'En pausa', val: computed.statusCounts.paused, cls: 'text-amber-400' },
            ].map((st) => (
              <div
                key={st.label}
                className="rounded-lg bg-ink-950/70 border border-white/[0.06] py-2.5 px-2"
              >
                <p className={`text-lg font-bold font-mono tabular-nums ${st.cls}`}>{st.val}</p>
                <p className="text-[11px] text-paper-400">{st.label}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl bg-ink-850 border border-white/[0.07] p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <HardDrive className="w-4 h-4 text-paper-300 shrink-0" />
              <div>
                <p className="text-sm font-medium text-paper-100">
                  Almacenamiento local y caché offline
                </p>
                <p className="text-xs text-paper-400 font-mono tabular-nums">
                  {storageUsage ? `IndexedDB: ${formatBytes(storageUsage.usage)} · ` : ''}
                  {computed.offlineCount}{' '}
                  {computed.offlineCount === 1
                    ? 'capítulo offline'
                    : 'capítulos offline'}
                </p>
              </div>
            </div>

            <button
              onClick={handleClearOffline}
              disabled={clearing || computed.offlineCount === 0}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-ink-800 hover:bg-vermilion-500/15 border border-white/[0.09] hover:border-vermilion-500/40 text-xs font-medium text-paper-200 hover:text-paper-100 disabled:opacity-40 transition shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {clearing ? 'Limpiando…' : 'Limpiar caché offline'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

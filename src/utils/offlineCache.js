import {
  clearOfflineIndex,
  removeOfflineChapterRecord,
  saveOfflineChapterRecord,
} from './storage';

export const OFFLINE_CACHE_NAME = 'koma-offline-chapters-v1';

export function isOfflineSupported() {
  return typeof window !== 'undefined' && 'caches' in window;
}

export function resolveChapterAssetUrls(chapter) {
  if (!chapter) return [];
  if (chapter.type === 'archive' && chapter.archiveUrl) {
    return [new URL(chapter.archiveUrl, window.location.href).href];
  }
  if (chapter.type === 'images' && Array.isArray(chapter.pages)) {
    return chapter.pages.map((p) => new URL(p, window.location.href).href);
  }
  return [];
}

export async function saveChapterOffline(mangaId, chapter, onProgress) {
  if (!isOfflineSupported()) {
    throw new Error('Tu navegador no soporta almacenamiento offline.');
  }
  const urls = resolveChapterAssetUrls(chapter);
  if (urls.length === 0) {
    throw new Error('Este capítulo no tiene recursos descargables.');
  }

  const cache = await caches.open(OFFLINE_CACHE_NAME);
  let done = 0;
  onProgress?.(0, urls.length);

  for (const url of urls) {
    const response = await fetch(url, { mode: 'cors' });
    if (!response.ok) {
      throw new Error(`No se pudo descargar (HTTP ${response.status}).`);
    }
    await cache.put(url, response.clone());
    done += 1;
    onProgress?.(done, urls.length);
  }

  return saveOfflineChapterRecord(mangaId, chapter.id, {
    urls,
    title: chapter.title,
  });
}

export async function removeChapterOffline(mangaId, chapter, record) {
  if (isOfflineSupported()) {
    try {
      const cache = await caches.open(OFFLINE_CACHE_NAME);
      const urls = record?.urls?.length ? record.urls : resolveChapterAssetUrls(chapter);
      await Promise.all(urls.map((u) => cache.delete(u)));
    } catch {
      // Ignore cache delete errors
    }
  }
  return removeOfflineChapterRecord(mangaId, chapter.id);
}

export async function clearMangaOfflineChapters(mangaId, offlineChaptersMap) {
  const entries = Object.entries(offlineChaptersMap || {});
  if (isOfflineSupported()) {
    try {
      const cache = await caches.open(OFFLINE_CACHE_NAME);
      const urls = entries.flatMap(([, rec]) => rec?.urls || []);
      await Promise.all(urls.map((u) => cache.delete(u)));
    } catch {
      // Ignore errors
    }
  }
  let nextIndex = {};
  for (const [chapterId] of entries) {
    nextIndex = removeOfflineChapterRecord(mangaId, chapterId);
  }
  return nextIndex;
}

export async function clearAllOfflineChapters() {
  if (isOfflineSupported()) {
    try {
      await caches.delete(OFFLINE_CACHE_NAME);
    } catch {
      // Ignore errors
    }
  }
  return clearOfflineIndex();
}

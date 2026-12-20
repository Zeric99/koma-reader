import {
  ARCHIVE_REGEX,
  COVER_REGEX,
  IMAGE_REGEX,
  extractImagesFromArchiveBlob,
  inspectArchiveBlob,
  naturalCollator,
  prettifyTitle,
} from './archiveLoader';

const DB_NAME = 'koma_library_v1';
const DB_VERSION = 1;
const SERIES_STORE = 'series';
const PAYLOAD_STORE = 'chapterPayloads';

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Este navegador no soporta IndexedDB para guardado local.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(SERIES_STORE)) {
        db.createObjectStore(SERIES_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(PAYLOAD_STORE)) {
        const store = db.createObjectStore(PAYLOAD_STORE, { keyPath: 'key' });
        store.createIndex('bySeries', 'seriesId', { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('No se pudo abrir la biblioteca local.'));
  });
}

function runTx(db, storeNames, mode, executor) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeNames, mode);
    let result;
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error || new Error('Error en la transacción local.'));
    tx.onabort = () => reject(tx.error || new Error('Transacción cancelada.'));
    result = executor(tx);
  });
}

function reqToPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function makeId(prefix) {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

function getRelPath(file) {
  return file._relativePath || file.webkitRelativePath || file.name;
}

function inferCommonSeriesTitle(names) {
  if (names.length === 1) return prettifyTitle(names[0]);
  const cleaned = names.map((n) => prettifyTitle(n));
  const tokens = cleaned[0].split(' ');
  const common = [];

  for (let i = 0; i < tokens.length; i++) {
    const candidate = tokens[i];
    if (cleaned.every((name) => name.split(' ')[i]?.toLowerCase() === candidate.toLowerCase())) {
      common.push(candidate);
    } else {
      break;
    }
  }

  const joined = common
    .join(' ')
    .replace(/\b(cap[ií]tulo|cap|ch|chapter|vol|volumen|tomo|#|ep)\.?$/i, '')
    .trim();

  return joined.length >= 2 ? joined : cleaned[0];
}

/**
 * Parse a FileList or Array<File> into a normalized series import blueprint:
 * { title, coverBlob, chapters: [{ id, title, type, pageCount, byteSize, payload }] }
 */
async function buildImportBlueprint(rawFiles) {
  const files = Array.from(rawFiles || []).filter((f) => {
    const name = f.name || '';
    return !name.startsWith('.') && !getRelPath(f).includes('__MACOSX/');
  });

  if (files.length === 0) {
    throw new Error('No se encontraron archivos válidos.');
  }

  const archiveFiles = files
    .filter((f) => ARCHIVE_REGEX.test(f.name))
    .sort((a, b) => naturalCollator.compare(getRelPath(a), getRelPath(b)));

  const imageFiles = files
    .filter((f) => IMAGE_REGEX.test(f.name))
    .sort((a, b) => naturalCollator.compare(getRelPath(a), getRelPath(b)));

  const coverCandidate = imageFiles.find((f) => COVER_REGEX.test(f.name));
  const contentImages = imageFiles.filter((f) => f !== coverCandidate);

  const chapters = [];
  let coverBlob = coverCandidate || null;

  // 1) Archives (.cbz / .zip)
  for (const file of archiveFiles) {
    const info = await inspectArchiveBlob(file);
    if (info.pageCount === 0) continue;
    if (!coverBlob && info.coverBlob) {
      coverBlob = info.coverBlob;
    }
    const baseTitle = prettifyTitle(file.name);
    chapters.push({
      id: makeId('ch'),
      title: baseTitle || file.name,
      type: 'idb-archive',
      pageCount: info.pageCount,
      byteSize: file.size || 0,
      payload: {
        type: 'idb-archive',
        archiveBlob: file,
        byteSize: file.size || 0,
      },
    });
  }

  // 2) Loose images or subfolders of images
  if (contentImages.length > 0) {
    const byFolder = new Map();
    for (const img of contentImages) {
      const rel = getRelPath(img);
      const parts = rel.split('/').filter(Boolean);
      const folderKey = parts.length >= 2 ? parts.slice(0, -1).join('/') : '__root__';
      if (!byFolder.has(folderKey)) byFolder.set(folderKey, []);
      byFolder.get(folderKey).push(img);
    }

    const folderKeys = Array.from(byFolder.keys()).sort(naturalCollator.compare);

    for (const folderKey of folderKeys) {
      const imgs = byFolder.get(folderKey);
      imgs.sort((a, b) => naturalCollator.compare(a.name, b.name));
      if (!coverBlob && imgs[0]) {
        coverBlob = imgs[0];
      }
      const byteSize = imgs.reduce((sum, f) => sum + (f.size || 0), 0);
      const folderLabel =
        folderKey === '__root__'
          ? 'Capítulo 01'
          : prettifyTitle(folderKey.split('/').pop());

      chapters.push({
        id: makeId('ch'),
        title: folderLabel || 'Capítulo 01',
        type: 'idb-images',
        pageCount: imgs.length,
        byteSize,
        payload: {
          type: 'idb-images',
          imageBlobs: imgs,
          byteSize,
        },
      });
    }
  }

  if (chapters.length === 0) {
    throw new Error('No se encontraron imágenes válidas ni archivos .cbz / .zip con páginas.');
  }

  chapters.sort((a, b) => naturalCollator.compare(a.title, b.title));

  // Derive series title
  const firstRel = getRelPath(files[0]);
  const rootFolder = firstRel.includes('/') ? firstRel.split('/')[0] : null;
  let seriesTitle;
  if (rootFolder) {
    seriesTitle = prettifyTitle(rootFolder);
  } else if (archiveFiles.length > 0) {
    seriesTitle = inferCommonSeriesTitle(archiveFiles.map((f) => f.name));
  } else {
    seriesTitle = 'Lectura local';
  }

  return {
    title: seriesTitle || 'Sin título',
    coverBlob,
    chapters,
  };
}

export async function loadLocalSeriesList() {
  const db = await openDatabase();
  const tx = db.transaction(SERIES_STORE, 'readonly');
  const records = await reqToPromise(tx.objectStore(SERIES_STORE).getAll());
  db.close();

  return records
    .sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0))
    .map((record) => ({
      id: record.id,
      source: 'local',
      title: record.title,
      author: record.author || 'Biblioteca local',
      description: record.description || '',
      genres: Array.isArray(record.genres) ? record.genres : [],
      status: record.status || 'En lectura',
      language: record.language || 'Local',
      cover: record.coverBlob ? URL.createObjectURL(record.coverBlob) : null,
      coverIsBlob: Boolean(record.coverBlob),
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      byteSize: record.byteSize || 0,
      chapterCount: record.chapters.length,
      chapters: record.chapters.map((ch) => ({
        ...ch,
        seriesId: record.id,
      })),
    }));
}

export async function importFilesToLocalLibrary(rawFiles) {
  const blueprint = await buildImportBlueprint(rawFiles);
  const seriesId = makeId('local');
  const now = Date.now();
  const totalBytes = blueprint.chapters.reduce((sum, ch) => sum + (ch.byteSize || 0), 0);

  const seriesRecord = {
    id: seriesId,
    title: blueprint.title,
    author: 'Biblioteca local',
    description: '',
    genres: [],
    status: 'En lectura',
    language: 'Local',
    coverBlob: blueprint.coverBlob,
    createdAt: now,
    updatedAt: now,
    byteSize: totalBytes,
    chapters: blueprint.chapters.map((ch) => ({
      id: ch.id,
      title: ch.title,
      type: ch.type,
      pageCount: ch.pageCount,
      byteSize: ch.byteSize,
    })),
  };

  const db = await openDatabase();
  await runTx(db, [SERIES_STORE, PAYLOAD_STORE], 'readwrite', (tx) => {
    tx.objectStore(SERIES_STORE).put(seriesRecord);
    const payloadStore = tx.objectStore(PAYLOAD_STORE);
    for (const ch of blueprint.chapters) {
      payloadStore.put({
        key: `${seriesId}::${ch.id}`,
        seriesId,
        chapterId: ch.id,
        ...ch.payload,
      });
    }
  });
  db.close();

  return seriesId;
}

export async function appendChaptersToLocalSeries(seriesId, rawFiles) {
  const blueprint = await buildImportBlueprint(rawFiles);
  const db = await openDatabase();

  const readTx = db.transaction(SERIES_STORE, 'readonly');
  const existing = await reqToPromise(readTx.objectStore(SERIES_STORE).get(seriesId));
  if (!existing) {
    db.close();
    throw new Error('No se encontró la serie en tu biblioteca local.');
  }

  const mergedChapters = [
    ...existing.chapters,
    ...blueprint.chapters.map((ch) => ({
      id: ch.id,
      title: ch.title,
      type: ch.type,
      pageCount: ch.pageCount,
      byteSize: ch.byteSize,
    })),
  ].sort((a, b) => naturalCollator.compare(a.title, b.title));

  const addedBytes = blueprint.chapters.reduce((sum, ch) => sum + (ch.byteSize || 0), 0);
  const updatedRecord = {
    ...existing,
    coverBlob: existing.coverBlob || blueprint.coverBlob,
    updatedAt: Date.now(),
    byteSize: (existing.byteSize || 0) + addedBytes,
    chapters: mergedChapters,
  };

  await runTx(db, [SERIES_STORE, PAYLOAD_STORE], 'readwrite', (tx) => {
    tx.objectStore(SERIES_STORE).put(updatedRecord);
    const payloadStore = tx.objectStore(PAYLOAD_STORE);
    for (const ch of blueprint.chapters) {
      payloadStore.put({
        key: `${seriesId}::${ch.id}`,
        seriesId,
        chapterId: ch.id,
        ...ch.payload,
      });
    }
  });
  db.close();

  return blueprint.chapters.length;
}

export async function updateLocalSeriesMeta(seriesId, updates) {
  const db = await openDatabase();
  const readTx = db.transaction(SERIES_STORE, 'readonly');
  const existing = await reqToPromise(readTx.objectStore(SERIES_STORE).get(seriesId));
  if (!existing) {
    db.close();
    return null;
  }

  const next = {
    ...existing,
    title: updates.title?.trim() || existing.title,
    author: updates.author?.trim() || 'Biblioteca local',
    description: updates.description?.trim() ?? existing.description,
    status: updates.status || existing.status,
    updatedAt: Date.now(),
  };

  await runTx(db, [SERIES_STORE], 'readwrite', (tx) => {
    tx.objectStore(SERIES_STORE).put(next);
  });
  db.close();
  return next;
}

export async function deleteLocalSeries(seriesId) {
  const db = await openDatabase();
  await runTx(db, [SERIES_STORE, PAYLOAD_STORE], 'readwrite', (tx) => {
    tx.objectStore(SERIES_STORE).delete(seriesId);
    const index = tx.objectStore(PAYLOAD_STORE).index('bySeries');
    const cursorReq = index.openKeyCursor(IDBKeyRange.only(seriesId));
    cursorReq.onsuccess = () => {
      const cursor = cursorReq.result;
      if (cursor) {
        tx.objectStore(PAYLOAD_STORE).delete(cursor.primaryKey);
        cursor.continue();
      }
    };
  });
  db.close();
}

export async function loadLocalChapterPages(seriesId, chapterId) {
  const db = await openDatabase();
  const tx = db.transaction(PAYLOAD_STORE, 'readonly');
  const record = await reqToPromise(
    tx.objectStore(PAYLOAD_STORE).get(`${seriesId}::${chapterId}`)
  );
  db.close();

  if (!record) {
    throw new Error('No se encontraron las páginas guardadas de este capítulo.');
  }

  if (record.type === 'idb-archive' && record.archiveBlob) {
    return extractImagesFromArchiveBlob(record.archiveBlob);
  }

  if (record.type === 'idb-images' && Array.isArray(record.imageBlobs)) {
    return record.imageBlobs.map((blob) => URL.createObjectURL(blob));
  }

  throw new Error('Formato de capítulo local no reconocido.');
}

export async function getLocalStorageUsage() {
  try {
    if (navigator.storage?.estimate) {
      const { usage, quota } = await navigator.storage.estimate();
      return { usage: usage || 0, quota: quota || 0 };
    }
  } catch {
    // Ignore
  }
  return null;
}

export function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let val = bytes;
  let i = 0;
  while (val >= 1024 && i < units.length - 1) {
    val /= 1024;
    i += 1;
  }
  return `${val >= 10 || i === 0 ? Math.round(val) : val.toFixed(1)} ${units[i]}`;
}

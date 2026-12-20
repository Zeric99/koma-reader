import JSZip from 'jszip';

export const IMAGE_REGEX = /\.(jpg|jpeg|png|webp|gif|avif|svg)$/i;
export const ARCHIVE_REGEX = /\.(cbz|zip)$/i;
export const COVER_REGEX = /^cover\.(jpg|jpeg|png|webp|avif|svg)$/i;
export const naturalCollator = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });

export function getMimeType(filename) {
  const ext = filename.split('.').pop()?.toLowerCase();
  const map = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    gif: 'image/gif',
    avif: 'image/avif',
    svg: 'image/svg+xml',
  };
  return map[ext] || 'image/jpeg';
}

export function prettifyTitle(raw) {
  return String(raw || '')
    .replace(/\.(cbz|zip)$/i, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getSortedZipImages(zip) {
  const imageEntries = [];
  zip.forEach((relativePath, zipEntry) => {
    const basename = relativePath.split('/').pop() || '';
    if (
      !zipEntry.dir &&
      !relativePath.startsWith('__MACOSX/') &&
      !basename.startsWith('.') &&
      IMAGE_REGEX.test(relativePath)
    ) {
      imageEntries.push({ path: relativePath, entry: zipEntry });
    }
  });
  imageEntries.sort((a, b) => naturalCollator.compare(a.path, b.path));
  return imageEntries;
}

export async function inspectArchiveBlob(blobOrArrayBuffer) {
  const zip = await JSZip.loadAsync(blobOrArrayBuffer);
  const imageEntries = getSortedZipImages(zip);
  if (imageEntries.length === 0) {
    return { pageCount: 0, coverBlob: null };
  }
  const first = imageEntries[0];
  const rawBlob = await first.entry.async('blob');
  const coverBlob = new Blob([rawBlob], { type: getMimeType(first.path) });
  return { pageCount: imageEntries.length, coverBlob };
}

export async function extractImagesFromArchiveBlob(blobOrArrayBuffer) {
  const zip = await JSZip.loadAsync(blobOrArrayBuffer);
  const imageEntries = getSortedZipImages(zip);

  const urls = [];
  for (const item of imageEntries) {
    const rawBlob = await item.entry.async('blob');
    const typedBlob = new Blob([rawBlob], { type: getMimeType(item.path) });
    urls.push(URL.createObjectURL(typedBlob));
  }
  return urls;
}

export async function loadArchiveUrlPages(archiveUrl) {
  const response = await fetch(archiveUrl);
  if (!response.ok) {
    throw new Error(`No se pudo cargar el capítulo (HTTP ${response.status}).`);
  }
  const buffer = await response.arrayBuffer();
  return extractImagesFromArchiveBlob(buffer);
}

/**
 * Traverse DataTransferItemList (supports dropped folders and files).
 */
export async function collectDroppedFiles(dataTransfer) {
  const items = Array.from(dataTransfer?.items || []);
  const hasEntries = items.some((item) => typeof item.webkitGetAsEntry === 'function');

  if (!hasEntries) {
    return Array.from(dataTransfer?.files || []);
  }

  const collected = [];

  async function readDirectory(dirEntry, prefix) {
    const reader = dirEntry.createReader();
    const readBatch = () =>
      new Promise((resolve, reject) => {
        reader.readEntries(resolve, reject);
      });

    let batch = await readBatch();
    while (batch.length > 0) {
      for (const entry of batch) {
        await walkEntry(entry, prefix);
      }
      batch = await readBatch();
    }
  }

  async function walkEntry(entry, prefix) {
    if (!entry) return;
    if (entry.isFile) {
      const file = await new Promise((resolve, reject) => entry.file(resolve, reject));
      const relPath = prefix ? `${prefix}/${file.name}` : file.name;
      Object.defineProperty(file, '_relativePath', {
        value: relPath,
        enumerable: false,
      });
      collected.push(file);
    } else if (entry.isDirectory) {
      const nextPrefix = prefix ? `${prefix}/${entry.name}` : entry.name;
      await readDirectory(entry, nextPrefix);
    }
  }

  for (const item of items) {
    const entry = item.webkitGetAsEntry?.();
    if (entry) {
      await walkEntry(entry, '');
    }
  }

  return collected;
}

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const MANGAS_DIR = path.join(ROOT_DIR, 'public', 'mangas');
const OUTPUT_FILE = path.join(MANGAS_DIR, 'catalog.json');

const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif', '.svg']);
const ARCHIVE_EXTENSIONS = new Set(['.cbz', '.zip']);

const naturalCollator = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });

function isImage(filename) {
  return IMAGE_EXTENSIONS.has(path.extname(filename).toLowerCase());
}

function isArchive(filename) {
  return ARCHIVE_EXTENSIONS.has(path.extname(filename).toLowerCase());
}

function encodeRelativeUrl(...segments) {
  return 'mangas/' + segments.map((s) => encodeURIComponent(s)).join('/');
}

function prettifyName(slug) {
  return slug
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\w/, (c) => c.toUpperCase());
}

function scanMangas() {
  if (!fs.existsSync(MANGAS_DIR)) {
    fs.mkdirSync(MANGAS_DIR, { recursive: true });
  }

  const entries = fs.readdirSync(MANGAS_DIR, { withFileTypes: true });
  const mangas = [];

  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name.startsWith('.')) continue;

    const mangaSlug = entry.name;
    const mangaPath = path.join(MANGAS_DIR, mangaSlug);
    const items = fs.readdirSync(mangaPath, { withFileTypes: true });

    let meta = {};
    const infoPath = path.join(mangaPath, 'info.json');
    if (fs.existsSync(infoPath)) {
      try {
        meta = JSON.parse(fs.readFileSync(infoPath, 'utf-8'));
      } catch (err) {
        console.warn(`[index-mangas] Error leyendo ${infoPath}:`, err.message);
      }
    }

    let coverUrl = null;
    const coverCandidate = items.find(
      (item) => item.isFile() && /^cover\.(jpg|jpeg|png|webp|avif|svg)$/i.test(item.name)
    );
    if (coverCandidate) {
      coverUrl = encodeRelativeUrl(mangaSlug, coverCandidate.name);
    }

    const chapters = [];

    for (const item of items) {
      if (item.name.startsWith('.')) continue;

      if (item.isDirectory()) {
        const chapterPath = path.join(mangaPath, item.name);
        const files = fs
          .readdirSync(chapterPath, { withFileTypes: true })
          .filter((f) => f.isFile() && isImage(f.name))
          .map((f) => f.name)
          .sort(naturalCollator.compare);

        if (files.length > 0) {
          const pages = files.map((file) => encodeRelativeUrl(mangaSlug, item.name, file));
          chapters.push({
            id: item.name,
            title: prettifyName(item.name),
            type: 'images',
            pageCount: pages.length,
            pages,
          });
        }
      } else if (item.isFile() && isArchive(item.name)) {
        const baseName = item.name.replace(/\.(cbz|zip)$/i, '');
        chapters.push({
          id: baseName,
          title: prettifyName(baseName),
          type: 'archive',
          archiveUrl: encodeRelativeUrl(mangaSlug, item.name),
          pageCount: null,
          pages: [],
        });
      }
    }

    chapters.sort((a, b) => naturalCollator.compare(a.id, b.id));
    if (chapters.length === 0) continue;

    if (!coverUrl) {
      const firstImageChapter = chapters.find((ch) => ch.type === 'images' && ch.pages.length > 0);
      if (firstImageChapter) {
        coverUrl = firstImageChapter.pages[0];
      }
    }

    mangas.push({
      id: mangaSlug,
      source: 'hosted',
      title: meta.title || prettifyName(mangaSlug),
      author: meta.author || 'Autor desconocido',
      description: meta.description || '',
      genres: Array.isArray(meta.genres) ? meta.genres : [],
      status: meta.status || 'En curso',
      language: meta.language || 'Español',
      cover: coverUrl,
      chapterCount: chapters.length,
      chapters,
    });
  }

  mangas.sort((a, b) => naturalCollator.compare(a.title, b.title));

  const catalog = {
    generatedAt: new Date().toISOString(),
    totalMangas: mangas.length,
    mangas,
  };

  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(catalog, null, 2), 'utf-8');
  console.log(`[index-mangas] Catálogo generado: ${mangas.length} serie(s).`);
}

scanMangas();

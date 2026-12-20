# Koma

Lector web de manga y cómic **local-first**, ligero y sin servidor. Importa archivos `.cbz`, `.zip` o carpetas completas de imágenes directamente en tu navegador: todo se guarda de forma local mediante **IndexedDB** para que tu biblioteca, portadas, favoritos y progreso de lectura persistan entre sesiones sin subir archivos a ningún servidor.

**Demo en vivo:** `https://zeric99.github.io/koma-reader/`

## Características

- **Biblioteca local persistente (IndexedDB):** importa archivos `.cbz` / `.zip` individuales, múltiples capítulos a la vez o carpetas completas con subcarpetas. Las portadas y metadatos se extraen automáticamente y pueden editarse en local.
- **3 modos de lectura:** Cascada / Webtoon (scroll vertical continuo), Manga tradicional (Derecha → Izquierda) y Cómic (Izquierda → Derecha).
- **Vista en doble página (Spread):** modo de doble página en escritorio respetando el sentido de lectura (RTL y LTR).
- **Progreso automático:** guarda el último capítulo y la página exacta, marca capítulos como leídos y permite filtrar por leídos, no leídos o favoritos.
- **Lectura nocturna:** fondos OLED, Tinta y Sepia, atenuador de brillo integrado (`35%–100%`), zoom y ajuste de imagen.
- **Móvil y escritorio:** gestos táctiles, zonas de toque, ocultación automática de controles, atajos de teclado (`←`, `→`, `Space`, `F`, `S`, `Esc`) y soporte PWA.
- **Volumen de muestra integrado:** incluye una guía interactiva de 6 páginas sin copyright para probar todos los modos del lector al instante.

## Uso en local

```bash
npm install
npm run dev
```

Para generar la compilación estática en `docs/` (lista para GitHub Pages):

```bash
npm run build
```

## Autoalojar tu propio catálogo (opcional)

Además de importar archivos desde el navegador, si clonas el repositorio puedes servir tus propias carpetas estáticas colocando las series dentro de `public/mangas/`:

```text
public/mangas/
  mi-serie/
    cover.jpg          (opcional)
    info.json          (opcional: title, author, description, status)
    Capitulo 01/
      001.webp
      002.webp
    Capitulo 02.cbz
```

Al ejecutar `npm run build`, `scripts/index-mangas.mjs` genera `public/mangas/catalog.json` automáticamente y compila el sitio en `docs/`.

## Stack

- React 18 + Vite
- Tailwind CSS
- JSZip (descompresión `.cbz` / `.zip` en cliente)
- IndexedDB + LocalStorage (persistencia local sin backend)
- Lucide Icons

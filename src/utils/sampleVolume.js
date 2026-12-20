/**
 * Original, copyright-free sample volume ("Guía de Lectura · Koma")
 * rendered as crisp monochrome editorial manga-grid pages so visitors
 * can test every reader mode immediately without needing a local .cbz file.
 */

function svgToDataUrl(svg) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

function makePage({ pageNum, total, title, subtitle, panels }) {
  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 1320" width="900" height="1320">
  <rect width="900" height="1320" fill="#f3f1ec"/>
  <rect x="44" y="44" width="812" height="1232" fill="none" stroke="#121214" stroke-width="3"/>

  <!-- Running header -->
  <text x="68" y="88" font-family="system-ui, -apple-system, sans-serif" font-size="18" font-weight="700" letter-spacing="3" fill="#6f6c66">KOMA · VOLUMEN DE MUESTRA</text>
  <text x="832" y="88" text-anchor="end" font-family="ui-monospace, monospace" font-size="18" font-weight="600" fill="#121214">${String(pageNum).padStart(2, '0')} / ${String(total).padStart(2, '0')}</text>
  <line x1="68" y1="106" x2="832" y2="106" stroke="#121214" stroke-width="1.5"/>

  <!-- Page Title -->
  <text x="68" y="168" font-family="system-ui, -apple-system, sans-serif" font-size="42" font-weight="800" fill="#121214">${title}</text>
  <text x="68" y="204" font-family="system-ui, -apple-system, sans-serif" font-size="20" fill="#52504c">${subtitle}</text>

  ${panels}

  <!-- Running footer -->
  <line x1="68" y1="1218" x2="832" y2="1218" stroke="#121214" stroke-width="1.5"/>
  <text x="68" y="1252" font-family="ui-monospace, monospace" font-size="15" fill="#6f6c66">LOCAL-FIRST · ZERO SERVER · INDEXEDDB</text>
  <text x="832" y="1252" text-anchor="end" font-family="ui-monospace, monospace" font-size="15" fill="#d9483b">PÁGINA ${pageNum}</text>
</svg>`;
  return svgToDataUrl(svg);
}

const COVER_SVG = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 900" width="600" height="900">
  <rect width="600" height="900" fill="#141417"/>
  <rect x="34" y="34" width="532" height="832" fill="none" stroke="#f3f1ec" stroke-opacity="0.16" stroke-width="2"/>

  <!-- Geometric Koma panel motif -->
  <rect x="76" y="110" width="448" height="175" rx="6" fill="#f3f1ec"/>
  <rect x="76" y="305" width="188" height="225" rx="6" fill="#d9483b"/>
  <rect x="284" y="305" width="240" height="225" rx="6" fill="#232329" stroke="#f3f1ec" stroke-opacity="0.2" stroke-width="2"/>

  <!-- Panel indices -->
  <text x="102" y="152" font-family="ui-monospace, monospace" font-size="18" font-weight="600" fill="#141417">01</text>
  <text x="102" y="348" font-family="ui-monospace, monospace" font-size="18" font-weight="600" fill="#f3f1ec">02</text>
  <text x="310" y="348" font-family="ui-monospace, monospace" font-size="18" font-weight="600" fill="#c8c4bc">03</text>

  <!-- Title block -->
  <text x="76" y="655" font-family="system-ui, -apple-system, sans-serif" font-size="56" font-weight="800" letter-spacing="-1.5" fill="#f3f1ec">KOMA</text>
  <text x="76" y="700" font-family="system-ui, -apple-system, sans-serif" font-size="22" font-weight="500" fill="#c8c4bc">Guía interactiva de lectura</text>
  <line x1="76" y1="736" x2="524" y2="736" stroke="#f3f1ec" stroke-opacity="0.16" stroke-width="1.5"/>
  <text x="76" y="778" font-family="ui-monospace, monospace" font-size="16" fill="#98948c">VOL. 00 · MUESTRA DE PRUEBA</text>
  <text x="76" y="812" font-family="ui-monospace, monospace" font-size="15" fill="#d9483b">6 PÁGINAS · SIN COPYRIGHT</text>
</svg>
`);

const SAMPLE_PAGES = [
  makePage({
    pageNum: 1,
    total: 6,
    title: 'Tu biblioteca, en tu dispositivo',
    subtitle: 'Sin cuentas, sin servidores y sin subir tus archivos a la nube.',
    panels: `
      <rect x="68" y="244" width="764" height="400" fill="#121214"/>
      <text x="106" y="328" font-family="ui-monospace, monospace" font-size="18" fill="#d9483b">01 · ARQUITECTURA LOCAL-FIRST</text>
      <text x="106" y="392" font-family="system-ui, -apple-system, sans-serif" font-size="36" font-weight="700" fill="#f3f1ec">Arrastra tus .CBZ, .ZIP o carpetas.</text>
      <text x="106" y="444" font-family="system-ui, -apple-system, sans-serif" font-size="24" fill="#c8c4bc">Koma indexa portadas y capítulos en IndexedDB</text>
      <text x="106" y="480" font-family="system-ui, -apple-system, sans-serif" font-size="24" fill="#c8c4bc">para que tu colección siga ahí al volver.</text>
      <rect x="106" y="534" width="220" height="54" rx="8" fill="#d9483b"/>
      <text x="216" y="568" text-anchor="middle" font-family="ui-monospace, monospace" font-size="18" font-weight="600" fill="#f3f1ec">100% PRIVADO</text>

      <rect x="68" y="672" width="368" height="510" fill="#ffffff" stroke="#121214" stroke-width="3"/>
      <text x="100" y="726" font-family="ui-monospace, monospace" font-size="16" font-weight="600" fill="#6f6c66">FORMATOS COMPATIBLES</text>
      <text x="100" y="792" font-family="ui-monospace, monospace" font-size="34" font-weight="700" fill="#121214">.CBZ / .ZIP</text>
      <text x="100" y="846" font-family="ui-monospace, monospace" font-size="34" font-weight="700" fill="#121214">WEBP / PNG</text>
      <text x="100" y="900" font-family="ui-monospace, monospace" font-size="34" font-weight="700" fill="#121214">JPG / AVIF</text>
      <text x="100" y="974" font-family="system-ui, -apple-system, sans-serif" font-size="21" fill="#52504c">Soporta carpetas enteras con</text>
      <text x="100" y="1006" font-family="system-ui, -apple-system, sans-serif" font-size="21" fill="#52504c">subcarpetas de capítulos o</text>
      <text x="100" y="1038" font-family="system-ui, -apple-system, sans-serif" font-size="21" fill="#52504c">múltiples .cbz en un solo paso.</text>

      <rect x="464" y="672" width="368" height="510" fill="#e9e5dc" stroke="#121214" stroke-width="3"/>
      <text x="496" y="726" font-family="ui-monospace, monospace" font-size="16" font-weight="600" fill="#6f6c66">PROGRESO AUTOMÁTICO</text>
      <text x="496" y="796" font-family="system-ui, -apple-system, sans-serif" font-size="30" font-weight="800" fill="#121214">Retoma justo en la</text>
      <text x="496" y="836" font-family="system-ui, -apple-system, sans-serif" font-size="30" font-weight="800" fill="#121214">página exacta.</text>
      <rect x="496" y="886" width="304" height="14" rx="7" fill="#d4cfc4"/>
      <rect x="496" y="886" width="214" height="14" rx="7" fill="#d9483b"/>
      <text x="496" y="934" font-family="ui-monospace, monospace" font-size="17" fill="#52504c">CAP. 04 · PÁG. 14 / 20</text>
      <text x="496" y="1010" font-family="system-ui, -apple-system, sans-serif" font-size="20" fill="#52504c">Marca capítulos como leídos</text>
      <text x="496" y="1040" font-family="system-ui, -apple-system, sans-serif" font-size="20" fill="#52504c">automáticamente al llegar</text>
      <text x="496" y="1070" font-family="system-ui, -apple-system, sans-serif" font-size="20" fill="#52504c">a la última página.</text>
    `,
  }),
  makePage({
    pageNum: 2,
    total: 6,
    title: 'Tres modos de lectura',
    subtitle: 'Abre el botón de ajustes arriba a la derecha para probarlos ahora mismo.',
    panels: `
      <rect x="68" y="244" width="764" height="284" fill="#ffffff" stroke="#121214" stroke-width="3"/>
      <text x="104" y="302" font-family="ui-monospace, monospace" font-size="16" font-weight="600" fill="#d9483b">MODO 01 · CASCADA / WEBTOON</text>
      <text x="104" y="360" font-family="system-ui, -apple-system, sans-serif" font-size="34" font-weight="800" fill="#121214">Scroll vertical continuo</text>
      <text x="104" y="408" font-family="system-ui, -apple-system, sans-serif" font-size="22" fill="#52504c">Ideal para móvil y webtoons. Puedes activar o desactivar el</text>
      <text x="104" y="440" font-family="system-ui, -apple-system, sans-serif" font-size="22" fill="#52504c">margen entre páginas y ajustar el ancho máximo con el zoom.</text>

      <rect x="68" y="556" width="764" height="284" fill="#121214"/>
      <text x="104" y="614" font-family="ui-monospace, monospace" font-size="16" font-weight="600" fill="#d9483b">MODO 02 · MANGA (DERECHA → IZQUIERDA)</text>
      <text x="104" y="672" font-family="system-ui, -apple-system, sans-serif" font-size="34" font-weight="800" fill="#f3f1ec">Lectura japonesa tradicional</text>
      <text x="104" y="720" font-family="system-ui, -apple-system, sans-serif" font-size="22" fill="#c8c4bc">Toca el borde izquierdo o pulsa ← para avanzar de página.</text>
      <text x="104" y="752" font-family="system-ui, -apple-system, sans-serif" font-size="22" fill="#c8c4bc">En escritorio puedes activar el modo Doble Página (Spread).</text>

      <rect x="68" y="868" width="764" height="314" fill="#e9e5dc" stroke="#121214" stroke-width="3"/>
      <text x="104" y="926" font-family="ui-monospace, monospace" font-size="16" font-weight="600" fill="#121214">MODO 03 · CÓMIC (IZQUIERDA → DERECHA)</text>
      <text x="104" y="984" font-family="system-ui, -apple-system, sans-serif" font-size="34" font-weight="800" fill="#121214">Paginado occidental clásico</text>
      <text x="104" y="1032" font-family="system-ui, -apple-system, sans-serif" font-size="22" fill="#52504c">Toca el borde derecho o desliza hacia la izquierda para avanzar.</text>
      <text x="104" y="1064" font-family="system-ui, -apple-system, sans-serif" font-size="22" fill="#52504c">Toca el centro de cualquier página para ocultar o mostrar el HUD.</text>
    `,
  }),
  makePage({
    pageNum: 3,
    total: 6,
    title: 'Vista en doble página',
    subtitle: 'En pantallas anchas, activa "Doble página" en modo Manga o Cómic.',
    panels: `
      <rect x="68" y="244" width="372" height="580" fill="#121214"/>
      <rect x="460" y="244" width="372" height="580" fill="#ffffff" stroke="#121214" stroke-width="3"/>
      <text x="254" y="500" text-anchor="middle" font-family="ui-monospace, monospace" font-size="68" font-weight="700" fill="#f3f1ec">04</text>
      <text x="254" y="554" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="22" fill="#98948c">Página izquierda (RTL)</text>
      <text x="646" y="500" text-anchor="middle" font-family="ui-monospace, monospace" font-size="68" font-weight="700" fill="#121214">03</text>
      <text x="646" y="554" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="22" fill="#6f6c66">Página derecha (RTL)</text>

      <rect x="68" y="854" width="764" height="328" fill="#ffffff" stroke="#121214" stroke-width="3"/>
      <text x="104" y="914" font-family="ui-monospace, monospace" font-size="16" font-weight="600" fill="#d9483b">ORDEN AUTOMÁTICO</text>
      <text x="104" y="974" font-family="system-ui, -apple-system, sans-serif" font-size="30" font-weight="700" fill="#121214">Respeta el sentido de lectura</text>
      <text x="104" y="1026" font-family="system-ui, -apple-system, sans-serif" font-size="22" fill="#52504c">En Manga (RTL), la página actual se coloca a la derecha y la</text>
      <text x="104" y="1060" font-family="system-ui, -apple-system, sans-serif" font-size="22" fill="#52504c">siguiente a la izquierda, igual que un tomo impreso abierto.</text>
    `,
  }),
  makePage({
    pageNum: 4,
    total: 6,
    title: 'Atajos de teclado y gestos',
    subtitle: 'Navegación rápida pensada tanto para escritorio como para móvil.',
    panels: `
      <rect x="68" y="244" width="764" height="520" fill="#ffffff" stroke="#121214" stroke-width="3"/>
      <text x="104" y="304" font-family="ui-monospace, monospace" font-size="16" font-weight="600" fill="#6f6c66">ESCRITORIO</text>

      <rect x="104" y="344" width="110" height="54" rx="8" fill="#121214"/>
      <text x="159" y="378" text-anchor="middle" font-family="ui-monospace, monospace" font-size="22" font-weight="600" fill="#f3f1ec">← / →</text>
      <text x="244" y="379" font-family="system-ui, -apple-system, sans-serif" font-size="24" fill="#121214">Página anterior o siguiente (según dirección)</text>

      <rect x="104" y="424" width="110" height="54" rx="8" fill="#121214"/>
      <text x="159" y="458" text-anchor="middle" font-family="ui-monospace, monospace" font-size="20" font-weight="600" fill="#f3f1ec">Space</text>
      <text x="244" y="459" font-family="system-ui, -apple-system, sans-serif" font-size="24" fill="#121214">Avanzar página en modos paginados</text>

      <rect x="104" y="504" width="110" height="54" rx="8" fill="#121214"/>
      <text x="159" y="538" text-anchor="middle" font-family="ui-monospace, monospace" font-size="22" font-weight="600" fill="#f3f1ec">F</text>
      <text x="244" y="539" font-family="system-ui, -apple-system, sans-serif" font-size="24" fill="#121214">Activar o salir de pantalla completa</text>

      <rect x="104" y="584" width="110" height="54" rx="8" fill="#121214"/>
      <text x="159" y="618" text-anchor="middle" font-family="ui-monospace, monospace" font-size="22" font-weight="600" fill="#f3f1ec">S</text>
      <text x="244" y="619" font-family="system-ui, -apple-system, sans-serif" font-size="24" fill="#121214">Abrir o cerrar el panel de ajustes</text>

      <rect x="104" y="664" width="110" height="54" rx="8" fill="#d9483b"/>
      <text x="159" y="698" text-anchor="middle" font-family="ui-monospace, monospace" font-size="20" font-weight="600" fill="#f3f1ec">Esc</text>
      <text x="244" y="699" font-family="system-ui, -apple-system, sans-serif" font-size="24" fill="#121214">Cerrar ajustes o volver a la ficha</text>

      <rect x="68" y="796" width="764" height="386" fill="#121214"/>
      <text x="104" y="856" font-family="ui-monospace, monospace" font-size="16" font-weight="600" fill="#d9483b">MÓVIL Y TABLET</text>
      <text x="104" y="920" font-family="system-ui, -apple-system, sans-serif" font-size="30" font-weight="700" fill="#f3f1ec">Zonas táctiles y deslizamiento</text>
      <text x="104" y="974" font-family="system-ui, -apple-system, sans-serif" font-size="22" fill="#c8c4bc">• Desliza horizontalmente para cambiar de página</text>
      <text x="104" y="1016" font-family="system-ui, -apple-system, sans-serif" font-size="22" fill="#c8c4bc">• El HUD se oculta automáticamente al hacer scroll</text>
      <text x="104" y="1058" font-family="system-ui, -apple-system, sans-serif" font-size="22" fill="#c8c4bc">• Instalable como PWA en iOS y Android</text>
    `,
  }),
  makePage({
    pageNum: 5,
    total: 6,
    title: 'Lectura nocturna cuidada',
    subtitle: 'Ajusta el brillo directamente sobre las páginas y elige el fondo del visor.',
    panels: `
      <rect x="68" y="244" width="238" height="440" fill="#000000"/>
      <text x="187" y="470" text-anchor="middle" font-family="ui-monospace, monospace" font-size="22" font-weight="600" fill="#f3f1ec">OLED</text>
      <text x="187" y="506" text-anchor="middle" font-family="ui-monospace, monospace" font-size="16" fill="#6f6c66">#000000</text>

      <rect x="331" y="244" width="238" height="440" fill="#141416"/>
      <text x="450" y="470" text-anchor="middle" font-family="ui-monospace, monospace" font-size="22" font-weight="600" fill="#f3f1ec">TINTA</text>
      <text x="450" y="506" text-anchor="middle" font-family="ui-monospace, monospace" font-size="16" fill="#98948c">#141416</text>

      <rect x="594" y="244" width="238" height="440" fill="#211d18"/>
      <text x="713" y="470" text-anchor="middle" font-family="ui-monospace, monospace" font-size="22" font-weight="600" fill="#f3f1ec">SEPIA</text>
      <text x="713" y="506" text-anchor="middle" font-family="ui-monospace, monospace" font-size="16" fill="#c8c4bc">#211D18</text>

      <rect x="68" y="718" width="764" height="464" fill="#ffffff" stroke="#121214" stroke-width="3"/>
      <text x="104" y="782" font-family="ui-monospace, monospace" font-size="16" font-weight="600" fill="#d9483b">ATENUADOR DE BRILLO</text>
      <text x="104" y="846" font-family="system-ui, -apple-system, sans-serif" font-size="34" font-weight="800" fill="#121214">Reduce el contraste en la oscuridad</text>
      <text x="104" y="900" font-family="system-ui, -apple-system, sans-serif" font-size="22" fill="#52504c">Las páginas blancas de manga pueden resultar intensas de noche.</text>
      <text x="104" y="936" font-family="system-ui, -apple-system, sans-serif" font-size="22" fill="#52504c">El control de brillo baja la luminosidad hasta el 35% sin afectar</text>
      <text x="104" y="972" font-family="system-ui, -apple-system, sans-serif" font-size="22" fill="#52504c">al resto de tu pantalla.</text>
      <rect x="104" y="1038" width="692" height="16" rx="8" fill="#e5e1d8"/>
      <rect x="104" y="1038" width="460" height="16" rx="8" fill="#121214"/>
      <circle cx="564" cy="1046" r="18" fill="#d9483b" stroke="#ffffff" stroke-width="4"/>
    `,
  }),
  makePage({
    pageNum: 6,
    total: 6,
    title: 'Listo para tus propios tomos',
    subtitle: 'Vuelve a la biblioteca e importa cualquier .cbz, .zip o carpeta.',
    panels: `
      <rect x="68" y="244" width="764" height="620" fill="#121214"/>
      <text x="450" y="456" text-anchor="middle" font-family="ui-monospace, monospace" font-size="20" letter-spacing="4" fill="#d9483b">FIN DE LA MUESTRA</text>
      <text x="450" y="544" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="56" font-weight="800" fill="#f3f1ec">Empieza tu colección</text>
      <text x="450" y="610" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="24" fill="#c8c4bc">Todo se guarda en tu navegador. También puedes</text>
      <text x="450" y="646" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="24" fill="#c8c4bc">clonar el repositorio y autoalojar tus series.</text>

      <rect x="68" y="896" width="764" height="286" fill="#ffffff" stroke="#121214" stroke-width="3"/>
      <text x="104" y="960" font-family="ui-monospace, monospace" font-size="16" font-weight="600" fill="#6f6c66">CONSEJO RÁPIDO</text>
      <text x="104" y="1020" font-family="system-ui, -apple-system, sans-serif" font-size="26" font-weight="700" fill="#121214">¿Tienes varios capítulos de una misma serie?</text>
      <text x="104" y="1068" font-family="system-ui, -apple-system, sans-serif" font-size="22" fill="#52504c">Arrastra la carpeta completa o selecciona varios .cbz a la vez.</text>
      <text x="104" y="1102" font-family="system-ui, -apple-system, sans-serif" font-size="22" fill="#52504c">Koma los ordenará automáticamente y extraerá la portada.</text>
    `,
  }),
];

export function createSampleManga() {
  return {
    id: 'koma-sample-guide',
    source: 'sample',
    title: 'Guía de Lectura · Koma',
    author: 'Volumen de muestra',
    description:
      'Tomo interactivo de 6 páginas incluido para probar el lector, los modos de dirección (Cascada, Manga RTL, Cómic LTR), la doble página y el atenuador nocturno sin necesidad de archivos propios.',
    genres: ['Guía', 'Muestra'],
    status: 'Muestra',
    language: 'Español',
    cover: COVER_SVG,
    chapterCount: 1,
    chapters: [
      {
        id: 'sample-ch-01',
        title: 'Capítulo 00 · Introducción',
        type: 'images',
        pageCount: SAMPLE_PAGES.length,
        pages: SAMPLE_PAGES,
      },
    ],
  };
}

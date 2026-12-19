# Radio San Cristóbal · radio.com.ve

Edición local del directorio de radio.com.ve dedicada a **San Cristóbal, Táchira**. Reúne las 26 emisoras de la ciudad y la señal en línea de **Radio Impacto Digital** en tarjetas con su nombre, frecuencia y logotipo, y las reproduce en vivo desde un reproductor siempre visible.

![Vista previa de Radio San Cristóbal en escritorio](docs/preview-desktop.png)

## Publicación

El sitio se publica con **GitHub Pages** desde la rama `main`:

**https://moralex74ve.github.io/emisoras-sancristobal/**

No requiere compilación. GitHub Pages sirve `index.html` y la carpeta `assets/` tal como están; `.nojekyll` evita que el generador de Jekyll procese el contenido.

## Indexación

- `robots.txt` permite el rastreo y apunta al sitemap.
- `sitemap.xml` declara la portada y las 27 fichas de emisoras.
- `googledf254dc88e2d697d.html` es el archivo de verificación de Google Search Console.
- `index.html` incluye `robots`, `canonical`, `og:url`, `og:image`, `twitter:card` y el enlace al sitemap.
- La imagen para compartir es un JPEG de **1200 × 630** (`assets/og-cover.jpg`, menos de 300 KB) compatible con WhatsApp, Facebook, X y LinkedIn; se usa en la portada y en las 27 fichas.
- Hay favicon SVG, ICO y PNG, icono táctil de Apple, iconos de 192/512 px y un `site.webmanifest` para instalación y resultados de búsqueda.
- La portada y cada ficha incluyen datos estructurados JSON-LD (`WebSite`, `CollectionPage`, `ItemList`, `RadioStation`, `BreadcrumbList` y `FAQPage`).
- El índice «Todas las emisoras, una por una» enlaza las 27 fichas desde la portada, y las preguntas frecuentes aportan contenido específico sobre las radios de San Cristóbal.
- Cada emisora tiene una ficha propia en `emisoras/<id>/` con título, descripción, URL canónica y datos estructurados únicos.

### Generar las fichas y el sitemap

Las fichas, el índice de portada, las preguntas frecuentes estructuradas y el sitemap se generan desde `assets/js/data.js`:

```bash
npm run build:seo
npm run check
```

No edites a mano el contenido situado entre los marcadores `SEO-*` de `index.html`: se reemplaza al ejecutar `build:seo`.

## Lo que incluye

- **27 emisoras reales**: 21 en FM, 2 en AM y 4 en línea. Son las 26 de San Cristóbal (que incluyen 3 señales en línea) más Radio Impacto Digital.
- **Tarjetas con identidad propia**: logotipo, nombre, frecuencia, tipo de señal y color extraído de la emisora.
- **Reproductor fijo** con logotipo de la emisora seleccionada, estado de la señal, play/pausa, anterior/siguiente, favoritos y volumen.
- **Búsqueda instantánea** por nombre, frecuencia o alias, sin distinguir mayúsculas ni tildes.
- **Filtros**: todas, favoritas, FM, AM y en línea.
- **Favoritas persistentes** y volumen recordado en el navegador.
- **Enlaces directos**: `/?emisora=imaginacion` abre la emisora indicada.
- **Estados claros** de conexión, pausa y error; si una señal falla, se puede reintentar o elegir otra.
- **Diseño adaptable** para escritorio, tableta y móvil; navegación por teclado y anuncios para lectores de pantalla.
- **Sin dependencias externas ni paso de compilación**. Las fuentes y los logotipos se sirven localmente.

## Cómo ejecutarlo

Se necesita Node.js 18 o superior.

```bash
npm run dev
```

Abre <http://127.0.0.1:4173>. También se puede usar `npm start` o `node server.mjs`. El puerto se puede cambiar con la variable de entorno `PORT`.

Para comprobar la integridad del catálogo y de los activos:

```bash
npm run check
```

## Atajos y uso

- Pulsa `/` para ir al buscador.
- Pulsa `K` para reproducir o pausar la emisora seleccionada.
- Haz clic en una tarjeta para seleccionarla y reproducirla; la misma tarjeta pausa o reanuda si ya está activa.
- El corazón de cada tarjeta (y el del reproductor) guarda la emisora en Favoritas.
- Los botones anterior y siguiente recorren las emisoras visibles según el filtro o la búsqueda actual.

## Estructura

```text
index.html                  Marcado semántico y reproductor
assets/css/styles.css       Sistema visual, estados y adaptación móvil
assets/js/data.js           Catálogo curado de las 27 emisoras
assets/js/app.js            Interacción, audio, filtros, favoritos y accesibilidad
assets/stations/            Logotipos optimizados en WebP
assets/stations/thumbs/     Miniaturas para tarjetas y fichas relacionadas
assets/fonts/               Manrope e Instrument Serif (WOFF2)
assets/favicon.svg          Icono del sitio
assets/icons/               Favicon PNG, icono táctil e iconos de app
assets/og-cover.jpg         Imagen social JPEG de 1200 × 630
assets/css/station.css      Estilos de las fichas individuales
emisoras/                   Fichas estáticas de las 27 emisoras
site.webmanifest            Manifiesto de la aplicación web
favicon.ico                 Icono clásico multirresolución
robots.txt                  Reglas de rastreo para buscadores
sitemap.xml                 Mapa del sitio (portada + 27 fichas)
server.mjs                  Servidor estático local sin dependencias
scripts/check.mjs           Comprobación del catálogo y sus activos
scripts/build-seo.mjs       Generador de fichas, índice, JSON-LD y sitemap
docs/PROVENANCE.md          Procedencia de datos y logotipos
```

## Datos y señales

El listado de partida y las señales en vivo provienen del directorio de [radio.com.ve para Imaginación 96.1 FM](https://radio.com.ve/imaginacion-96.1fm-san-cristobal-tachira). Se filtraron las emisoras cuya localidad es San Cristóbal, Táchira. Cuando el logotipo del directorio era el marcador genérico, se sustituyó por el logotipo publicado por la propia emisora. Además, se añadió **Radio Impacto Digital** a partir de su [sitio oficial](https://impactodigitalfm.com/), con su logotipo y su señal en línea. En [docs/PROVENANCE.md](docs/PROVENANCE.md) se detallan las fuentes.

La disponibilidad de cada transmisión depende de la emisora y de la red del oyente. La aplicación no reemite ni aloja audio: conecta el elemento `<audio>` del navegador con la URL pública de cada señal. Los nombres, logotipos y señales pertenecen a sus respectivos titulares.

## Notas técnicas

- Aplicación estática con JavaScript sin marcos ni dependencias de ejecución.
- Fuentes locales para evitar peticiones a terceros y saltos de diseño.
- Se respeta `prefers-reduced-motion` y el foco visible; los estados del reproductor se sincronizan con `aria-live`.
- Los favoritos y el volumen se guardan solo en el navegador del oyente.

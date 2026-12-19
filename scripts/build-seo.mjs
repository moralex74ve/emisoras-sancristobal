import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BASE = "https://moralex74ve.github.io/emisoras-sancristobal";
const SITE_NAME = "Radio San Cristóbal";
const HOME_TITLE = "Emisoras de San Cristóbal, Táchira en vivo | Radio San Cristóbal";
const HOME_DESCRIPTION =
  "Escucha en vivo las 26 emisoras de San Cristóbal, Táchira y Radio Impacto Digital. 27 señales, sus logotipos y un reproductor fácil de usar.";
const date = (() => {
  const now = new Date();
  const pad = (value) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
})();

const dataSource = readFileSync(resolve(root, "assets/js/data.js"), "utf8");
const sandbox = { window: {} };
vm.runInNewContext(dataSource, sandbox, { filename: "assets/js/data.js" });
const stations = Array.from(sandbox.window.RADIO_STATIONS || []);
if (stations.length !== 27) throw new Error(`Se esperaban 27 emisoras; hay ${stations.length}.`);

const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (character) => {
    const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
    return entities[character];
  });

const normalize = (value) =>
  String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

const isOnline = (station) => station.band === "ONLINE";
const frequencyLabel = (station) => (isOnline(station) ? "En línea" : `${station.frequency} ${station.band}`);
const locationFull = (station) => station.location || "San Cristóbal, Táchira";
const locationShort = (station) => station.location || "San Cristóbal";
const stationHeading = (station) =>
  isOnline(station) ? `${station.name} en vivo` : `${station.name} ${frequencyLabel(station)} en vivo`;

function primaryAlias(station) {
  const raw = String(station.alias || "").split(",")[0].trim();
  if (!raw) return "";
  const comparable = normalize(raw);
  const names = [normalize(station.name), normalize(`Radio ${station.name}`)];
  return names.includes(comparable) ? "" : raw;
}

function secondaryAlias(station) {
  if (station.slogan) return "";
  return primaryAlias(station);
}

function stationSeoTitle(station) {
  if (station.slogan) return `${station.name} en vivo | ${station.slogan}`;
  return `${stationHeading(station)} | ${locationFull(station)}`;
}

function stationDescription(station) {
  if (station.id === "impacto-digital") {
    return "Escucha Radio Impacto Digital en vivo, «La Radio del Pueblo de Dios». Señal cristiana en línea disponible las 24 horas, con logotipo y acceso directo.";
  }
  if (isOnline(station)) {
    return `Escucha ${station.name} en vivo, señal en línea de ${locationFull(station)}. Logotipo, datos y acceso directo en Radio San Cristóbal.`;
  }
  return `Escucha ${station.name} ${frequencyLabel(station)} en vivo desde ${locationFull(station)}. Logotipo, datos y acceso directo en Radio San Cristóbal.`;
}

function stationLead(station) {
  if (station.id === "impacto-digital") {
    return "Radio Impacto Digital es «La Radio del Pueblo de Dios»: una emisora cristiana que transmite por internet las 24 horas. Escucha su señal en vivo y consulta su logotipo y datos en esta ficha.";
  }
  if (isOnline(station)) {
    return `${station.name} es una emisora en línea de ${locationFull(station)}. Esta ficha reúne su logotipo, sus datos y un acceso directo para escuchar la señal en vivo.`;
  }
  return `${station.name} transmite en el ${frequencyLabel(station)} desde ${locationFull(station)}. Esta ficha reúne su logotipo, sus datos y un acceso directo para escuchar la señal en vivo.`;
}

function stationStory(station) {
  const paragraphs = [];

  if (station.id === "impacto-digital") {
    paragraphs.push(
      'Radio Impacto Digital se presenta como «La Radio del Pueblo de Dios». En su <a href="https://impactodigitalfm.com/" target="_blank" rel="noopener noreferrer">sitio oficial</a> se describe como una emisora cristiana que transmite por internet las 24 horas, con música, predicaciones y mensajes de fe.',
    );
  } else if (isOnline(station)) {
    paragraphs.push(
      `${escapeHtml(station.name)} forma parte de las señales en línea de ${escapeHtml(locationFull(station))} reunidas en Radio San Cristóbal. Esta ficha reúne su logotipo, sus datos básicos y un acceso directo al reproductor para escucharla desde el navegador.`,
    );
  } else {
    paragraphs.push(
      `${escapeHtml(station.name)} se sintoniza en el ${escapeHtml(frequencyLabel(station))} desde ${escapeHtml(locationFull(station))}. En esta ficha encontrarás su logotipo y la información básica de la emisora; el audio se abre en el reproductor principal de Radio San Cristóbal.`,
    );
  }

  const alias = secondaryAlias(station);
  if (alias) paragraphs.push(`También es conocida como ${escapeHtml(alias)}.`);

  const listenHref = `../../?emisora=${station.id}`;
  const story = [
    `<h2>${escapeHtml(station.name)}, ${escapeHtml(frequencyLabel(station))}, en directo</h2>`,
    ...paragraphs.map((paragraph) => `<p>${paragraph}</p>`),
    `<h2>Cómo escuchar ${escapeHtml(station.name)} en vivo</h2>`,
    `<p>Pulsa <a href="${listenHref}">Escuchar ${escapeHtml(station.name)} en vivo</a> para abrir Radio San Cristóbal con esta emisora ya seleccionada. El reproductor aparecerá en la parte inferior y mostrará su logotipo junto a los controles de reproducción, volumen y favoritos.</p>`,
    `<p>También puedes volver al <a href="../../#directorio">directorio completo de emisoras</a>, buscar por nombre o frecuencia y filtrar entre FM, AM y señales en línea. No hace falta crear una cuenta ni instalar aplicaciones.</p>`,
    `<h2>Disponibilidad de la señal</h2>`,
    `<p>La emisión se reproduce directamente desde la señal pública de la emisora. La disponibilidad depende de la propia estación y de tu conexión: si el audio no responde, vuelve a intentarlo o elige otra emisora del directorio.</p>`,
    `<p class="station-detail-note">Radio San Cristóbal no aloja ni reemite el audio: solo enlaza la señal en vivo. Los nombres, logotipos y señales pertenecen a sus respectivos titulares.</p>`,
  ];
  return story.join("\n          ");
}

function relatedStations(station) {
  const currentIndex = stations.findIndex((item) => item.id === station.id);
  const sameBand = stations
    .filter((item) => item.id !== station.id && item.band === station.band)
    .map((item) => ({ item, distance: Math.abs(stations.findIndex((candidate) => candidate.id === item.id) - currentIndex) }))
    .sort((a, b) => a.distance - b.distance)
    .map(({ item }) => item);
  const result = sameBand.slice(0, 3);
  for (const item of stations) {
    if (result.length >= 3) break;
    if (item.id !== station.id && !result.some((candidate) => candidate.id === item.id)) result.push(item);
  }
  return result.slice(0, 3);
}

function brandMarkup(href) {
  return `<a class="brand" href="${href}">
          <span class="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="2.3" fill="currentColor"></circle>
              <path d="M7.4 7.4a6.5 6.5 0 0 0 0 9.2M16.6 7.4a6.5 6.5 0 0 1 0 9.2M4.6 4.6a10.5 10.5 0 0 0 0 14.8M19.4 4.6a10.5 10.5 0 0 1 0 14.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"></path>
            </svg>
          </span>
          <span class="brand-copy">
            <strong>radio<span>.com.ve</span></strong>
            <small>San Cristóbal · Táchira</small>
          </span>
        </a>`;
}

function stationHeader() {
  return `<header class="site-header" id="inicio">
      <div class="container header-inner">
        ${brandMarkup("../../")}
        <nav class="main-nav" aria-label="Navegación principal">
          <a href="../../">Inicio</a>
          <a href="../../#directorio">Emisoras</a>
          <a href="../../#indice-emisoras">Índice</a>
          <a href="../../#preguntas-frecuentes">Preguntas</a>
        </nav>
        <div class="header-meta" role="group" aria-label="Directorio de radio en vivo">
          <span>${stations.length} emisoras</span>
          <span class="header-dot" aria-hidden="true"></span>
          <span>En vivo</span>
        </div>
      </div>
    </header>`;
}

function stationFooter(station) {
  return `<footer class="site-footer">
      <div class="container footer-main">
        <div class="footer-about">
          ${brandMarkup("../../").replace('class="brand"', 'class="brand brand-footer"')}
          <p>Ficha de ${escapeHtml(station.name)} dentro del directorio de emisoras de San Cristóbal, Táchira.</p>
        </div>
        <nav class="footer-links" aria-label="Enlaces del pie de página">
          <a href="../../#directorio">Todas las emisoras</a>
          <a href="../../#indice-emisoras">Índice de emisoras</a>
          <a href="../../#preguntas-frecuentes">Preguntas frecuentes</a>
          <a href="../../">Radio San Cristóbal</a>
        </nav>
      </div>
      <div class="container footer-bottom">
        <span>© ${new Date().getFullYear()} · ${SITE_NAME}</span>
        <span>Hecho con <span aria-hidden="true">♥</span><span class="sr-only">cariño</span> para el Táchira</span>
      </div>
    </footer>`;
}

function stationFacts(station) {
  const facts = [];
  if (isOnline(station)) {
    facts.push(["Señal", "En línea"]);
  } else {
    facts.push(["Frecuencia", `${frequencyLabel(station)}`]);
    facts.push(["Banda", station.band]);
  }
  facts.push(["Ubicación", locationFull(station)]);
  const alias = primaryAlias(station);
  if (alias && !station.slogan) facts.push(["También conocida como", alias]);
  return facts
    .map(([label, value]) => `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`)
    .join("\n          ");
}

function stationJsonLd(station, canonical) {
  const logoUrl = `${BASE}/assets/stations/${station.id}.webp`;
  const radioStation = {
    "@type": "RadioStation",
    "@id": `${canonical}#station`,
    name: isOnline(station) ? station.name : `${station.name} ${frequencyLabel(station)}`,
    url: canonical,
    logo: {
      "@type": "ImageObject",
      "@id": `${canonical}#logo`,
      url: logoUrl,
      contentUrl: logoUrl,
      caption: `Logotipo de ${station.name}`,
    },
    image: logoUrl,
    description: stationDescription(station),
    inLanguage: "es-VE",
    isPartOf: { "@id": `${BASE}/#website` },
  };
  if (station.slogan) radioStation.alternateName = station.slogan;
  else if (primaryAlias(station)) radioStation.alternateName = primaryAlias(station);
  if (!isOnline(station)) radioStation.broadcastFrequency = frequencyLabel(station);
  radioStation.areaServed =
    station.location === "Venezuela"
      ? { "@type": "Country", name: "Venezuela" }
      : { "@type": "City", name: "San Cristóbal", containedInPlace: { "@type": "AdministrativeArea", name: "Táchira" } };

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${canonical}#webpage`,
        url: canonical,
        name: stationSeoTitle(station),
        description: stationDescription(station),
        isPartOf: { "@id": `${BASE}/#website` },
        inLanguage: "es-VE",
        breadcrumb: { "@id": `${canonical}#breadcrumb` },
        primaryImageOfPage: { "@id": `${canonical}#logo` },
      },
      radioStation,
      {
        "@type": "BreadcrumbList",
        "@id": `${canonical}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Inicio", item: `${BASE}/` },
          { "@type": "ListItem", position: 2, name: "Emisoras", item: `${BASE}/#directorio` },
          { "@type": "ListItem", position: 3, name: stationHeading(station), item: canonical },
        ],
      },
    ],
  };
}

function stationPage(station) {
  const canonical = `${BASE}/emisoras/${station.id}/`;
  const logoPath = `../../assets/stations/${station.id}.webp`;
  const title = stationSeoTitle(station);
  const description = stationDescription(station);
  const ghost = isOnline(station) ? "SC" : station.frequency;
  const bandLabel = isOnline(station) ? "En línea" : station.band;
  const related = relatedStations(station)
    .map(
      (item) => `<li>
              <a href="../${item.id}/">
                <img src="../../assets/stations/thumbs/${item.id}.webp" alt="" width="46" height="46" loading="lazy" decoding="async">
                <span><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(frequencyLabel(item))}</small></span>
              </a>
            </li>`,
    )
    .join("\n            ");
  const jsonLd = JSON.stringify(stationJsonLd(station, canonical)).replace(/</g, "\\u003c");

  return `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}">
    <meta name="robots" content="index, follow">
    <meta name="theme-color" content="#07110f">
    <meta name="color-scheme" content="dark">
    <link rel="canonical" href="${canonical}">
    <meta property="og:type" content="website">
    <meta property="og:locale" content="es_VE">
    <meta property="og:title" content="${escapeHtml(title)}">
    <meta property="og:description" content="${escapeHtml(description)}">
    <meta property="og:url" content="${canonical}">
    <meta property="og:image" content="${BASE}/assets/og-cover.jpg">
    <meta property="og:image:secure_url" content="${BASE}/assets/og-cover.jpg">
    <meta property="og:image:type" content="image/jpeg">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="Radio San Cristóbal: 27 emisoras en vivo en un solo dial">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${escapeHtml(title)}">
    <meta name="twitter:description" content="${escapeHtml(description)}">
    <meta name="twitter:image" content="${BASE}/assets/og-cover.jpg">
    <meta name="twitter:image:alt" content="Radio San Cristóbal: 27 emisoras en vivo en un solo dial">
    <link rel="icon" href="../../assets/favicon.svg" type="image/svg+xml">
    <link rel="icon" href="../../assets/icons/favicon-32x32.png" type="image/png" sizes="32x32">
    <link rel="icon" href="../../assets/icons/favicon-16x16.png" type="image/png" sizes="16x16">
    <link rel="icon" href="../../favicon.ico" sizes="any">
    <link rel="apple-touch-icon" href="../../assets/icons/apple-touch-icon.png" sizes="180x180">
    <link rel="manifest" href="../../site.webmanifest">
    <link rel="preload" href="${logoPath}" as="image" type="image/webp">
    <link rel="preload" href="../../assets/fonts/manrope-normal.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="stylesheet" href="../../assets/css/styles.css">
    <link rel="stylesheet" href="../../assets/css/station.css">
    <script type="application/ld+json">${jsonLd}</script>
  </head>
  <body class="station-detail">
    <a class="skip-link" href="#contenido">Saltar al contenido</a>
    <div class="ambient ambient-one" aria-hidden="true"></div>
    <div class="ambient ambient-two" aria-hidden="true"></div>
    ${stationHeader()}

    <main id="contenido">
      <div class="container station-main">
        <nav class="breadcrumbs" aria-label="Migas de pan">
          <a href="../../">Inicio</a>
          <span aria-hidden="true">/</span>
          <a href="../../#directorio">Emisoras</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">${escapeHtml(station.name)}</span>
        </nav>

        <article class="station-detail-hero" aria-labelledby="station-title">
          <div class="station-detail-art" style="--accent: ${escapeHtml(station.accent)}; --deep: ${escapeHtml(station.deep)}">
            <span class="art-band">${escapeHtml(bandLabel)}</span>
            <span class="art-freq-ghost" aria-hidden="true">${escapeHtml(ghost)}</span>
            <span class="logo-frame plate--${escapeHtml(station.plate)}">
              <img src="${logoPath}" alt="Logotipo de ${escapeHtml(station.name)}${isOnline(station) ? " en línea" : ` ${escapeHtml(frequencyLabel(station))}`}" width="720" height="720">
            </span>
          </div>

          <div class="station-detail-copy">
            <p class="eyebrow">Radio en vivo <span aria-hidden="true">·</span> ${escapeHtml(locationShort(station))}</p>
            <h1 id="station-title">${escapeHtml(stationHeading(station))}</h1>
            <p class="station-detail-lead">${escapeHtml(stationLead(station))}</p>
            <div class="hero-actions">
              <a class="btn btn-primary" href="../../?emisora=${encodeURIComponent(station.id)}">
                Escuchar ahora
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.14v13.72a1 1 0 0 0 1.52.85l11-6.86a1 1 0 0 0 0-1.7l-11-6.86A1 1 0 0 0 8 5.14Z"></path></svg>
              </a>
              <a class="btn btn-quiet" href="../../#directorio">Ver todas las emisoras</a>
            </div>
            <dl class="station-facts">
          ${stationFacts(station)}
            </dl>
          </div>
        </article>

        <div class="station-detail-layout">
          <article class="station-detail-story">
          ${stationStory(station)}
          </article>
          <aside class="station-detail-aside" aria-labelledby="related-title">
            <h2 id="related-title">Otras emisoras en vivo</h2>
            <ul class="related-stations">
            ${related}
            </ul>
          </aside>
        </div>
      </div>
    </main>

    ${stationFooter(station)}
  </body>
</html>
`;
}

const faqItems = [
  {
    question: "¿Cuáles son las emisoras de San Cristóbal, Táchira?",
    answer:
      "Este directorio reúne 26 emisoras de San Cristóbal (21 en FM, 2 en AM y 3 en línea) y suma a Radio Impacto Digital, para un total de 27 señales. Puedes explorarlas en las tarjetas, filtrarlas por tipo de señal o buscar por nombre y frecuencia.",
  },
  {
    question: "¿Cómo escuchar las emisoras de San Cristóbal en vivo?",
    answer:
      "Elige una emisora en el directorio y pulsa play. El reproductor se queda fijo en la parte inferior, muestra el logotipo de la emisora seleccionada y permite pausar, cambiar de estación y ajustar el volumen. No hace falta crear una cuenta ni instalar aplicaciones.",
  },
  {
    question: "¿Puedo escuchar estas radios desde otro país?",
    answer:
      "Sí. Las señales disponibles se transmiten por internet, por lo que puedes intentar escucharlas desde cualquier lugar. La disponibilidad depende de cada emisora; si una señal no responde, la web muestra el aviso «Sin señal» y permite reintentar o elegir otra.",
  },
  {
    question: "¿Dónde puedo escuchar Radio Impacto Digital?",
    answer:
      "Radio Impacto Digital está en el filtro «En línea» y también se puede abrir directamente en https://moralex74ve.github.io/emisoras-sancristobal/?emisora=impacto-digital. Es una emisora cristiana que se presenta como «La Radio del Pueblo de Dios» y transmite por internet.",
  },
  {
    question: "¿Cómo guardo mis emisoras favoritas?",
    answer:
      "Pulsa el corazón de una tarjeta o del reproductor. Las favoritas quedan guardadas en tu navegador y puedes verlas de nuevo con el filtro «Favoritas» o desde el acceso «Mis favoritas».",
  },
  {
    question: "¿El reproductor permite retroceder el audio?",
    answer:
      "No. Esta web sintoniza señales en directo. El reproductor no almacena el audio ni ofrece controles para retroceder; lo que escuchas es la transmisión en vivo de la emisora seleccionada.",
  },
];

const linkify = (text) =>
  escapeHtml(text).replace(
    /(https?:\/\/[^\s<]+)/g,
    (url) => `<a href="${url}">${url}</a>`,
  );

const faqHtml = faqItems
  .map(
    (item) => `<details class="faq-item">
              <summary>${escapeHtml(item.question)}</summary>
              <div class="faq-answer"><p>${linkify(item.answer)}</p></div>
            </details>`,
  )
  .join("\n            ");

const stationIndexHtml = (() => {
  const groups = [
    { band: "FM", label: "FM", items: stations.filter((station) => station.band === "FM") },
    { band: "AM", label: "AM", items: stations.filter((station) => station.band === "AM") },
    { band: "ONLINE", label: "En línea", items: stations.filter((station) => station.band === "ONLINE") },
  ];
  const list = (items, className = "") =>
    `<ul class="station-index-list${className}">
            ${items
              .map(
                (station) => `<li><a href="./emisoras/${station.id}/"><span>${escapeHtml(station.name)}</span><small>${escapeHtml(isOnline(station) ? "En línea" : frequencyLabel(station))}</small></a></li>`,
              )
              .join("\n            ")}
          </ul>`;
  return `<div class="station-index-layout">
          <div class="station-index-group">
            <h3>FM <span>${groups[0].items.length}</span></h3>
            ${list(groups[0].items, " station-index-list--two")}
          </div>
          <div class="station-index-side">
            <div class="station-index-group">
              <h3>AM <span>${groups[1].items.length}</span></h3>
              ${list(groups[1].items)}
            </div>
            <div class="station-index-group">
              <h3>En línea <span>${groups[2].items.length}</span></h3>
              ${list(groups[2].items)}
            </div>
          </div>
        </div>`;
})();

const homeJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${BASE}/#website`,
      name: SITE_NAME,
      alternateName: "Radio.com.ve · San Cristóbal",
      url: `${BASE}/`,
      description: HOME_DESCRIPTION,
      inLanguage: "es-VE",
      publisher: { "@id": `${BASE}/#organization` },
    },
    {
      "@type": "Organization",
      "@id": `${BASE}/#organization`,
      name: SITE_NAME,
      url: `${BASE}/`,
      logo: {
        "@type": "ImageObject",
        url: `${BASE}/assets/icons/icon-512.png`,
        width: 512,
        height: 512,
      },
    },
    {
      "@type": "CollectionPage",
      "@id": `${BASE}/#webpage`,
      url: `${BASE}/`,
      name: HOME_TITLE,
      description: HOME_DESCRIPTION,
      isPartOf: { "@id": `${BASE}/#website` },
      inLanguage: "es-VE",
      about: { "@id": `${BASE}/#station-list` },
    },
    {
      "@type": "ItemList",
      "@id": `${BASE}/#station-list`,
      name: "Emisoras de San Cristóbal, Táchira y Radio Impacto Digital",
      numberOfItems: stations.length,
      itemListElement: stations.map((station, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: stationHeading(station),
        url: `${BASE}/emisoras/${station.id}/`,
      })),
    },
    {
      "@type": "FAQPage",
      "@id": `${BASE}/#faq`,
      mainEntity: faqItems.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: { "@type": "Answer", text: item.answer },
      })),
    },
  ],
};

const jsonLdHtml = `<script type="application/ld+json">${JSON.stringify(homeJsonLd).replace(/</g, "\\u003c")}</script>`;

function replaceRegion(html, startMarker, endMarker, content) {
  const start = html.indexOf(startMarker);
  const end = html.indexOf(endMarker);
  if (start === -1 || end === -1 || end <= start) {
    throw new Error(`No se encontraron los marcadores ${startMarker} / ${endMarker}.`);
  }
  return `${html.slice(0, start + startMarker.length)}\n    ${content}\n    ${html.slice(end)}`;
}

const indexPath = resolve(root, "index.html");
let index = readFileSync(indexPath, "utf8");
index = replaceRegion(index, "<!-- SEO-JSONLD:START -->", "<!-- SEO-JSONLD:END -->", jsonLdHtml);
index = replaceRegion(index, "<!-- SEO-STATION-INDEX:START -->", "<!-- SEO-STATION-INDEX:END -->", stationIndexHtml);
index = replaceRegion(index, "<!-- SEO-FAQ:START -->", "<!-- SEO-FAQ:END -->", faqHtml);
writeFileSync(indexPath, index, "utf8");

mkdirSync(resolve(root, "emisoras"), { recursive: true });
for (const station of stations) {
  const directory = resolve(root, "emisoras", station.id);
  mkdirSync(directory, { recursive: true });
  writeFileSync(resolve(directory, "index.html"), stationPage(station), "utf8");
}

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[`${BASE}/`, ...stations.map((station) => `${BASE}/emisoras/${station.id}/`)]
  .map((url) => `  <url>\n    <loc>${url}</loc>\n    <lastmod>${date}</lastmod>\n  </url>`)
  .join("\n")}
</urlset>
`;
writeFileSync(resolve(root, "sitemap.xml"), sitemap, "utf8");

console.log(`Sitio SEO generado: ${stations.length} fichas + portada · sitemap con ${stations.length + 1} URLs · ${date}`);

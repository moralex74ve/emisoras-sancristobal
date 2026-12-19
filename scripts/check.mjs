import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];
const checks = [];

function check(name, condition, detail = "") {
  checks.push(name);
  if (!condition) failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
}

function read(relativePath) {
  return readFileSync(resolve(root, relativePath), "utf8");
}

const dataSource = read("assets/js/data.js");
const sandbox = { window: {} };
vm.runInNewContext(dataSource, sandbox, { filename: "assets/js/data.js" });
const stations = Array.from(sandbox.window.RADIO_STATIONS || []);

check("Hay 27 emisoras en el catálogo", stations.length === 27, `encontradas: ${stations.length}`);
check("Los identificadores son únicos", new Set(stations.map((station) => station.id)).size === stations.length);
check("Los nombres son únicos", new Set(stations.map((station) => station.name)).size === stations.length);
check("Imaginación es la emisora inicial", stations[0]?.id === "imaginacion");

const counts = {
  FM: stations.filter((station) => station.band === "FM").length,
  AM: stations.filter((station) => station.band === "AM").length,
  ONLINE: stations.filter((station) => station.band === "ONLINE").length,
};
check("El reparto es 21 FM / 2 AM / 4 en línea", counts.FM === 21 && counts.AM === 2 && counts.ONLINE === 4, JSON.stringify(counts));

const impactoDigital = stations.find((station) => station.id === "impacto-digital");
check("Radio Impacto Digital está en el catálogo", Boolean(impactoDigital));
if (impactoDigital) {
  check("Radio Impacto Digital se muestra como señal en línea", impactoDigital.band === "ONLINE");
  check("Radio Impacto Digital usa su señal oficial", impactoDigital.stream === "https://stream.zeno.fm/9hfny901wwzuv", impactoDigital.stream);
  check("Radio Impacto Digital incluye su ubicación", impactoDigital.location === "Venezuela", impactoDigital.location);
  check("Radio Impacto Digital se puede encontrar por su nombre corto", /impacto digital/i.test(`${impactoDigital.name} ${impactoDigital.alias}`));
}

for (const station of stations) {
  check(`${station.name}: señal HTTPS`, /^https:\/\//.test(station.stream), station.stream);
  const logoPath = resolve(root, station.logo.replace(/^\.\//, ""));
  check(`${station.name}: logotipo local`, existsSync(logoPath), station.logo);
  if (existsSync(logoPath)) check(`${station.name}: logotipo no vacío`, statSync(logoPath).size > 400, station.logo);
  const thumbPath = resolve(root, station.logo.replace(/^\.\//, "").replace("/stations/", "/stations/thumbs/"));
  check(`${station.name}: miniatura local`, existsSync(thumbPath), thumbPath);
  if (existsSync(thumbPath)) check(`${station.name}: miniatura no vacía`, statSync(thumbPath).size > 400, thumbPath);
  check(`${station.name}: frecuencia definida`, station.band === "ONLINE" || Boolean(station.frequency));
  check(`${station.name}: placa válida`, ["dark", "light", "tile", "bare"].includes(station.plate), station.plate);
  check(`${station.name}: color de acento`, /^#[0-9a-f]{6}$/i.test(station.accent), station.accent);
  check(`${station.name}: color profundo`, /^#[0-9a-f]{6}$/i.test(station.deep), station.deep);
}

const html = read("index.html");
check("El documento declara español", /<html lang="es">/.test(html));
check("El documento tiene un solo h1", (html.match(/<h1\b/g) || []).length === 1);
check("El documento incluye el reproductor", html.includes('id="player"'));
check("El documento incluye el buscador", html.includes('id="stationSearch"'));
check("El documento incluye la cuadrícula de emisoras", html.includes('id="stationGrid"'));
check("El documento no carga fuentes remotas", !/<link[^>]+fonts\.(googleapis|gstatic)/.test(html));

const assetReferences = [...html.matchAll(/(?:src|href)="(\.\/[^"#]+)"/g)].map((match) => match[1]);
for (const reference of new Set(assetReferences)) {
  const target = reference.split("?")[0];
  check(`Activo referenciado: ${target}`, existsSync(resolve(root, target.replace(/^\.\//, ""))), target);
}

const css = read("assets/css/styles.css");
for (const match of css.matchAll(/url\(["']?([^"')]+)["']?\)/g)) {
  const reference = match[1];
  if (reference.startsWith("data:")) continue;
  check(`Fuente referenciada: ${reference}`, existsSync(resolve(root, "assets/css", reference)), reference);
}

check("La hoja evita animaciones para movimiento reducido", css.includes("prefers-reduced-motion: reduce"));
check("La hoja tiene estilos móviles", css.includes("@media (max-width: 760px)"));
check("La app registra favoritos en almacenamiento local", read("assets/js/app.js").includes("localStorage"));
check("El servidor local existe", existsSync(resolve(root, "server.mjs")));

const robots = read("robots.txt");
check("robots.txt permite el rastreo", /User-agent:\s*\*/i.test(robots) && /Allow:\s*\//i.test(robots));
check(
  "robots.txt apunta al sitemap publicado",
  robots.includes("Sitemap: https://moralex74ve.github.io/emisoras-sancristobal/sitemap.xml"),
);

const sitemap = read("sitemap.xml");
check("sitemap.xml es un documento XML", sitemap.startsWith("<?xml") && sitemap.includes("<urlset"));
check(
  "sitemap.xml incluye la portada publicada",
  sitemap.includes("<loc>https://moralex74ve.github.io/emisoras-sancristobal/</loc>"),
);
check("index.html declara la URL canónica", html.includes('<link rel="canonical" href="https://moralex74ve.github.io/emisoras-sancristobal/">'));
check("index.html enlaza el sitemap", html.includes('<link rel="sitemap" type="application/xml" href="./sitemap.xml">'));
check("index.html incluye datos estructurados", html.includes('application/ld+json') && html.includes('"@type":"ItemList"'));
check("index.html incluye el índice de emisoras", html.includes('id="indice-emisoras"'));
check("index.html incluye las preguntas frecuentes", html.includes('id="preguntas-frecuentes"') && html.includes("FAQPage"));
check("Existe la hoja de estilos de las fichas", existsSync(resolve(root, "assets/css/station.css")));

let stationPages = 0;
for (const station of stations) {
  const relativePath = `emisoras/${station.id}/index.html`;
  const exists = existsSync(resolve(root, relativePath));
  check(`Ficha de ${station.name}: existe`, exists, relativePath);
  if (!exists) continue;
  stationPages += 1;
  const page = read(relativePath);
  const canonical = `https://moralex74ve.github.io/emisoras-sancristobal/emisoras/${station.id}/`;
  check(`Ficha de ${station.name}: URL canónica`, page.includes(`<link rel="canonical" href="${canonical}">`), canonical);
  check(`Ficha de ${station.name}: datos estructurados`, page.includes("application/ld+json") && page.includes('"@type":"RadioStation"'));
  check(`Ficha de ${station.name}: logotipo local`, page.includes(`../../assets/stations/${station.id}.webp`));
  check(`Ficha de ${station.name}: imagen social JPEG`, page.includes('property="og:image" content="https://moralex74ve.github.io/emisoras-sancristobal/assets/og-cover.jpg"'));
  check(`Ficha de ${station.name}: enlace para escuchar`, page.includes(`href="../../?emisora=${station.id}"`));
  check(`Ficha de ${station.name}: un solo h1`, (page.match(/<h1\b/g) || []).length === 1);
  check(`Ficha de ${station.name}: no usa la app del reproductor`, !page.includes("../assets/js/app.js"));
}
check("Se generaron las 27 fichas", stationPages === stations.length, `${stationPages} de ${stations.length}`);
check("El índice enlaza las 27 fichas", stations.every((station) => html.includes(`href="./emisoras/${station.id}/"`)));
check("El sitemap incluye las 27 fichas y la portada", (sitemap.match(/<loc>/g) || []).length === stations.length + 1);
check(
  "El sitemap incluye cada ficha",
  stations.every((station) => sitemap.includes(`<loc>https://moralex74ve.github.io/emisoras-sancristobal/emisoras/${station.id}/</loc>`)),
);

const googleVerificationFiles = readdirSync(root).filter((name) => /^google[0-9a-f]+\.html$/i.test(name));
check("Hay un archivo de verificación de Google", googleVerificationFiles.length > 0);
if (googleVerificationFiles.length) {
  check(
    "El archivo de verificación de Google tiene el contenido esperado",
    read(googleVerificationFiles[0]).includes("google-site-verification:"),
  );
}

const ogCoverPath = resolve(root, "assets/og-cover.jpg");
check("Existe la imagen para compartir", existsSync(ogCoverPath));
if (existsSync(ogCoverPath)) {
  const ogCover = readFileSync(ogCoverPath);
  check("La imagen social es JPEG", ogCover[0] === 0xff && ogCover[1] === 0xd8);
  check("La imagen social pesa menos de 300 KB", ogCover.length < 300 * 1024, `${ogCover.length} bytes`);
}
check(
  "index.html usa la imagen social JPEG",
  html.includes('<meta property="og:image" content="https://moralex74ve.github.io/emisoras-sancristobal/assets/og-cover.jpg">'),
);
check("index.html declara dimensiones de la imagen social", html.includes('property="og:image:width" content="1200"') && html.includes('property="og:image:height" content="630"'));
for (const icon of ["favicon.ico", "assets/icons/favicon-16x16.png", "assets/icons/favicon-32x32.png", "assets/icons/apple-touch-icon.png", "assets/icons/icon-192.png", "assets/icons/icon-512.png"]) {
  check(`Icono disponible: ${icon}`, existsSync(resolve(root, icon)), icon);
}
const manifest = JSON.parse(read("site.webmanifest"));
check("El manifiesto declara los iconos 192 y 512", manifest.icons.some((icon) => icon.sizes === "192x192") && manifest.icons.some((icon) => icon.sizes === "512x512"));
check("index.html enlaza el manifiesto y el icono táctil", html.includes('rel="manifest"') && html.includes('rel="apple-touch-icon"'));

if (failures.length) {
  console.error(`\n${failures.length} comprobación(es) fallaron:\n- ${failures.join("\n- ")}`);
  process.exitCode = 1;
} else {
  console.log(`OK · ${checks.length} comprobaciones superadas`);
  console.log(`Catálogo: ${stations.length} emisoras (${counts.FM} FM, ${counts.AM} AM, ${counts.ONLINE} en línea)`);
}

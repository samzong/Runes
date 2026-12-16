import { createHash } from "node:crypto";
import {
  access,
  mkdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { files } from "./archive.mjs";
import { exportProject } from "./export.mjs";
import { loadArtwork } from "./artwork.mjs";
import { openSync } from "fontkit";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const webRoot = join(root, "public", "generated");
const artifactsRoot = join(root, "artifacts");
const data = JSON.parse(await readFile(join(root, "brand", "runes.json"), "utf8"));
const tokens = JSON.parse(await readFile(join(root, "brand", "tokens.json"), "utf8"));
const font = openSync(
  join(root, "node_modules", "@fontsource", "ubuntu-mono", "files", "ubuntu-mono-latin-700-normal.woff2"),
);
const entities = [data.master, ...data.projects];

const xml = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

const signalSet = (project) => new Set(project.signal.map(([x, y]) => `${x},${y}`));

function gridPath(project, mode = "all") {
  const signal = signalSet(project);
  return project.grid
    .flatMap((row, y) =>
      [...row].flatMap((cell, x) => {
        if (cell !== "1") return [];
        const isSignal = signal.has(`${x},${y}`);
        if (mode === "signal" && !isSignal) return [];
        if (mode === "primary" && isSignal) return [];
        return [`M${4 + x * 8} ${4 + y * 8}h8v8h-8Z`];
      }),
    )
    .join("");
}

function markBody(project, primary, signal = primary) {
  if (primary === signal) return `<path fill="${primary}" d="${gridPath(project)}"/>`;
  return `<path fill="${primary}" d="${gridPath(project, "primary")}"/><path fill="${signal}" d="${gridPath(project, "signal")}"/>`;
}

function svg(width, height, body, label) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${xml(label)}">${body}</svg>\n`;
}

function wordmark(name) {
  const run = font.layout(name);
  let pen = 0;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const glyphs = run.glyphs.map((glyph, index) => {
    const position = run.positions[index];
    const x = pen + position.xOffset;
    const y = position.yOffset;
    const box = glyph.path.bbox;
    minX = Math.min(minX, x + box.minX);
    minY = Math.min(minY, y + box.minY);
    maxX = Math.max(maxX, x + box.maxX);
    maxY = Math.max(maxY, y + box.maxY);
    pen += position.xAdvance;
    return { glyph, x, y };
  });
  const inner = glyphs
    .map(
      ({ glyph, x, y }) =>
        `<path transform="translate(${(x - minX).toFixed(3)} ${(maxY + y).toFixed(3)}) scale(1 -1)" d="${glyph.path.toSVG()}"/>`,
    )
    .join("");
  return { width: maxX - minX, height: maxY - minY, inner };
}

function markSvg(project, primary, signal = primary) {
  return svg(64, 64, markBody(project, primary, signal), `${project.name} Rune`);
}

function horizontalSvg(project, word, ink) {
  const wordHeight = 32;
  const scale = wordHeight / word.height;
  const width = 80 + word.width * scale;
  const y = (64 - wordHeight) / 2;
  const body = `${markBody(project, ink)}<g fill="${ink}" transform="translate(80 ${y.toFixed(3)}) scale(${scale.toFixed(6)})">${word.inner}</g>`;
  return svg(Number(width.toFixed(3)), 64, body, `${project.name} horizontal lockup`);
}

function stackedSvg(project, word, ink) {
  const scale = Math.min(28 / word.height, 220 / word.width);
  const wordWidth = word.width * scale;
  const wordHeight = word.height * scale;
  const width = Math.max(64, wordWidth);
  const height = 80 + wordHeight;
  const body = `<g transform="translate(${((width - 64) / 2).toFixed(3)} 0)">${markBody(project, ink)}</g><g fill="${ink}" transform="translate(${((width - wordWidth) / 2).toFixed(3)} 80) scale(${scale.toFixed(6)})">${word.inner}</g>`;
  return svg(Number(width.toFixed(3)), Number(height.toFixed(3)), body, `${project.name} stacked lockup`);
}

function fieldSignal(accent) {
  return accent === "acid" ? tokens.color.blue : tokens.color.acid;
}

function squareFieldSvg(project, size, label) {
  const accent = tokens.color[project.accent];
  const scale = size / 102.4;
  const inset = (size - 64 * scale) / 2;
  const body = `<rect width="${size}" height="${size}" fill="${accent}"/><g transform="translate(${inset} ${inset}) scale(${scale})">${markBody(project, tokens.color.ink, fieldSignal(project.accent))}</g>`;
  return svg(size, size, body, label);
}

function wideFieldSvg(project, word, width, height, label) {
  const accent = tokens.color[project.accent];
  const markScale = height / 110;
  const markSize = 64 * markScale;
  const markX = height * 0.12;
  const markY = (height - markSize) / 2;
  const wordScale = Math.min((height * 0.2) / word.height, (width - markX - markSize - height * 0.22) / word.width);
  const wordX = markX + markSize + height * 0.1;
  const wordY = (height - word.height * wordScale) / 2;
  const rails = Array.from({ length: 7 }, (_, index) => `<rect x="${width - 42 - index * 18}" y="0" width="1" height="${height}" fill="${tokens.color.ink}" opacity=".12"/>`).join("");
  const body = `<rect width="${width}" height="${height}" fill="${accent}"/>${rails}<g transform="translate(${markX} ${markY}) scale(${markScale})">${markBody(project, tokens.color.ink, fieldSignal(project.accent))}</g><g fill="${tokens.color.ink}" transform="translate(${wordX} ${wordY}) scale(${wordScale})">${word.inner}</g>`;
  return svg(width, height, body, label);
}

async function buildProject(project) {
  const publicDir = join(webRoot, project.slug);
  const artifactDir = join(artifactsRoot, project.slug);
  if (project.artwork) {
    const artwork = await loadArtwork(join(root, "brand", "artwork", project.slug));
    return exportProject(project, publicDir, artifactDir, artwork.sources, artwork);
  }
  const word = wordmark(project.name);
  const accent = tokens.color[project.accent];
  const sources = {
    "mark.svg": markSvg(project, tokens.color.ink),
    "mark-inverse.svg": markSvg(project, tokens.color.white),
    "mark-duotone.svg": markSvg(project, tokens.color.ink, accent),
    "horizontal.svg": horizontalSvg(project, word, tokens.color.ink),
    "stacked.svg": stackedSvg(project, word, tokens.color.ink),
    "badge.svg": squareFieldSvg(project, 1024, `${project.name} field badge`),
    "app-icon.svg": squareFieldSvg(project, 1024, `${project.name} app icon source`),
    "social-avatar.svg": squareFieldSvg(project, 1024, `${project.name} social avatar`),
    "menubar.svg": markSvg(project, "#000000"),
    "og.svg": wideFieldSvg(project, word, 1200, 630, `${project.name} Open Graph image`),
    "x-header.svg": wideFieldSvg(project, word, 1500, 500, `${project.name} X header`),
    "title-slide.svg": wideFieldSvg(project, word, 1920, 1080, `${project.name} presentation title slide`),
  };

  return exportProject(project, publicDir, artifactDir, sources);
}

function validate() {
  const slugs = new Set();
  const grids = new Set();
  for (const project of entities) {
    if (slugs.has(project.slug)) throw new Error(`Duplicate slug: ${project.slug}`);
    slugs.add(project.slug);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(project.slug)) throw new Error("Invalid slug: " + project.slug);
    if (project.artwork) {
      if (project.grid || project.signal) throw new Error("Choose artwork or a grid for " + project.slug);
      continue;
    }
    if (project.grid.length !== 7 || project.grid.some((row) => !/^[01]{7}$/.test(row))) throw new Error(`Invalid grid: ${project.slug}`);
    const signature = project.grid.join("");
    if (grids.has(signature)) throw new Error(`Duplicate Rune: ${project.slug}`);
    grids.add(signature);
    if (!tokens.color[project.accent]) throw new Error(`Unknown accent: ${project.slug}`);
    for (const [x, y] of project.signal) if (project.grid[y]?.[x] !== "1") throw new Error(`Signal outside Rune: ${project.slug} ${x},${y}`);
  }
}

validate();
await Promise.all([rm(webRoot, { recursive: true, force: true }), rm(artifactsRoot, { recursive: true, force: true })]);
await Promise.all([mkdir(webRoot, { recursive: true }), mkdir(artifactsRoot, { recursive: true })]);
const manifest = [];
for (const project of entities) manifest.push(await buildProject(project));
const manifestText = `${JSON.stringify({ system: data.system, version: data.version, master: manifest[0], projects: manifest.slice(1) }, null, 2)}\n`;
await Promise.all([
  writeFile(join(webRoot, "manifest.json"), manifestText),
  writeFile(join(artifactsRoot, "manifest.json"), manifestText),
  writeFile(join(root, "public", "favicon.svg"), await readFile(join(webRoot, "runes", "app-icon.svg"))),
  writeFile(join(root, "public", "og.svg"), await readFile(join(webRoot, "runes", "og.svg"))),
]);

const sums = [];
for (const path of (await files(artifactsRoot)).sort()) {
  if (path.endsWith("SHA256SUMS")) continue;
  const hash = createHash("sha256").update(await readFile(path)).digest("hex");
  sums.push(`${hash}  ${relative(artifactsRoot, path)}`);
}
await writeFile(join(artifactsRoot, "SHA256SUMS"), `${sums.join("\n")}\n`);
await access(join(webRoot, "recall", "mark.svg"));
process.stdout.write(`${JSON.stringify({ identities: manifest.length, projects: data.projects.length, publicAssets: manifest.reduce((n, item) => n + item.files.public.length, 0), artifacts: sums.length, output: artifactsRoot }, null, 2)}\n`);

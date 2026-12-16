import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { basename, dirname, isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { archive, archivePath, files } from "./archive.mjs";
import { loadArtwork } from "./artwork.mjs";
import { exportProject } from "./export.mjs";

const [input, option, ...extra] = process.argv.slice(2);
if (!input || (option && option !== "--native") || extra.length) {
  throw new Error("Use pnpm logo <artwork-directory> [--native].");
}
const source = resolve(input);
const slug = basename(source);
if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
  throw new Error("Name the artwork directory with lowercase letters, digits and hyphens.");
}
const root = dirname(dirname(fileURLToPath(import.meta.url)));
const output = join(root, ".local", "logos", slug);
const artwork = await loadArtwork(source);
const catalog = JSON.parse(await readFile(join(root, "brand/runes.json"), "utf8"));
const project = catalog.projects.find(item => item.slug === slug) ?? { slug, name: slug };
await mkdir(output, { recursive: true });
const stage = await mkdtemp(join(output, ".build-"));
const pack = join(stage, slug);
const native = option === "--native";

function renderMac(mode) {
  const developer = process.env.DEVELOPER_DIR || execFileSync("xcode-select", ["-p"], { encoding: "utf8" }).trim();
  const tool = resolve(developer === "/Library/Developer/CommandLineTools" ? "/Applications/Xcode.app/Contents/Developer" : developer, "../Applications/Icon Composer.app/Contents/Executables/ictool");
  const path = join(pack, "apple", mode + ".png");
  execFileSync(tool, [
    join(pack, "apple/AppIcon.icon"), "--export-image", "--output-file", path,
    "--platform", "macOS", "--rendition", mode, "--width", "1024", "--height", "1024", "--scale", "1",
  ], { timeout: 30000 });
  return path;
}

async function proof() {
  const layers = [];
  async function place(file, x, y, width, height = width, circle = false) {
    const source = isAbsolute(file) ? file : join(pack, file);
    const image = sharp(source, { density: file.endsWith(".svg") ? 240 : 72 }).resize(width, height);
    if (circle) {
      const mask = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${width}"><circle cx="50%" cy="50%" r="50%"/></svg>`);
      image.composite([{input:mask,blend:"dest-in"}]);
    }
    layers.push({ input: await image.png().toBuffer(), left: x, top: y });
  }
  const base = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="850"><rect width="1200" height="850" fill="#f2f0e9"/><rect y="405" width="1200" height="265" fill="#c3d2e5"/><rect x="240" y="670" width="240" height="180" fill="#182331"/></svg>');
  await place("presentation/title-slide-1920x1080.png", 0, 0, 720, 405);
  const hero = artwork.files["logo/art.png"] ? "logo/art.png" : artwork.hasColor ? "logo/mark-duotone.svg" : "logo/mark.svg";
  await place(hero, 798, 40, 324);
  if (native) {
    for (const [i, mode] of ["Default", "Dark", "TintedDark"].entries()) {
      await place(renderMac(mode), 30 + i * 240, 448, 180);
    }
  } else {
    await place("apple/app-icon-1024.png", 90, 448, 180);
    await place("logo/badge.svg", 390, 448, 180);
  }
  await place("social/x.png", 750, 448, 180, 180, true);
  await place("social/github.png", 990, 448, 180);
  await place("logo/mark.svg", 65, 705, 110);
  await place("logo/mark-inverse.svg", 305, 705, 110);
  await place(artwork.hasColor ? "logo/mark-duotone.svg" : "logo/micro.svg", 545, 705, 110);
  for (const [size, x] of [[128, 752], [64, 922], [32, 1034], [16, 1122]]) {
    const file = size <= 32 ? `web/favicon-${size}.png` : size === 128 ? "apple/Runes.iconset/icon_128x128.png" : "apple/Runes.iconset/icon_32x32@2x.png";
    await place(file, x, 760 - size / 2, size);
  }
  return sharp(base).composite(layers).png().toBuffer();
}

try {
  await exportProject(project, join(stage, "vectors"), pack, artwork.sources, artwork);
  const preview = await proof();
  const entries = (await files(pack)).map(file => [archivePath(stage, file), file]);
  const zip = await archive(entries);
  const previewPath = join(output, "preview.png");
  const zipPath = join(output, slug + ".zip");
  await writeFile(previewPath, preview);
  await writeFile(zipPath, zip);
  console.log(JSON.stringify({ preview: previewPath, archive: zipPath, files: entries.length, native }));
} finally {
  await rm(stage, { recursive: true, force: true });
}

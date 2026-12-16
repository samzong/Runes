import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { IconIcns } from "@shockpkg/icon-encoder";
import pngToIco from "png-to-ico";
import sharp from "sharp";

async function render(source, destination, width, height = width) {
  await sharp(Buffer.from(source)).resize(width, height, { fit: "fill" }).png({ compressionLevel: 9 }).toFile(destination);
}

async function writeSvg(directory, name, source) {
  await writeFile(join(directory, name), source);
}

export async function exportProject(project, publicDir, artifactDir, sources, artwork) {
  const logoDir = join(artifactDir, "logo");
  const socialDir = join(artifactDir, "social");
  const webDir = join(artifactDir, "web");
  const appleDir = join(artifactDir, "apple");
  const menuDir = join(appleDir, "menubar");
  const iconsetDir = join(appleDir, "Runes.iconset");
  const windowsDir = join(artifactDir, "windows");
  const presentationDir = join(artifactDir, "presentation");
  await Promise.all([publicDir, logoDir, socialDir, webDir, appleDir, menuDir, iconsetDir, windowsDir, presentationDir].map((directory) => mkdir(directory, { recursive: true })));

  for (const [name, source] of Object.entries(sources)) await writeSvg(publicDir, name, source);
  const logoFiles = ["mark.svg", "mark-inverse.svg", "mark-duotone.svg", "badge.svg", "horizontal.svg", "stacked.svg"];
  if (artwork) logoFiles.push("micro.svg");
  if (sources["mark-32.svg"]) logoFiles.push("mark-32.svg");
  for (const name of logoFiles) await writeSvg(logoDir, name, sources[name]);
  const favicon = sources["favicon.svg"] ?? sources["app-icon.svg"];
  const app = artwork?.square ?? sources["app-icon.svg"];
  const favicon32 = sources["favicon-32.svg"] ?? favicon;
  const icon = size => size <= 16 ? favicon : size <= 32 ? favicon32 : app;

  await Promise.all([
    render(artwork?.square ?? sources["social-avatar.svg"], join(socialDir, "avatar-1024.png"), 1024),
    render(artwork?.og ?? sources["og.svg"], join(socialDir, "open-graph-1200x630.png"), 1200, 630),
    render(artwork?.header ?? sources["x-header.svg"], join(socialDir, "x-header-1500x500.png"), 1500, 500),
    render(app, join(appleDir, "app-icon-1024.png"), 1024),
    render(app, join(appleDir, "dock-icon-1024.png"), 1024),
    render(artwork?.slide ?? sources["title-slide.svg"], join(presentationDir, "title-slide-1920x1080.png"), 1920, 1080),
    render(sources["menubar.svg"], join(menuDir, `${project.name}Template.png`), 16),
    render(sources["mark-32.svg"] ?? sources["menubar.svg"], join(menuDir, `${project.name}Template@2x.png`), 32),
    render(app, join(webDir, "apple-touch-icon-180.png"), 180),
    render(app, join(webDir, "pwa-192.png"), 192),
    render(app, join(webDir, "pwa-512.png"), 512),
    render(favicon, join(webDir, "favicon-16.png"), 16),
    render(favicon32, join(webDir, "favicon-32.png"), 32),
  ]);
  await writeSvg(webDir, "favicon.svg", favicon);
  if (sources["favicon-32.svg"]) await writeSvg(webDir, "favicon-32.svg", favicon32);
  await writeSvg(webDir, "favicon-transparent.svg", sources["micro.svg"] ?? sources["mark.svg"]);

  const art = artwork?.files["logo/art.png"];
  if (art) await writeFile(join(publicDir, "art.png"), art);
  if (artwork) {
    for (const [path, buffer] of Object.entries(artwork.files)) {
      const file = join(artifactDir, path);
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, buffer);
    }
    await copyFile(join(appleDir, "app-icon-1024.png"), join(publicDir, "app-icon.png"));
    await writeFile(join(publicDir, "avatar.png"), artwork.files["social/github.png"]);
    await writeFile(join(publicDir, "title-slide.png"), artwork.slide);
  }

  const windowsSizes = [16, 24, 32, 48, 256];
  const windowsFiles = [];
  for (const size of windowsSizes) {
    const destination = join(windowsDir, `icon-${size}.png`);
    await render(icon(size), destination, size);
    windowsFiles.push(destination);
  }
  await writeFile(join(windowsDir, "icon.ico"), await pngToIco(windowsFiles));

  const iconset = [
    [16, "icon_16x16.png"],
    [32, "icon_16x16@2x.png"],
    [32, "icon_32x32.png"],
    [64, "icon_32x32@2x.png"],
    [128, "icon_128x128.png"],
    [256, "icon_128x128@2x.png"],
    [256, "icon_256x256.png"],
    [512, "icon_256x256@2x.png"],
    [512, "icon_512x512.png"],
    [1024, "icon_512x512@2x.png"],
  ];
  for (const [size, name] of iconset) await render(icon(size), join(iconsetDir, name), size);

  const icns = new IconIcns();
  icns.toc = true;
  const icnsSources = [
    ["icon_32x32@2x.png", "ic12"],
    ["icon_128x128.png", "ic07"],
    ["icon_128x128@2x.png", "ic13"],
    ["icon_256x256.png", "ic08"],
    ["icon_16x16.png", "ic04"],
    ["icon_256x256@2x.png", "ic14"],
    ["icon_512x512.png", "ic09"],
    ["icon_32x32.png", "ic05"],
    ["icon_512x512@2x.png", "ic10"],
    ["icon_16x16@2x.png", "ic11"],
  ];
  for (const [name, type] of icnsSources) {
    await icns.addFromPng(await readFile(join(iconsetDir, name)), [type], true);
  }
  await writeFile(join(appleDir, "app-icon.icns"), icns.encode());

  return {
    slug: project.slug,
    name: project.name,
    category: project.category,
    accent: project.accent,
    source: project.source,
    artwork: artwork ? { art: Boolean(art), color: artwork.hasColor, ...(sources["mark-32.svg"] && { mark32: true }) } : undefined,
    files: { public: artwork ? [...Object.keys(sources), ...(art ? ["art.png"] : []), "app-icon.png", "avatar.png", "title-slide.png"] : Object.keys(sources), icns: "macos", windows: windowsSizes },
  };
}

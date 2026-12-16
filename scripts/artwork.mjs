import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

const white = "#ffffff";

function frame(mark, field, width, height, fraction) {
  const size = height * fraction;
  const x = (width - size) / 2;
  const y = (height - size) / 2;
  const inner = mark.replace(/^<svg\b[^>]*>/, `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="${viewBox(mark)}">`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="${field}"/>${inner}</svg>\n`;
}

function viewBox(source) {
  const box = source.match(/\bviewBox="0 0 ([\d.]+) ([\d.]+)"/);
  if (!box || !(Number(box[1]) > 0) || Number(box[1]) !== Number(box[2])) {
    throw new Error('Use a square viewBox="0 0 N N" on the source SVG.');
  }
  return box[0].split('"')[1];
}

function recolor(source, color) {
  if (!/^<svg\b[^>]*>\s*<path\s+(?:(?:fill-rule|fill|d)="[^"]+"\s*)+\/>\s*<\/svg>$/.test(source) ||
      !/\bfill="#[\da-f]{6}"/i.test(source)) {
    throw new Error("Draw the one-color mark as one compound path with an explicit six-digit fill.");
  }
  return source.replace(/\bfill="#[\da-f]{6}"/i, `fill="${color}"`);
}

async function visible(buffer, name) {
  const { channels } = await sharp(buffer).stats();
  if (!channels.slice(0, 3).some(channel => channel.max - channel.min >= 24)) {
    throw new Error(`${name} is blank or has too little contrast. Change the artwork or field.`);
  }
}

async function transparent(buffer, name) {
  const image = sharp(buffer);
  const { width, height, hasAlpha, format } = await image.metadata();
  if (name.endsWith(".png") && format !== "png") throw new Error(name + " must be a PNG.");
  if (width !== height || !hasAlpha) throw new Error(`${name} needs a square, transparent canvas.`);
  const pixels = await image.resize(512).ensureAlpha().raw().toBuffer();
  let visible = 0;
  for (let i = 3; i < pixels.length; i += 4) {
    if (pixels[i] < 128) continue;
    visible++;
    const p = (i - 3) / 4;
    if (Math.hypot(p % 512 - 255.5, Math.floor(p / 512) - 255.5) * 0.8 >= 256) {
      throw new Error(`${name} crosses the circular avatar crop. Give the artwork more room.`);
    }
  }
  if (!visible) throw new Error(`${name} has no visible mark.`);
}

async function optional(path) {
  try {
    return await readFile(path);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return undefined;
  }
}

function composer(field) {
  const rgb = field.slice(1).match(/../g).map(pair => parseInt(pair, 16) / 255);
  return JSON.stringify({
    fill: { "automatic-gradient": `extended-srgb:${rgb.join(",")},1.000` },
    groups: [{
      layers: [{
        name: "Mark", glass: false,
        "image-name-specializations": [
          { value: "Artwork.png" },
          { appearance: "tinted", value: "Contour.png" },
        ],
      }],
      shadow: { kind: "neutral", opacity: 0.12 }, specular: false,
    }],
    "supported-platforms": { squares: ["macOS"] },
  }, null, 2);
}

export async function loadArtwork(dir) {
  const read = name => optional(join(dir, name));
  const field = (await read("field.txt"))?.toString().trim() ?? "#090a13";
  if (!/^#[\da-f]{6}$/i.test(field)) throw new Error("Use #RRGGBB in field.txt.");
  const dark = sharp({ create: { width: 1, height: 1, channels: 3, background: field } });
  const lightField = (await dark.greyscale().raw().toBuffer())[0] > 145;
  const mark = (await readFile(join(dir, "mark.svg"), "utf8")).trim();
  const micro = (await read("micro.svg"))?.toString().trim() ?? mark;
  const mark32 = (await read("mark-32.svg"))?.toString().trim();
  const inverse = recolor(mark, white);
  const vector = (await read("color.svg"))?.toString().trim();
  const color = vector ?? (lightField ? mark : inverse);
  const smallInk = lightField ? "#000000" : white;
  const small = recolor(micro, smallInk);
  const art = await read("art.png");
  for (const [key, svg] of Object.entries({ mark, micro, color, ...(mark32 && { "mark-32": mark32 }) })) {
    if (!svg.startsWith("<svg ") || /<(?!\/?(?:svg|path|defs|linearGradient|radialGradient|stop|g)\b)|\b(?:style|href|on\w+)\s*=|url\((?!#)/i.test(svg)) {
      throw new Error(`${key}.svg requires self-contained paths and local gradients.`);
    }
    viewBox(svg);
    await transparent(Buffer.from(svg), key + ".svg");
  }
  if (art) await transparent(art, "art.png");
  const image = art ?? Buffer.from(color);
  async function tile(source, size, fill, fraction = 0.8) {
    const input = await sharp(source).resize(Math.round(size * fraction)).png().toBuffer();
    return sharp({ create: { width: size, height: size, channels: 4, background: fill } })
      .composite([{ input }]).png().toBuffer();
  }
  async function placement(file, width, height, fallback) {
    const asset = await read(file);
    if (!asset) return fallback();
    const info = await sharp(asset).metadata();
    if (info.format !== "png" || info.width !== width || info.height !== height) {
      throw new Error(`${file} must be a ${width}×${height} PNG.`);
    }
    return asset;
  }
  const cover = await read("cover.png");
  if (cover && (await sharp(cover).metadata()).format !== "png") throw new Error("cover.png must be a PNG.");
  const wide = async (width, height) => {
    if (cover) return sharp(cover).resize(width, height, { fit: "contain", background: field }).png().toBuffer();
    const input = await tile(image, height, field, 0.67);
    return sharp({ create: {width, height, channels: 4, background: field} }).composite([{input}]).png().toBuffer();
  };
  const square = await tile(image, 1024, field);
  const badge = frame(color, field, 1024, 1024, 0.8);
  const sources = {
    "mark.svg": mark,
    "mark-inverse.svg": inverse,
    "mark-duotone.svg": color,
    "micro.svg": micro,
    "menubar.svg": recolor(micro, "#000000"),
    "horizontal.svg": frame(color, field, 1024, 512, 0.76),
    "stacked.svg": frame(color, field, 512, 640, 0.64),
    "badge.svg": badge,
    "app-icon.svg": badge,
    "social-avatar.svg": badge,
    "favicon.svg": viewBox(micro) === "0 0 16 16" ? frame(small, field, 16, 16, 1) : frame(small, field, 64, 64, 0.88),
    ...(mark32 && {
      "mark-32.svg": recolor(mark32, "#000000"),
      "favicon-32.svg": frame(recolor(mark32, smallInk), field, 32, 32, 1),
    }),
    "title-slide.svg": frame(color, field, 1920, 1080, 0.67),
    "og.svg": frame(color, field, 1200, 630, 0.67),
    "x-header.svg": frame(color, field, 1500, 500, 0.67),
  };
  const files = {
    "social/github.png": await placement("github.png", 500, 500, () => tile(image, 500, field)),
    "social/x.png": await placement("x.png", 400, 400, () => tile(image, 400, field)),
    "social/repository.png": await placement("repository.png", 1280, 640, () => wide(1280, 640)),
    "apple/AppIcon.icon/icon.json": composer(field),
    "apple/AppIcon.icon/Assets/Artwork.png": await tile(image, 1024, "transparent"),
    "apple/AppIcon.icon/Assets/Contour.png": await tile(Buffer.from(inverse), 1024, "transparent"),
  };
  await visible(square, "App icon");
  await visible(Buffer.from(badge), "Vector badge");
  await visible(files["social/github.png"], "GitHub avatar");
  await visible(files["social/x.png"], "X avatar");
  if (art) files["logo/art.png"] = art;
  if (cover) files["presentation/cover.png"] = cover;
  return { hasColor: Boolean(vector), sources, square, files, slide: await wide(1920, 1080), og: await placement("og.png", 1200, 630, () => wide(1200, 630)),
    header: await placement("header.png", 1500, 500, () => wide(1500, 500)) };
}

import { createHash } from "node:crypto";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { archive, archivePath, files } from "./archive.mjs";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const artifactsRoot = join(root, "artifacts");
const downloadsRoot = join(root, "public", "downloads");
const data = JSON.parse(await readFile(join(root, "brand", "runes.json"), "utf8"));
const entities = [data.master, ...data.projects];
const groups = ["logo", "social", "apple", "windows", "web", "presentation"];

async function writePackage(directory, filename, entries) {
  const output = await archive(entries);
  const destination = join(directory, filename);
  await writeFile(destination, output);
  return {
    path: `/${archivePath(join(root, "public"), destination)}`,
    bytes: output.byteLength,
    files: entries.length,
    sha256: createHash("sha256").update(output).digest("hex"),
  };
}

await rm(downloadsRoot, { recursive: true, force: true });
await mkdir(downloadsRoot, { recursive: true });

const identities = [];
for (const entity of entities) {
  const sourceRoot = join(artifactsRoot, entity.slug);
  const destination = join(downloadsRoot, entity.slug);
  await mkdir(destination, { recursive: true });
  const sourceFiles = await files(sourceRoot);
  const completeEntries = sourceFiles.map((source) => [
    `${entity.slug}/${archivePath(sourceRoot, source)}`,
    source,
  ]);
  const packages = {
    complete: await writePackage(destination, `${entity.slug}-complete.zip`, completeEntries),
  };
  for (const group of groups) {
    const groupRoot = join(sourceRoot, group);
    const groupFiles = await files(groupRoot);
    const entries = groupFiles.map((source) => [
      `${entity.slug}/${group}/${archivePath(groupRoot, source)}`,
      source,
    ]);
    packages[group] = await writePackage(destination, `${entity.slug}-${group}.zip`, entries);
  }
  identities.push({ slug: entity.slug, packages });
}

const familySources = await files(artifactsRoot);
const familyEntries = familySources.map((source) => [
  `Runes/${archivePath(artifactsRoot, source)}`,
  source,
]);
const family = await writePackage(downloadsRoot, "runes-complete.zip", familyEntries);
const manifest = {
  system: data.system,
  version: data.version,
  family,
  identities,
};
await writeFile(join(downloadsRoot, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);

const downloadFiles = await files(downloadsRoot);
const totalBytes = (
  await Promise.all(downloadFiles.map(async (path) => (await stat(path)).size))
).reduce((sum, size) => sum + size, 0);
process.stdout.write(`${JSON.stringify({ packages: identities.length * 7 + 1, files: downloadFiles.length, totalBytes }, null, 2)}\n`);

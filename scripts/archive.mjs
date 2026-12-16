import { readFile, readdir } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { zipSync } from "fflate";

const fixedTime = new Date(1999, 11, 31, 19);

export function archivePath(from, to) {
  return relative(from, to).split(sep).join("/");
}

export async function files(directory) {
  const output = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) output.push(...(await files(path)));
    else output.push(path);
  }
  return output.sort((left, right) => (left < right ? -1 : left > right ? 1 : 0));
}

export async function archive(entries) {
  const input = {};
  for (const [name, source] of entries) {
    input[name] = [await readFile(source), { mtime: fixedTime }];
  }
  return zipSync(input, { level: 9, mtime: fixedTime });
}

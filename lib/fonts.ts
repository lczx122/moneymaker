import fs from 'node:fs/promises';
import path from 'node:path';

export interface FontSet {
  regular: Buffer;
  bold: Buffer;
}

let cached: FontSet | null = null;

export async function loadFonts(): Promise<FontSet> {
  if (cached) return cached;
  const dir = path.join(process.cwd(), 'assets', 'fonts');
  const [regular, bold] = await Promise.all([
    fs.readFile(path.join(dir, 'inter-latin-400-normal.woff')),
    fs.readFile(path.join(dir, 'inter-latin-700-normal.woff')),
  ]);
  cached = { regular, bold };
  return cached;
}

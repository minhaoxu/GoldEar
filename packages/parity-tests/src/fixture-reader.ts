import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

export async function readFixture<T>(name: string): Promise<T> {
  const path = resolve(import.meta.dirname, "../fixtures", name);
  return JSON.parse(await readFile(path, "utf8")) as T;
}

export function randomSequence(values: readonly number[]): () => number {
  let index = 0;
  return () => values[index++] ?? 0;
}

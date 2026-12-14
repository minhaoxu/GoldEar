export const ACTIVE_GENERATION_KEY = "golden-ear:db:active-generation";
export const SCALE_CONFIG_KEY = "golden-ear:last-config:scale-degree";
export const INTERVAL_CONFIG_KEY = "golden-ear:last-config:interval";
const STALE_GENERATIONS_KEY = "golden-ear:db:stale-generations";

export type StorageEntityKind = "session" | "attempt";

export function staleGenerationsKey(): string {
  return STALE_GENERATIONS_KEY;
}

export function storageEntityPrefix(generation: string, kind?: StorageEntityKind): string {
  return kind
    ? `golden-ear:db:${generation}:${kind}:`
    : `golden-ear:db:${generation}:`;
}

export function storageEntityKey(
  generation: string,
  kind: StorageEntityKind,
  id: string,
): string {
  return `${storageEntityPrefix(generation, kind)}${id}`;
}

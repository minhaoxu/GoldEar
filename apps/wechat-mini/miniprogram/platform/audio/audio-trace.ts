export type AudioTrace = Readonly<{
  record(event: string, details?: unknown): void;
  lines(): readonly string[];
  text(): string;
  clear(): void;
}>;

function normalize(value: unknown): unknown {
  if (value instanceof Error) return { name: value.name, message: value.message };
  if (typeof value === "bigint") return String(value);
  return value;
}

function stringify(details: unknown): string {
  if (details === undefined) return "";
  try {
    return ` ${JSON.stringify(details, (_key, value) => normalize(value))}`;
  } catch {
    return " [unserializable]";
  }
}

// Local-only ring buffer for on-device audio debugging. It is never sent to
// WeAnalysis and never rendered in release builds.
export function createAudioTrace(
  limit = 80,
  clock: () => number = () => Date.now(),
): AudioTrace {
  let entries: string[] = [];
  let sequence = 0;
  let startedAt: number | null = null;
  return {
    record(event, details) {
      const now = clock();
      if (startedAt === null) startedAt = now;
      const elapsed = Math.max(0, Math.round(now - startedAt));
      sequence += 1;
      entries.push(`${sequence} +${elapsed}ms ${event}${stringify(details)}`);
      if (entries.length > limit) entries = entries.slice(-limit);
    },
    lines: () => [...entries],
    text: () => entries.join("\n"),
    clear() {
      entries = [];
      sequence = 0;
      startedAt = null;
    },
  };
}

export const audioTrace = createAudioTrace(80);

function clampIndex(value: number, maxInclusive: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value < 0) return 0;
  if (value > maxInclusive) return maxInclusive;
  return value;
}

function randomIndex(rng: () => number, upperExclusive: number): number {
  if (upperExclusive <= 1) return 0;
  const raw = Math.floor(rng() * upperExclusive);
  return clampIndex(raw, upperExclusive - 1);
}

export class ShuffleBag<T> {
  private readonly candidates: readonly T[];
  private readonly rng: () => number;
  private bag: T[] = [];
  private lastEmitted: T | undefined;

  constructor(candidates: readonly T[], rng: () => number) {
    this.candidates = candidates;
    this.rng = rng;
  }

  next(): T {
    if (this.candidates.length === 0) {
      throw new Error("ShuffleBag requires at least one candidate");
    }

    if (this.bag.length === 0) {
      this.bag = this.shuffle([...this.candidates]);
      if (
        this.lastEmitted !== undefined &&
        this.bag.length >= 2 &&
        Object.is(this.bag[0], this.lastEmitted)
      ) {
        const first = this.bag.shift() as T;
        this.bag.push(first);
      }
    }

    const value = this.bag.shift() as T;
    this.lastEmitted = value;
    return value;
  }

  private shuffle(items: T[]): T[] {
    for (let i = items.length - 1; i > 0; i -= 1) {
      const j = randomIndex(this.rng, i + 1);
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  }
}


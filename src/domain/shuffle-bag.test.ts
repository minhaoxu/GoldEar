import { describe, expect, it } from "vitest";

import { ShuffleBag } from "./shuffle-bag";

function rngSequence(values: readonly number[]): () => number {
  let idx = 0;
  return () => {
    const value = values[Math.min(idx, values.length - 1)] ?? 0;
    idx += 1;
    return value;
  };
}

describe("ShuffleBag", () => {
  it("emits every candidate once before starting the next bag", () => {
    const bag = new ShuffleBag([1, 2, 3], () => 0);
    expect([bag.next(), bag.next(), bag.next()].sort()).toEqual([1, 2, 3]);
  });

  it("never repeats the last item of one bag as the first item of the next bag", () => {
    // Bag #1 shuffle: rng=0 => [2, 1] so last is 1.
    // Bag #2 shuffle: rng≈1 => [1, 2] but should rotate to [2, 1] to avoid 1→1 boundary repeat.
    const bag = new ShuffleBag([1, 2], rngSequence([0, 0.999]));
    expect([bag.next(), bag.next(), bag.next(), bag.next()]).toEqual([2, 1, 2, 1]);
  });
});


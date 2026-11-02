import { describe, expect, it } from "vitest";
import { renderHook } from "@testing-library/react";
import { useTrainingSession } from "./use-training-session";

describe("useTrainingSession", () => {
  it("is exported as a hook", () => {
    expect(useTrainingSession).toBeTypeOf("function");
    expect(() => renderHook(() => useTrainingSession({} as never))).toThrow();
  });
});

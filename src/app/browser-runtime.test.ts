import { afterEach, describe, expect, it, vi } from "vitest";
import { createBrowserAudio } from "./browser-runtime";

afterEach(() => vi.unstubAllGlobals());

function stubAudioContext(order: string[]): void {
  class StubAudioContext {
    constructor() {
      order.push("context");
    }
  }

  vi.stubGlobal("AudioContext", StubAudioContext);
}

describe("createBrowserAudio", () => {
  it("sets playback before constructing AudioContext when Audio Session is available", () => {
    const order: string[] = [];
    const audioSession = {
      set type(value: string) {
        order.push(`session:${value}`);
      },
    };
    vi.stubGlobal("navigator", { audioSession });
    stubAudioContext(order);

    createBrowserAudio();

    expect(order).toEqual(["session:playback", "context"]);
  });

  it("constructs AudioContext when Audio Session is unavailable", () => {
    const order: string[] = [];
    vi.stubGlobal("navigator", {});
    stubAudioContext(order);

    expect(() => createBrowserAudio()).not.toThrow();
    expect(order).toEqual(["context"]);
  });

  it("constructs AudioContext after a throwing Audio Session setter", () => {
    const order: string[] = [];
    const audioSession = {
      set type(value: string) {
        order.push(`session:${value}`);
        throw new Error("unsupported-session-category");
      },
    };
    vi.stubGlobal("navigator", { audioSession });
    stubAudioContext(order);

    expect(() => createBrowserAudio()).not.toThrow();
    expect(order).toEqual(["session:playback", "context"]);
  });
});

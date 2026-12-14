import { describe, expect, it } from "vitest";

import { PIANO_DEMO_MANIFEST as PWA_MANIFEST } from "../../../apps/pwa/src/audio/sample-loader";
import { PIANO_DEMO_MANIFEST as CORE_MANIFEST } from "../../core/src/audio/piano-demo-manifest";

describe("piano demo manifest parity", () => {
  it("uses one exact manifest in PWA and WeChat builds", () => {
    expect(PWA_MANIFEST).toBe(CORE_MANIFEST);
  });
});

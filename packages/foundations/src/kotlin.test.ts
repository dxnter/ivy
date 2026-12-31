/* oxlint-disable ivy/color-literal -- these tests check literal colors the Kotlin writer produces. */
import { describe, expect, it } from "vitest";

import { composeColor, kotlinTokens } from "./kotlin.ts";

const options = { header: "//", packageName: "test", face: "IBM Plex Sans" };

describe("composeColor", () => {
  it("writes an opaque hex color with a full alpha byte", () => {
    expect(composeColor("#f97315")).toBe("Color(0xFFF97315)");
  });

  it("keeps a translucent color's alpha", () => {
    expect(composeColor("oklch(0 0 0 / 0.6)")).toBe("Color(0x99000000)");
  });

  it("rejects what is not a color", () => {
    expect(() => composeColor("0 1px 2px")).toThrow("Not a color");
  });
});

describe("kotlinTokens", () => {
  const light = { "text-primary": "#000000", "shadow-raised": "0 1px 2px" };
  const dark = { "text-primary": "#ffffff", "shadow-raised": "0 1px 2px" };

  it("maps pixels to sp and dp, tracking to em, and leaves the rest out", () => {
    const file = kotlinTokens(
      light,
      dark,
      {
        "text-body-size": "14px",
        "tracking-heading": "-0.015em",
        "radius-card": "10px",
        "space-4": "16px",
        "control-md": "32px",
        "font-sans": options.face,
        "motion-fast": "100ms",
        "motion-ease": "cubic-bezier(0.2, 0, 0, 1)",
      },
      options,
    );
    expect(file).toContain(options.face);
    expect(file).toContain("val bodySize = 14.sp");
    expect(file).toContain("val trackingHeading = (-0.015).em");
    expect(file).toContain("val card = 10.dp");
    expect(file).toContain("val s4 = 16.dp");
    expect(file).toContain("textPrimary = Color(0xFFFFFFFF)");
    expect(file).toContain("val fast = 100");
    expect(file).toContain("val ease = CubicBezierEasing(0.2f, 0f, 0f, 1f)");
    expect(file).not.toMatch(/shadowRaised|controlMd|fontSans/);
  });

  it("fails on a motion value it cannot carry", () => {
    expect(() =>
      kotlinTokens(light, dark, { "motion-fast": "0.1s" }, options),
    ).toThrow("Not a duration in milliseconds");
    expect(() =>
      kotlinTokens(light, dark, { "motion-ease": "ease-out" }, options),
    ).toThrow("Not a cubic-bezier easing");
  });

  it("fails on a property it has no rule for", () => {
    expect(() => kotlinTokens(light, dark, { blur: "4px" }, options)).toThrow(
      "--ivy-blur has no place",
    );
  });
});

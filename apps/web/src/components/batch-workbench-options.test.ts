import { PYNOAI_VOICES } from "@/lib/pynoai-voices";
import { describe, expect, it } from "vitest";
import { ANIMATION_EFFECTS, SUBTITLE_STYLES, TRANSITION_STYLES } from "@/const/styleValue";
import { BATCH_SUBTITLE_ANIMATION_OPTIONS, BATCH_SUBTITLE_STYLE_OPTIONS, BATCH_TRANSITION_OPTIONS } from "./batch-workbench-options";

describe("batch workbench options", () => {
  it("reuses creation export transition styles", () => {
    expect(BATCH_TRANSITION_OPTIONS.slice(1).map((option) => option.style)).toEqual(
      TRANSITION_STYLES.map((style) => style.value),
    );
  });

  it("reuses creation export subtitle styles and animation names", () => {
    expect(BATCH_SUBTITLE_STYLE_OPTIONS.slice(1).map((option) => option.style)).toEqual(
      SUBTITLE_STYLES.map((style) => style.value),
    );
    expect(BATCH_SUBTITLE_ANIMATION_OPTIONS.slice(1).map((option) => option.name)).toEqual(
      ANIMATION_EFFECTS.subtitle.map((animation) => animation.name),
    );
  });

  it("offers PynoAI speech voices as selectable values", () => {
    expect(PYNOAI_VOICES).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ value: "female-shaonv" }),
        expect.objectContaining({ value: "male-qn-qingse" }),
      ]),
    );
  });
});

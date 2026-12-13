import { ANIMATION_EFFECTS, SUBTITLE_STYLES, TRANSITION_STYLES } from "@/const/styleValue";

export const BATCH_TRANSITION_OPTIONS = [
  { label: "No transition", value: "none", style: undefined, url: undefined },
  ...TRANSITION_STYLES.map((style) => ({
    label: style.label.replace("transition.", "").replace(/([A-Z])/g, " $1").replace(/^./, (char) => char.toUpperCase()),
    value: style.value,
    style: style.value,
    url: style.url,
  })),
] as const;

export const BATCH_SUBTITLE_STYLE_OPTIONS = [
  { label: "No subtitles", value: "none", style: undefined },
  ...SUBTITLE_STYLES.map((style, index) => ({
    label: style.description || `Subtitle style ${index + 1}`,
    value: style.value,
    style: style.value,
  })),
] as const;

export const BATCH_SUBTITLE_ANIMATION_OPTIONS = [
  { label: "No animation", value: "none", name: undefined },
  ...ANIMATION_EFFECTS.subtitle.map((animation) => ({
    label: animation.desc.split(".").at(-1) || animation.name,
    value: animation.name,
    name: animation.name,
  })),
] as const;

export const PYNOAI_VOICES = [
  { value: "female-shaonv", label: "Female", gender: "female" },
  { value: "male-qn-qingse", label: "Male", gender: "male" },
  { value: "audiobook_female_1", label: "Audiobook Female", gender: "female" },
  { value: "audiobook_male_1", label: "Audiobook Male", gender: "male" },
] as const;

type PynoAIVoice = (typeof PYNOAI_VOICES)[number]["value"];
export const DEFAULT_PYNOAI_VOICE = PYNOAI_VOICES[0].value;

const legacyVoices = new Map<string, PynoAIVoice>([
  ["Calm_Woman", "audiobook_female_1"],
  ...["Xiaoxiao", "Xiaoyi", "Xiaochen", "Xiaoxuan", "Jenny", "Aria", "Sonia", "Nanami", "SunHi"]
    .map((name): [string, PynoAIVoice] => [name, "female-shaonv"]),
  ...["Yunjian", "Yunxi", "Yunxia", "Yunyang", "Yunze", "Guy", "Keita", "InJoon"]
    .map((name): [string, PynoAIVoice] => [name, "male-qn-qingse"]),
]);

export function findPynoAIVoice(voiceId?: string): PynoAIVoice | undefined {
  const id = voiceId?.trim();
  const supported = PYNOAI_VOICES.find((voice) => voice.value === id);
  if (supported) return supported.value;
  const legacyName = id?.match(/^[a-z]{2}-[A-Z]{2}-(.+)Neural$/)?.[1] ?? id;
  return legacyName ? legacyVoices.get(legacyName) : undefined;
}

export function resolvePynoAIVoice(voiceId?: string, fallback: PynoAIVoice = DEFAULT_PYNOAI_VOICE): PynoAIVoice {
  return findPynoAIVoice(voiceId) ?? fallback;
}

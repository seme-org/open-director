import { DEFAULT_PYNOAI_VOICE, resolvePynoAIVoice } from "@/lib/pynoai-voices";
import { requestPynoAI } from "./client";

export type SubtitleTiming = { text: string; start: number; end: number };

const MAX_SPEECH_CHARACTERS = 3000;
// The PynoAI speech endpoint returns 24 kHz, mono, 16-bit PCM in a WAV container.
const WAV_HEADER_SIZE = 44;
const PCM_BYTES_PER_SECOND = 24_000 * 2;

const sentenceSegmenter = new Intl.Segmenter(undefined, { granularity: "sentence" });

function speechSegments(text: string) {
  return Array.from(sentenceSegmenter.segment(text.trim())).flatMap(({ segment }) => {
    const characters = Array.from(segment.trim());
    const segments: string[] = [];
    for (let start = 0; start < characters.length; start += MAX_SPEECH_CHARACTERS) {
      segments.push(characters.slice(start, start + MAX_SPEECH_CHARACTERS).join(""));
    }
    return segments;
  });
}

export async function synthesizePynoAISpeech(
  text: string,
  options: { voiceId?: string; speed?: number },
) {
  if (!text.trim()) throw new Error("Speech text is empty.");
  const modelId = process.env.PYNOAI_TTS_MODEL || "speech-2.8-turbo";
  const defaultVoice = resolvePynoAIVoice(process.env.PYNOAI_TTS_VOICE, DEFAULT_PYNOAI_VOICE);
  const voice = resolvePynoAIVoice(options.voiceId, defaultVoice);
  const speed = options.speed != null && Number.isFinite(options.speed)
    ? Math.min(2, Math.max(0.5, options.speed))
    : 1;
  const segments = speechSegments(text);
  const batches: string[][] = [];
  let batchLength = 0;
  for (const segment of segments) {
    const length = Array.from(segment).length;
    if (!batches.length || batchLength + 1 + length > MAX_SPEECH_CHARACTERS) {
      batches.push([]);
      batchLength = 0;
    }
    batches.at(-1)!.push(segment);
    batchLength += length + (batchLength ? 1 : 0);
  }

  const audioParts: Buffer[] = [];
  const subtitleTimings: SubtitleTiming[] = [];
  let header: Buffer | undefined;
  let totalBytes = 0;
  for (const batch of batches) {
    const input = batch.join("\n");
    const response = await requestPynoAI("/audio/speech", {
      model: modelId, input, voice, speed, response_format: "wav",
    }, 120_000);
    const wav = Buffer.from(await response.arrayBuffer());
    if (
      wav.length <= WAV_HEADER_SIZE || wav.toString("ascii", 0, 4) !== "RIFF" ||
      wav.toString("ascii", 8, 16) !== "WAVEfmt " || wav.readUInt32LE(16) !== 16 ||
      wav.readUInt16LE(20) !== 1 || wav.readUInt16LE(22) !== 1 ||
      wav.readUInt32LE(24) !== 24_000 || wav.readUInt16LE(34) !== 16 ||
      wav.toString("ascii", 36, 40) !== "data" || wav.readUInt32LE(40) !== wav.length - WAV_HEADER_SIZE ||
      wav.length % 2 !== 0
    ) {
      throw new Error("PynoAI returned an invalid speech WAV.");
    }

    header ??= Buffer.from(wav.subarray(0, WAV_HEADER_SIZE));
    const pcm = wav.subarray(WAV_HEADER_SIZE);
    audioParts.push(pcm);
    // The API returns audio only. Distribute each chunk's measured duration over its sentences.
    const characterCount = Array.from(batch.join("")).length;
    let previousCharacters = 0;
    for (const sentence of batch) {
      const nextCharacters = previousCharacters + Array.from(sentence).length;
      subtitleTimings.push({
        text: sentence,
        start: Math.round((totalBytes + pcm.length * previousCharacters / characterCount) / PCM_BYTES_PER_SECOND * 1000),
        end: Math.round((totalBytes + pcm.length * nextCharacters / characterCount) / PCM_BYTES_PER_SECOND * 1000),
      });
      previousCharacters = nextCharacters;
    }
    totalBytes += pcm.length;
  }

  if (!header) throw new Error("Speech text is empty.");
  header.writeUInt32LE(totalBytes + WAV_HEADER_SIZE - 8, 4);
  header.writeUInt32LE(totalBytes, 40);
  return {
    audio: Buffer.concat([header, ...audioParts]),
    duration: totalBytes / PCM_BYTES_PER_SECOND,
    subtitleTimings,
    modelId,
    voice,
  };
}

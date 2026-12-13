import { afterEach, expect, it, vi } from "vitest";
import { synthesizePynoAISpeech } from "./speech";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("joins gateway speech chunks into a WAV with continuous subtitle timing", async () => {
  vi.stubEnv("PYNOAI_API_KEY", "test-key");
  const fetchMock = vi.fn(async () => {
    const audio = new Uint8Array(48_044);
    const wav = Buffer.from(audio.buffer);
    wav.write("RIFF");
    wav.writeUInt32LE(wav.length - 8, 4);
    wav.write("WAVEfmt ", 8);
    wav.writeUInt32LE(16, 16);
    wav.writeUInt16LE(1, 20);
    wav.writeUInt16LE(1, 22);
    wav.writeUInt32LE(24_000, 24);
    wav.writeUInt32LE(48_000, 28);
    wav.writeUInt16LE(2, 32);
    wav.writeUInt16LE(16, 34);
    wav.write("data", 36);
    wav.writeUInt32LE(48_000, 40);
    return new Response(audio, { headers: { "Content-Type": "audio/wav" } });
  });
  vi.stubGlobal("fetch", fetchMock);

  const result = await synthesizePynoAISpeech("字".repeat(3001), {});
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(result.duration).toBe(2);
  expect(result.audio.length).toBe(96_044);
  expect(result.audio.readUInt32LE(40)).toBe(96_000);
  expect(result.subtitleTimings.map(({ start, end }) => [start, end])).toEqual([[0, 1000], [1000, 2000]]);
});

import { randomUUID } from "node:crypto";
import { minioStorage } from "@/server/storage/minio";
import { requestPynoAI } from "@/server/pynoai/client";
import { synthesizePynoAISpeech } from "@/server/pynoai/speech";
import type { AspectRatio, MediaGenerationResult, MediaProvider } from "../media-provider";
import { uploadLocalBgm } from "./local-bgm";
import { imageFileType, loadReferenceImage } from "./reference-image";

const DEFAULT_IMAGE_MODEL = "nano-banana-2";
const IMAGE_TIMEOUT_MS = 120_000;

function imagePrompt(prompt: string, aspectRatio: AspectRatio = "16:9") {
  return `${prompt}\nOutput image aspect ratio: ${aspectRatio}.`;
}

async function storeGeneratedImage(response: Response, modelId: string): Promise<MediaGenerationResult> {
  const result = await response.json() as { data?: Array<{ url?: string; b64_json?: string }> };
  const image = result.data?.[0];
  if (image?.b64_json) {
    const body = Buffer.from(image.b64_json, "base64");
    const { contentType, extension } = imageFileType(body);
    const stored = await minioStorage.putObject({
      objectKey: `media/images/${randomUUID()}.${extension}`, body, contentType,
    });
    return { outputs: [stored.publicUrl], raw: { provider: "pynoai", modelId } };
  }
  if (image?.url && /^https?:\/\//i.test(image.url)) {
    return { outputs: [image.url], raw: { provider: "pynoai", modelId } };
  }
  throw new Error("PynoAI returned no generated image.");
}

export function createPynoAIMediaProvider(): MediaProvider {
  return {
    async generateImage(prompt, { aspectRatio }) {
      const model = process.env.PYNOAI_IMAGE_MODEL || DEFAULT_IMAGE_MODEL;
      const response = await requestPynoAI("/images/generations", {
        model, prompt: imagePrompt(prompt, aspectRatio), size: "1K",
      }, IMAGE_TIMEOUT_MS);
      return storeGeneratedImage(response, model);
    },

    async generateImageWithReference(prompt, referenceUrls, { aspectRatio }) {
      const model = process.env.PYNOAI_IMAGE_EDIT_MODEL || DEFAULT_IMAGE_MODEL;
      const form = new FormData();
      form.append("model", model);
      form.append("prompt", imagePrompt(prompt, aspectRatio));
      form.append("size", "1K");
      for (const [index, url] of [...new Set(referenceUrls)].entries()) {
        const { blob, extension } = await loadReferenceImage(url);
        form.append("image", blob, `reference-${index + 1}.${extension}`);
      }
      const response = await requestPynoAI("/images/edits", form, IMAGE_TIMEOUT_MS);
      return storeGeneratedImage(response, model);
    },

    async generateTTS(text, options) {
      const { audio, duration, modelId, voice } = await synthesizePynoAISpeech(text, options);
      const stored = await minioStorage.putObject({
        objectKey: `media/tts/${randomUUID()}.wav`, body: audio, contentType: "audio/wav",
      });
      return { outputs: [stored.publicUrl], raw: { provider: "pynoai", modelId, voice, duration } };
    },

    async generateBGM(prompt) {
      return { outputs: [await uploadLocalBgm(prompt)], raw: { provider: "local" } };
    },
  };
}

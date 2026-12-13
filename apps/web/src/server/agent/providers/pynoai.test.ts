import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createPynoAIMediaProvider } from "./pynoai";
import { minioStorage } from "@/server/storage/minio";
import { executeRunnerTasks, type RunnerTask } from "../media-provider";

const mockPrisma = vi.hoisted(() => ({
  toolCall: {
    create: vi.fn(),
    update: vi.fn(),
  },
  asset: {
    create: vi.fn(),
  },
  thread: {
    findUnique: vi.fn().mockResolvedValue({ coverUrl: null }),
    update: vi.fn(),
  },
  agentState: {
    update: vi.fn(),
  },
}));

vi.mock("@/server/db/prisma", () => ({
  prisma: mockPrisma,
}));

const { loadReferenceImage } = vi.hoisted(() => ({ loadReferenceImage: vi.fn() }));
vi.mock("./reference-image", async (importOriginal) => ({
  ...await importOriginal<typeof import("./reference-image")>(),
  loadReferenceImage,
}));

vi.mock("@/server/storage/minio", () => ({
  minioStorage: {
    putObject: vi.fn(async ({ objectKey }: { objectKey: string }) => ({
      publicUrl: `https://cdn.example/${objectKey.startsWith("media/tts/") ? "voice.wav" : "image.png"}`,
    })),
  },
}));

const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2ioAAAAASUVORK5CYII=";

function speechResponse() {
  const wav = Buffer.alloc(48_044);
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
  return new Response(new Uint8Array(wav), { headers: { "Content-Type": "audio/wav" } });
}

function runTasks(tasks: RunnerTask[], onTaskStatus?: Parameters<typeof executeRunnerTasks>[0]["onTaskStatus"]) {
  return executeRunnerTasks({ threadId: "thread-1", recipeId: "recipe-1", blocks: [], tasks, onTaskStatus });
}

describe("PynoAI media runner", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("PYNOAI_API_KEY", "test-key");
    vi.stubEnv("PYNOAI_BASE_URL", "https://gt.pynoai.com/v1/");
    vi.stubEnv("PYNOAI_IMAGE_MODEL", "nano-banana-2");
    vi.stubEnv("PYNOAI_IMAGE_EDIT_MODEL", "nano-banana-2");
    vi.stubEnv("PYNOAI_TTS_MODEL", "speech-2.8-turbo");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("generates a portrait image and persists base64 output in object storage", async () => {
    const gateway = vi.fn().mockResolvedValue(Response.json({ data: [{ b64_json: PNG }] }));
    vi.stubGlobal("fetch", gateway);
    const result = await createPynoAIMediaProvider().generateImage("buildings", { aspectRatio: "9:16" });
    const [url, request] = gateway.mock.calls[0]!;
    expect(url).toBe("https://gt.pynoai.com/v1/images/generations");
    expect(request.headers.get("authorization")).toBe("Bearer test-key");
    expect(JSON.parse(request.body)).toMatchObject({ model: "nano-banana-2", size: "1K", prompt: expect.stringContaining("9:16") });
    expect(minioStorage.putObject).toHaveBeenCalledWith(expect.objectContaining({ contentType: "image/png" }));
    expect(result.outputs).toEqual(["https://cdn.example/image.png"]);
  });

  it("uses multipart image uploads for a dependent reference shot", async () => {
    loadReferenceImage.mockResolvedValue({ blob: new Blob([new Uint8Array(Buffer.from(PNG, "base64"))], { type: "image/png" }), extension: "png" });
    const gateway = vi.fn()
      .mockResolvedValueOnce(Response.json({ data: [{ url: "https://cdn.example/character.png" }] }))
      .mockResolvedValueOnce(Response.json({ data: [{ url: "https://cdn.example/shot.png" }] }));
    vi.stubGlobal("fetch", gateway);
    mockPrisma.toolCall.create.mockResolvedValueOnce({ id: "tool-character" }).mockResolvedValueOnce({ id: "tool-shot" });
    mockPrisma.asset.create.mockResolvedValueOnce({ id: "asset-character" }).mockResolvedValueOnce({ id: "asset-shot" });

    const result = await runTasks([
      { id: "character", tool: "create_character", sceneTitle: "Character", prompt: "a sailor", status: "planned" },
      {
        id: "shot", tool: "image_to_image", sceneTitle: "Shot", prompt: "at sea", status: "planned",
        dependsOn: "character", referenceUrls: ["https://cdn.example/scene.png"],
      },
    ]);

    const [url, request] = gateway.mock.calls[1]!;
    expect(url).toBe("https://gt.pynoai.com/v1/images/edits");
    expect(request.headers.get("authorization")).toBe("Bearer test-key");
    expect(request.headers.has("content-type")).toBe(false);
    expect(request.body.get("model")).toBe("nano-banana-2");
    expect(request.body.getAll("image").map((image: File) => image.name)).toEqual(["reference-1.png", "reference-2.png"]);
    expect(loadReferenceImage.mock.calls).toEqual([["https://cdn.example/scene.png"], ["https://cdn.example/character.png"]]);
    expect(mockPrisma.asset.create).toHaveBeenLastCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        metadata: expect.objectContaining({
          provider: "pynoai", modelId: "nano-banana-2",
          dependencyUrls: ["https://cdn.example/scene.png", "https://cdn.example/character.png"],
        }),
      }),
    }));
    expect(result.map((asset) => asset.assetId)).toEqual(["asset-character", "asset-shot"]);
    expect(mockPrisma.agentState.update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ currentStep: "media_completed" }),
    }));
  });

  it("uploads speech as WAV and records its model, duration and task status", async () => {
    const gateway = vi.fn().mockResolvedValue(speechResponse());
    vi.stubGlobal("fetch", gateway);
    mockPrisma.toolCall.create.mockResolvedValueOnce({ id: "tool-voice" });
    mockPrisma.asset.create.mockResolvedValueOnce({ id: "asset-voice" });
    const statuses = vi.fn();

    await runTasks([
      { id: "voice", tool: "tts_create", sceneTitle: "Scene", prompt: "你好", status: "planned", voiceId: "zh-CN-YunxiNeural", speed: 1.1 },
    ], statuses);

    const [url, request] = gateway.mock.calls[0]!;
    expect(url).toBe("https://gt.pynoai.com/v1/audio/speech");
    expect(JSON.parse(request.body)).toEqual({
      model: "speech-2.8-turbo", input: "你好", voice: "male-qn-qingse", speed: 1.1, response_format: "wav",
    });
    expect(minioStorage.putObject).toHaveBeenCalledWith(expect.objectContaining({ contentType: "audio/wav" }));
    expect(statuses.mock.calls.map(([event]) => event.status)).toEqual(["running", "completed"]);
    expect(mockPrisma.asset.create).toHaveBeenLastCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        url: "https://cdn.example/voice.wav",
        metadata: expect.objectContaining({ provider: "pynoai", modelId: "speech-2.8-turbo", duration: 1 }),
      }),
    }));
  });

  it("records gateway failures without creating assets", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(
      { error: { message: "Insufficient balance" } },
      { status: 402 },
    )));
    mockPrisma.toolCall.create.mockResolvedValueOnce({ id: "tool-failed" });
    const statuses = vi.fn();

    await expect(runTasks([
      { id: "scene", tool: "create_location", sceneTitle: "Scene", prompt: "at sea", status: "planned" },
    ], statuses)).rejects.toThrow("PynoAI /images/generations failed (HTTP 402): Insufficient balance");

    expect(mockPrisma.asset.create).not.toHaveBeenCalled();
    expect(mockPrisma.toolCall.update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ status: "FAILED" }),
    }));
    expect(statuses.mock.calls.map(([event]) => event.status)).toEqual(["running", "failed"]);
  });
});

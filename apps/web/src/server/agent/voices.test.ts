import { describe, expect, it, vi } from "vitest";
import { loadAvailableVoices, resolveVoiceById, resolveVoiceForGender } from "./voices";

vi.mock("@/server/db/prisma", () => ({
  prisma: {
    voices: {
      findMany: vi.fn(),
    },
  },
}));

describe("database voice catalog", () => {
  it("uses database metadata for supported PynoAI voices and maps legacy IDs", async () => {
    const { prisma } = await import("@/server/db/prisma");
    const prismaMock = prisma as unknown as { voices: { findMany: ReturnType<typeof vi.fn> } };
    prismaMock.voices.findMany.mockResolvedValueOnce([
      {
        voiceId: "audiobook_female_1",
        name: "Calm Woman",
        gender: "female",
        detail: "Warm narration",
        voiceSample: "https://cdn.test/calm.mp3",
        isPublic: true,
        userId: null,
      },
    ] as never);

    const voices = await loadAvailableVoices("user-1");
    expect(voices).toHaveLength(4);
    expect(voices).toEqual(expect.arrayContaining([
      expect.objectContaining({
        voiceId: "audiobook_female_1",
        name: "Calm Woman",
        gender: "female",
        voiceSampleUrl: "https://cdn.test/calm.mp3",
      }),
    ]));
    expect(resolveVoiceById(voices, "Calm_Woman")?.voiceId).toBe("audiobook_female_1");
    expect(prismaMock.voices.findMany).toHaveBeenCalledWith({
      where: { OR: [{ isPublic: true }, { userId: "user-1" }] },
      orderBy: [{ isPublic: "desc" }, { createdAt: "desc" }, { voiceId: "asc" }],
      select: {
        voiceId: true,
        name: true,
        gender: true,
        detail: true,
        voiceSample: true,
        isPublic: true,
        userId: true,
      },
    });
  });

  it("chooses a matching voice by gender from the catalog", () => {
    expect(
      resolveVoiceForGender(
        [
          { voiceId: "Calm_Woman", name: "Calm Woman", gender: "female", detail: "", voiceSampleUrl: "", isPublic: true, userId: null },
          { voiceId: "Elegant_Man", name: "Elegant Man", gender: "male", detail: "", voiceSampleUrl: "", isPublic: true, userId: null },
        ],
        "male",
      ).voiceId,
    ).toBe("Elegant_Man");
  });
});

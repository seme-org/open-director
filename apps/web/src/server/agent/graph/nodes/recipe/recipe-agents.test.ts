import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";

vi.mock("./shared", () => ({
  createModel: vi.fn(),
  sendAgentProgress: vi.fn((_writer: unknown, agentName: string, status: string, extra?: Record<string, unknown>) => {}),
  mergeRecipe: (base: Record<string, unknown>, patch: Record<string, unknown>) => ({ ...base, ...patch }),
  sleep: vi.fn(() => Promise.resolve()),
  resolveLanguage: vi.fn(() => undefined),
  languageInstruction: vi.fn(() => ""),
  callStructuredWithRetry: vi.fn(async (
    llm: { stream: (msgs: unknown[]) => AsyncIterable<unknown> },
    msgs: unknown[],
    _agentName: string,
    _writer?: unknown,
    onChunk?: (partial: Record<string, unknown>) => void,
  ) => {
    const stream = await llm.stream(msgs);
    let partial: Record<string, unknown> | undefined;
    for await (const chunk of stream) {
      partial = { ...partial, ...(chunk as Record<string, unknown>) };
      onChunk?.(partial);
    }
    if (!partial) throw new Error("Empty LLM response");
    return partial;
  }),
}));

vi.mock("@/server/agent/art-styles", () => ({
  loadPublicArtStyles: vi.fn(() => Promise.resolve([
    {
      id: "style-1",
      name: "Ghibli-style",
      category: "2D Animation",
      promptPrefix: "Studio Ghibli style 2D",
      description: "Warm, Cozy, Hand-drawn 2D",
      keywords: ["ghibli", "2d"],
      imageUrl: "/images/ghibli.png",
    },
  ])),
  artStylePromptLines: (styles: Array<{ name: string; description: string; promptPrefix: string; keywords: string[] }>) =>
    styles.map((s) => `- ${s.name}: ${s.description}; promptPrefix: ${s.promptPrefix}; keywords: ${s.keywords.join(", ")}`).join("\n"),
  resolveArtStyleFromCatalog: (_catalog: unknown, name: string | null | undefined) => ({
    name: name || "Ghibli-style",
    promptPrefix: "Studio Ghibli style 2D",
    description: "Warm, Cozy, Hand-drawn 2D",
    keywords: ["ghibli", "2d"],
    imageUrl: "/images/ghibli.png",
  }),
}));

vi.mock("@/server/agent/voices", () => ({
  loadAvailableVoices: vi.fn(() => Promise.resolve([])),
  resolveVoiceById: vi.fn(() => null),
  resolveVoiceForGender: vi.fn(() => null),
  voicePromptLines: vi.fn(() => ""),
}));

vi.mock("@/server/agent/utils/recipe-persist", () => ({
  persistDirectorWorkflow: vi.fn(() => Promise.resolve({
    threadId: "test-thread",
    recipe: {},
    recipeId: "test-recipe-id",
    blockCount: 0,
    toolCallIds: [],
  })),
}));

vi.mock("@/server/db/prisma", () => ({
  prisma: {
    thread: { update: vi.fn(), create: vi.fn() },
    recipe: { create: vi.fn(() => ({ id: "test-recipe-id" })) },
    block: { deleteMany: vi.fn(), createMany: vi.fn() },
    agentState: { upsert: vi.fn() },
    toolCall: { create: vi.fn() },
  },
}));

import { createModel, sendAgentProgress, resolveLanguage, languageInstruction, callStructuredWithRetry } from "./shared";
import { buildResearchQuery, parseResearchResponseText, researchAgentNode, shouldResearchForGoal } from "./research-agent";
import { scriptAgentNode } from "./script-agent";
import { artStyleAgentNode } from "./art-style-agent";
import { storyboardAgentNode } from "./storyboard-agent";
import { characterAgentNode } from "./character-agent";
import { locationAgentNode } from "./location-agent";
import { voiceAgentNode } from "./voice-agent";
import { bgmAgentNode } from "./bgm-agent";
import { mediaAgentNode } from "./media-agent";

function mockStream(chunks: Record<string, unknown>[]) {
  return (async function* () {
    for (const chunk of chunks) {
      yield chunk;
    }
  })();
}

function setupMockLLM(chunks: Record<string, unknown>[]) {
  const structured = {
    stream: vi.fn((_: unknown[]) => mockStream(chunks)),
  };
  const mockLLM = {
    withStructuredOutput: vi.fn().mockReturnValue(structured),
    structured,
  };
  (createModel as ReturnType<typeof vi.fn>).mockReturnValue(mockLLM);
  return mockLLM;
}

function makeState(overrides: Record<string, unknown> = {}) {
  return {
    goal: "Make a story about a brave pony",
    threadId: "thread-1",
    userId: "user-1",
    recipe: {},
    messages: [],
    ...overrides,
  } as any;
}

function mockWriter() {
  return { write: vi.fn(), controller: {}, encoder: new TextEncoder(), writeText: vi.fn(), close: vi.fn() } as unknown as import("../../sse-writer").SSEWriter;
}

describe("recipe agent nodes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("researchAgentNode", () => {
    it("triggers research for known Chinese stories", () => {
      expect(shouldResearchForGoal("我想做孔融让梨的故事")).toBe(true);
      expect(buildResearchQuery("我想做孔融让梨的故事")).toContain("孔融让梨");
    });

    it("skips research for ordinary fictional ideas", async () => {
      const fetchMock = vi.fn();
      vi.stubGlobal("fetch", fetchMock);

      const result = await researchAgentNode(makeState({ goal: "Make a cozy cyberpunk cat cafe ad" }));

      expect(result.research).toMatchObject({ shouldResearch: false, notes: [] });
      expect(fetchMock).not.toHaveBeenCalled();
      expect(result.currentStep).toBe("research_agent");
    });

    it("parses compact research JSON", () => {
      expect(parseResearchResponseText(
        JSON.stringify({
          notes: ["孔融年幼时把大梨让给兄长。"],
          cautions: ["不同版本细节略有差异。"],
          sources: [{ title: "孔融让梨", url: "https://example.test/kong-rong" }],
        }),
        "孔融让梨 故事",
      )).toMatchObject({
        shouldResearch: true,
        notes: ["孔融年幼时把大梨让给兄长。"],
        cautions: ["不同版本细节略有差异。"],
        sources: [{ title: "孔融让梨", url: "https://example.test/kong-rong" }],
      });
    });

    it("uses PynoAI web search when research is needed", async () => {
      const previousKey = process.env.PYNOAI_API_KEY;
      process.env.PYNOAI_API_KEY = "test-key";
      const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => ({
        ok: true,
        json: async () => ({
          output_text: JSON.stringify({
            notes: ["孔融让梨的核心是年幼的孔融选择小梨，把大梨让给兄长。"],
            cautions: ["短视频改编应保留礼让寓意。"],
            sources: [{ title: "孔融让梨", url: "https://example.test/source" }],
          }),
        }),
      }));
      vi.stubGlobal("fetch", fetchMock);

      const result = await researchAgentNode(makeState({ goal: "我想做孔融让梨的故事" }));
      const fetchCalls = fetchMock.mock.calls as Array<[RequestInfo | URL, RequestInit]>;
      const body = JSON.parse(fetchCalls[0]![1].body as string);

      expect(new URL(String(fetchCalls[0]![0])).pathname).toBe("/v1/responses");
      expect(new Headers(fetchCalls[0]![1].headers).get("authorization")).toBe("Bearer test-key");
      expect(body.tools).toEqual([{ type: "web_search" }]);
      expect(body.tool_choice).toBe("required");
      expect(body.include).toEqual(["web_search_call.action.sources"]);
      expect(result.research).toMatchObject({
        shouldResearch: true,
        notes: ["孔融让梨的核心是年幼的孔融选择小梨，把大梨让给兄长。"],
      });

      if (previousKey === undefined) {
        delete process.env.PYNOAI_API_KEY;
      } else {
        process.env.PYNOAI_API_KEY = previousKey;
      }
    });
  });

  // --- script_agent ---
  describe("scriptAgentNode", () => {
    it("generates script and merges into recipe", async () => {
      const output = {
        title: "Brave Pony",
        summary: "A pony goes on an adventure.",
        fullStory: "A brave pony sets out to find friends.",
        highlights: [{ title: "Hook", body: "Pony leaves home" }],
        agentBriefs: {
          script_agent: "",
          art_style_agent: "",
          storyboard_agent: "",
          character_agent: "",
          location_agent: "",
          voice_agent: "",
          media_agent: "",
        },
        audience: "kids",
        tone: "warm",
        language: "en",
      };
      setupMockLLM([output]);

      const result = await scriptAgentNode(makeState());

      expect(result.recipe).toMatchObject({ title: "Brave Pony", fullStory: "A brave pony sets out to find friends." });
      expect(result.currentStep).toBe("script_agent");
    });

    it("preserves existing recipe fields when merging", async () => {
      const output = { title: "Brave Pony", summary: "A summary.", fullStory: "Story.", highlights: [], agentBriefs: { script_agent: "", art_style_agent: "", storyboard_agent: "", character_agent: "", location_agent: "", voice_agent: "", media_agent: "" }, audience: "kids", tone: "warm", language: "en" };
      setupMockLLM([output]);

      const result = await scriptAgentNode(makeState({ recipe: { artStyle: { name: "Ghibli" } } }));

      expect(result.recipe).toMatchObject({ artStyle: { name: "Ghibli" }, title: "Brave Pony" });
    });

    it("returns error when LLM produces no output", async () => {
      setupMockLLM([]);

      const result = await scriptAgentNode(makeState());
      expect(result.error).toBe("Empty LLM response");
      expect(result.currentStep).toBe("error");
    });

    it("sends SSE progress events", async () => {
      const output = { title: "T", summary: "S", fullStory: "F", highlights: [], agentBriefs: { script_agent: "", art_style_agent: "", storyboard_agent: "", character_agent: "", location_agent: "", voice_agent: "", media_agent: "" }, audience: "k", tone: "w", language: "en" };
      setupMockLLM([output]);
      const writer = mockWriter();

      await scriptAgentNode(makeState(), { configurable: { writer } });

      expect(sendAgentProgress).toHaveBeenCalledWith(writer, "script_agent", "running");
      expect(sendAgentProgress).toHaveBeenCalledWith(writer, "script_agent", "completed");
    });

    it("passes research notes into the script context", async () => {
      const output = { title: "孔融让梨", summary: "S", fullStory: "F", highlights: [], agentBriefs: { script_agent: "", art_style_agent: "", storyboard_agent: "", character_agent: "", location_agent: "", voice_agent: "", media_agent: "" }, audience: "k", tone: "w", language: "zh-CN" };
      const mockLLM = setupMockLLM([output]);

      await scriptAgentNode(makeState({
        goal: "我想做孔融让梨的故事",
        research: {
          shouldResearch: true,
          query: "孔融让梨 故事",
          notes: ["孔融年幼时把大梨让给兄长，自己选择小梨。"],
          cautions: ["保留礼让寓意。"],
          sources: [],
        },
      }));

      const streamCalls = mockLLM.structured.stream.mock.calls as Array<[Array<{ content?: unknown }>]>;
      const messages = streamCalls[0]![0];
      const humanMessageText = messages.map((message) => String(message.content ?? "")).join("\n");
      expect(humanMessageText).toContain("Reference notes from research_agent");
      expect(humanMessageText).toContain("孔融年幼时把大梨让给兄长");
    });
  });

  // --- art_style_agent ---
  describe("artStyleAgentNode", () => {
    it("generates art style from catalog", async () => {
      const output = {
        artStyle: {
          name: "Ghibli-style",
          promptPrefix: "Studio Ghibli style 2D",
          description: "Warm, Cozy",
          keywords: ["ghibli"],
          imageUrl: "/images/ghibli.png",
          reasoning: "Matches warm tone",
          detail: "Warm, Cozy",
          imagePrompt: "Studio Ghibli style 2D",
        },
      };
      setupMockLLM([output]);

      const result = await artStyleAgentNode(makeState({ recipe: { fullStory: "A pony adventure." } }));

      expect(result.recipe).toMatchObject({ artStyle: { name: "Ghibli-style" } });
      expect(result.currentStep).toBe("art_style_agent");
    });

    it("returns error when LLM produces no output", async () => {
      setupMockLLM([]);

      const result = await artStyleAgentNode(makeState());
      expect(result.error).toBe("Empty LLM response");
      expect(result.currentStep).toBe("error");
    });
  });

  // --- storyboard_agent ---
  describe("storyboardAgentNode", () => {
    it("generates scenes with shots", async () => {
      const output = {
        scenes: [
          {
            title: "Opening",
            desc: null,
            script: "The pony looks out.",
            visualPrompt: "Pony at window",
            audioPrompt: "Gentle music",
            duration: 5,
            shots: [
              {
                shotId: "s1",
                title: "Window gaze",
                description: "Pony looks out the window",
                characters: ["Pony"],
                visualElements: "Window, morning light",
                dialogue: [{ speaker: "Pony", text: "What a beautiful day!" }],
              },
            ],
          },
          {
            title: "Journey",
            desc: null,
            script: "The pony walks through forest.",
            visualPrompt: "Forest path",
            audioPrompt: "Footsteps",
            duration: 5,
            shots: [],
          },
          {
            title: "Arrival",
            desc: null,
            script: "Pony finds friends.",
            visualPrompt: "Meadow",
            audioPrompt: "Celebration",
            duration: 5,
            shots: [],
          },
        ],
      };
      setupMockLLM([output]);

      const result = await storyboardAgentNode(makeState({ recipe: { fullStory: "A pony adventure.", artStyle: { name: "Ghibli" } } }));

      expect(result.recipe).toHaveProperty("scenes");
      expect((result.recipe as any).scenes).toHaveLength(3);
      expect((result.recipe as any).scenes[0].shots[0].shotId).toBe("s1");
      expect(result.currentStep).toBe("storyboard_agent");
    });

    it("returns error when LLM produces no output", async () => {
      setupMockLLM([]);

      const result = await storyboardAgentNode(makeState());
      expect(result.error).toBe("Empty LLM response");
      expect(result.currentStep).toBe("error");
    });
  });

  // --- character_agent ---
  describe("characterAgentNode", () => {
    it("generates characters with required entity matching", async () => {
      const output = {
        characters: [
          {
            name: "Pony",
            description: "A brave pony",
            promptText: "Brave pony, brown fur, big eyes, clean background",
            type: "character",
            gender: "unknown",
            voiceId: "Calm_Woman",
            voice: "Warm",
            imageUrl: null,
          },
        ],
      };
      setupMockLLM([output]);

      const state = makeState({
        recipe: {
          fullStory: "A pony adventure.",
          artStyle: { name: "Ghibli" },
          scenes: [{ title: "S1", shots: [{ shotId: "s1", characters: ["Pony"] }] }],
        },
      });

      const result = await characterAgentNode(state);

      expect((result.recipe as any).characters).toHaveLength(1);
      expect((result.recipe as any).characters[0].name).toBe("Pony");
      expect(result.currentStep).toBe("character_agent");
    });

    it("returns error when LLM produces no output", async () => {
      setupMockLLM([]);

      const result = await characterAgentNode(makeState());
      expect(result.error).toBe("Empty LLM response");
      expect(result.currentStep).toBe("error");
    });
  });

  // --- location_agent ---
  describe("locationAgentNode", () => {
    it("generates locations from story", async () => {
      const output = {
        locations: [
          {
            name: "Forest",
            description: "A dense forest with tall trees",
            promptText: "Dense forest, tall trees, dappled sunlight, no characters",
            type: "outdoor",
            imageUrl: null,
          },
        ],
      };
      setupMockLLM([output]);

      const result = await locationAgentNode(makeState({ recipe: { fullStory: "Pony goes into a forest.", artStyle: { name: "Ghibli" } } }));

      expect((result.recipe as any).locations).toHaveLength(1);
      expect((result.recipe as any).locations[0].name).toBe("Forest");
      expect(result.currentStep).toBe("location_agent");
    });

    it("returns error when LLM produces no output", async () => {
      setupMockLLM([]);

      const result = await locationAgentNode(makeState());
      expect(result.error).toBe("Empty LLM response");
      expect(result.currentStep).toBe("error");
    });
  });

  // --- voice_agent ---
  describe("voiceAgentNode", () => {
    it("generates TTS text from storyboard shots", async () => {
      const output = {
        voiceMapping: [
          { shotId: "s1", ttsText: "What a beautiful day!" },
          { shotId: "s2", ttsText: "Let me explore the forest." },
        ],
      };
      setupMockLLM([output]);

      const state = makeState({
        recipe: {
          scenes: [
            {
              title: "Opening",
              shots: [
                { shotId: "s1", description: "Pony looks out", dialogue: [{ speaker: "Pony", text: "What a beautiful day!" }] },
                { shotId: "s2", description: "Pony walks", dialogue: [] },
              ],
            },
          ],
        },
      });

      const result = await voiceAgentNode(state);

      expect((result.recipe as any).scenes[0].shots[0].ttsText).toBe("What a beautiful day!");
      expect(result.currentStep).toBe("voice_agent");
    });

    it("returns error when LLM produces no output", async () => {
      setupMockLLM([]);

      const result = await voiceAgentNode(makeState());
      expect(result.error).toBe("Empty LLM response");
      expect(result.currentStep).toBe("error");
    });
  });

  // --- bgm_agent ---
  describe("bgmAgentNode", () => {
    it("generates BGM params from story context", async () => {
      const output = {
        bgm: {
          createMusicParams: {
            tags: ["warm", "adventure"],
            title: "Pony Journey",
            promptText: "   ",
            makeInstrumental: true,
            duration: 15,
          },
          reasoning: "Warm adventure music fits the story",
          style: "warm",
          prompt: "warm adventure",
        },
      };
      setupMockLLM([output]);

      const state = makeState({
        recipe: {
          fullStory: "A pony adventure.",
          scenes: [{ title: "S1", duration: 5 }, { title: "S2", duration: 5 }, { title: "S3", duration: 5 }],
        },
      });

      const result = await bgmAgentNode(state);

      expect((result.recipe as any).bgm.createMusicParams.tags).toEqual(["warm", "adventure"]);
      expect((result.recipe as any).bgm.createMusicParams.duration).toBe(15);
      expect(result.currentStep).toBe("bgm_agent");
    });

    it("returns error when LLM produces no output", async () => {
      setupMockLLM([]);

      const result = await bgmAgentNode(makeState());
      expect(result.error).toBe("Empty LLM response");
      expect(result.currentStep).toBe("error");
    });
  });

  // --- media_agent ---
  describe("mediaAgentNode", () => {
    it("generates media prompts for each shot", async () => {
      const output = {
        media: {
          shots: [
            {
              shotId: "s1",
              sceneTitle: "Opening",
              imageToImagePromptText: "Studio Ghibli style, @Pony looking out window",
              imageToVideoPromptText: "Camera slowly zooms in on pony",
            },
          ],
        },
      };
      setupMockLLM([output]);

      const state = makeState({
        recipe: {
          scenes: [
            {
              title: "Opening",
              shots: [{ shotId: "s1", description: "Pony at window", characters: ["Pony"], visualElements: "Window" }],
            },
          ],
          characters: [{ name: "Pony", promptText: "Brave pony" }],
          locations: [{ name: "House", promptText: "Cozy house" }],
          artStyle: { promptPrefix: "Studio Ghibli style" },
        },
      });

      const result = await mediaAgentNode(state);

      expect((result.recipe as any).media.shots).toHaveLength(1);
      expect((result.recipe as any).media.shots[0].imageToImagePromptText).toContain("@Pony");
      expect(result.currentStep).toBe("media_agent");
    });

    it("returns error when LLM produces no output", async () => {
      setupMockLLM([]);

      const result = await mediaAgentNode(makeState());
      expect(result.error).toBe("Empty LLM response");
      expect(result.currentStep).toBe("error");
    });
  });

  // --- streaming behavior ---
  describe("streaming", () => {
    it("writes final recipe after callStructuredWithRetry completes", async () => {
      const chunks = [
        { title: "Brave Pony" },
        { summary: "A pony adventure." },
        { fullStory: "Full story text." },
      ];
      setupMockLLM(chunks);
      const writer = mockWriter();

      await scriptAgentNode(makeState(), { configurable: { writer } });

      const recipeWrites = (writer.write as ReturnType<typeof vi.fn>).mock.calls
        .filter((call: unknown[]) => (call as any[])[0] === "recipe");
      expect(recipeWrites.length).toBeGreaterThanOrEqual(1);
    });
  });
});

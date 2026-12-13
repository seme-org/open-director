import { afterEach, expect, it, vi } from "vitest";
import { createPynoAIChat, requestPynoAI } from "./client";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("sends LangChain chat requests to the PynoAI gateway with the configured key and model", async () => {
  vi.stubEnv("PYNOAI_API_KEY", "test-key");
  vi.stubEnv("PYNOAI_BASE_URL", "https://gt.pynoai.com/v1/");
  vi.stubEnv("PYNOAI_MODEL", "kimi-k3");
  const fetchMock = vi.fn().mockResolvedValue(Response.json({
    id: "chatcmpl-test",
    object: "chat.completion",
    created: 0,
    model: "kimi-k3",
    choices: [{ index: 0, message: { role: "assistant", content: "Ready" }, finish_reason: "stop" }],
  }));
  vi.stubGlobal("fetch", fetchMock);

  await expect(createPynoAIChat().invoke("Draft a short scene.")).resolves.toMatchObject({ content: "Ready" });
  const [url, options] = fetchMock.mock.calls[0]!;
  expect(String(url)).toBe("https://gt.pynoai.com/v1/chat/completions");
  expect(new Headers(options.headers).get("authorization")).toBe("Bearer test-key");
  expect(JSON.parse(options.body)).toMatchObject({ model: "kimi-k3" });
});

it("requires a PynoAI key before making model requests", async () => {
  vi.stubEnv("PYNOAI_API_KEY", "");
  vi.stubEnv("OPENAI_API_KEY", "legacy-key");
  const fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);

  expect(() => createPynoAIChat()).toThrow("PYNOAI_API_KEY");
  await expect(requestPynoAI("/images/generations", {}, 1000)).rejects.toThrow("PYNOAI_API_KEY");
  expect(fetchMock).not.toHaveBeenCalled();
});

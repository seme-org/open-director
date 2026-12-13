import { ChatOpenAI } from "@langchain/openai";

const DEFAULT_BASE_URL = "https://gt.pynoai.com/v1";
const DEFAULT_CHAT_MODEL = "kimi-k3";

export function pynoAIKey() {
  return process.env.PYNOAI_API_KEY?.trim();
}

function requireKey() {
  const key = pynoAIKey();
  if (!key) throw new Error("PYNOAI_API_KEY is required. Create a key in the PynoAI console.");
  return key;
}

function baseURL() {
  return (process.env.PYNOAI_BASE_URL?.trim() || DEFAULT_BASE_URL).replace(/\/+$/, "");
}

export function createPynoAIChat(options: { model?: string; streaming?: boolean } = {}) {
  return new ChatOpenAI({
    model: options.model || process.env.PYNOAI_MODEL || DEFAULT_CHAT_MODEL,
    apiKey: requireKey(),
    configuration: { baseURL: baseURL() },
    streaming: options.streaming,
  });
}

export function pynoAIResearchModel() {
  return process.env.PYNOAI_RESEARCH_MODEL || "gpt-5.4-mini";
}

export async function requestPynoAI(
  endpoint: "/responses" | "/images/generations" | "/images/edits" | "/audio/speech",
  body: Record<string, unknown> | FormData,
  timeoutMs: number,
) {
  const headers = new Headers({ Authorization: `Bearer ${requireKey()}` });
  if (!(body instanceof FormData)) headers.set("Content-Type", "application/json");

  const response = await fetch(`${baseURL()}${endpoint}`, {
    method: "POST",
    headers,
    body: body instanceof FormData ? body : JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null) as { error?: { message?: string } } | null;
    const detail = data?.error?.message?.slice(0, 300);
    throw new Error(`PynoAI ${endpoint} failed (HTTP ${response.status})${detail ? `: ${detail}` : ""}`);
  }
  return response;
}

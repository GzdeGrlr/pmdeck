import type { LLMProvider } from "./types";
import { AnthropicProvider } from "./anthropic";
import { OpenAIProvider } from "./openai";

let cached: LLMProvider | null = null;

/**
 * Provider registry. Selected via LLM_PROVIDER env ("anthropic" | "openai");
 * defaults to Anthropic. Instantiated lazily so a missing API key for the
 * unused provider never breaks the app.
 */
export function getLLMProvider(): LLMProvider {
  if (cached) return cached;
  const which = (process.env.LLM_PROVIDER || "anthropic").toLowerCase();
  if (which === "openai") {
    cached = new OpenAIProvider();
  } else if (which === "anthropic") {
    cached = new AnthropicProvider();
  } else {
    throw new Error(`Unknown LLM_PROVIDER "${which}" (expected "anthropic" or "openai")`);
  }
  return cached;
}

export type { GenerationRequest, LLMProvider } from "./types";
export { LLMRefusalError } from "./types";

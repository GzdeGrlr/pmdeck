import Anthropic from "@anthropic-ai/sdk";
import { LLMRefusalError, type GenerationRequest, type LLMProvider } from "./types";

const DEFAULT_MODEL = "claude-opus-4-8";

export class AnthropicProvider implements LLMProvider {
  readonly name = "anthropic" as const;
  readonly model: string;
  private client: Anthropic;

  constructor() {
    if (!process.env.ANTHROPIC_API_KEY) {
      throw new Error("ANTHROPIC_API_KEY is not set");
    }
    this.client = new Anthropic({ maxRetries: 0, apiKey: process.env.ANTHROPIC_API_KEY });
    this.model = process.env.ANTHROPIC_MODEL || DEFAULT_MODEL;
  }

  async *streamGenerate(request: GenerationRequest): AsyncGenerator<string, void, void> {
    const stream = this.client.messages.stream({
      model: this.model,
      max_tokens: request.maxTokens ?? 32_000,
      thinking: { type: "adaptive" },
      system: request.system,
      messages: [{ role: "user", content: request.prompt }],
    });

    for await (const event of stream) {
      if (
        event.type === "content_block_delta" &&
        event.delta.type === "text_delta"
      ) {
        yield event.delta.text;
      }
    }

    const final = await stream.finalMessage();
    if (final.stop_reason === "refusal") {
      throw new LLMRefusalError();
    }
  }
}

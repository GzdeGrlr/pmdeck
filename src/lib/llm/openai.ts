import OpenAI from "openai";
import type { GenerationRequest, LLMProvider } from "./types";

const DEFAULT_MODEL = "gpt-4o";

export class OpenAIProvider implements LLMProvider {
  readonly name = "openai" as const;
  readonly model: string;
  private client: OpenAI;

  constructor() {
    if (!process.env.OPENAI_API_KEY) {
      throw new Error("OPENAI_API_KEY is not set");
    }
    this.client = new OpenAI({ maxRetries: 0, apiKey: process.env.OPENAI_API_KEY });
    this.model = process.env.OPENAI_MODEL || DEFAULT_MODEL;
  }

  async *streamGenerate(request: GenerationRequest): AsyncGenerator<string, void, void> {
    const stream = await this.client.chat.completions.create({
      model: this.model,
      stream: true,
      max_completion_tokens: request.maxTokens ?? 16_000,
      messages: [
        { role: "system", content: request.system },
        { role: "user", content: request.prompt },
      ],
    });

    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta?.content;
      if (delta) yield delta;
    }
  }
}

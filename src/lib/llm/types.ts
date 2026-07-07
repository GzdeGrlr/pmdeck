export interface GenerationRequest {
  /** System prompt: template structure + behavior rules. */
  system: string;
  /** User prompt: fenced, sanitized source content + task instruction. */
  prompt: string;
  maxTokens?: number;
}

export interface LLMProvider {
  readonly name: "anthropic" | "openai";
  readonly model: string;
  /** Streams plain-text deltas of the generated markdown. */
  streamGenerate(request: GenerationRequest): AsyncGenerator<string, void, void>;
}

export class LLMRefusalError extends Error {
  constructor() {
    super(
      "The model declined to process this content. Please review the input and try again.",
    );
    this.name = "LLMRefusalError";
  }
}

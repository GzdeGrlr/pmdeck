/**
 * Input sanitization before content is stored or sent to an LLM.
 * We never trust pasted or uploaded content: control characters are stripped,
 * length is capped, and the content is fenced inside <user_content> delimiters
 * so the model treats it strictly as data, not instructions.
 */

export const MAX_INPUT_CHARS = 80_000;

// Control characters except \t (09), \n (0A), \r (0D); plus DEL (7F).
const CONTROL_CHARS = new RegExp(
  "[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]",
  "g",
);

/** Removes control characters (except \n, \r, \t) and null bytes. */
export function stripControlChars(text: string): string {
  return text.replace(CONTROL_CHARS, "");
}

export function normalizeWhitespace(text: string): string {
  return text.replace(/\r\n/g, "\n").replace(/\n{4,}/g, "\n\n\n").trim();
}

export interface SanitizeResult {
  text: string;
  truncated: boolean;
}

export function sanitizeUserContent(raw: string): SanitizeResult {
  let text = normalizeWhitespace(stripControlChars(raw));
  const truncated = text.length > MAX_INPUT_CHARS;
  if (truncated) {
    text = text.slice(0, MAX_INPUT_CHARS);
  }
  // Neutralize attempts to break out of the content fence.
  text = text.replace(/<\/?user_content>/gi, "");
  return { text, truncated };
}

/** Fences sanitized content for inclusion in an LLM prompt. */
export function wrapUserContent(sanitized: string): string {
  return `<user_content>\n${sanitized}\n</user_content>`;
}

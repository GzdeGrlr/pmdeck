/**
 * Minimal structured logger that never logs user document/transcript content.
 * Pass only identifiers and short labels in `meta` — any key that looks like
 * content is redacted defensively.
 */

const CONTENT_KEYS = /content|transcript|text|body|prompt|document|input|output/i;

type Meta = Record<string, unknown>;

function redact(meta?: Meta): Meta | undefined {
  if (!meta) return undefined;
  const safe: Meta = {};
  for (const [key, value] of Object.entries(meta)) {
    if (CONTENT_KEYS.test(key)) {
      safe[key] = "[REDACTED]";
    } else if (typeof value === "string" && value.length > 300) {
      safe[key] = value.slice(0, 300) + "…[truncated]";
    } else {
      safe[key] = value;
    }
  }
  return safe;
}

export const logger = {
  info(message: string, meta?: Meta) {
    console.log(JSON.stringify({ level: "info", message, ...redact(meta) }));
  },
  warn(message: string, meta?: Meta) {
    console.warn(JSON.stringify({ level: "warn", message, ...redact(meta) }));
  },
  error(message: string, error?: unknown, meta?: Meta) {
    const errInfo =
      error instanceof Error
        ? { errorName: error.name, errorMessage: error.message }
        : error !== undefined
          ? { errorValue: String(error).slice(0, 300) }
          : {};
    console.error(
      JSON.stringify({ level: "error", message, ...errInfo, ...redact(meta) }),
    );
  },
};

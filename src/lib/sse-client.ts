/**
 * Client-side reader for the /api/generate SSE stream.
 * Yields parsed JSON payloads ({delta} | {notice} | {done, outputId} | {error}).
 */
export async function* readSseStream(
  response: Response,
): AsyncGenerator<Record<string, unknown>, void, void> {
  const reader = response.body?.getReader();
  if (!reader) throw new Error("No response body");
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split("\n\n");
    buffer = events.pop() ?? "";
    for (const event of events) {
      const line = event.trim();
      if (!line.startsWith("data: ")) continue;
      try {
        yield JSON.parse(line.slice(6)) as Record<string, unknown>;
      } catch {
        // ignore malformed frames
      }
    }
  }
}

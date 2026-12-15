import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { expect, it } from "vitest";
import { MarkdownPreview } from "@/components/markdown-preview";

it("renders the saved document preview on the server without exposing raw Markdown", () => {
  const html = renderToString(createElement(MarkdownPreview, { markdown: "# Original notes" }));
  expect(html).toContain("Loading preview");
  expect(html).not.toContain("Original notes");
});

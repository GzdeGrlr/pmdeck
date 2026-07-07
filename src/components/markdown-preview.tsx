"use client";

import { useMemo } from "react";
import { marked } from "marked";
import DOMPurify from "dompurify";

/**
 * Renders markdown safely: parsed with marked, then sanitized with DOMPurify
 * so user-edited content can never inject scripts (matters for shared
 * Team workspaces).
 */
export function MarkdownPreview({ markdown }: { markdown: string }) {
  const html = useMemo(() => {
    const raw = marked.parse(markdown, { async: false, gfm: true, breaks: true });
    return DOMPurify.sanitize(raw);
  }, [markdown]);

  return (
    <div
      className="md-preview max-w-none text-sm leading-relaxed text-slate-800"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

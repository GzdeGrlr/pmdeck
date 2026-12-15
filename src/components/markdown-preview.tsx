"use client";

import { useMemo, useSyncExternalStore } from "react";
import { marked } from "marked";
import DOMPurify from "dompurify";

// Keep the server and first hydration render identical. DOMPurify needs a DOM.
const subscribe = () => () => {};
const inBrowser = () => true;
const onServer = () => false;

/**
 * Renders markdown safely: parsed with marked, then sanitized with DOMPurify
 * so user-edited content can never inject scripts (matters for shared
 * Team workspaces).
 */
export function MarkdownPreview({ markdown }: { markdown: string }) {
  const mounted = useSyncExternalStore(subscribe, inBrowser, onServer);
  const html = useMemo(() => {
    if (!mounted) return "";
    const raw = marked.parse(markdown, { async: false, gfm: true, breaks: true });
    return DOMPurify.sanitize(raw);
  }, [mounted, markdown]);

  if (!mounted) return <p role="status">Loading preview…</p>;

  return (
    <div
      className="md-preview max-w-none text-sm leading-relaxed text-slate-800"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

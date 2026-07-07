/**
 * Markdown export helpers — the content is already markdown, so this module
 * only handles safe download filenames.
 */

export function slugifyFilename(title: string, extension: string): string {
  const slug = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${slug || "pm-copilot-output"}.${extension}`;
}

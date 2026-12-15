import { OutputType } from "@/generated/prisma/enums";

/**
 * CSV export for structured output types. The generated markdown follows the
 * template structures in lib/templates, so parsing is deliberately aligned
 * with those formats (Jira tickets separated by ---, TC-n test cases, US-n
 * stories). Unknown structure degrades gracefully to fewer columns, never an
 * error.
 */

export const CSV_EXPORTABLE_TYPES: OutputType[] = [
  OutputType.JIRA_TICKETS,
  OutputType.QA_TEST_CASES,
  OutputType.USER_STORIES,
];

export function csvEscape(value: string): string {
  // Keep edited content as text when opened in a spreadsheet.
  if (/^[=+@\-\t\r]/.test(value)) value = "'" + value;
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function toCsv(rows: string[][]): string {
  return rows.map((row) => row.map(csvEscape).join(",")).join("\r\n");
}

function stripInlineMarkdown(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/\*(.+?)\*/g, "$1")
    .replace(/`(.+?)`/g, "$1")
    .replace(/^[-*]\s+/gm, "")
    .trim();
}

/** Extracts `**Field:** value` pairs (values may span multiple lines). */
function parseBoldFields(section: string): Record<string, string> {
  const fields: Record<string, string> = {};
  const regex = /\*\*([^*:]+):\*\*/g;
  const matches = [...section.matchAll(regex)];
  for (let i = 0; i < matches.length; i++) {
    const match = matches[i]!;
    const key = match[1]!.trim().toLowerCase();
    const start = match.index! + match[0].length;
    const end = i + 1 < matches.length ? matches[i + 1]!.index! : section.length;
    fields[key] = stripInlineMarkdown(section.slice(start, end));
  }
  return fields;
}

const JIRA_COLUMNS = [
  ["title", "Title"],
  ["user story", "User story"],
  ["context", "Context"],
  ["acceptance criteria", "Acceptance criteria"],
  ["technical notes", "Technical notes"],
  ["dependencies", "Dependencies"],
  ["priority", "Priority"],
  ["estimate", "Estimate"],
  ["qa notes", "QA notes"],
] as const;

function jiraTicketsToRows(markdown: string): string[][] {
  const rows: string[][] = [[...JIRA_COLUMNS.map(([, label]) => label)]];
  const tickets = markdown
    .split(/\n\s*---+\s*\n/)
    .map((t) => t.trim())
    .filter((t) => /^##\s+/m.test(t));
  for (const ticket of tickets) {
    const title = ticket.match(/^##\s+(.+)$/m)?.[1]?.trim() ?? "";
    const fields = parseBoldFields(ticket);
    if (!JIRA_COLUMNS.some(([key]) => fields[key])) {
      fields.context = ticket.split(/^##\s+.+$/m).slice(1).join("\n").trim();
    }
    rows.push(
      JIRA_COLUMNS.map(([key]) => (key === "title" ? title : fields[key] ?? "")),
    );
  }
  return rows;
}

function qaTestCasesToRows(markdown: string): string[][] {
  const rows: string[][] = [["Feature", "Test case", "Details"]];
  // Split into "## Feature" sections; the first chunk may be a title/preamble.
  const sections = markdown.split(/^##\s+/m).slice(1);
  for (const section of sections) {
    const newline = section.indexOf("\n");
    const feature = (newline === -1 ? section : section.slice(0, newline)).trim();
    const body = newline === -1 ? "" : section.slice(newline + 1);
    const cases = body.split(/(?=\*\*TC-)/).filter((c) => c.trim().startsWith("**TC-"));
    for (const testCase of cases) {
      const header = testCase.match(/\*\*(TC-[^*]+)\*\*/)?.[1]?.trim() ?? "";
      const details = stripInlineMarkdown(
        testCase.replace(/\*\*(TC-[^*]+)\*\*/, "").trim(),
      );
      rows.push([feature, header, details]);
    }
  }
  return rows;
}

function userStoriesToRows(markdown: string): string[][] {
  const rows: string[][] = [["Theme", "ID", "Story", "Acceptance criteria"]];
  const sections = markdown.split(/^##\s+/m).slice(1);
  for (const section of sections) {
    const newline = section.indexOf("\n");
    const theme = (newline === -1 ? section : section.slice(0, newline)).trim();
    if (/^open questions/i.test(theme)) continue;
    const body = newline === -1 ? "" : section.slice(newline + 1);
    const stories = body.split(/(?=\*\*US-)/).filter((s) => s.trim().startsWith("**US-"));
    for (const story of stories) {
      const id = story.match(/\*\*(US-\d+)\*\*/)?.[1] ?? "";
      const firstLine = story.split("\n")[0] ?? "";
      const text = stripInlineMarkdown(
        firstLine.replace(/\*\*US-\d+\*\*\s*[—-]?\s*/, ""),
      );
      const criteria = stripInlineMarkdown(
        story
          .split("\n")
          .slice(1)
          .filter((line) => line.trim().length > 0)
          .join("\n"),
      );
      rows.push([theme, id, text, criteria]);
    }
  }
  return rows;
}

export function outputToCsv(type: OutputType, markdown: string): string {
  let rows: string[][];
  switch (type) {
    case OutputType.JIRA_TICKETS:
      rows = jiraTicketsToRows(markdown);
      break;
    case OutputType.QA_TEST_CASES:
      rows = qaTestCasesToRows(markdown);
      break;
    case OutputType.USER_STORIES:
      rows = userStoriesToRows(markdown);
      break;
    default:
      throw new Error(`CSV export is not supported for ${type}.`);
  }
  // Manual edits can remove the markers used to identify individual rows.
  // Keep the original draft instead of silently downloading only headers.
  if (rows.length === 1 && markdown.trim()) {
    const row = rows[0].map(() => "");
    row[type === OutputType.JIRA_TICKETS ? 0 : 2] = markdown;
    rows.push(row);
  }
  return toCsv(rows);
}

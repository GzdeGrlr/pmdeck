import { describe, expect, it } from "vitest";
import { csvEscape, outputToCsv, toCsv } from "@/lib/export/csv";
import { OutputType } from "@/generated/prisma/enums";

describe("csvEscape", () => {
  it("keeps a formula-like value as plain text", () => {
    expect(csvEscape("=1+2")).toBe("'=1+2");
  });

  it("passes plain values through", () => {
    expect(csvEscape("hello")).toBe("hello");
  });

  it("quotes values with commas, quotes, and newlines", () => {
    expect(csvEscape("a,b")).toBe('"a,b"');
    expect(csvEscape('say "hi"')).toBe('"say ""hi"""');
    expect(csvEscape("line1\nline2")).toBe('"line1\nline2"');
  });
});

describe("toCsv", () => {
  it("joins rows with CRLF", () => {
    expect(toCsv([["a", "b"], ["c", "d,e"]])).toBe('a,b\r\nc,"d,e"');
  });
});

const JIRA_MARKDOWN = `# Sprint tickets

## Add CSV import
**User story:** As an admin, I want to import CSVs, so that I avoid support tickets.
**Context:** Ops teams email spreadsheets today.
**Acceptance criteria:**
- Given a valid CSV, When uploaded, Then rows are imported
**Technical notes:** None noted
**Dependencies:** None
**Priority:** High — biggest support driver
**Estimate:** TBD
**QA notes:** Verify malformed rows are rejected

---

## Column mapping UI
**User story:** As an admin, I want to map columns, so that headers can differ.
**Context:** Header names vary between teams.
**Acceptance criteria:**
- Given unknown headers, When mapping, Then the user picks targets
**Technical notes:** Reuse dropdown component
**Dependencies:** Add CSV import
**Priority:** Medium — follows import
**Estimate:** TBD
**QA notes:** Check keyboard navigation
`;

describe("outputToCsv — Jira tickets", () => {
  it("produces one row per ticket with parsed fields", () => {
    const csv = outputToCsv(OutputType.JIRA_TICKETS, JIRA_MARKDOWN);
    const lines = csv.split("\r\n");
    expect(lines[0]).toContain("Title,User story,Context");
    expect(lines).toHaveLength(3); // header + 2 tickets
    expect(lines[1]).toContain("Add CSV import");
    expect(lines[1]).toContain("High");
    expect(lines[2]).toContain("Column mapping UI");
    expect(lines[2]).toContain("Add CSV import"); // dependency
  });
});

const QA_MARKDOWN = `# QA test cases

## CSV import
**TC-1: Valid file imports**
- Preconditions
1. Upload valid.csv
Expected result: rows appear

**TC-2: Malformed row rejected**
1. Upload broken.csv
Expected result: error shown

## Column mapping
**TC-3: Unknown header prompts mapping**
1. Upload odd-headers.csv
Expected result: mapping UI opens
`;

describe("outputToCsv — QA test cases", () => {
  it("groups test cases under their feature", () => {
    const csv = outputToCsv(OutputType.QA_TEST_CASES, QA_MARKDOWN);
    const lines = csv.split("\r\n");
    expect(lines[0]).toBe("Feature,Test case,Details");
    expect(lines).toHaveLength(4);
    expect(lines[1]).toContain("CSV import");
    expect(lines[1]).toContain("TC-1");
    expect(lines[3]).toContain("Column mapping");
    expect(lines[3]).toContain("TC-3");
  });
});

const STORIES_MARKDOWN = `# User stories

## Import
**US-1** — As an admin, I want to upload CSVs, so that data gets in faster.
- Given a valid file, When uploaded, Then it imports

**US-2** — As an admin, I want progress feedback, so that I know it's working.
- Given a large file, When importing, Then a progress bar shows

## Open Questions
- Max file size?
`;

describe("outputToCsv — user stories", () => {
  it("extracts stories with ids, themes, and criteria and skips Open Questions", () => {
    const csv = outputToCsv(OutputType.USER_STORIES, STORIES_MARKDOWN);
    const lines = csv.split("\r\n");
    expect(lines[0]).toBe("Theme,ID,Story,Acceptance criteria");
    expect(lines).toHaveLength(3);
    expect(lines[1]).toContain("US-1");
    expect(lines[1]).toContain("upload CSVs");
    expect(csv).not.toContain("Max file size");
  });
});

describe("outputToCsv — unsupported types", () => {
  it("throws for non-tabular output types", () => {
    expect(() => outputToCsv(OutputType.PRD, "# PRD")).toThrow();
  });
});

it.each([OutputType.USER_STORIES, OutputType.QA_TEST_CASES, OutputType.JIRA_TICKETS])(
  "keeps manually edited %s content when template markers are gone",
  (type) => {
    const csv = outputToCsv(type, "# Saved searches\n\n## Filters\n\nSave the active filters.");
    expect(csv).toContain("Save the active filters.");
  },
);

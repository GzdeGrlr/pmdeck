import mammoth from "mammoth";
import Papa from "papaparse";
import { HttpError } from "@/lib/authz";

/**
 * In-memory extraction of text from supported upload types.
 * Raw file bytes are parsed and discarded — only extracted text is stored
 * (encrypted). Type is verified by extension AND magic bytes, never just the
 * client-supplied MIME type.
 */

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export type SupportedExtension = "txt" | "docx" | "pdf" | "csv";

const EXTENSIONS: SupportedExtension[] = ["txt", "docx", "pdf", "csv"];

export function extensionOf(filename: string): SupportedExtension | null {
  const ext = filename.split(".").pop()?.toLowerCase();
  return EXTENSIONS.includes(ext as SupportedExtension)
    ? (ext as SupportedExtension)
    : null;
}

function looksLikeZip(buf: Buffer): boolean {
  // .docx is a ZIP container: PK\x03\x04
  return buf.length > 4 && buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04;
}

function looksLikePdf(buf: Buffer): boolean {
  return buf.length > 5 && buf.subarray(0, 5).toString("latin1") === "%PDF-";
}

function looksLikeText(buf: Buffer): boolean {
  // Reject files with null bytes in the first 8KB — not plain text.
  const sample = buf.subarray(0, 8192);
  return !sample.includes(0);
}

export async function extractText(
  filename: string,
  buffer: Buffer,
): Promise<string> {
  if (buffer.length === 0) throw new HttpError(400, "The file is empty.");
  if (buffer.length > MAX_UPLOAD_BYTES) {
    throw new HttpError(413, "File is too large (max 10 MB).");
  }
  const ext = extensionOf(filename);
  if (!ext) {
    throw new HttpError(400, "Unsupported file type. Allowed: .txt, .docx, .pdf, .csv");
  }

  switch (ext) {
    case "txt": {
      if (!looksLikeText(buffer)) {
        throw new HttpError(400, "This doesn't look like a plain text file.");
      }
      return buffer.toString("utf8");
    }
    case "csv": {
      if (!looksLikeText(buffer)) {
        throw new HttpError(400, "This doesn't look like a CSV file.");
      }
      const parsed = Papa.parse<string[]>(buffer.toString("utf8"), {
        skipEmptyLines: true,
      });
      if (parsed.errors.length > 0 && parsed.data.length === 0) {
        throw new HttpError(400, "Couldn't parse this CSV file.");
      }
      // Render rows as readable lines so the LLM sees tabular structure.
      return parsed.data
        .map((row) => (Array.isArray(row) ? row.join(" | ") : String(row)))
        .join("\n");
    }
    case "docx": {
      if (!looksLikeZip(buffer)) {
        throw new HttpError(400, "This doesn't look like a valid .docx file.");
      }
      const result = await mammoth.extractRawText({ buffer });
      return result.value;
    }
    case "pdf": {
      if (!looksLikePdf(buffer)) {
        throw new HttpError(400, "This doesn't look like a valid PDF file.");
      }
      const { PDFParse } = await import("pdf-parse");
      const parser = new PDFParse({ data: new Uint8Array(buffer) });
      try {
        const result = await parser.getText();
        return result.text;
      } finally {
        await parser.destroy().catch(() => {});
      }
    }
  }
}

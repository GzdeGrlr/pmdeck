import React from "react";
import {
  Document,
  Page,
  StyleSheet,
  Text,
  View,
  renderToBuffer,
} from "@react-pdf/renderer";
import { marked, type Token, type Tokens } from "marked";

/**
 * Markdown → PDF via @react-pdf/renderer (pure JS, serverless-safe: no
 * headless browser or native binaries). The marked lexer walks the markdown
 * and each block token is mapped to PDF primitives.
 */

const styles = StyleSheet.create({
  page: {
    paddingTop: 48,
    paddingBottom: 56,
    paddingHorizontal: 48,
    fontFamily: "Helvetica",
    fontSize: 10,
    color: "#1e293b",
    lineHeight: 1.5,
  },
  meta: { fontSize: 8, color: "#94a3b8", marginBottom: 16 },
  h1: { fontSize: 20, fontFamily: "Helvetica-Bold", marginBottom: 10, marginTop: 4 },
  h2: {
    fontSize: 14,
    fontFamily: "Helvetica-Bold",
    marginTop: 14,
    marginBottom: 6,
    color: "#0f172a",
  },
  h3: { fontSize: 12, fontFamily: "Helvetica-Bold", marginTop: 10, marginBottom: 4 },
  h4: { fontSize: 10.5, fontFamily: "Helvetica-Bold", marginTop: 8, marginBottom: 3 },
  paragraph: { marginBottom: 6 },
  listItem: { flexDirection: "row", marginBottom: 3 },
  listMarker: { width: 16 },
  listContent: { flex: 1 },
  code: {
    fontFamily: "Courier",
    fontSize: 8.5,
    backgroundColor: "#f1f5f9",
    padding: 8,
    borderRadius: 3,
    marginBottom: 8,
  },
  blockquote: {
    borderLeftWidth: 2,
    borderLeftColor: "#cbd5e1",
    paddingLeft: 10,
    marginBottom: 6,
    color: "#475569",
  },
  hr: {
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
    marginVertical: 10,
  },
  table: {
    borderWidth: 1,
    borderColor: "#e2e8f0",
    marginBottom: 8,
  },
  tableRow: { flexDirection: "row" },
  tableHeaderCell: {
    flex: 1,
    padding: 4,
    fontFamily: "Helvetica-Bold",
    fontSize: 8.5,
    backgroundColor: "#f8fafc",
    borderRightWidth: 1,
    borderRightColor: "#e2e8f0",
  },
  tableCell: {
    flex: 1,
    padding: 4,
    fontSize: 8.5,
    borderRightWidth: 1,
    borderRightColor: "#e2e8f0",
    borderTopWidth: 1,
    borderTopColor: "#e2e8f0",
  },
  bold: { fontFamily: "Helvetica-Bold" },
  italic: { fontFamily: "Helvetica-Oblique" },
  codespan: { fontFamily: "Courier", fontSize: 9, backgroundColor: "#f1f5f9" },
  pageNumber: {
    position: "absolute",
    bottom: 28,
    left: 0,
    right: 0,
    textAlign: "center",
    fontSize: 8,
    color: "#94a3b8",
  },
});

function renderInline(tokens: Token[] | undefined, keyPrefix: string): React.ReactNode {
  if (!tokens) return null;
  return tokens.map((token, i) => {
    const key = `${keyPrefix}-${i}`;
    switch (token.type) {
      case "strong":
        return (
          <Text key={key} style={styles.bold}>
            {renderInline((token as Tokens.Strong).tokens, key)}
          </Text>
        );
      case "em":
        return (
          <Text key={key} style={styles.italic}>
            {renderInline((token as Tokens.Em).tokens, key)}
          </Text>
        );
      case "codespan":
        return (
          <Text key={key} style={styles.codespan}>
            {(token as Tokens.Codespan).text}
          </Text>
        );
      case "link":
        return (
          <Text key={key} style={{ color: "#4f46e5" }}>
            {renderInline((token as Tokens.Link).tokens, key)}
          </Text>
        );
      case "del":
        return (
          <Text key={key} style={{ textDecoration: "line-through" }}>
            {renderInline((token as Tokens.Del).tokens, key)}
          </Text>
        );
      case "br":
        return <Text key={key}>{"\n"}</Text>;
      case "text": {
        const textToken = token as Tokens.Text;
        if (textToken.tokens?.length) {
          return <Text key={key}>{renderInline(textToken.tokens, key)}</Text>;
        }
        return <Text key={key}>{textToken.text}</Text>;
      }
      case "escape":
        return <Text key={key}>{(token as Tokens.Escape).text}</Text>;
      default:
        return <Text key={key}>{"raw" in token ? token.raw : ""}</Text>;
    }
  });
}

function renderList(list: Tokens.List, keyPrefix: string): React.ReactNode {
  return list.items.map((item, i) => {
    const key = `${keyPrefix}-item-${i}`;
    const marker = list.ordered
      ? `${(typeof list.start === "number" ? list.start : 1) + i}.`
      : item.task
        ? item.checked
          ? "☑"
          : "☐"
        : "•";
    // Separate nested lists from the item's own inline content.
    const inline = item.tokens.filter((t) => t.type !== "list");
    const nested = item.tokens.filter((t): t is Tokens.List => t.type === "list");
    return (
      <View key={key} style={styles.listItem} wrap={false}>
        <Text style={styles.listMarker}>{marker}</Text>
        <View style={styles.listContent}>
          <Text>
            {inline.map((t, j) =>
              t.type === "text" || t.type === "paragraph" ? (
                <Text key={`${key}-t-${j}`}>
                  {renderInline((t as Tokens.Text).tokens ?? [t], `${key}-t-${j}`)}
                </Text>
              ) : (
                <Text key={`${key}-t-${j}`}>{"raw" in t ? t.raw : ""}</Text>
              ),
            )}
          </Text>
          {nested.map((n, j) => (
            <View key={`${key}-nested-${j}`} style={{ marginTop: 3 }}>
              {renderList(n, `${key}-nested-${j}`)}
            </View>
          ))}
        </View>
      </View>
    );
  });
}

function renderBlock(token: Token, key: string): React.ReactNode {
  switch (token.type) {
    case "heading": {
      const heading = token as Tokens.Heading;
      const style =
        heading.depth === 1
          ? styles.h1
          : heading.depth === 2
            ? styles.h2
            : heading.depth === 3
              ? styles.h3
              : styles.h4;
      return (
        <Text key={key} style={style}>
          {renderInline(heading.tokens, key)}
        </Text>
      );
    }
    case "paragraph":
      return (
        <Text key={key} style={styles.paragraph}>
          {renderInline((token as Tokens.Paragraph).tokens, key)}
        </Text>
      );
    case "list":
      return (
        <View key={key} style={{ marginBottom: 6 }}>
          {renderList(token as Tokens.List, key)}
        </View>
      );
    case "code":
      return (
        <Text key={key} style={styles.code}>
          {(token as Tokens.Code).text}
        </Text>
      );
    case "blockquote":
      return (
        <View key={key} style={styles.blockquote}>
          {(token as Tokens.Blockquote).tokens.map((t, i) =>
            renderBlock(t, `${key}-q-${i}`),
          )}
        </View>
      );
    case "hr":
      return <View key={key} style={styles.hr} />;
    case "table": {
      const table = token as Tokens.Table;
      return (
        <View key={key} style={styles.table}>
          <View style={styles.tableRow}>
            {table.header.map((cell, i) => (
              <Text key={`${key}-h-${i}`} style={styles.tableHeaderCell}>
                {renderInline(cell.tokens, `${key}-h-${i}`)}
              </Text>
            ))}
          </View>
          {table.rows.map((row, r) => (
            <View key={`${key}-r-${r}`} style={styles.tableRow}>
              {row.map((cell, c) => (
                <Text key={`${key}-r-${r}-c-${c}`} style={styles.tableCell}>
                  {renderInline(cell.tokens, `${key}-r-${r}-c-${c}`)}
                </Text>
              ))}
            </View>
          ))}
        </View>
      );
    }
    case "space":
      return null;
    case "text":
      return (
        <Text key={key} style={styles.paragraph}>
          {renderInline((token as Tokens.Text).tokens ?? [token], key)}
        </Text>
      );
    default:
      return null;
  }
}

export interface PdfMeta {
  typeLabel: string;
  createdAt: Date;
  model: string;
}

export async function markdownToPdfBuffer(
  markdown: string,
  meta: PdfMeta,
): Promise<Buffer> {
  const tokens = marked.lexer(markdown);
  const doc = (
    <Document>
      <Page size="A4" style={styles.page}>
        <Text style={styles.meta} fixed>
          PM Copilot · {meta.typeLabel} · {meta.createdAt.toISOString().slice(0, 10)}
        </Text>
        {tokens.map((token, i) => renderBlock(token, `block-${i}`))}
        <Text
          style={styles.pageNumber}
          render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`}
          fixed
        />
      </Page>
    </Document>
  );
  return Buffer.from(await renderToBuffer(doc));
}

import { getSchema, type JSONContent } from "@tiptap/core";
import { MarkdownManager } from "@tiptap/markdown";
import { extensions } from "./editor-schema.ts";
import type { ImportFormat } from "./file-formats.ts";

const markdown = new MarkdownManager({ extensions });
const schema = getSchema(extensions);

function readText(bytes: Uint8Array) {
  const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  if (text.includes("\u0000")) throw new Error("Expected UTF-8 text.");
  return text;
}

export async function readImport(bytes: Uint8Array, format: ImportFormat) {
  let content: JSONContent;
  if (format === "docx") {
    const { readWord } = await import("./word-import.ts");
    content = await readWord(bytes);
  } else {
    const text = readText(bytes);
    content = format === "md" ? markdown.parse(text) : {
      type: "doc",
      content: text.split(/\r\n|\r|\n/).map((line) =>
        line ? { type: "paragraph", content: [{ type: "text", text: line }] } : { type: "paragraph" },
      ),
    };
  }
  const node = schema.nodeFromJSON(content.content?.length ? content : {
    type: "doc", content: [{ type: "paragraph" }],
  });
  node.check();
  return node.toJSON() as JSONContent;
}

export function createMarkdown(content: JSONContent) {
  return markdown.serialize(content);
}

export function createPlainText(node: JSONContent): string {
  if (node.type === "text") return node.text ?? "";
  if (node.type === "hardBreak") return "\n";

  const children = (node.content ?? []).map(createPlainText);
  if (node.type === "orderedList" || node.type === "bulletList") {
    const start = Number.isSafeInteger(node.attrs?.start) ? Number(node.attrs.start) : 1;
    return children.map((item, index) => {
      const marker = node.type === "orderedList" ? `${start + index}. ` : "- ";
      return marker + item.replaceAll("\n", `\n${" ".repeat(marker.length)}`);
    }).join("\n");
  }
  return children.join(node.type === "doc" || node.type === "listItem" || node.type === "blockquote" ? "\n" : "");
}

import assert from "node:assert/strict";
import { test } from "node:test";
import { createDocx } from "../app/lib/document-export.ts";
import { checkImportFile } from "../app/lib/file-formats.ts";
import { createMarkdown, createPlainText, readImport } from "../app/lib/text-formats.ts";

test("text import keeps blank lines and exports UTF-8 text", async () => {
  const document = await readImport(Buffer.from("Café\r\n\r\nNext line"), "txt");
  assert.equal(createPlainText(document), "Café\n\nNext line");
});

test("Markdown round-trips headings, emphasis, and lists", async () => {
  const input = "# Notes\n\n**Bold** and *italic*\n\n- First\n- Second";
  const document = await readImport(Buffer.from(input), "md");
  assert.deepEqual(document.content.map((node) => node.type), ["heading", "paragraph", "bulletList"]);
  assert.equal(createMarkdown(document).trim(), input);
  assert.match(createPlainText(document), /- First\n- Second/);
});

test("Word import preserves editable headings, marks, and lists", async () => {
  const paragraph = (text) => ({ type: "paragraph", content: [{ type: "text", text }] });
  const original = {
    type: "doc",
    content: [
      { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Notes" }] },
      { type: "paragraph", content: [{ type: "text", text: "Styled", marks: [{ type: "bold" }, { type: "italic" }, { type: "underline" }] }] },
      { type: "bulletList", content: [{ type: "listItem", content: [paragraph("First")] }] },
    ],
  };
  const document = await readImport(await createDocx("Word import check", original), "docx");
  assert.deepEqual(document.content.map((node) => node.type), ["heading", "paragraph", "bulletList"]);
  assert.equal(document.content[0].attrs.level, 2);
  assert.deepEqual(document.content[1].content[0].marks.map((mark) => mark.type).sort(), ["bold", "italic", "underline"]);
  assert.match(createPlainText(document), /- First/);
});

test("import rejects unsupported types, oversized files, and invalid Word files", async () => {
  assert.ok(checkImportFile({ name: "image.png", size: 100 }).error);
  assert.ok(checkImportFile({ name: "notes.md", size: 100_001 }).error);
  assert.ok(checkImportFile({ name: "notes.docx", size: 500_001 }).error);
  assert.equal(checkImportFile({ name: "Notes.DOCX", size: 100 }).format, "docx");
  await assert.rejects(readImport(Buffer.from("plain text"), "docx"));
});

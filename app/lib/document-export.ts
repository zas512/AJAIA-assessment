import type { JSONContent } from "@tiptap/core";
import { BorderStyle, Document, HeadingLevel, LevelFormat, Packer, Paragraph, TextRun } from "docx";
import type { INumberingOptions } from "docx";
import pdfMake from "pdfmake";
import roboto from "pdfmake/build/vfs_fonts.js";

const fonts = {
  normal: Buffer.from(roboto["Roboto-Regular.ttf"], "base64"),
  bold: Buffer.from(roboto["Roboto-Medium.ttf"], "base64"),
  italics: Buffer.from(roboto["Roboto-Italic.ttf"], "base64"),
  bolditalics: Buffer.from(roboto["Roboto-MediumItalic.ttf"], "base64"),
};

pdfMake.addFonts({ Roboto: fonts });
pdfMake.setUrlAccessPolicy(() => false);
pdfMake.setLocalAccessPolicy(() => false);

function textStyle(node: JSONContent) {
  const marks = new Set(node.marks?.map((mark) => mark.type));
  return {
    bold: marks.has("bold"),
    italic: marks.has("italic"),
    underline: marks.has("underline"),
    strike: marks.has("strike"),
    code: marks.has("code"),
  };
}

function level(node: JSONContent) {
  switch (node.attrs?.level) {
    case 2: return 2;
    case 3: return 3;
    default: return 1;
  }
}

function listStart(node: JSONContent) {
  const start = node.attrs?.start;
  return Number.isSafeInteger(start) && start > 0 && start <= 2_147_483_647 ? start : 1;
}

type PdfRun = {
  text: string;
  bold?: boolean;
  italics?: boolean;
  decoration?: ("underline" | "lineThrough")[];
  background?: string;
};

type PdfBlock =
  | { text: string | PdfRun[]; style?: string; preserveLeadingSpaces?: boolean }
  | { stack: PdfBlock[]; margin?: [number, number, number, number] }
  | { ul: PdfBlock[]; margin: [number, number, number, number] }
  | { ol: PdfBlock[]; start: number; margin: [number, number, number, number] }
  | { canvas: { type: "line"; x1: number; x2: number; y1: number; y2: number; lineColor: string }[]; margin: [number, number, number, number] };

const pdfListMargin: [number, number, number, number] = [0, 0, 0, 8];

function pdfRuns(node: JSONContent): PdfRun[] {
  return (node.content ?? []).map((inline) => {
    if (inline.type === "hardBreak") return { text: "\n" };
    const style = textStyle(inline);
    const decoration: PdfRun["decoration"] = [];
    if (style.underline) decoration.push("underline");
    if (style.strike) decoration.push("lineThrough");
    return {
      text: inline.text ?? "",
      bold: style.bold || undefined,
      italics: style.italic || undefined,
      decoration: decoration.length ? decoration : undefined,
      background: style.code ? "#eeeeee" : undefined,
    };
  });
}

function pdfBlocks(nodes: JSONContent[]): PdfBlock[] {
  return nodes.map((node) => {
    const children = node.content ?? [];
    switch (node.type) {
      case "heading":
        return { text: pdfRuns(node), style: `heading${level(node)}` };
      case "bulletList":
        return { ul: children.map((item) => ({ stack: pdfBlocks(item.content ?? []) })), margin: pdfListMargin };
      case "orderedList":
        return { ol: children.map((item) => ({ stack: pdfBlocks(item.content ?? []) })), start: listStart(node), margin: pdfListMargin };
      case "blockquote":
        return { stack: pdfBlocks(children), margin: [18, 0, 0, 8] };
      case "codeBlock":
        return { text: children.map((child) => child.text ?? "").join(""), style: "code", preserveLeadingSpaces: true };
      case "horizontalRule":
        return { canvas: [{ type: "line", x1: 0, x2: 180, y1: 0, y2: 0, lineColor: "#b8bdc9" }], margin: [0, 6, 0, 10] };
      default:
        return { text: children.length ? pdfRuns(node) : " ", style: "paragraph" };
    }
  });
}

export function createPdf(title: string, content: JSONContent): Promise<Buffer> {
  return pdfMake.createPdf({
    info: { title },
    pageSize: "A4",
    pageMargins: [54, 54, 54, 54],
    defaultStyle: { font: "Roboto", fontSize: 11, lineHeight: 1.25 },
    styles: {
      paragraph: { margin: [0, 0, 0, 6] },
      heading1: { fontSize: 23, bold: true, margin: [0, 10, 0, 6] },
      heading2: { fontSize: 18, bold: true, margin: [0, 9, 0, 5] },
      heading3: { fontSize: 14, bold: true, margin: [0, 8, 0, 4] },
      code: { fontSize: 10, margin: [0, 3, 0, 7] },
    },
    content: pdfBlocks(content.content ?? []),
  }).getBuffer();
}

const wordHeadings = { 1: HeadingLevel.HEADING_1, 2: HeadingLevel.HEADING_2, 3: HeadingLevel.HEADING_3 };
const wordIndent = 360;

function wordRuns(nodes: JSONContent[], codeBlock = false) {
  return nodes.flatMap((node) => {
    if (node.type === "hardBreak") return [new TextRun({ break: 1 })];
    const style = textStyle(node);
    return (node.text ?? "").split("\n").map((text, line) => new TextRun({
      text,
      break: line > 0 ? 1 : undefined,
      bold: style.bold || undefined,
      italics: style.italic || undefined,
      underline: style.underline ? {} : undefined,
      strike: style.strike || undefined,
      font: style.code || codeBlock ? "Courier New" : undefined,
    }));
  });
}

export function createDocx(title: string, content: JSONContent) {
  const config: INumberingOptions["config"][number][] = [];

  function blocks(nodes: JSONContent[], depth = 0, listReference?: string): Paragraph[] {
    return nodes.flatMap((node, index) => {
      const children = node.content ?? [];
      if (node.type === "bulletList" || node.type === "orderedList") {
        const ordered = node.type === "orderedList";
        const reference = `list-${config.length + 1}`;
        config.push({
          reference,
          levels: [{
            level: 0,
            format: ordered ? LevelFormat.DECIMAL : LevelFormat.BULLET,
            text: ordered ? "%1." : "•",
            start: ordered ? listStart(node) : 1,
            style: { paragraph: { indent: { left: (depth + 1) * wordIndent, hanging: wordIndent / 2 } } },
          }],
        });
        return children.flatMap((item) => blocks(item.content ?? [], depth + 1, reference));
      }

      if (node.type === "blockquote") return blocks(children, depth + 1);

      const numbering = index === 0 && listReference ? { reference: listReference, level: 0 } : undefined;
      return [new Paragraph({
        heading: node.type === "heading" ? wordHeadings[level(node)] : undefined,
        numbering,
        indent: !numbering && depth ? { left: depth * wordIndent } : undefined,
        border: node.type === "horizontalRule"
          ? { bottom: { style: BorderStyle.SINGLE, size: 6, color: "B8BDC9" } }
          : undefined,
        children: wordRuns(children, node.type === "codeBlock"),
      })];
    });
  }

  const children = blocks(content.content ?? []);
  return Packer.toBuffer(new Document({ title, numbering: { config }, sections: [{ children }] }));
}

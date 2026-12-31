import { generateJSON } from "@tiptap/html/server";
import { unzipSync, zipSync } from "fflate";
import mammoth from "mammoth";
import { extensions } from "./editor-schema.ts";

const maxWordXmlBytes = 8_000_000;

export async function readWord(bytes: Uint8Array) {
  let expandedBytes = 0;
  // Repack bounded XML parts so the Word parser never opens the original archive.
  const parts = unzipSync(bytes, {
    filter({ name, originalSize, size, compression }) {
      const wordPart = /^word\/(?:[\w.-]+\/)*[\w.-]+\.(?:xml|rels)$/i.test(name) && !name.split("/").includes("..");
      if (!wordPart && name !== "[Content_Types].xml" && name !== "_rels/.rels") return false;
      expandedBytes += compression === 0 ? size : originalSize;
      if (expandedBytes > maxWordXmlBytes) throw new Error("Word content exceeds the import limit.");
      return true;
    },
  });
  if (!parts["word/document.xml"]) throw new Error("Word document content is missing.");

  const buffer = Buffer.from(zipSync(parts, { level: 0 }));
  const { value } = await mammoth.convertToHtml({ buffer }, {
    externalFileAccess: false,
    includeEmbeddedStyleMap: false,
    ignoreEmptyParagraphs: false,
    styleMap: ["u => u"],
  });
  return generateJSON(value, extensions);
}

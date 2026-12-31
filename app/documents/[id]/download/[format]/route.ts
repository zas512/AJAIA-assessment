import { activeAccount } from "../../../../lib/accounts";
import { createDocx, createPdf } from "../../../../lib/document-export";
import { readDocument } from "../../../../lib/documents";
import { downloadFormats, isDownloadFormat, type DownloadFormat } from "../../../../lib/file-formats";
import { createMarkdown, createPlainText } from "../../../../lib/text-formats";

const cacheControl = "private, no-store";

function attachmentName(title: string, format: DownloadFormat) {
  const cleanTitle = title.toWellFormed().replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g, "-").replace(/^[. ]+|[. ]+$/g, "");
  const filename = `${cleanTitle || "document"}.${format}`;
  const fallback = filename.replace(/[^\x20-\x7e]/g, "_");
  const encoded = encodeURIComponent(filename).replace(/['()*]/g, (character) => `%${character.charCodeAt(0).toString(16)}`);
  return `attachment; filename="${fallback}"; filename*=UTF-8''${encoded}`;
}

function failure(message: string, status: number) {
  return new Response(message, { status, headers: { "Cache-Control": cacheControl } });
}

export async function GET(_request: Request, { params }: {
  params: Promise<{ id: string; format: string }>;
}) {
  const { id, format } = await params;
  if (!isDownloadFormat(format)) return failure("Download format unavailable.", 404);

  try {
    const account = await activeAccount();
    if (!account) return failure("Sign in to download this document.", 401);
    const document = await readDocument(id, account._id);
    if (!document) return failure("Document unavailable.", 404);

    let file: string | Uint8Array<ArrayBuffer>;
    switch (format) {
      case "md": file = createMarkdown(document.content); break;
      case "txt": file = createPlainText(document.content); break;
      case "pdf": file = new Uint8Array(await createPdf(document.title, document.content)); break;
      case "docx": file = new Uint8Array(await createDocx(document.title, document.content)); break;
    }
    return new Response(file, {
      headers: {
        "Cache-Control": cacheControl,
        "Content-Disposition": attachmentName(document.title, format),
        "Content-Type": downloadFormats[format].mime,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return failure("Could not download this document. Try again.", 500);
  }
}

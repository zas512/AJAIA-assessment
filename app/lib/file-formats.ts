const importLimits = { txt: 100_000, md: 100_000, docx: 500_000 };
export type ImportFormat = keyof typeof importLimits;

export const importFileTypes = ".txt,.md,.docx";

export function checkImportFile(file: Pick<File, "name" | "size">) {
  const extension = /\.(txt|md|docx)$/i.exec(file.name)?.[1]?.toLowerCase() as ImportFormat | undefined;
  if (!extension) return { error: "Choose a .txt, .md, or .docx file." };
  const limit = importLimits[extension];
  if (file.size > limit) return { error: `Choose a .${extension} file up to ${limit / 1000} KB.` };
  return { format: extension };
}

export const downloadFormats = {
  pdf: { label: "PDF (.pdf)", mime: "application/pdf" },
  docx: { label: "Word (.docx)", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
  md: { label: "Markdown (.md)", mime: "text/markdown; charset=utf-8" },
  txt: { label: "Plain text (.txt)", mime: "text/plain; charset=utf-8" },
} as const;

export type DownloadFormat = keyof typeof downloadFormats;

export function isDownloadFormat(format: string): format is DownloadFormat {
  return Object.hasOwn(downloadFormats, format);
}

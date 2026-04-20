import path from "node:path";
import { pathToFileURL } from "node:url";

const CMAP_URL = pathToFileURL(
  path.join(process.cwd(), "node_modules", "pdfjs-dist", "cmaps") + path.sep,
).toString();

const STANDARD_FONT_DATA_URL = pathToFileURL(
  path.join(process.cwd(), "node_modules", "pdfjs-dist", "standard_fonts") +
    path.sep,
).toString();

const WORKER_SRC = pathToFileURL(
  path.join(
    process.cwd(),
    "node_modules",
    "pdfjs-dist",
    "legacy",
    "build",
    "pdf.worker.mjs",
  ),
).toString();

export interface ExtractResult {
  text: string;
  pageCount: number;
  charCount: number;
}

export async function extractPdfText(data: Uint8Array): Promise<ExtractResult> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = WORKER_SRC;

  const loadingTask = pdfjs.getDocument({
    data,
    cMapUrl: CMAP_URL,
    cMapPacked: true,
    standardFontDataUrl: STANDARD_FONT_DATA_URL,
    useSystemFonts: false,
    useWorkerFetch: false,
    isEvalSupported: false,
    verbosity: 0,
  });

  const doc = await loadingTask.promise;
  const pages: string[] = [];

  try {
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      try {
        const content = await page.getTextContent();
        const pageText = joinTextContent(content.items);
        pages.push(pageText);
      } finally {
        page.cleanup();
      }
    }
  } finally {
    await doc.cleanup();
    await doc.destroy();
  }

  const joined = joinPages(pages);
  return {
    text: joined,
    pageCount: doc.numPages,
    charCount: joined.length,
  };
}

interface TextItem {
  str: string;
  hasEOL?: boolean;
  transform?: number[];
}

function joinTextContent(items: unknown[]): string {
  const out: string[] = [];
  for (const raw of items) {
    const item = raw as TextItem;
    if (typeof item.str !== "string") continue;
    out.push(item.str);
    if (item.hasEOL) out.push("\n");
    else out.push(" ");
  }
  return out
    .join("")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function joinPages(pages: string[]): string {
  const out: string[] = [];
  for (let i = 0; i < pages.length; i++) {
    const current = pages[i];
    const next = pages[i + 1];
    out.push(current);
    if (next && endsMidSentence(current) && startsLowercase(next)) {
      out.push(" ");
    } else {
      out.push("\n\n");
    }
  }
  return out.join("").trim();
}

function endsMidSentence(text: string): boolean {
  const trimmed = text.trimEnd();
  if (!trimmed) return false;
  const last = trimmed.slice(-1);
  return !/[.!?:;]/.test(last);
}

function startsLowercase(text: string): boolean {
  const first = text.trimStart().charAt(0);
  return first !== "" && first === first.toLowerCase() && first !== first.toUpperCase();
}

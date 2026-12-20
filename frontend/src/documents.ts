import { fileError } from "./validation";

import "core-js/actual/promise/with-resolvers";

const MAX_EXPANDED_BYTES = 30 * 1024 * 1024;
const MAX_TEXT = 200_000;
const wordNamespaces = new Set([
  "http://schemas.openxmlformats.org/wordprocessingml/2006/main",
  "http://purl.oclc.org/ooxml/wordprocessingml/main",
]);

class DocumentError extends Error {}

function fail(message: string): never {
  throw new DocumentError(message);
}

function unexpected(stage: string): never {
  // Return a stable diagnostic identifier without exposing parser messages,
  // document names, extracted text, stack traces or any file contents.
  return fail(
    `Unable to read the document. Please retry or export a new copy. Reference: ${stage}.`,
  );
}

async function pdfText(data: Uint8Array) {
  let library: typeof import("pdfjs-dist/legacy/build/pdf.mjs");
  let worker: string;
  try {
    library = await import("pdfjs-dist/legacy/build/pdf.mjs");
    worker = (await import("./pdf.worker?worker&url")).default;
    library.GlobalWorkerOptions.workerSrc = worker;
  } catch {
    return fail(
      "The PDF reader could not start. Reload the page and retry. Reference: PDF_INIT.",
    );
  }
  const assets = new URL(import.meta.env.BASE_URL + "pdfjs/", location.href)
    .href;
  let task: ReturnType<typeof library.getDocument>;
  try {
    task = library.getDocument({
      data,
      cMapUrl: assets + "cmaps/",
      cMapPacked: true,
      standardFontDataUrl: assets + "standard_fonts/",
      wasmUrl: assets + "wasm/",
      iccUrl: assets + "iccs/",
      enableXfa: false,
      stopAtErrors: true,
    });
  } catch {
    return fail(
      "The PDF reader could not start. Reload the page and retry. Reference: PDF_INIT.",
    );
  }
  try {
    const pdf = await task.promise;
    if (pdf.numPages > 100) fail("Use a PDF with at most 100 pages.");
    const pages: string[] = [];
    const imagePages: number[] = [];
    let length = 0;
    const imageOps = new Set([
      library.OPS.paintImageXObject,
      library.OPS.paintInlineImageXObject,
      library.OPS.paintInlineImageXObjectGroup,
      library.OPS.paintImageXObjectRepeat,
      library.OPS.paintImageMaskXObject,
      library.OPS.paintImageMaskXObjectGroup,
      library.OPS.paintImageMaskXObjectRepeat,
    ]);
    for (let index = 1; index <= pdf.numPages; index++) {
      const page = await pdf.getPage(index);
      try {
        const content = await page.getTextContent();
        const text = content.items
          .map((item) =>
            "str" in item ? item.str + (item.hasEOL ? "\n" : " ") : "",
          )
          .join("")
          .trim();
        if (!text) {
          const operators = await page.getOperatorList();
          if (operators.fnArray.some((op) => imageOps.has(op)))
            imagePages.push(index);
        }
        pages.push(text);
        length += text.length + (index > 1 ? 1 : 0);
        if (length > MAX_TEXT)
          fail(
            "The resume exceeds 200,000 characters. Shorten it and try again.",
          );
      } finally {
        page.cleanup();
      }
    }
    if (imagePages.length) {
      fail(
        `No readable resume text found on image-only PDF page${imagePages.length > 1 ? "s" : ""} ${imagePages.join(", ")}. Export a text-selectable PDF and retry.`,
      );
    }
    return pages.join("\n");
  } catch (error) {
    if (error instanceof DocumentError) throw error;
    if (error instanceof Error && error.name === "PasswordException") {
      return fail(
        "This PDF is password-protected. Save an unlocked copy and retry.",
      );
    }
    if (error instanceof Error && error.name === "InvalidPDFException") {
      return fail(
        "This PDF is corrupted or invalid. Export a new PDF and retry.",
      );
    }
    if (
      error instanceof Error &&
      /worker|api version|failed to fetch|cmap|standard font|wasm|module/i.test(
        error.message,
      )
    ) {
      return fail(
        "The PDF reader could not load its required resources. Reload the page and retry. Reference: PDF_INIT.",
      );
    }
    return unexpected("PDF_PARSE");
  } finally {
    await task.destroy();
  }
}

function decodeXml(data: Uint8Array): string {
  const utf16le =
    (data[0] === 0xff && data[1] === 0xfe) ||
    (data[0] === 0x3c && data[1] === 0);
  const utf16be =
    (data[0] === 0xfe && data[1] === 0xff) ||
    (data[0] === 0 && data[1] === 0x3c);
  return new TextDecoder(
    utf16le ? "utf-16le" : utf16be ? "utf-16be" : "utf-8",
    { fatal: true },
  ).decode(data);
}

async function docxText(data: Uint8Array) {
  const { unzipSync } = await import("fflate");
  let expanded = 0;
  let files: ReturnType<typeof unzipSync>;
  try {
    files = unzipSync(data, {
      filter(file) {
        expanded += file.originalSize;
        if (expanded > MAX_EXPANDED_BYTES)
          fail("The expanded DOCX exceeds 30 MB. Use a smaller document.");
        return (
          file.name === "word/document.xml" ||
          file.name === "[Content_Types].xml"
        );
      },
    });
  } catch (error) {
    if (error instanceof DocumentError) throw error;
    return fail(
      "This DOCX archive is damaged or invalid. Save a new DOCX and retry.",
    );
  }
  const xml = files["word/document.xml"];
  if (!xml || !files["[Content_Types].xml"])
    fail(
      "This file is not a valid DOCX document. Export it as DOCX and retry.",
    );
  let source: string;
  try {
    source = decodeXml(xml);
  } catch {
    return fail(
      "This DOCX contains invalid text encoding. Save a new DOCX and retry.",
    );
  }
  if (/<!DOCTYPE/i.test(source))
    fail("This DOCX contains unsupported XML. Save a new DOCX and retry.");
  const document = new DOMParser().parseFromString(source, "application/xml");
  const ns = document.documentElement.namespaceURI;
  if (
    document.getElementsByTagName("parsererror").length ||
    !ns ||
    !wordNamespaces.has(ns) ||
    document.documentElement.localName !== "document"
  ) {
    return fail(
      "This DOCX contains invalid document XML. Save a new DOCX and retry.",
    );
  }
  const body = document.getElementsByTagNameNS(ns, "body")[0];
  if (!body)
    return fail("This DOCX has no document body. Save a new DOCX and retry.");
  function paragraphText(paragraph: Element) {
    let result = "";
    for (const node of Array.from(paragraph.getElementsByTagNameNS(ns, "*"))) {
      let owner = node.parentElement;
      while (
        owner &&
        owner !== paragraph &&
        !(owner.localName === "p" && owner.namespaceURI === ns)
      )
        owner = owner.parentElement;
      if (owner !== paragraph) continue; // Nested text boxes have their own paragraphs.
      if (node.localName === "t") result += node.textContent ?? "";
      if (node.localName === "tab") result += "\t";
      if (node.localName === "br" || node.localName === "cr") result += "\n";
    }
    return result;
  }
  return Array.from(body.getElementsByTagNameNS(ns, "p"), paragraphText).join(
    "\n",
  );
}

export async function extractText(file: File): Promise<string> {
  const issue = fileError(file);
  if (issue) fail(issue);
  let data: Uint8Array;
  try {
    data = new Uint8Array(await file.arrayBuffer());
  } catch {
    return fail(
      "The file could not be opened. Select it again and retry. Reference: FILE_READ.",
    );
  }
  const pdf = /\.pdf$/i.test(file.name);
  const header = new TextDecoder("latin1").decode(data.subarray(0, 1024));
  const pdfSignature = /%PDF-\d\.\d/.test(header);
  const zipSignature =
    data[0] === 0x50 && data[1] === 0x4b && data[2] === 3 && data[3] === 4;
  if (pdf && !pdfSignature)
    fail(
      "This file is not a valid PDF. Check its extension or export a new PDF.",
    );
  if (!pdf && !zipSignature)
    fail(
      "This file is not a valid DOCX. Check its extension or export a new DOCX.",
    );
  let text: string;
  try {
    text = await (pdf ? pdfText(data) : docxText(data));
  } catch (error) {
    if (error instanceof DocumentError) throw error;
    return unexpected(pdf ? "PDF_PARSE" : "DOCX_PARSE");
  }
  if (!text.trim())
    fail(
      pdf
        ? "No readable resume text found. The PDF is empty or has outlined text. Export a text-selectable PDF and retry."
        : "The DOCX contains no readable text. Check the document and retry.",
    );
  if (text.length > MAX_TEXT)
    fail("The resume exceeds 200,000 characters. Shorten it and try again.");
  return text;
}

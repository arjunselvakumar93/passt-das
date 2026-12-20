import { fileError, words } from "./validation";

const MAX_EXPANDED_BYTES = 30 * 1024 * 1024;
const MAX_TEXT = 200_000;
const namespace =
  "http://schemas.openxmlformats.org/wordprocessingml/2006/main";

async function pdfText(data: Uint8Array) {
  const { getDocument, GlobalWorkerOptions } = await import("pdfjs-dist");
  const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  GlobalWorkerOptions.workerSrc = worker.default;
  const assets = import.meta.env.BASE_URL + "pdfjs/";
  const task = getDocument({
    data,
    cMapUrl: assets + "cmaps/",
    cMapPacked: true,
    standardFontDataUrl: assets + "standard_fonts/",
    wasmUrl: assets + "wasm/",
    iccUrl: assets + "iccs/",
    enableXfa: false,
  });
  try {
    const pdf = await task.promise;
    if (pdf.numPages > 100)
      throw new Error("Use a PDF with at most 100 pages.");
    const pages: string[] = [];
    let length = 0;
    for (let index = 1; index <= pdf.numPages && length < MAX_TEXT; index++) {
      const page = await pdf.getPage(index);
      const content = await page.getTextContent();
      const text = content.items
        .map((item) =>
          "str" in item ? item.str + (item.hasEOL ? "\n" : " ") : "",
        )
        .join("")
        .trim();
      pages.push(text);
      length += text.length;
      page.cleanup();
    }
    return pages.join("\n");
  } catch (error) {
    if (error instanceof Error && error.name === "PasswordException")
      throw new Error("Use an unlocked PDF.");
    if (
      error instanceof Error &&
      error.message === "Use a PDF with at most 100 pages."
    )
      throw error;
    throw new Error("The document could not be read. Try exporting it again.");
  } finally {
    await task.destroy();
  }
}

async function docxText(data: Uint8Array) {
  const { unzipSync, strFromU8 } = await import("fflate");
  let expanded = 0;
  const files = unzipSync(data, {
    filter(file) {
      expanded += file.originalSize;
      if (expanded > MAX_EXPANDED_BYTES)
        throw new Error("The expanded document is too large.");
      return (
        file.name === "word/document.xml" || file.name === "[Content_Types].xml"
      );
    },
  });
  const xml = files["word/document.xml"];
  if (!xml || !files["[Content_Types].xml"])
    throw new Error("Upload a valid DOCX file.");
  const document = new DOMParser().parseFromString(
    strFromU8(xml),
    "application/xml",
  );
  if (
    document.getElementsByTagName("parsererror").length ||
    document.documentElement.namespaceURI !== namespace ||
    document.documentElement.localName !== "document"
  ) {
    throw new Error("Upload a valid DOCX file.");
  }
  const body = document.getElementsByTagNameNS(namespace, "body")[0];
  if (!body) throw new Error("Upload a valid DOCX file.");
  return Array.from(body.getElementsByTagNameNS(namespace, "p"))
    .map((paragraph) => {
      const nodes = Array.from(
        paragraph.getElementsByTagNameNS(namespace, "*"),
      );
      return nodes
        .map((node) => {
          if (node.localName === "t") return node.textContent ?? "";
          if (node.localName === "tab") return "\t";
          if (node.localName === "br" || node.localName === "cr") return "\n";
          return "";
        })
        .join("");
    })
    .join("\n");
}

export async function extractText(file: File): Promise<string> {
  const issue = fileError(file);
  if (issue) throw new Error(issue);
  const data = new Uint8Array(await file.arrayBuffer());
  const pdf = /\.pdf$/i.test(file.name);
  const signature = new TextDecoder().decode(data.subarray(0, 5));
  if ((pdf && signature !== "%PDF-") || (!pdf && !signature.startsWith("PK"))) {
    throw new Error("Upload a valid PDF or DOCX file.");
  }
  let text: string;
  try {
    text = await (pdf ? pdfText(data) : docxText(data));
  } catch (error) {
    if (
      error instanceof Error &&
      [
        "Use an unlocked PDF.",
        "Use a PDF with at most 100 pages.",
        "The expanded document is too large.",
        "Upload a valid DOCX file.",
      ].includes(error.message)
    )
      throw error;
    throw new Error("The document could not be read. Try exporting it again.");
  }
  if (words(text) < 5)
    throw new Error(
      "No readable resume text found. For scanned PDFs, export a text-selectable version.",
    );
  return text.slice(0, MAX_TEXT);
}

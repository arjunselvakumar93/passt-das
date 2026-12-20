import type { Result } from "./scoring";

export async function generateReport(result: Result): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "pt", format: "a4" });
  const groups: [string, string[]][] = [
    ["Matched skills", result.matched],
    ["Missing skills", result.missing],
    ["Preferred skills matched", result.preferred_matched],
    ["Preferred skills unverified", result.preferred_missing],
    ["Matched keywords", result.matched_keywords],
    ["Missing keywords", result.missing_keywords],
    ["Relevant resume evidence", result.evidence.map((entry) => entry.text)],
    ["Suggestions", result.suggestions],
  ];
  const left = 46;
  const width = pdf.internal.pageSize.getWidth() - left * 2;
  let y = 48;
  function header() {
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(17);
    pdf.setTextColor("#304B36");
    pdf.text("passtdas.", left, 42);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(10);
    pdf.setTextColor("#656A63");
    pdf.text("Resume compatibility report", left + width, 42, {
      align: "right",
    });
    pdf.setDrawColor("#DADDD6");
    pdf.line(left, 55, left + width, 55);
    y = 76;
  }
  function ensureSpace(height: number) {
    if (y + height > 775) {
      pdf.addPage();
      header();
    }
  }
  function body(line: string, muted = false) {
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(10.5);
    pdf.setTextColor(muted ? "#656A63" : "#242923");
    const wrapped: string[] = pdf.splitTextToSize(line, width);
    for (const part of wrapped.length ? wrapped : [""]) {
      ensureSpace(15);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(10.5);
      pdf.setTextColor(muted ? "#656A63" : "#242923");
      pdf.text(part, left, y);
      y += 15;
    }
  }
  header();
  pdf.setFont("courier", "bold");
  pdf.setFontSize(22);
  pdf.setTextColor("#304B36");
  pdf.text(`${result.score}/100 - ${result.category}`, left, y + 9);
  y += 28;
  body(
    "Estimated compatibility, not an employer ATS score or hiring probability.",
    true,
  );
  y += 5;
  body(
    `Required coverage: ${result.coverage === null ? "N/A" : result.coverage + "%"} | Text similarity: ${result.similarity}%`,
  );
  y += 8;
  for (const [heading, items] of groups) {
    ensureSpace(44);
    pdf.setDrawColor("#DADDD6");
    pdf.line(left, y, left + width, y);
    y += 19;
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(12);
    pdf.setTextColor("#242923");
    pdf.text(heading, left, y);
    y += 17;
    if (items.length) for (const item of items) body(item);
    else body("None identified", true);
    y += 8;
  }
  const pages = pdf.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    pdf.setPage(page);
    pdf.setDrawColor("#DADDD6");
    pdf.line(left, 794, left + width, 794);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    pdf.setTextColor("#656A63");
    pdf.text("Created locally in your browser", left, 808);
    pdf.text(`${page} / ${pages}`, left + width, 808, { align: "right" });
  }
  return pdf.output("blob");
}

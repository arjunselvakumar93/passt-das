import type { Result } from "./scoring";

export async function generateReport(result: Result): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "pt", format: "a4" });
  const lines = [
    "PasstDas? | Resume compatibility report",
    `${result.score}/100 - ${result.category}`,
    "Estimated compatibility, not an employer ATS score or hiring probability.",
    `Required coverage: ${result.coverage === null ? "N/A" : result.coverage + "%"} | Text similarity: ${result.similarity}%`,
  ];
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
  for (const [heading, items] of groups) lines.push("", heading, ...items);
  pdf.setFontSize(11);
  pdf.setTextColor(22, 60, 50);
  let y = 55;
  for (const line of lines) {
    const wrapped: string[] = pdf.splitTextToSize(line, 495);
    for (const part of wrapped.length ? wrapped : [""]) {
      if (y > 780) {
        pdf.addPage();
        y = 55;
      }
      pdf.text(part, 48, y);
      y += 16;
    }
  }
  return pdf.output("blob");
}

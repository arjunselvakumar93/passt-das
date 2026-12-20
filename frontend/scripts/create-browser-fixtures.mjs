import { chromium } from "@playwright/test";

// Synthetic browser-print PDFs exercise embedded fonts and styled columns.
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.setContent(
    '<html lang="de"><style>body{font-family:Arial;font-size:12pt;margin:40px}h1{font-size:20pt}p{line-height:1.55}</style><h1>Synthetischer Lebenslauf – München</h1><p>Erfahrung: Python, SQL, Docker</p><p>Entwicklung zuverlässiger Datenpipelines und Berichte.</p><p>Qualifikationen: Git, JavaScript, React</p></html>',
  );
  await page.pdf({ path: "tests/documents/browser-export.pdf", format: "A4" });
  await page.setContent(
    '<html lang="de"><style>body{font-family:Arial;display:grid;grid-template-columns:34% 1fr;gap:24px;margin:0}aside{background:#304b36;color:white;padding:25px}main{padding:25px}</style><aside><h2>Fähigkeiten</h2><p>Python SQL Docker</p><p>Git JavaScript React</p></aside><main><h1>Synthetischer Lebenslauf – München</h1><h2>Erfahrung</h2><p>Entwicklung zuverlässiger Datenpipelines und Berichte.</p></main></html>',
  );
  await page.pdf({
    path: "tests/documents/canva-style.pdf",
    format: "A4",
    printBackground: true,
  });
} finally {
  await browser.close();
}

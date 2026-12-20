"""Reproduce synthetic parsing fixtures without external document services."""
from pathlib import Path
import zipfile

import pymupdf
from docx import Document

ROOT = Path(__file__).resolve().parents[2] / "frontend" / "tests" / "documents"
ROOT.mkdir(exist_ok=True)

LINES = [
    "Synthetischer Lebenslauf – München",
    "Erfahrung: Python, SQL, Docker",
    "Entwicklung zuverlässiger Datenpipelines und Berichte.",
    "Qualifikationen: Git, JavaScript, React",
]


def pdf(name, sections, font="helv", **options):
    with pymupdf.open() as document:
        for blocks in sections:
            page = document.new_page()
            for x, y, text in blocks:
                page.insert_text((x, y), text, fontsize=11, fontname=font)
        document.save(ROOT / name, **options)


def row(lines, x=50, start=60):
    return [(x, start + index * 24, text) for index, text in enumerate(lines)]


pdf("standard.pdf", [row(LINES)])
pdf("two-column.pdf", [row(LINES[:2]) + row(LINES[2:], 320)], font="helv")
pdf("multipage.pdf", [row(LINES[:2]), row(LINES[2:])])
pdf("latex-style.pdf", [row(LINES)], font="tiro")
pdf("word-style.pdf", [row(LINES)], font="helv")
pdf("encrypted.pdf", [row(LINES)], encryption=pymupdf.PDF_ENCRYPT_AES_256,
    owner_pw="synthetic-owner", user_pw="synthetic-password")
pdf("empty.pdf", [[]])
(ROOT / "corrupted.pdf").write_bytes(b"%PDF-1.7\nthis is synthetic corrupt data\n")

doc = Document()
for line in LINES:
    doc.add_paragraph(line)
doc.save(ROOT / "standard.docx")
Document().save(ROOT / "empty.docx")
doc = Document()
doc.add_paragraph(LINES[0])
table = doc.add_table(rows=2, cols=2)
table.cell(0, 0).text = LINES[1]
table.cell(0, 1).text = "Tabellenkenntnisse: Excel"
table.cell(1, 0).text = LINES[2]
table.cell(1, 1).text = LINES[3]
doc.save(ROOT / "table.docx")
with zipfile.ZipFile(ROOT / "invalid.docx", "w") as archive:
    archive.writestr("not-a-document.xml", "<invalid/>")

doc = Document()
doc.add_paragraph("Python SQL Docker Git React")
doc.save(ROOT / "strict.docx")
strict_namespace = b"http://purl.oclc.org/ooxml/wordprocessingml/main"
normal_namespace = b"http://schemas.openxmlformats.org/wordprocessingml/2006/main"
strict_path = ROOT / "strict.docx"
with zipfile.ZipFile(strict_path) as archive:
    entries = [(item.filename, archive.read(item)) for item in archive.infolist()]
with zipfile.ZipFile(strict_path, "w", compression=zipfile.ZIP_DEFLATED) as archive:
    for name, contents in entries:
        archive.writestr(name, contents.replace(normal_namespace, strict_namespace) if name == "word/document.xml" else contents)

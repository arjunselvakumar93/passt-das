import io
import zipfile
import pymupdf
from docx import Document

MAX_BYTES = 5 * 1024 * 1024


def extract_text(filename: str, data: bytes) -> str:
    if not data or len(data) > MAX_BYTES:
        raise ValueError("Choose a non-empty file under 5 MB.")
    try:
        if filename.lower().endswith(".pdf") and data.startswith(b"%PDF-"):
            with pymupdf.open(stream=data, filetype="pdf") as doc:
                if doc.needs_pass or len(doc) > 100:
                    raise ValueError("Use an unlocked PDF with at most 100 pages.")
                text = "\n".join(page.get_text(sort=True) for page in doc)
        elif filename.lower().endswith(".docx") and data.startswith(b"PK"):
            with zipfile.ZipFile(io.BytesIO(data)) as archive:
                if sum(item.file_size for item in archive.infolist()) > 30 * 1024 * 1024:
                    raise ValueError("The expanded document is too large.")
            doc = Document(io.BytesIO(data))
            lines = [p.text for p in doc.paragraphs]
            for table in doc.tables:
                lines.extend(" ".join(cell.text for cell in row.cells) for row in table.rows)
            text = "\n".join(lines)
        else:
            raise ValueError("Upload a valid PDF or DOCX file.")
    except ValueError:
        raise
    except Exception as exc:
        raise ValueError("The document could not be read. Try exporting it again.") from exc
    if len(text.split()) < 5:
        raise ValueError("No readable resume text found. For scanned PDFs, export a text-selectable version.")
    return text[:200000]

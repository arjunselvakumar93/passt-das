import io
import pymupdf
import pytest
from docx import Document
from fastapi.testclient import TestClient
from backend.main import app
from backend.documents import extract_text
from backend.scoring import analyze, category
from backend.skills import extract_skills

JOB = "Required: Python and SQL to build reliable data pipelines and reports."
client = TestClient(app)


def pdf(text):
    with pymupdf.open() as doc:
        doc.new_page().insert_text((50, 50), text)
        return doc.tobytes()


def test_pdf():
    assert "Python" in extract_text("resume.pdf", pdf(JOB))


def test_docx():
    doc = Document()
    doc.add_paragraph(JOB)
    stream = io.BytesIO()
    doc.save(stream)
    assert "SQL" in extract_text("resume.docx", stream.getvalue())


@pytest.mark.parametrize("filename,data", [("resume.txt", b"test"), ("resume.pdf", b"bad"), ("resume.pdf", b""), ("resume.pdf", b"x" * (5*1024*1024+1))])
def test_invalid(filename, data):
    with pytest.raises(ValueError):
        extract_text(filename, data)


def test_empty_job():
    assert client.post("/analyze", files={"resume": ("resume.pdf", pdf(JOB))}, data={"job": ""}).status_code == 422


def test_aliases():
    assert extract_skills("JS, K8s, Amazon Web Services, C++") == {"JavaScript", "Kubernetes", "AWS", "C++"}
    assert "Java" not in extract_skills("JavaScript")
    assert "SQL" not in extract_skills("NoSQL")
    assert "C" not in extract_skills("C++")
    assert extract_skills("PYTHON python Python") == {"Python"}


def test_negation_and_repetition():
    result = analyze("Python developer. No experience with SQL.", JOB)
    assert result["matched"] == ["Python"]
    assert result["missing"] == ["SQL"]
    assert result["coverage"] == 50
    assert not any("SQL" in line["skills"] for line in result["evidence"])
    assert analyze("Python " * 100, JOB)["coverage"] == 50


def test_scanned_pdf():
    with pymupdf.open() as doc:
        doc.new_page()
        data = doc.tobytes()
    with pytest.raises(ValueError, match="text-selectable"):
        extract_text("scan.pdf", data)


def test_pairs():
    exact = analyze(JOB, JOB)
    partial = analyze("Python developer building reliable data pipelines and automation.", JOB)
    unrelated = analyze("Gardener planting flowers and pruning fruit trees.", JOB)
    assert exact["score"] == 100
    assert exact["matched"] == ["Python", "SQL"]
    assert partial["coverage"] == 50 and partial["missing"] == ["SQL"]
    assert exact["score"] > partial["score"] > unrelated["score"] == 0


def test_preferred_and_fallback():
    result = analyze("Python developer creating data reports", JOB + "\nPreferred: Docker")
    assert result["preferred_missing"] == ["Docker"]
    assert analyze("Gardener planting flowers", "Gardener needed planting flowers in parks and maintaining public gardens.")["coverage"] is None


@pytest.mark.parametrize("score,label", [(0,"Low Match"), (49,"Low Match"), (50,"Partial Match"), (69,"Partial Match"), (70,"Good Match"), (84,"Good Match"), (85,"Strong Match"), (100,"Strong Match")])
def test_boundaries(score,label):
    assert category(score) == label


def test_api_report():
    response = client.post("/analyze", files={"resume": ("resume.pdf", pdf(JOB))}, data={"job": JOB})
    assert response.status_code == 200
    report = client.post("/report", json=response.json())
    assert report.status_code == 200
    with pymupdf.open(stream=report.content, filetype="pdf") as doc:
        assert "100/100" in doc[0].get_text()

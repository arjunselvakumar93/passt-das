from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, Field
import pymupdf
import textwrap
import os
from .documents import extract_text, MAX_BYTES
from .scoring import analyze
from .request_limits import RequestLimits

app = FastAPI(title="PasstDas? API", version="1.0")
origins = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
app.add_middleware(RequestLimits, max_body_bytes=MAX_BYTES + 512 * 1024)
app.add_middleware(CORSMiddleware, allow_origins=[origin.strip().rstrip("/") for origin in origins if origin.strip()],
                   allow_methods=["GET", "POST"], allow_headers=["Content-Type"])


@app.exception_handler(RequestValidationError)
async def invalid_request(request, exc):
    # Validation errors can contain submitted resume and job text.
    return JSONResponse({"detail": "Check the submitted file and form fields."}, status_code=422)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/analyze")
def analyze_resume(resume: UploadFile = File(...), job: str = Form(..., max_length=50000)):
    try:
        return analyze(extract_text(resume.filename or "", resume.file.read(MAX_BYTES + 1)), job)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    finally:
        resume.file.close()


class Report(BaseModel):
    score: int = Field(ge=0, le=100)
    category: str
    coverage: int | None
    similarity: int
    matched: list[str]
    missing: list[str]
    preferred_matched: list[str]
    preferred_missing: list[str]
    matched_keywords: list[str]
    missing_keywords: list[str]
    suggestions: list[str]
    evidence: list[dict[str, str | list[str]]] = Field(default_factory=list)


@app.post("/report")
def report(result: Report):
    lines = ["PasstDas? | Resume compatibility report", f"{result.score}/100 - {result.category}",
             "Estimated compatibility, not an employer ATS score or hiring probability.",
             f"Required coverage: {result.coverage if result.coverage is not None else 'N/A'} | Text similarity: {result.similarity}%"]
    for title, items in [("Matched skills", result.matched), ("Missing skills", result.missing),
                         ("Preferred skills matched", result.preferred_matched), ("Preferred skills unverified", result.preferred_missing),
                         ("Matched keywords", result.matched_keywords), ("Missing keywords", result.missing_keywords),
                         ("Relevant resume evidence", [str(item.get("text", "")) for item in result.evidence]),
                         ("Suggestions", result.suggestions)]:
        lines += ["", title, *items]
    with pymupdf.open() as doc:
        page = doc.new_page()
        y = 55
        for line in lines:
            for part in textwrap.wrap(line, width=86) or [""]:
                if y > 780:
                    page = doc.new_page()
                    y = 55
                page.insert_text((48, y), part, fontsize=11, color=(0.09, 0.24, 0.20))
                y += 16
        data = doc.tobytes()
    return Response(data, media_type="application/pdf", headers={"Content-Disposition": 'attachment; filename="passt-das-report.pdf"'})

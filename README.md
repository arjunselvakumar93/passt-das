# PasstDas?

**Does your resume fit the job?**

PasstDas? compares a PDF or DOCX resume with a pasted job description and presents an explainable compatibility estimate, skill evidence, keyword gaps, and improvements. It provides printable PDF reports without paid services.

![Desktop homepage](docs/landing.png)

![Analysis with a missing skill and suggestions](docs/partial-match.png)

[Upload interface](docs/upload.png) · [Complete match](docs/results.png) · [Mobile layout](docs/mobile.png)

## Features

- Drag-and-drop PDF/DOCX upload, removal and replacement
- Explainable technical skill coverage, text similarity, keywords and evidence
- Required and preferred skill comparison, conditional improvement suggestions and PDF export
- Responsive interface, private processing and no account required

The frontend uses React, TypeScript, Vite and Tailwind CSS. The backend uses Python, FastAPI, Pydantic, PyMuPDF, python-docx and scikit-learn.

## Architecture

```mermaid
flowchart LR
  Browser["React / TypeScript / Vite / Tailwind"] -->|multipart resume + job| API["FastAPI / Pydantic"]
  API --> Parser["PyMuPDF / python-docx"]
  Parser --> Skills["Skill dictionary and aliases"]
  Skills --> Score["Scikit-learn TF-IDF and cosine similarity"]
  Score --> API
  API -->|JSON analysis / PDF report| Browser
```

## Windows installation

Install Python 3.12 and Node.js 22 or newer.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r backend/requirements.txt
python -m uvicorn backend.main:app --reload
```

Open another terminal.

```powershell
cd frontend
npm ci
npm run dev
```

Visit http://localhost:5173. The API is at http://127.0.0.1:8000, with interactive documentation at /docs. The Vite development proxy forwards /api calls to the backend. For production, serve the built frontend and reverse-proxy /api to the backend.

## Matching methodology

Required skill coverage accounts for 70% of the score and cosine similarity between binary TF-IDF vectors (unigrams and bigrams) accounts for 30%. Binary term counts reduce the influence of repeated keywords. We normalize case and Unicode, identify common skill aliases using boundary-aware matching, and exclude common explicit negative or aspirational statements from resume matching. Preferred skills are reported separately. If no required skills are recognized, the score uses text similarity alone and the UI explains the fallback. The weights are configurable in the scoring module.

| Score | Category |
|---|---|
| 85–100 | Strong Match |
| 70–84 | Good Match |
| 50–69 | Partial Match |
| 0–49 | Low Match |

This is an estimated compatibility score, with no relationship to any particular employer ATS score or hiring probability.

## API

| Method | Path | Input | Output |
|---|---|---|---|
| GET | /health | — | Health status |
| POST | /analyze | Multipart resume (PDF/DOCX, max 5 MB), job (at least 10 words and at most 50,000 characters) | JSON score, skills, evidence and suggestions |
| POST | /report | Analysis JSON | PDF report |

## Tests

```powershell
python -m pytest -q
cd frontend
npm run lint
npm test
npm run build
npx playwright install chromium
npm run e2e
```

Browser tests start both services. Activate the Python virtual environment first.

## Synthetic evaluation

Run `python -m backend.tests.evaluation` to reproduce the following six manually specified cases.

| Job family | Expected coverage | Actual coverage | Overall score | Missing |
|---|---:|---:|---:|---|
| Data Scientist | 75% | 75% | 61 | Machine learning |
| AI Engineer | 75% | 75% | 57 | TensorFlow |
| Data Engineer | 100% | 100% | 82 | None |
| Software Engineer | 75% | 75% | 60 | Java |
| Data Analyst | 100% | 100% | 76 | None |
| Business Intelligence Analyst | 67% | 67% | 54 | SQL |

These are synthetic checks of known skill expectations, not an accuracy benchmark. The screenshots use synthetic resumes. The exact-match example scored 100; the partial-match example shows the missing Docker skill.

## Deployment

For Vercel, set the root directory to `frontend`, build command to `npm run build`, output directory to `dist`, and `VITE_API_URL` to the HTTPS backend origin. On a Python-compatible host, use Python 3.12, install `backend/requirements.txt` from the repository root, and start `uvicorn backend.main:app --host 0.0.0.0 --port $PORT`. Set `CORS_ORIGINS` to the deployed frontend origin (comma-separated for multiple origins). Configure the health check at `/health` and the hosting provider's request limit to accommodate the 5 MB upload limit plus form overhead. HTTPS and rate limiting should be configured at the hosting layer.

Repository: [arjunselvakumar93/passt-das](https://github.com/arjunselvakumar93/passt-das).

## Privacy and limitations

Resume documents are processed by the server and released after the request. Multipart uploads may temporarily spool to disk and are closed after processing. There is no account, database or external AI service. Scanned PDFs require a text-selectable version. File content and size are validated. The skill dictionary is intentionally limited, especially for nontechnical and non-English roles. Required/preferred headings and negation handling are heuristic and can misclassify mixed clauses. Word overlap can miss equivalent meanings or overvalue terminology. Skill mentions are unverified and do not establish competence, seniority, or experience. Review every suggestion and add only genuine qualifications.

## Roadmap

- Expand domain and multilingual skill dictionaries.
- Improve section detection and experience-level matching.
- Support optional local OCR and more document layouts.
- Evaluate scoring against a larger independently annotated dataset.

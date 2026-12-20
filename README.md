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

Visit http://localhost:5173. The API is at http://127.0.0.1:8000, with interactive documentation at /docs. The Vite development proxy forwards /api calls to the backend. Hosted builds use the backend URL configured below.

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

The deployment uses a static Vercel frontend and a Python web service on Render. The browser sends uploads directly to the API over HTTPS, avoiding an extra upload proxy. Both providers require account authorization. Use the existing `feature/v1-ats-matcher` branch until the pull request is approved and merged.

### 1. Backend on Render

1. Sign in at [Render](https://dashboard.render.com/) and authorize access to the PasstDas GitHub repository.
2. Select **New → Blueprint**, select the repository, and set the branch to `feature/v1-ats-matcher` with Blueprint path `render.yaml`. Alternatively, create a Python web service manually using the settings below.
3. Confirm the **Free** instance and supply `CORS_ORIGINS=https://placeholder.invalid` temporarily. This keeps cross-origin access restricted while the frontend is being set up.
4. Deploy and copy the HTTPS service URL from Render. Open its `/health` endpoint and verify it returns `{"status":"ok"}`.

| Render setting | Value |
|---|---|
| Root directory | Repository root |
| Branch | `feature/v1-ats-matcher` |
| Runtime | Python |
| Build | `pip install -r backend/requirements.txt` |
| Start | `uvicorn backend.main:app --host 0.0.0.0 --port $PORT --workers 1 --no-access-log` |
| Health check | `/health` |
| Python version | `3.12.15` |
| `OPENBLAS_NUM_THREADS`, `OMP_NUM_THREADS` | `1` |

Render's free service is intended for hobby/preview use, has limited CPU and memory, and can sleep after inactivity. First requests may take approximately one minute to wake it. Review its [free service limits](https://render.com/docs/free) before launch. Paid always-on hosting requires separate approval.

### 2. Frontend on Vercel

Use the personal Hobby plan if eligible. The included `frontend/vercel.json` specifies the build and static output. From an authenticated Vercel CLI, run the following in `frontend/`, replacing the placeholder with your actual Render origin:

```powershell
vercel --prod --build-env VITE_API_URL=https://YOUR-SERVICE.onrender.com
```

In the setup prompts choose your personal Hobby scope, a new PasstDas project, and the current directory. Alternatively, import the repository in [Vercel](https://vercel.com/new), select the existing feature branch as the production branch, and set these project settings:

| Vercel setting | Value |
|---|---|
| Framework | Vite |
| Root directory | `frontend` |
| Node.js | 22.x or 24.x |
| Install | `npm ci` |
| Build | `npm run build` |
| Output | `dist` |
| Environment variable | `VITE_API_URL=https://YOUR-SERVICE.onrender.com` |

Add `VITE_API_URL` to Production project environment variables for future builds. It is a public build-time URL, so changing it requires a redeploy. Vercel builds fail early if this URL is missing or is not HTTPS.

### 3. Connect and verify

1. Copy the actual stable Vercel HTTPS origin. In Render's Environment settings, replace the temporary `CORS_ORIGINS` value with this exact origin. Use comma-separated origins for any explicitly authorized preview or custom domains.
2. Wait for Render to redeploy. Check `/health` again, then visit the Vercel site.
3. Upload the repository's `frontend/tests/synthetic.pdf` and paste "Required: Python and SQL to build reliable data pipelines and reports." Verify the score is 100 and download the PDF report. Repeat with the synthetic DOCX and a different job description.
4. Open the site on a mobile viewport and confirm the upload and results are usable. Verify the browser Network panel shows successful requests directly to the HTTPS API origin, and that analysis responses include `Cache-Control: no-store`.
5. After pull request approval, change both hosting services to the default branch and confirm the subsequent deployment. Keep any hosting usage limits in place.

### Local production integration test

Activate the Python virtual environment, then run in `frontend/`:

```powershell
$env:PASSTDAS_PRODUCTION_TEST = "1"
npm run e2e
Remove-Item Env:PASSTDAS_PRODUCTION_TEST
```

This builds the static frontend, serves it on port 4173, starts Uvicorn on port 8000, and tests cross-origin health, analysis, report download, input validation, and error handling. CI also runs this check.

Repository: [arjunselvakumar93/passt-das](https://github.com/arjunselvakumar93/passt-das).

## Privacy and limitations

Resume documents are processed by the server and released after the request. Request bodies are bounded before multipart parsing, and temporary multipart files are closed after processing. Analysis and report responses instruct browsers and intermediaries not to cache them. The production server disables access logs, and invalid form responses do not echo submitted text. Hosting providers may retain infrastructure metadata according to their own policies. There is no account, database or external AI service. Scanned PDFs require a text-selectable version. File content and size are validated. The skill dictionary is intentionally limited, especially for nontechnical and non-English roles. Required/preferred headings and negation handling are heuristic and can misclassify mixed clauses. Word overlap can miss equivalent meanings or overvalue terminology. Skill mentions are unverified and do not establish competence, seniority, or experience. Review every suggestion and add only genuine qualifications.

## Roadmap

- Expand domain and multilingual skill dictionaries.
- Improve section detection and experience-level matching.
- Support optional local OCR and more document layouts.
- Evaluate scoring against a larger independently annotated dataset.

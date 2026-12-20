# passtdas. — v1.1.1

**Does your resume fit the job?**

PasstDas? compares a PDF or DOCX resume with a job description and gives an explainable compatibility estimate, matching skills, keyword gaps, evidence and improvement suggestions. The GitHub Pages version runs entirely in the browser, including PDF report generation.

**Target production URL:** [arjunselvakumar93.github.io/passt-das](https://arjunselvakumar93.github.io/passt-das/)

![Desktop homepage](docs/landing.png)

![Analysis with a missing skill and suggestions](docs/partial-match.png)

[Upload interface](docs/upload.png) · [Complete match](docs/results.png) · [Mobile layout](docs/mobile.png)

## v1.1 interface refinement

The interface uses a restrained colour system and self-hosted IBM Plex Sans (400, 500, 600) and IBM Plex Mono (400, 500). Both fonts are bundled through Fontsource under the SIL Open Font License 1.1. The license notices are included in [frontend/public/licenses](frontend/public/licenses). The standard PDF fonts Helvetica and Courier provide the report's portable text and numerical hierarchy.

| Viewport | Before | After | Analysis |
|---|---|---|---|
| 1440 × 900 | [Homepage](docs/v1.1/before/desktop-home.png) | [Homepage](docs/v1.1/after/desktop-home.png) | [Before](docs/v1.1/before/desktop-results.png) · [After](docs/v1.1/after/desktop-results.png) |
| 1280 × 800 | [Homepage](docs/v1.1/before/laptop-home.png) | [Homepage](docs/v1.1/after/laptop-home.png) | [Before](docs/v1.1/before/laptop-results.png) · [After](docs/v1.1/after/laptop-results.png) |
| 768 × 1024 | [Homepage](docs/v1.1/before/tablet-home.png) | [Homepage](docs/v1.1/after/tablet-home.png) | [Before](docs/v1.1/before/tablet-results.png) · [After](docs/v1.1/after/tablet-results.png) |
| 390 × 844 | [Homepage](docs/v1.1/before/mobile-home.png) | [Homepage](docs/v1.1/after/mobile-home.png) | [Before](docs/v1.1/before/mobile-results.png) · [After](docs/v1.1/after/mobile-results.png) |

Screenshots are captured from production builds with synthetic resumes. See also the [upload state](docs/v1.1/after/desktop-upload.png), [validation error](docs/v1.1/after/mobile-error.png), and [PDF report](docs/v1.1/after/report-page-1.png). The matching engine and browser-local processing are preserved.

## v1.1.1 document compatibility

The PDF reader uses matching PDF.js legacy API and worker builds and bundles a local `Promise.withResolvers` compatibility shim in both JavaScript realms. The reported generic error was reproduced on the v1.1 production build and live GitHub Pages when that browser API was unavailable. The original exception was `TypeError: Promise.withResolvers is not a function`. The deployed worker returned HTTP 200 with a JavaScript MIME type.

DOCX extraction accepts both Transitional and Strict WordprocessingML namespaces, preserves text runs, tabs, line breaks and table paragraphs, and validates file contents independent of browser-reported MIME types. The parser reports damaged, locked, scanned, empty and oversized documents separately. Unexpected failures show a diagnostic reference code without exposing document data or the underlying raw exception.

The regression suite covers synthetic Word-style, LaTeX-style, browser-print and Canva-style PDFs, multipage and two-column layouts, German text, DOCX tables and Strict namespace documents. The styled fixtures reproduce document structures locally and are not exports from the commercial authoring services. To regenerate the fixtures, run `python -m backend.tests.create_document_fixtures` from the repository root and `node scripts/create-browser-fixtures.mjs` from `frontend/`.

The production browser suite can be run in Chromium, Firefox and WebKit:

```powershell
cd frontend
npx playwright install chromium firefox webkit
$env:PASSTDAS_PRODUCTION_TEST = "1"
$env:PASSTDAS_ALL_BROWSERS = "1"
npm run e2e
```

Set `PASSTDAS_LIVE_URL=https://arjunselvakumar93.github.io/passt-das/` to run the same browser checks against a deployed release without starting a local server.

## Features

- Drag-and-drop PDF/DOCX selection, removal and replacement (maximum 5 MB).
- Required and preferred technical skills, aliases, keyword comparison and resume evidence.
- Explainable weighted compatibility score and conditional improvement suggestions.
- Downloadable PDF analysis and copyable suggestions.
- Responsive interface with private, local processing and no account required.

## Architecture

```mermaid
flowchart LR
  Actions[GitHub Actions] -->|Static assets| Pages[GitHub Pages]
  Pages -->|HTML, JS, CSS, local parser assets| Browser[Browser]
  Browser --> Parser[PDF.js / fflate + DOCX XML]
  Parser --> Matcher[TypeScript skills and TF-IDF]
  Matcher --> View[React results]
  View --> Export[jsPDF report]
```

React, TypeScript, Vite and Tailwind CSS power the interface. PDF.js parses PDF files in a browser worker. DOCX archives are opened with fflate and their Word document XML is parsed locally. jsPDF generates downloadable reports. Parser assets are bundled with the site and loaded on demand.

The original Python FastAPI, PyMuPDF, python-docx and scikit-learn implementation remains under `backend/` as a reference. The static production application requires no Python runtime, API URL, or external hosting service.

## Local development (Windows)

Install Node.js 22.13 or newer (22.x or 24.x supported).

```powershell
cd frontend
npm ci
npm run dev
```

Open http://localhost:5173/passt-das/. To build and serve the production version locally:

```powershell
npm run build
npm run preview
```

Open http://localhost:4173/passt-das/. The build copies the required PDF.js worker resources and generates the `frontend/dist` static site.

## Matching methodology

Required skill coverage accounts for 70% of the score and cosine similarity between binary TF-IDF vectors (unigrams and bigrams) accounts for 30%. Binary term counts reduce the influence of repeated keywords. The browser uses the reference skill dictionary, English stop words, Unicode normalization, boundary-aware aliases and common negation rules. Preferred skills are reported separately. If no required skills are recognized, the score uses text similarity alone and the UI explains the fallback.

For two documents, the smoothed inverse document frequency is 1 for shared terms and `log(3/2) + 1` for terms unique to either document. The TypeScript engine computes the same cosine similarity from the shared and unique binary term weights.

| Score | Category |
|---|---|
| 85–100 | Strong Match |
| 70–84 | Good Match |
| 50–69 | Partial Match |
| 0–49 | Low Match |

The score estimates resume-to-job compatibility. It does not represent an employer ATS score or hiring probability.

## Synthetic scoring parity

The original six job-family cases and nine additional edge cases are exported from the Python implementation and compared with complete TypeScript analysis results. The six cases have identical browser and Python coverage and scores:

| Job family | Coverage | Python score | Browser score | Missing |
|---|---:|---:|---:|---|
| Data Scientist | 75% | 61 | 61 | Machine learning |
| AI Engineer | 75% | 57 | 57 | TensorFlow |
| Data Engineer | 100% | 82 | 82 | None |
| Software Engineer | 75% | 60 | 60 | Java |
| Data Analyst | 100% | 76 | 76 | None |
| Business Intelligence Analyst | 67% | 54 | 54 | SQL |

These synthetic tests check implementation consistency and do not establish real-world hiring accuracy. JavaScript and Python differ in some Unicode case folding and document extraction order, which can change scores for unusual multilingual or complex-layout documents.

## Testing

```powershell
cd frontend
npm run lint
npm test
npm run build
npx playwright install chromium
$env:PASSTDAS_PRODUCTION_TEST = "1"
npm run e2e
Remove-Item Env:PASSTDAS_PRODUCTION_TEST
```

The production browser tests serve `/passt-das/`, use synthetic PDF and DOCX resumes, check scores, suggestions and report downloads, and reject unexpected network requests. They also check mobile layout, malformed and scanned PDFs, and browser console errors. Set `PASSTDAS_CAPTURE_SCREENSHOTS=1` to refresh the documentation screenshots.

For reference-backend tests and updating the parity data, run from the repository root with Python 3.12:

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r backend/requirements.txt
python -m pytest -q
python -m backend.tests.export_browser_reference
```

Rerun the frontend tests after regenerating the reference data.

## GitHub Pages deployment

1. In the [repository Pages settings](https://github.com/arjunselvakumar93/passt-das/settings/pages), select **GitHub Actions** as the publishing source. The repository must be eligible for Pages (public repositories support the free plan).
2. Review and approve pull request #1, then merge into `main`.
3. The [deployment workflow](.github/workflows/deploy-pages.yml) runs on pushes to `main`. It installs dependencies, checks lint and unit tests, type-checks and builds, uploads `frontend/dist`, and deploys through the official GitHub Pages actions. A manual run on `main` is also available.
4. Open the production URL after deployment succeeds. Test the synthetic PDF and DOCX, check the matched skills, download the PDF report, and verify mobile layout and network requests.

Repository: [arjunselvakumar93/passt-das](https://github.com/arjunselvakumar93/passt-das).

## Privacy and limitations

Resume files and job descriptions remain in browser memory during analysis. They are never uploaded, saved in browser storage, or sent to external APIs. Downloaded reports are saved only when requested. The website host receives ordinary static asset requests. There is no analytics integration, account, database or external AI service.

Files must be PDF or DOCX and at most 5 MB. Password-protected and scanned PDFs require an unlocked, text-selectable version. PDF parsing accepts up to 100 pages and DOCX expansion is capped at 30 MB. Resume text is limited to 200,000 characters and job descriptions to 50,000. Complex PDF reading order, DOCX layouts, unusual encodings and PDF standard fonts can affect extraction or report rendering. The skill dictionary has limited nontechnical and multilingual coverage. Required/preferred headings and negation handling are heuristic. Review every suggestion and add only genuine qualifications.

## Roadmap

- Expand domain and multilingual skill dictionaries.
- Improve section detection and experience-level matching.
- Support optional local OCR and more document layouts.
- Evaluate scoring against a larger independently annotated dataset.

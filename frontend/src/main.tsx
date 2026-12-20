import React, { useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Clipboard,
  Download,
  FileText,
  Github,
  LockKeyhole,
  RotateCcw,
  UploadCloud,
  X,
} from "lucide-react";
import { fileError, words } from "./validation";
import "./style.css";

type Result = {
  score: number;
  category: string;
  coverage: number | null;
  similarity: number;
  matched: string[];
  missing: string[];
  preferred_matched: string[];
  preferred_missing: string[];
  matched_keywords: string[];
  missing_keywords: string[];
  evidence: { text: string; skills: string[] }[];
  suggestions: string[];
  weights: { required: number; similarity: number };
};
function Tags({
  title,
  items,
  missing = false,
}: {
  title: string;
  items: string[];
  missing?: boolean;
}) {
  return (
    <section className="tag-section">
      <h3>
        {title} <span>{items.length}</span>
      </h3>
      <div className="tags">
        {items.length ? (
          items.map((item) => (
            <span className={missing ? "tag amber" : "tag"} key={item}>
              {missing ? <span>·</span> : <Check size={13} />} {item}
            </span>
          ))
        ) : (
          <p className="muted">None identified</p>
        )}
      </div>
    </section>
  );
}
async function request(path: string, body: BodyInit, headers?: HeadersInit) {
  const base = (import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");
  let response: Response;
  try {
    response = await fetch(base + "/" + path, {
      method: "POST",
      body,
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(120_000),
    });
  } catch {
    throw new Error(
      "The analysis service is unavailable or still starting. Please try again in a minute.",
    );
  }
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(
      typeof error.detail === "string"
        ? error.detail
        : "Unable to complete the request. Please try again.",
    );
  }
  return response;
}
function App() {
  const [file, setFile] = useState<File | null>(null),
    [job, setJob] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [result, setResult] = useState<Result | null>(null),
    [drag, setDrag] = useState(false),
    [copied, setCopied] = useState(false),
    [reporting, setReporting] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  function choose(candidate?: File) {
    if (!candidate) return;
    const issue = fileError(candidate);
    setError(issue);
    if (!issue) {
      setFile(candidate);
      setResult(null);
    }
  }
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!file || words(job) < 10) {
      setError("Upload a resume and enter at least 10 words.");
      return;
    }
    setBusy(true);
    setError("");
    setResult(null);
    const data = new FormData();
    data.append("resume", file);
    data.append("job", job);
    try {
      const response = await request("analyze", data);
      setResult(await response.json());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Analysis failed.");
    } finally {
      setBusy(false);
    }
  }
  async function download() {
    if (!result) return;
    setReporting(true);
    setError("");
    try {
      const response = await request("report", JSON.stringify(result), {
        "Content-Type": "application/json",
      });
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = "passt-das-report.pdf";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Report failed.");
    } finally {
      setReporting(false);
    }
  }
  async function copy() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.suggestions.join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError(
        "Could not access the clipboard. Select the suggestions to copy them.",
      );
    }
  }
  function reset() {
    setFile(null);
    setJob("");
    setError("");
    setResult(null);
    if (input.current) input.current.value = "";
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  return (
    <>
      <header>
        <nav>
          <a className="brand" href="./">
            <span className="brand-icon">
              <Check size={23} strokeWidth={3} />
            </span>
            PasstDas<span className="brand-question">?</span>
          </a>
          <a
            className="nav-link"
            href="https://github.com/arjunselvakumar93/passt-das"
          >
            GitHub <ArrowUpRight size={15} />
          </a>
        </nav>
      </header>
      <main>
        <section className="hero">
          <span className="eyebrow">
            <span className="status-dot" /> RESUME COMPATIBILITY
          </span>
          <h1>
            Does your resume
            <br />
            fit the <em>job?</em>
          </h1>
          <p>
            Understand how your resume aligns with a job description.
            <br className="desktop" /> Get a transparent match score and
            practical ways to improve.
          </p>
        </section>
        <form onSubmit={submit} className="workspace">
          <div className="workspace-heading">
            <h2>Check your match</h2>
            <span>Two simple steps</span>
          </div>
          <div className="columns">
            <section className="field">
              <label htmlFor="resume">
                <span className="step">01</span> Your resume
              </label>
              <p>Upload the resume you plan to submit.</p>
              <input
                ref={input}
                id="resume"
                type="file"
                accept=".pdf,.docx"
                className="sr-only"
                onChange={(e) => {
                  choose(e.target.files?.[0]);
                  e.target.value = "";
                }}
                disabled={busy}
              />
              <div
                className={"drop " + (drag ? "drag" : "")}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDrag(true);
                }}
                onDragLeave={() => setDrag(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDrag(false);
                  if (!busy) choose(e.dataTransfer.files[0]);
                }}
              >
                {file ? (
                  <>
                    <FileText size={32} />
                    <strong className="filename">{file.name}</strong>
                    <small>{(file.size / 1024).toFixed(1)} KB</small>
                    <div className="file-actions">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => input.current?.click()}
                      >
                        Replace
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setFile(null);
                          setResult(null);
                        }}
                      >
                        <X size={15} /> Remove
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <span className="upload-icon">
                      <UploadCloud size={26} />
                    </span>
                    <strong>Drag and drop your resume</strong>
                    <small>PDF or DOCX · Up to 5 MB</small>
                    <button
                      type="button"
                      className="outline"
                      disabled={busy}
                      onClick={() => input.current?.click()}
                    >
                      Browse files
                    </button>
                  </>
                )}
              </div>
            </section>
            <section className="field">
              <label htmlFor="job">
                <span className="step">02</span> Job description
              </label>
              <p>Paste the full description for the role.</p>
              <textarea
                id="job"
                value={job}
                disabled={busy}
                maxLength={50000}
                onChange={(e) => {
                  setJob(e.target.value);
                  setResult(null);
                }}
                placeholder="Paste the responsibilities, requirements and preferred qualifications here…"
              />
              <div className="word-count">{words(job)} words</div>
            </section>
          </div>
          <div className="form-bottom">
            <span className="privacy">
              <LockKeyhole size={15} /> Your files are processed privately.
            </span>
            <button className="primary" disabled={busy} type="submit">
              {busy ? "Analyzing…" : "Analyze match"} <ArrowRight size={18} />
            </button>
          </div>
        </form>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {result && (
          <div className="results" aria-live="polite">
            <div className="workspace-heading">
              <h2>Your match analysis</h2>
              <button className="text-button" onClick={reset}>
                <RotateCcw size={16} /> Start over
              </button>
            </div>
            <div className="summary">
              <div
                className="ring"
                style={{
                  background:
                    "conic-gradient(#249779 " + result.score + "%, #e5ebe5 0)",
                }}
              >
                <div>
                  <strong>{result.score}</strong>
                  <small>out of 100</small>
                </div>
              </div>
              <div className="summary-copy">
                <span className="eyebrow">
                  <CheckCircle2 size={16} /> {result.category}
                </span>
                <h2>Resume compatibility</h2>
                <p>
                  Estimated compatibility, not an official employer ATS score or
                  hiring probability.
                </p>
                <div className="breakdown">
                  <span>
                    Required skills{" "}
                    <b>
                      {result.coverage === null ? "N/A" : result.coverage + "%"}
                    </b>
                  </span>
                  <span>
                    Text similarity <b>{result.similarity}%</b>
                  </span>
                </div>
                <small>
                  {result.coverage === null
                    ? "Score uses text similarity because no required skills were recognized."
                    : "Weighted score: " +
                      result.weights.required * 100 +
                      "% required skills, " +
                      result.weights.similarity * 100 +
                      "% text similarity."}
                </small>
              </div>
            </div>
            <div className="results-grid">
              <Tags title="Matched required skills" items={result.matched} />
              <Tags
                title="Missing or unverified skills"
                items={result.missing}
                missing
              />
              <Tags
                title="Matched preferred skills"
                items={result.preferred_matched}
              />
              <Tags
                title="Unverified preferred skills"
                items={result.preferred_missing}
                missing
              />
              <Tags title="Matched keywords" items={result.matched_keywords} />
              <Tags
                title="Missing keywords"
                items={result.missing_keywords}
                missing
              />
            </div>
            <section className="evidence">
              <h3>Relevant resume evidence</h3>
              {result.evidence.length ? (
                result.evidence.map((item, i) => (
                  <blockquote key={i}>
                    {item.text}
                    <small>{item.skills.join(" · ")}</small>
                  </blockquote>
                ))
              ) : (
                <p className="muted">No matching skill evidence identified.</p>
              )}
            </section>
            <section className="evidence">
              <div className="workspace-heading">
                <h3>Improvement suggestions</h3>
                <button className="text-button" onClick={copy}>
                  <Clipboard size={16} />
                  {copied ? "Copied!" : "Copy"}
                </button>
              </div>
              <ul>
                {result.suggestions.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </section>
            <button className="primary" disabled={reporting} onClick={download}>
              <Download size={18} />
              {reporting ? "Preparing…" : "Download PDF report"}
            </button>
          </div>
        )}
        <section className="benefits">
          <div>
            <CheckCircle2 size={21} />
            <span>
              <b>Explainable scoring</b>
              <small>See exactly what contributes to your match.</small>
            </span>
          </div>
          <div>
            <LockKeyhole size={21} />
            <span>
              <b>Privacy first</b>
              <small>No accounts or permanent resume storage.</small>
            </span>
          </div>
          <div>
            <FileText size={21} />
            <span>
              <b>Actionable insights</b>
              <small>Focus on the skills and evidence that matter.</small>
            </span>
          </div>
        </section>
      </main>
      <footer>
        <span>PasstDas? · Built for job seekers.</span>
        <a href="https://github.com/arjunselvakumar93/passt-das">
          <Github size={16} /> Open source
        </a>
        <span>Documents are processed for analysis only.</span>
      </footer>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);

import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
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
import { extractText } from "./documents";
import { analyze, type Result } from "./scoring";
import { generateReport } from "./report";
import "./style.css";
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
  const resultHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (result) resultHeading.current?.focus();
  }, [result]);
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
    try {
      const text = await extractText(file);
      setResult(analyze(text, job));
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
      const url = URL.createObjectURL(await generateReport(result));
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
    window.scrollTo({ top: 0, behavior: "auto" });
  }
  return (
    <>
      <header>
        <nav>
          <a className="brand" href="./" aria-label="PasstDas home">
            passtdas<span>.</span>
          </a>
          <div className="nav-links">
            <a className="nav-link" href="#how-it-works">
              How it works
            </a>
            <a
              className="nav-link"
              href="https://github.com/arjunselvakumar93/passt-das"
            >
              GitHub <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          </div>
        </nav>
      </header>
      <main>
        <section className="hero">
          <h1>Does your resume fit the job?</h1>
          <p>
            Compare your resume with a job description. Understand what matches,
            what's missing and what you can improve.
          </p>
        </section>
        <form onSubmit={submit} className="workspace">
          <div className="columns">
            <section className="field">
              <label htmlFor="resume">Your resume</label>
              <p>Upload the resume you plan to submit.</p>
              <input
                ref={input}
                id="resume"
                type="file"
                accept=".pdf,.docx"
                className="sr-only"
                tabIndex={-1}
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
                    <FileText size={28} aria-hidden="true" />
                    <strong className="filename">{file.name}</strong>
                    <small className="file-size">{(file.size / 1024).toFixed(1)} KB</small>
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
                          setError("");
                        }}
                      >
                        <X size={15} /> Remove
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <span className="upload-icon">
                      <UploadCloud
                        size={29}
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                    </span>
                    <strong>Drag and drop your resume</strong>
                    <small>PDF or DOCX · Up to 5 MB</small>
                    <button
                      type="button"
                      className="secondary-button"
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
              <label htmlFor="job">Job description</label>
              <p>Paste the full description for the role.</p>
              <textarea
                id="job"
                value={job}
                disabled={busy}
                maxLength={50000}
                onChange={(e) => {
                  setJob(e.target.value);
                  setResult(null);
                  setError("");
                }}
                placeholder="Paste the responsibilities, requirements and preferred qualifications here…"
              />
              <div className="word-count">{words(job)} words</div>
            </section>
          </div>
          {error && !result && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <div className="form-bottom">
            <button
              className="primary"
              disabled={busy}
              type="submit"
              aria-busy={busy}
            >
              {busy ? "Analyzing…" : "Check compatibility"}{" "}
              <ArrowRight size={17} aria-hidden="true" />
            </button>
            <span className="privacy">
              <LockKeyhole size={13} aria-hidden="true" /> Your resume never
              leaves your browser.
            </span>
          </div>
        </form>
        {result && (
          <div className="results" aria-live="polite">
            <div className="workspace-heading">
              <h2 ref={resultHeading} tabIndex={-1}>
                Your match analysis
              </h2>
              <button className="text-button" onClick={reset}>
                <RotateCcw size={15} aria-hidden="true" /> Analyze another
                resume
              </button>
            </div>
            <div className="summary">
              <div className="score-visual">
                <span className="score-label">Compatibility score</span>
                <div className="score-number">
                  <strong>{result.score}</strong>
                  <small>/ 100</small>
                </div>
                <progress
                  className={result.score < 50 ? "warning-progress" : undefined}
                  value={result.score}
                  max={100}
                  aria-label="Compatibility score"
                />
              </div>
              <div className="summary-copy">
                <h3
                  className={
                    result.score >= 70
                      ? "positive"
                      : result.score < 50
                        ? "warning"
                        : ""
                  }
                >
                  {result.category}
                </h3>
                <p>
                  {result.score >= 85
                    ? "Your resume closely aligns with the job description."
                    : result.score >= 70
                      ? "Your resume aligns well with much of the job description."
                      : result.score >= 50
                        ? "Your resume aligns with some of the role's requirements."
                        : "Your resume has limited overlap with the job description."}
                </p>
                <p>
                  Estimated compatibility, not an official employer ATS score or
                  hiring probability.
                </p>
              </div>
            </div>
            <section className="score-breakdown">
              <h3>Score breakdown</h3>
              <dl className="breakdown">
                <div>
                  <dt>
                    Required skills{" "}
                    <small>{result.weights.required * 100}% weight</small>
                  </dt>
                  <dd>
                    {result.coverage === null ? "N/A" : result.coverage + "%"}
                  </dd>
                </div>
                <div>
                  <dt>
                    Text similarity{" "}
                    <small>{result.weights.similarity * 100}% weight</small>
                  </dt>
                  <dd>{result.similarity}%</dd>
                </div>
              </dl>
              {result.coverage === null && (
                <p className="muted">
                  Score uses text similarity because no required skills were
                  recognized.
                </p>
              )}
            </section>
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
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
            <button className="primary" disabled={reporting} onClick={download}>
              <Download size={18} />
              {reporting ? "Preparing…" : "Download PDF report"}
            </button>
          </div>
        )}
        <section className="how-it-works" id="how-it-works">
          <h2>How it works</h2>
          <div className="method">
            <div>
              <h3>
                Required skills <span>70%</span>
              </h3>
              <p>
                We check the skills listed in the job description against your
                resume, including common aliases.
              </p>
            </div>
            <div>
              <h3>
                Text similarity <span>30%</span>
              </h3>
              <p>
                We compare relevant terms in both documents. If no required
                skills are recognized, text similarity determines the score.
              </p>
            </div>
          </div>
          <p className="muted" id="privacy">
            Analysis takes place on your device. Files and job descriptions are
            kept in browser memory during analysis.
          </p>
        </section>
      </main>
      <footer>
        <div>
          <span className="footer-brand">passtdas.</span>
          <span>Built by Arjun Selvakumar</span>
        </div>
        <div>
          <a href="https://github.com/arjunselvakumar93/passt-das">
            <Github size={15} aria-hidden="true" /> GitHub
          </a>
          <a href="#privacy">Privacy</a>
          <span className="version">v1.1.1</span>
        </div>
      </footer>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);

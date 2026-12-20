import data from "./skill-data.json";
import { words } from "./validation";

export type Result = {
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

const stopWords = new Set(data.stopWords);
const skillPatterns = Object.entries(data.skills).map(([skill, aliases]) => ({
  skill,
  patterns: aliases.map(
    (alias) =>
      new RegExp(
        "(?<![\\p{L}\\p{N}_+#])" +
          alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") +
          "(?![\\p{L}\\p{N}_+#])",
        "u",
      ),
  ),
}));

function normalize(text: string) {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/ß/g, "ss")
    .replace(/ς/g, "σ");
}

export function extractSkills(text: string): Set<string> {
  const normalized = normalize(text);
  return new Set(
    skillPatterns
      .filter(({ patterns }) =>
        patterns.some((pattern) => pattern.test(normalized)),
      )
      .map(({ skill }) => skill),
  );
}

function positiveResumeText(text: string) {
  const negative =
    /\b(?:no|lack(?:s|ing)?|without|never|not familiar|not experienced|not proficient|not skilled|not used|haven't used|have not used|want to learn|planning to learn|interested in learning)\b/i;
  return text
    .split(/\n|;|(?<=[.!?])\s+|\bbut\b/i)
    .filter((clause) => !negative.test(clause))
    .join("\n");
}

function jobSkills(text: string) {
  const required = new Set<string>();
  const preferred = new Set<string>();
  let optional = false;
  for (const line of text.split(/\r?\n/)) {
    if (/\b(preferred|nice.to.have|bonus|desirable|optional)\b/i.test(line))
      optional = true;
    else if (
      /\b(required|requirements|must.have|essential|mandatory)\b/i.test(line)
    )
      optional = false;
    const target = optional ? preferred : required;
    for (const skill of extractSkills(line)) target.add(skill);
  }
  for (const skill of required) preferred.delete(skill);
  return { required, preferred };
}

function terms(text: string) {
  const tokens = (normalize(text).match(/[\p{L}\p{N}_]{2,}/gu) ?? []).filter(
    (token) => !stopWords.has(token),
  );
  const result = new Set(tokens);
  for (let i = 1; i < tokens.length; i++)
    result.add(tokens[i - 1] + " " + tokens[i]);
  return result;
}

export function textSimilarity(resume: string, job: string) {
  const left = terms(resume);
  const right = terms(job);
  if (!left.size || !right.size) return 0;
  let overlap = 0;
  for (const term of left) if (right.has(term)) overlap++;
  // With two documents, smoothed IDF is 1 for shared terms and
  // log(3/2) + 1 for terms found in just one document.
  const uniqueWeight = (Math.log(3 / 2) + 1) ** 2;
  const leftNorm = overlap + (left.size - overlap) * uniqueWeight;
  const rightNorm = overlap + (right.size - overlap) * uniqueWeight;
  return overlap / Math.sqrt(leftNorm * rightNorm);
}

function keywords(text: string) {
  const tokens =
    normalize(text).match(
      /(?<![\p{L}\p{N}_])[\p{L}\p{N}_][\p{L}\p{N}_-]+[\p{L}\p{N}_](?![\p{L}\p{N}_])/gu,
    ) ?? [];
  return new Set(
    tokens.filter((word) => !stopWords.has(word) && !/^\p{N}+$/u.test(word)),
  );
}

const intersection = (a: Set<string>, b: Set<string>) =>
  [...a].filter((item) => b.has(item)).sort();
const difference = (a: Set<string>, b: Set<string>) =>
  [...a].filter((item) => !b.has(item)).sort();

function rounded(value: number) {
  const floor = Math.floor(value);
  return value - floor === 0.5 ? floor + (floor % 2) : Math.round(value);
}

export function category(score: number) {
  if (score >= 85) return "Strong Match";
  if (score >= 70) return "Good Match";
  if (score >= 50) return "Partial Match";
  return "Low Match";
}

export function analyze(
  resume: string,
  job: string,
  weights = { required: 0.7, similarity: 0.3 },
): Result {
  if (words(job) < 10)
    throw new Error("Paste a job description with at least 10 words.");
  const { required, preferred } = jobSkills(job);
  const positive = positiveResumeText(resume);
  const found = extractSkills(positive);
  const matched = intersection(required, found);
  const missing = difference(required, found);
  const preferredMissing = difference(preferred, found);
  const coverage = required.size ? matched.length / required.size : null;
  const similarity = textSimilarity(positive, job);
  const score = rounded(
    100 *
      (coverage === null
        ? similarity
        : (weights.required * coverage + weights.similarity * similarity) /
          (weights.required + weights.similarity)),
  );
  const jobWords = keywords(job);
  const resumeWords = keywords(positive);
  const wanted = new Set([...required, ...preferred]);
  const evidence: Result["evidence"] = [];
  for (const line of positive.split(/\r?\n/)) {
    const skills = intersection(extractSkills(line), wanted);
    if (skills.length)
      evidence.push({ text: line.trim().slice(0, 400), skills });
    if (evidence.length === 12) break;
  }
  const suggestions = [...new Set([...missing, ...preferredMissing])]
    .sort()
    .map(
      (skill) =>
        `If you have experience with ${skill}, add a specific example showing how you used it.`,
    );
  if (!required.size)
    suggestions.push(
      "Review the job requirements manually. No required skills were recognized by the skill dictionary.",
    );
  suggestions.push(
    "Use accurate job-relevant terminology and quantify outcomes where you can substantiate them.",
  );
  return {
    score,
    category: category(score),
    coverage: coverage === null ? null : rounded(coverage * 100),
    similarity: rounded(similarity * 100),
    matched,
    missing,
    preferred_matched: intersection(preferred, found),
    preferred_missing: preferredMissing,
    matched_keywords: intersection(jobWords, resumeWords).slice(0, 60),
    missing_keywords: difference(jobWords, resumeWords).slice(0, 60),
    evidence,
    suggestions,
    weights,
  };
}

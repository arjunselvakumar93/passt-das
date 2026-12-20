import re
from sklearn.feature_extraction.text import TfidfVectorizer, ENGLISH_STOP_WORDS
from sklearn.metrics.pairwise import cosine_similarity
from .skills import extract_skills, job_skills, normalize, positive_resume_text

REQUIRED_WEIGHT = 0.7
SIMILARITY_WEIGHT = 0.3


def category(score):
    return "Strong Match" if score >= 85 else "Good Match" if score >= 70 else "Partial Match" if score >= 50 else "Low Match"


def analyze(resume, job, required_weight=REQUIRED_WEIGHT, similarity_weight=SIMILARITY_WEIGHT):
    if len(job.split()) < 10:
        raise ValueError("Paste a job description with at least 10 words.")
    required, preferred = job_skills(job)
    resume = positive_resume_text(resume)
    found = extract_skills(resume)
    matched, missing = required & found, required - found
    vectorizer = TfidfVectorizer(ngram_range=(1, 2), stop_words="english", binary=True)
    try:
        vectors = vectorizer.fit_transform([normalize(resume), normalize(job)])
        similarity = float(cosine_similarity(vectors[0], vectors[1])[0, 0])
    except ValueError:
        similarity = 0.0
    coverage = len(matched) / len(required) if required else None
    score = round(100 * (similarity if coverage is None else
                        (required_weight * coverage + similarity_weight * similarity) / (required_weight + similarity_weight)))
    def keywords(text):
        return {word for word in re.findall(r"\b[\w-]{3,}\b", normalize(text))
                if word not in ENGLISH_STOP_WORDS and not word.isnumeric()}
    job_words, resume_words = keywords(job), keywords(resume)
    evidence = []
    for line in resume.splitlines():
        hits = sorted(extract_skills(line) & (required | preferred))
        if hits:
            evidence.append({"text": line.strip()[:400], "skills": hits})
    suggestions = [f"If you have experience with {skill}, add a specific example showing how you used it."
                   for skill in sorted(missing | (preferred - found))]
    if not required:
        suggestions.append("Review the job requirements manually. No required skills were recognized by the skill dictionary.")
    suggestions.append("Use accurate job-relevant terminology and quantify outcomes where you can substantiate them.")
    return {"score": score, "category": category(score), "coverage": None if coverage is None else round(coverage * 100),
            "similarity": round(similarity * 100), "matched": sorted(matched), "missing": sorted(missing),
            "preferred_matched": sorted(preferred & found), "preferred_missing": sorted(preferred - found),
            "matched_keywords": sorted(job_words & resume_words)[:60], "missing_keywords": sorted(job_words - resume_words)[:60],
            "evidence": evidence[:12], "suggestions": suggestions, "weights": {"required": required_weight, "similarity": similarity_weight}}

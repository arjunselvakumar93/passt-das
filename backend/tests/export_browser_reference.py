"""Export the browser's skill data and deterministic Python parity fixtures."""
import json
from pathlib import Path

from sklearn.feature_extraction.text import ENGLISH_STOP_WORDS

from backend.scoring import analyze
from backend.skills import SKILLS
from backend.tests.evaluation import PAIRS

ROOT = Path(__file__).resolve().parents[2] / "frontend"
JOB = "Required: Python and SQL to build reliable data pipelines and reports."
CASES = [(role, resume, job) for role, resume, job, _, _ in PAIRS] + [
    ("Exact match", JOB, JOB),
    ("Unrelated", "Gardener planting flowers and pruning fruit trees.", JOB),
    ("Partial", "Python developer building reliable data pipelines.", JOB),
    ("Repeated and case-insensitive", "PYTHON python Python SQL", JOB),
    ("Negation", "Python developer. No experience with SQL.", JOB),
    ("Preferred skills", "Python developer creating data reports", JOB + "\nPreferred: Docker"),
    ("No recognized skills", "Gardener planting flowers",
     "Gardener needed planting flowers in parks and maintaining public gardens."),
    ("Boundaries and aliases", "JS, K8s, Amazon Web Services, C++ and NoSQL",
     "Required: Java, JavaScript, Kubernetes, AWS, C++, SQL and C programming experience."),
    ("Empty vocabulary", "a a a a a", "a a a a a a a a a a"),
]


def write_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    write_json(ROOT / "src" / "skill-data.json", {
        "skills": SKILLS, "stopWords": sorted(ENGLISH_STOP_WORDS)
    })
    write_json(ROOT / "tests" / "python-reference.json", [
        {"name": name, "resume": resume, "job": job, "expected": analyze(resume, job)}
        for name, resume, job in CASES
    ])

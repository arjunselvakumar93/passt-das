import re
import unicodedata

SKILLS = {
    "Python": ["python"], "JavaScript": ["javascript", "js"], "TypeScript": ["typescript", "ts"],
    "React": ["react", "react.js", "reactjs"], "Node.js": ["node.js", "nodejs", "node js"],
    "SQL": ["sql", "structured query language"], "PostgreSQL": ["postgresql", "postgres"],
    "AWS": ["aws", "amazon web services"], "Azure": ["azure"], "Google Cloud": ["gcp", "google cloud"],
    "Docker": ["docker"], "Kubernetes": ["kubernetes", "k8s"], "Git": ["git"],
    "CI/CD": ["ci/cd", "continuous integration", "continuous delivery"],
    "Java": ["java"], "C": ["c programming", "c language"], "C++": ["c++"], "C#": ["c#"], ".NET": [".net", "dotnet"],
    "HTML": ["html", "html5"], "CSS": ["css", "css3"], "FastAPI": ["fastapi"],
    "Django": ["django"], "Flask": ["flask"], "REST APIs": ["rest api", "restful", "rest apis"],
    "Machine learning": ["machine learning", "ml"], "Deep learning": ["deep learning"],
    "Natural language processing": ["natural language processing", "nlp"],
    "Pandas": ["pandas"], "NumPy": ["numpy"], "Scikit-learn": ["scikit-learn", "sklearn"],
    "TensorFlow": ["tensorflow"], "PyTorch": ["pytorch"], "Excel": ["excel"],
    "Tableau": ["tableau"], "Power BI": ["power bi", "powerbi"], "SAP": ["sap"],
    "Linux": ["linux"], "Terraform": ["terraform"], "Jenkins": ["jenkins"],
    "Agile": ["agile"], "Scrum": ["scrum"], "Figma": ["figma"], "AutoCAD": ["autocad"],
    "MATLAB": ["matlab"], "SolidWorks": ["solidworks"], "Selenium": ["selenium"],
    "Playwright": ["playwright"], "Pytest": ["pytest"], "Go": ["golang"], "Rust": ["rust"],
    "MongoDB": ["mongodb"], "Redis": ["redis"], "Kafka": ["kafka"], "Spark": ["apache spark", "pyspark"],
}


def normalize(text):
    return unicodedata.normalize("NFKC", text).casefold()


def contains(text, alias):
    return bool(re.search(r"(?<![\w+#])" + re.escape(alias) + r"(?![\w+#])", normalize(text)))


def extract_skills(text):
    return {skill for skill, aliases in SKILLS.items() if any(contains(text, alias) for alias in aliases)}


def positive_resume_text(text):
    """Exclude common explicit negative or aspirational skill statements."""
    clauses = re.split(r"\n|;|(?<=[.!?])\s+|\bbut\b", text, flags=re.I)
    negative = re.compile(
        r"\b(?:no|lack(?:s|ing)?|without|never|not familiar|not experienced|"
        r"not proficient|not skilled|not used|haven't used|have not used|"
        r"want to learn|planning to learn|interested in learning)\b", re.I
    )
    return "\n".join(clause for clause in clauses if not negative.search(clause))


def job_skills(text):
    required, preferred = set(), set()
    optional = False
    for line in text.splitlines():
        if re.search(r"\b(preferred|nice.to.have|bonus|desirable|optional)\b", line, re.I):
            optional = True
        elif re.search(r"\b(required|requirements|must.have|essential|mandatory)\b", line, re.I):
            optional = False
        (preferred if optional else required).update(extract_skills(line))
    return required, preferred - required

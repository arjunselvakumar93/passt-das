"""Synthetic, manually specified skill expectations for six job families."""
from backend.scoring import analyze

PAIRS = [
    ("Data Scientist", "Python, SQL and sklearn for predictive modeling and experiments.",
     "Required: Python, SQL, machine learning and scikit-learn for predictive modeling.", 3, 4),
    ("AI Engineer", "Built NLP models with PyTorch and Python. No experience with TensorFlow.",
     "Required: Python, PyTorch, TensorFlow and natural language processing for production models.", 3, 4),
    ("Data Engineer", "Delivered Python and SQL pipelines using Apache Spark and Docker.",
     "Required: Python, SQL, Apache Spark and Docker for reliable data pipelines.", 4, 4),
    ("Software Engineer", "Built JavaScript interfaces with React, Git and CSS.",
     "Required: Java, React, Git and CSS for building and maintaining applications.", 3, 4),
    ("Data Analyst", "Prepared Excel reports, SQL queries and Tableau dashboards for stakeholders.",
     "Required: Excel, SQL and Tableau to deliver reports and stakeholder dashboards.", 3, 3),
    ("Business Intelligence Analyst", "Created Power BI reports and Excel dashboards. No experience with SQL.",
     "Required: Power BI, Excel and SQL for business reporting and dashboards.", 2, 3),
]


def evaluate():
    for role, resume, job, matched, total in PAIRS:
        result = analyze(resume, job)
        expected = round(100 * matched / total)
        assert result["coverage"] == expected, (role, result)
        print(f"{role} | {expected}% | {result['coverage']}% | {result['score']} | {', '.join(result['missing']) or 'none'}")


if __name__ == "__main__":
    evaluate()

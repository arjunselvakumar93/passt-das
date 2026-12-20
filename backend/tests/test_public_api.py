from fastapi.testclient import TestClient

from backend.documents import MAX_BYTES
from backend.main import app

client = TestClient(app)
ORIGIN = "http://localhost:5173"


def test_health_and_cors():
    response = client.get("/health", headers={"Origin": ORIGIN})
    assert response.json() == {"status": "ok"}
    assert response.headers["access-control-allow-origin"] == ORIGIN
    response = client.options("/report", headers={
        "Origin": ORIGIN,
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "content-type",
    })
    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == ORIGIN
    denied = client.get("/health", headers={"Origin": "https://unrelated.example"})
    assert "access-control-allow-origin" not in denied.headers


def test_oversized_stream_has_cors_and_no_store():
    def chunks():
        for _ in range(7):
            yield b"x" * (MAX_BYTES // 5)

    response = client.post("/analyze", content=chunks(), headers={
        "Origin": ORIGIN, "Content-Type": "application/octet-stream",
    })
    assert response.status_code == 413
    assert response.headers["cache-control"] == "no-store"
    assert response.headers["access-control-allow-origin"] == ORIGIN


def test_validation_never_echoes_submitted_text():
    marker = "SYNTHETIC PRIVATE RESUME CONTENT"
    response = client.post("/report", json={"score": marker})
    assert response.status_code == 422
    assert marker not in response.text
    assert response.headers["cache-control"] == "no-store"

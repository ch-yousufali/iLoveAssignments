from fastapi.testclient import TestClient

from app.main import app


client = TestClient(app)


def test_health_check() -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_preview_endpoint_with_document_content() -> None:
    payload = {
        "content": "Question 1\n\nExplain the concept of mass and energy.\n\nUse a clear academic answer.",
        "paper_size": "A4",
        "font_family": "handwriting",
        "margins_mm": {"top": 20, "right": 20, "bottom": 20, "left": 25},
    }

    response = client.post("/api/preview", json=payload)
    assert response.status_code == 200
    body = response.json()
    assert body["paper_size"] == "A4"
    assert body["page_count"] >= 1
    assert len(body["pages"]) >= 1
    assert body["pages"][0]["blocks"][0]["type"] in {"heading", "paragraph"}

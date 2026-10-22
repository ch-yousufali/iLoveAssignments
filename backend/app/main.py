from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.schemas.document import DocumentRequest
from app.services.render_service import RenderService

app = FastAPI(title="Pagecraft API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health_check() -> dict[str, str]:
    return {"status": "ok", "service": "pagecraft-api"}


@app.get("/api/preview")
def preview_endpoint_get() -> dict[str, object]:
    return {
        "message": "Preview endpoint ready",
        "page_count": 1,
        "pages": [{"page_number": 1, "blocks": [{"type": "paragraph", "content": "Draft preview", "spacing_after": 6}]}],
        "paper_size": "A4",
        "status": "draft",
    }


@app.post("/api/preview")
def preview_endpoint(request: DocumentRequest) -> dict[str, object]:
    return RenderService.generate_preview(request)

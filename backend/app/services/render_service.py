from __future__ import annotations

import re

from app.schemas.document import DocumentBlock, DocumentPage, DocumentRequest


class RenderService:
    @staticmethod
    def generate_preview(request: DocumentRequest) -> dict[str, object]:
        content = (request.content or "").strip()
        if not content:
            content = "No content added yet. Start writing to generate your assignment preview."

        blocks = RenderService._split_into_blocks(content)
        pages = RenderService._paginate(blocks)

        return {
            "message": "Preview generated successfully",
            "paper_size": request.paper_size,
            "font_family": request.font_family,
            "margins_mm": request.margins_mm,
            "page_count": len(pages),
            "pages": [page.model_dump() for page in pages],
            "status": "ready",
            "content_length": len(content),
        }

    @staticmethod
    def _split_into_blocks(content: str) -> list[DocumentBlock]:
        raw_blocks = re.split(r"\n\s*\n+", content)
        blocks: list[DocumentBlock] = []

        for raw_block in raw_blocks:
            block_text = raw_block.strip()
            if not block_text:
                continue

            block_type = "heading" if RenderService._looks_like_heading(block_text) else "paragraph"
            spacing_after = 12 if block_type == "heading" else 6
            blocks.append(DocumentBlock(type=block_type, content=block_text, spacing_after=spacing_after))

        return blocks if blocks else [DocumentBlock(type="paragraph", content=content, spacing_after=6)]

    @staticmethod
    def _looks_like_heading(text: str) -> bool:
        first_words = text.split()[:4]
        head_words = [word.lower() for word in first_words]
        if any(word in {"question", "title", "chapter", "section"} for word in head_words):
            return True
        if text.endswith(":"):
            return True
        return len(text.split()) <= 8 and text.strip() and text[0].isupper()

    @staticmethod
    def _paginate(blocks: list[DocumentBlock]) -> list[DocumentPage]:
        pages: list[DocumentPage] = []
        current_page_blocks: list[DocumentBlock] = []
        max_blocks_per_page = 3

        for block in blocks:
            if len(current_page_blocks) >= max_blocks_per_page:
                pages.append(DocumentPage(page_number=len(pages) + 1, blocks=current_page_blocks))
                current_page_blocks = []
            current_page_blocks.append(block)

        if current_page_blocks:
            pages.append(DocumentPage(page_number=len(pages) + 1, blocks=current_page_blocks))

        return pages or [DocumentPage(page_number=1, blocks=[DocumentBlock(type="paragraph", content="Draft page", spacing_after=6)])]

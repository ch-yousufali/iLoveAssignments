from pydantic import BaseModel, Field


class DocumentBlock(BaseModel):
    type: str = Field(default="paragraph")
    content: str = Field(default="")
    spacing_after: int = Field(default=0)


class DocumentPage(BaseModel):
    page_number: int = Field(default=1)
    blocks: list[DocumentBlock] = Field(default_factory=list)


class DocumentRequest(BaseModel):
    content: str = Field(default="")
    paper_size: str = Field(default="A4")
    font_family: str = Field(default="handwriting")
    margins_mm: dict[str, int] = Field(default={"top": 20, "right": 20, "bottom": 20, "left": 25})

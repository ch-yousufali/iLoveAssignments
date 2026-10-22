# iLoveAssignments

A professional web app that converts typed or pasted text into realistic
handwritten A4/US Letter pages, ready to print or save as PDF.

Everything runs in the browser — no account, no uploads.

## Monorepo structure

- `frontend/` — Next.js app (App Router, TypeScript, Tailwind)
- `backend/` — FastAPI API service (minimal preview/health scaffolding)
- `ref/` — Product research and planning notes

## Getting started

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000`. The editor lives at `/editor`.

### Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

## Features

- Seventeen handwriting fonts (our own handwriting, print, casual, and cursive)
- Ruled, squared, dotted, and plain paper styles, plus a bordered notebook
- Ink colors and A4 / US Letter / A5 / Legal / Foolscap formats
- Line spacing, letter spacing, word spacing, and a blank header space
- Deterministic "natural variation" for a believable handwritten look
- Accurate line wrapping and pagination with aligned ruled lines
- Print / Save as PDF via the browser

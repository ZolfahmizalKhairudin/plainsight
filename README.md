# Plainsight

Plainsight is a web application for reviewing, drafting, and improving legal agreements. It helps readers understand contract wording and identify clauses worth a closer look before signing. It was built as a Computer Science final-year project at Universiti Teknologi MARA (UiTM).

[Open the live application](https://plainsight-e44x.vercel.app/)

## What you can do

| Feature | What it does |
| --- | --- |
| Agreement review | Upload a PDF, DOCX, or TXT file, or paste agreement text. Review flagged clauses, their explanations, and the corresponding source wording. |
| Document chat | Ask follow-up questions about a saved analysis without re-uploading the agreement. |
| Agreement drafting | Generate a draft from a brief, edit its sections, and compare saved versions. |
| Document editing | Import an existing document, review suggested edits, and export the revised text as DOCX or TXT. |
| History | Reopen saved analyses and drafts from your account. |

Scanned PDFs are supported through English and Malay OCR. Document uploads are limited to **10 MiB**, and extracted or pasted text is limited to **100,000 characters**.

## How it works

The React frontend sends requests to a FastAPI backend. The backend extracts text from uploaded documents, using Tesseract for scanned PDFs. Gemini assists with agreement review, drafting, and document chat. Brevo delivers account verification and password-reset emails.

Production uses two Vercel projects from the `4.1` branch. The Vite frontend lives in `frontend/`, and the FastAPI backend lives in `backend/`. The frontend forwards API requests to the backend. Open `/api/ready` on the frontend domain to check the app’s connection to the backend and database.

Supabase PostgreSQL stores accounts and saved work. The browser uploads documents to the private `plainsight-temporary-uploads` bucket for processing. The backend removes each temporary object after reading it, and a scheduled job clears abandoned uploads. The separate profile-image bucket stores avatars and cover photos. Relevant document text is sent to Gemini for AI features.

## Run locally

Use **Python 3.12** and **Node.js 22**. Open two terminals at the repository root. The local setup uses SQLite and local file storage.

### Start the backend

Create a virtual environment and generate a signing secret. These commands are for Windows PowerShell.

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -c "import secrets; print(secrets.token_urlsafe(48))"
```

On macOS or Linux, use `.venv/bin/python` in place of `.\.venv\Scripts\python.exe`.

Create `backend/.env` with your own values. Keep this file out of Git.

```dotenv
APP_ENV=development
DB_CONNECTION=sqlite
STORAGE_BACKEND=local
SECRET_KEY=replace-with-the-generated-secret
PUBLIC_APP_URL=http://127.0.0.1:5173
GEMINI_API_KEY=replace-with-your-gemini-api-key
GEMINI_MODEL=replace-with-a-model-available-to-your-key
BREVO_API_KEY=replace-with-your-brevo-api-key
EMAIL_FROM_ADDRESS=replace-with-your-verified-sender
```

Configure Gemini for AI features and Brevo for account email flows. To process scanned PDFs locally, install Tesseract with the English and Malay language data, or set `OCR_LANGUAGES` to match the installed languages.

From `backend/`, start FastAPI.

```powershell
.\.venv\Scripts\python.exe -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

### Start the frontend

In a second terminal at the repository root, run the following commands.

```sh
cd frontend
npm ci
npm run dev -- --host 127.0.0.1
```

Open [Plainsight locally](http://127.0.0.1:5173). The [FastAPI documentation](http://127.0.0.1:8000/docs) is available while the backend is running.

## Development checks

- **Frontend build.** Run `npm ci` and `npm run build` from `frontend/`.
- **Backend tests.** From `backend/`, run `.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt` and `.\.venv\Scripts\python.exe -m pytest`. The tests use a temporary SQLite database.

See [third-party credits and license notices](THIRD-PARTY-NOTICES.md).

## Using AI results

AI findings and generated wording can contain errors. Check important terms against the original agreement and consult a qualified legal professional when you need advice.

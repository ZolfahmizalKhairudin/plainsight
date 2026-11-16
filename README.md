# Plainsight

Plainsight is a web app for reviewing, drafting, and improving legal agreements. It is a Computer Science final-year project at UiTM, designed to help readers understand contract wording and identify terms worth a closer look before signing.

## Features

- **Analyse an agreement.** Upload a PDF, DOCX, or TXT file, or paste the text. The review flags clauses for closer reading, explains why they matter, and links findings to the extracted source wording.
- **Ask about a document.** Ask follow-up questions in a chat tied to a saved analysis.
- **Create and compare drafts.** Generate an agreement from a brief, edit its sections, and compare saved versions.
- **Improve an existing document.** Import text, review suggested edits, and export the result as DOCX or TXT.
- **Manage your work.** Reopen analyses and drafts from History. Account email flows support sign-up verification, password resets, and email changes.

AI findings and drafted wording can contain errors. Check important terms against the original agreement and seek legal advice when needed.

## Tech stack

| Area | Technology |
| --- | --- |
| Frontend | React, Vite, React Router |
| Backend | Python, FastAPI, SQLAlchemy |
| AI and extraction | Google Gemini, Tesseract OCR |
| Data and images | SQLite for the quick start, Supabase PostgreSQL and Storage for hosting |
| Email and deployment | Brevo, Docker, Render |

## Run locally

Use Python 3.12 and Node.js 22 to match the Docker build. Run the backend and frontend in separate terminals, starting from the repository root.

### 1. Set up the backend

```powershell
cd backend
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
.venv\Scripts\python.exe -c "import secrets; print(secrets.token_urlsafe(48))"
```

On macOS or Linux, use `.venv/bin/python` in place of `.venv\Scripts\python.exe`.

Create `backend/.env` and replace the placeholders with your own values.

```dotenv
APP_ENV=development
DB_CONNECTION=sqlite
STORAGE_BACKEND=local
SECRET_KEY=replace-with-the-generated-secret
GEMINI_API_KEY=replace-with-your-gemini-api-key
GEMINI_MODEL=replace-with-a-model-available-to-your-key
BREVO_API_KEY=replace-with-your-brevo-api-key
EMAIL_FROM_ADDRESS=replace-with-your-verified-sender
PUBLIC_APP_URL=http://127.0.0.1:5173
```

Gemini is required for new agreement analyses. Configure Brevo with a verified sender to register and use the account email flows. To read scanned PDFs locally, install Tesseract and the English and Malay language data, or set `OCR_LANGUAGES` to the language data you installed. Keep `.env` out of Git.

From `backend/`, start FastAPI:

```powershell
.venv\Scripts\python.exe -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

### 2. Start the frontend

In a second terminal at the repository root:

```sh
cd frontend
npm ci
npm run dev -- --host 127.0.0.1
```

Open [Plainsight locally](http://127.0.0.1:5173). Vite forwards API and upload requests to FastAPI. The [interactive API docs](http://127.0.0.1:8000/docs) are available on the backend port.

## Deploy on Render

The root `Dockerfile` builds React and runs FastAPI, so both are served from the same URL. Use the repository root as the Docker build context. The included `render.yaml` defines the Docker web service and uses `/api/ready` as its database readiness check.

Follow the [Render and Supabase hosting guide](README-HOSTING.md) for the database and image bucket. Set your production credentials in Render, including the Brevo key and verified sender for account email. If you use a custom domain, set `PUBLIC_APP_URL` to its HTTPS origin so verification links use the right address.

## Document handling

Uploads are limited to **10 MB**, and extracted or pasted text is limited to **100,000 characters**. Plainsight processes uploaded files and saves extracted text with the analysis for source viewing and chat. AI features send relevant text to Gemini. Access to saved document contents is tied to the owner’s account, and the profile image bucket is for avatars and cover photos.

## Development checks

- **Frontend build:** Run `npm ci` and `npm run build` from `frontend/`.
- **Backend tests:** From `backend/`, run `.venv\Scripts\python.exe -m pip install -r requirements-dev.txt` and `.venv\Scripts\python.exe -m pytest`. The suite uses a temporary SQLite database.

Third-party credits and license notices are listed in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

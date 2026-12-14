# Plainsight

Plainsight is a web application for reviewing, drafting, and improving legal agreements. It helps readers understand contract wording and identify clauses worth a closer look before signing. It was built as a Computer Science final-year project at Universiti Teknologi MARA (UiTM).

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

Production uses two Vercel projects built from the current version branch. The Vite frontend lives in `frontend/`, and the FastAPI backend lives in `backend/` and runs as a Vercel Python function. The frontend forwards `/api` requests to the backend. Open `/api/ready` on the frontend domain to check the app's connection to the backend and database.

Supabase PostgreSQL stores accounts and saved work, with row-level security switched on for every table, so Supabase's public data API cannot read them. The browser uploads documents to the private `plainsight-temporary-uploads` bucket for processing. The backend removes each temporary object after reading it, and a daily scheduled job clears abandoned uploads. The separate profile-image bucket stores avatars and cover photos. Relevant document text is sent to Gemini for AI features.

```
Browser ── React (Vite) ──/api──▶ FastAPI on Vercel ──▶ Supabase PostgreSQL
   │                                  │  │
   └── direct upload ──▶ Supabase Storage (temporary, private)
                                      │  └──▶ Gemini (review, drafting, chat)
                                      └─────▶ Brevo (email codes and links)
```

## Project structure

```
frontend/
  src/
    App.jsx            Routes, global style imports and lazy page loading
    routes/            Which page a URL loads first (preloaded during the session check)
    pages/             One file per page; larger pages have a folder of parts
    components/        Shared pieces: navbar, dialogs, toggles, press buttons
    services/          API client, dialogs queue, theme, agreement helpers
    styles/            Global stylesheets (see below)
  tests/               Front-end tests (Node's built-in test runner)
backend/
  main.py              App, routers and static file serving
  routers/             One module per API area (auth, analyses, agreements, admin…)
  services/            Document extraction, AI review, storage, email, sign-in limits
  tests/               Backend tests (pytest, temporary SQLite database)
.github/workflows/     Runs both test suites and a production build on every push and PR
```

### Styles

Global styles load in this order from `App.jsx`. Each file covers one topic:

| File | Covers |
| --- | --- |
| `tokens.css` | Colours, spacing, radii, shadows and type as CSS variables (light and dark) |
| `elements.css` | Page, text, links, headings, selection and scrollbars |
| `layout.css` | Main area, page containers and headers, grids, cards |
| `forms.css` | Labels, hints, sign-in cards, codes, password fields |
| `feedback.css` | Alerts, toasts, empty states, progress, recovery |
| `badges.css` | Risk and AI badges, score rings, change labels |
| `dialogs.css` | Site dialog, source viewer, reading settings |
| `base.css` | Shared rules whose position in the cascade matters |
| `finish.css` | Adjustments loaded after the liquid-glass library's stylesheet |
| `surfaces.css` | One look for every card-like panel |
| `navbar.css`, `toggles.css` | The top bar, and the sliding segmented controls |
| `fields.css`, `buttons.css` | Inputs, selects and textareas, and all buttons |
| `studio.css` | The 5.0 interactive layer, loaded last: command bar trigger, panel spotlight, reading progress, page-header chips and the landing page's moving parts |

Styles used by only one page live next to that page (for example `pages/ResultDetail.css`) and load with it, so the first visit downloads only the shared styles.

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
GOOGLE_CLIENT_ID=optional-google-oauth-client-id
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

### Google sign-in (optional)

"Continue with Google" appears on Sign in and Sign up once a Google client ID is set. Without one, the button stays hidden and email sign-up works as before.

1. In Google Cloud Console, create an OAuth client ID of type **Web application**.
2. Add your production domain and `http://localhost:5173` as **Authorised JavaScript origins**. Google does not accept `127.0.0.1`, so open the app at `http://localhost:5173` when testing Google sign-in locally.
3. Put the same client ID in `GOOGLE_CLIENT_ID` (backend `.env` and the backend Vercel project) and in `VITE_GOOGLE_CLIENT_ID` (`frontend/.env.local` and the frontend Vercel project).

A new Google user gets an account straight away: name and email come from Google, the username is made from the email, and no email code is needed. If the email already has an account, Google signs into it. Google-only accounts can set a password later with "Forgot password".

Open [Plainsight locally](http://127.0.0.1:5173). The [FastAPI documentation](http://127.0.0.1:8000/docs) is available while the backend is running.

## Testing

| What | Command | Where |
| --- | --- | --- |
| Backend tests | `python -m pytest` (after `pip install -r requirements-dev.txt`) | `backend/` |
| Front-end tests | `npm test` | `frontend/` |
| Production build | `npm run build` | `frontend/` |

The backend tests use a temporary SQLite database and never touch your `.env`, database or uploads. They cover sign-up and sign-in, document privacy, uploads, OCR precision, the document editor, hosting checks, sign-in limits and the number of database queries the list pages make.

The front-end tests need no extra packages. They cover page routing, agreement sections and the plain-text draft, the editor's change detection and tab recovery, risk levels, the dialog queue and the profile image crop maths.

**Automatic checks.** `.github/workflows/tests.yml` runs both test suites and a production build on every push and pull request. A pull request shows a green tick when all three pass. Do not merge one with a red cross.

## Performance

- **Pages load on demand.** Each page's code and styles download only when it is opened. The page for the current URL starts downloading while the session is still being checked, not after.
- **Shared code is cached.** React and the router are a separate, long-cached file. Fonts are self-hosted and preloaded.
- **Lists use few queries.** History and admin lists load related records in batches instead of one query per row, and skip columns they never show. Each user's analyses are indexed by date.
- **Fast cold starts.** When a Vercel function starts, it only checks what is already in the database, and PDF and image libraries load only when a document is processed.

## Security

- Passwords are hashed with bcrypt. Sessions are signed tokens that expire after 30 minutes of inactivity and 7 days at most, and end when the password changes.
- After 10 failed sign-ins for one account within 15 minutes, further attempts wait until the 15 minutes are up. Sign-in takes the same time whether or not an account exists.
- Email codes are single-use, expire after 10 minutes and are rate-limited.
- Contract documents are private to their owner. Admins see only names and dates, never document content.

## Accessibility

Every page has been checked in light and dark mode, on desktop and mobile, against WCAG AA:
- text contrast of at least 4.5:1 (3:1 for large text);
- a visible focus ring on everything reachable by keyboard;
- labelled form fields and named buttons;
- one main heading per page, with no skipped heading levels.

See [third-party credits and license notices](THIRD-PARTY-NOTICES.md).

## Using AI results

AI findings and generated wording can contain errors. Check important terms against the original agreement and consult a qualified legal professional when you need advice.

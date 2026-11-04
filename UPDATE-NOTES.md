# Plainsight 3.0 — consolidated update

This is the complete project, based on your uploaded `plainsight-3.0.zip`.
The recent updates are already merged. No earlier patch ZIPs are needed.

## Included updates

- Admin lists show “Private document”, record ID, owner and date.
- Admins can delete uploaded analyses and saved drafts, with confirmation.
- Admins cannot read or edit another user's document, report, source text,
  document chat, saved draft, version history or recovery checkpoint.
- Admin searches use owner details instead of hidden document titles.
- User management and aggregate activity statistics remain available.
- Owners continue to see and manage their own documents normally.
- Score labels remain inside the ring at Default/Large and move below at
  Extra large to prevent overlap.
- AI badges are purple; built-in rule badges are amber.

## Cleanup

- Grouped frontend page routes by access level while preserving existing pages.
- Centralised backend router registration and document-access refusal.
- Reused the draft deletion handler for the legacy deletion URL.
- Removed unreachable admin document editing and reading implementations.
- Removed duplicate, unused admin user-list and analysis-table implementations.
- Preserved the existing layout, styles, images and application features.
- Removed these redundant files from this archive:
  - `CreateAgreement.jsx` at the repository root (the active copy remains in
    `frontend/src/pages/CreateAgreement.jsx`).
  - `ReviewTools.css` at the repository root (the current copy remains in
    `frontend/src/ReviewTools.css`).
  - `backend/services/analysis.py.bak` (the active analysis engine is retained).

The AI analysis engine, agreement-generation engine, OCR, migrations, database
models, package versions, Dockerfile and Render configuration are unchanged.
The three-second animated splash, readiness handling, mobile icons, system
appearance, font controls, account features and draft recovery are retained.

## Update GitHub and Render

1. Extract the ZIP and open the `plainsight-3.0` folder.
2. Open your existing GitHub repository and select branch `3.0`.
3. Upload into the existing repository structure; do not upload the ZIP or
   create a second outer `plainsight-3.0` folder inside the repository.
4. To avoid the browser upload file-count limit, use these separate batches:
   - At the repository root, upload the `backend` folder.
   - Inside GitHub's `frontend` folder, upload the extracted `frontend/src`
     folder. Keep it named `src` so paths stay correct.
   - Inside GitHub's `frontend` folder, upload the extracted `frontend/public`
     folder. Keep it named `public`.
   - Inside GitHub's `frontend` folder, upload its remaining top-level files,
     such as `index.html`, `package.json`, `package-lock.json` and Vite config.
   - At the repository root, upload the remaining root files, including the
     Dockerfile and this update note.
5. If the three redundant files listed above still exist on GitHub, delete
   them there. Uploading a ZIP's extracted contents does not remove old files.
6. Wait for Render to finish deploying the final commit on branch `3.0`.
   For this existing Docker service, keep root directory blank, Dockerfile
   `./Dockerfile`, and Docker build context `.`.
7. Refresh the website after the successful deployment.

Keep your existing Render environment variables, database and Supabase storage
settings. Do not delete existing project files that are absent from an older
patch. This archive is the complete project; it does not include your secrets,
installed dependencies, build output or local database.

## Validation

- 124 backend tests passed with an isolated test database.
- Frontend production build passed.
- 33 desktop/mobile browser checks passed with mocked API responses and no
  JavaScript errors. These covered censored lists, cancellation and confirmed
  deletion, blocked content links, user editing, the agreement workspace,
  score layouts, font/theme controls and mobile menu closure.
- Provider calls in automated checks are mocked; no live Gemini key or
  production database was used.


## Bencho-inspired interface refresh

Refreshed shared glass surfaces and controls, measured selection highlights,
live character meters and request-stage feedback. Retains existing branding,
font settings, owner privacy and Analyse-page editor access. No environment or
backend changes. See README-BENCHO-REFRESH.md for the changed-file installation
and verification details, and THIRD-PARTY-NOTICES.md for the MIT notice.

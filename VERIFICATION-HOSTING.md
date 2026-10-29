# Hosting preparation verification

Prepared from the supplied `plainsight-fastapi(2).zip` on 30 October 2026 (Malaysia time).

## Passed

- Compared all 33 frontend source files byte-for-byte with the upload: no changes.
- Installed the backend requirements in an isolated Python 3.12 environment, including the added psycopg driver. `pip check` reported no broken requirements.
- Ran `npm ci` and the production Vite build successfully (121 transformed modules).
- Compiled backend Python files successfully.
- Ran the six deployment-specific tests in `backend/tests/test_hosting.py` successfully:
  - Supabase/PostgreSQL URL normalization, encoded password handling, SSL and PostgreSQL table DDL compilation;
  - registration, analysis fallback, stored chat text, ownership, saved agreements, admin restrictions/activity/search and readiness using SQLite;
  - mocked Supabase image upload/delete, server-secret headers, image validation and existing size limits;
  - public image redirects and path validation;
  - optional record-copy preservation and refusal to overwrite a nonempty destination using isolated SQLite fixtures;
  - rejection of a private profile-image bucket configuration.
- Ran a browser against the real Uvicorn server serving the built frontend: registration/session restoration, five protected deep links, mobile widths, light/dark themes, shared sign-out cancellation and readiness passed without browser runtime errors.
- Parsed the Blueprint YAML and checked the free Docker service, root Dockerfile, health path and server-secret placeholders.
- Scanned the prepared source for common credential-token literals; none were found. Excluded `.env`, uploads, local databases, backups and dependency/build folders from the deliverable.

## Not performed

- No Render service or Supabase project was created or modified here.
- No live Supabase PostgreSQL/Storage or Gemini request was made; storage and provider checks used mocks. PostgreSQL RLS and sequence-reset SQL have not been executed against your future Supabase project.
- Docker is not installed in this workspace, so the Docker image itself was not built. Its Python dependencies and frontend build were checked separately. The local build used Node 24; the Dockerfile selects Node 22, which is supported by the project's Vite version.
- The older supplied `test_app.py` suite predates the current first-name/last-name/username registration schema. It was retained unchanged and was not used as this deployment's test gate. Run the deployment tests specifically with `python -m pytest tests/test_hosting.py` after installing pytest in an isolated local test environment.
- No existing user records or profile images were migrated. The optional record-transfer script copies into an empty destination only; reupload profile images afterward.

## Changed/added implementation

Changed: `backend/database.py`, `backend/main.py`, `backend/services/uploads.py`, `backend/routers/users.py`, `backend/requirements.txt`, and the non-secret `.env.example`.

Added: Dockerfile, Render Blueprint, ignore rules, setup guide, PostgreSQL/RLS startup support, Supabase image-storage service, readiness endpoint, optional record migration, and deployment tests.

The layout, colors, fonts, buttons, analysis logic, chat grounding, draft editor, admin controls and authentication model are retained.

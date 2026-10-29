# Host Plainsight on Render + Supabase

This is your uploaded project prepared for hosting. Your frontend source and styling are unchanged. Extract it into a **new folder**; keep your working local project and database as they are.

The package is prepared, not yet deployed. Account setup and your private credentials are still needed. It uses one Render Docker web service for both React and FastAPI, Supabase PostgreSQL for records, and a Supabase bucket for profile/cover images.

## 1. Create the Supabase project

1. Open https://supabase.com/dashboard and create a project in a **Free** organization.
2. Name it `plainsight`. Choose **Southeast Asia / Singapore** if available. Save the database password privately.
3. When ready, click **Connect**, choose **Session pooler**, and copy its URI. Use the exact host/username shown and port **5432**. Do not use the IPv6-only direct connection or the transaction pooler on port 6543 for this setup.
4. Replace `[YOUR-PASSWORD]` in the URI with your URI-encoded database password. If needed, run this locally to encode only the password:

```powershell
python -c "from urllib.parse import quote; from getpass import getpass; print(quote(getpass('Database password: '), safe=''))"
```

The resulting password and connection URI are secrets. Paste the URI into Render's `DATABASE_URL`, not into chat or GitHub. The app normalizes the URI to psycopg 3 and adds `sslmode=require` unless you specify another SSL mode.

5. Under **Storage**, create a bucket named `plainsight-profile-images`:
   - **Public bucket: on.** These profile/cover images are publicly readable, matching the previous `/uploads` behavior. Do not place contracts in this bucket.
   - File limit: **5 MB** (or higher; the app still enforces 2 MB avatars and 5 MB covers).
   - Allowed MIME types: `image/jpeg`, `image/png`, `image/gif`, `image/webp`.
   - Do not add public upload/delete policies. Writes go through your authenticated FastAPI routes using a server secret.
6. Under **Project Settings → API Keys**, create/copy a **secret** key (`sb_secret_...`). Keep it private. A legacy `service_role` key also works. A publishable/anon key does not have the required privileges.
7. Copy the **Project URL**, such as `https://your-project.supabase.co`.

Keep the existing Plainsight login system. Supabase Auth is not needed. The app creates its tables and enables Row Level Security at startup, without public Data API access policies. FastAPI connects as the database owner through the Session pooler.

## 2. Put this prepared folder in GitHub

The repository root must contain `Dockerfile`, `render.yaml`, `backend/` and `frontend/`. Do not put them inside an extra parent directory in the repository.

Create an empty private repository named `plainsight` in GitHub. In PowerShell, from this extracted project folder:

```powershell
git init
git add .
git status --short
git commit -m "Prepare Render and Supabase hosting"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/plainsight.git
git push -u origin main
```

Replace `YOUR_USERNAME`. Git may ask you to sign in or configure your commit name/email. The included `.gitignore` excludes `.env`, dependencies, uploads, databases and backups. Review `git status` before committing. Real credentials were not included in this package.

## 3. Create the Render service

1. Open https://dashboard.render.com and connect your GitHub account/repository.
2. Choose **New → Blueprint** and select the repository. Render reads `render.yaml`.
3. Confirm the service uses **Free**, **Docker**, and **Singapore**. No Render database or paid disk is required.
4. Fill these private environment values when prompted:

| Setting | Value |
| --- | --- |
| `DATABASE_URL` | Supabase **Session pooler** URI with the encoded password |
| `SUPABASE_URL` | Supabase project HTTPS URL |
| `SUPABASE_SECRET_KEY` | Server secret key, preferably `sb_secret_...` |
| `GEMINI_API_KEY` | Your working Gemini API key |
| `GEMINI_MODEL` | The exact working model name from your local configuration |

The Blueprint sets `APP_ENV=production`, `STORAGE_BACKEND=supabase`, the bucket name, and generates a new `SECRET_KEY`. Keep that generated JWT secret stable across later deployments. Do not place any server secret in a `VITE_` variable.

5. Start the deployment. The Docker build installs dependencies and builds React. The container creates missing tables, enables RLS, checks the image bucket, and starts Uvicorn on Render's port.
6. Wait until Render reports **Live**, then open the provided `https://...onrender.com` URL. Test `/api/ready`; it should return `{"status":"ready"}`. `/api/health` remains available as before.

If using **New → Web Service** instead of a Blueprint, choose Docker with repository root as context, Dockerfile path `./Dockerfile`, Free plan, Singapore, health path `/api/ready`, and set all variables in `render.yaml` manually. Generate `SECRET_KEY` privately with `python -c "import secrets; print(secrets.token_urlsafe(48))"`.

## 4. Choose fresh records or transfer your local records

A new Supabase database starts empty. Deploying code does not copy your local MySQL/SQLite data. Your original local data remains untouched.

### Fresh records

Register on the hosted site. To make your account an admin, open Supabase **SQL Editor**, replace the email below, and run:

```sql
select id, name, email, is_admin
from public.users
where lower(email) = lower('YOUR_REGISTERED_EMAIL');

update public.users
set is_admin = true
where lower(email) = lower('YOUR_REGISTERED_EMAIL')
returning id, email, is_admin;
```

Refresh the hosted app. The account must already exist; this does not create a user or password.

### Transfer existing records (optional)

Do this before creating hosted accounts. The destination must be empty. The included migration refuses to overwrite existing records. It copies users, analyses, saved agreements and stored chat document text, retaining IDs, password hashes and admin roles. It does not copy local image files; reupload profile and cover photos on the hosted site afterward.

Stop your local backend while copying so source records do not change. From this prepared project's `backend` folder, create a local virtual environment if needed and install requirements:

```powershell
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
.venv\Scripts\python.exe migrate_database.py
```

The script asks privately for the **source** database URI and the **Supabase Session pooler** URI. No passwords appear while typing. Source URI examples:

- MySQL: `mysql+pymysql://root:ENCODED_PASSWORD@127.0.0.1:3306/plainsight`
- SQLite: `sqlite:///C:/full/path/to/backend/plainsight.db`

The default run only reads source record counts. When ready to copy into the empty destination:

```powershell
.venv\Scripts\python.exe migrate_database.py --apply
```

The source is never changed. Destination row inserts use one transaction and the script resets PostgreSQL ID sequences. If it stops, it does not commit the row-copy transaction. Reopen the hosted site and sign in using your existing account. Old local JWTs are not reused.

## 5. Verify the hosted app

- Sign in, refresh a deep link such as `/analyse`, and check both themes.
- Analyse a test document; open its report, chat and History.
- Create/save/reopen an agreement. Confirm admin lists, search and activity graph work.
- Upload a profile photo and cover image. Restart the Render service and verify both remain available.
- Confirm sign-out and deletion use the shared themed dialogs.

Gemini status still depends on the provider's availability, key and quota. Hosting does not remove those limits. Supabase stores the analysis/chat text in protected database tables; original uploaded contract files are processed in memory and are not put into the public image bucket.

## Troubleshooting

- **Database connection error / startup fails:** recheck Session pooler URI, exact pooled username/host, port 5432, encoded password and an active/unpaused Supabase project. Do not use the database URL from an unrelated project.
- **Storage bucket check fails:** confirm the bucket exists, is public, allows 5 MB, and the server secret belongs to the same Supabase project. Do not use a publishable/anon key.
- **No admin access:** register first and grant the role through SQL Editor, or migrate the existing admin record before registering new accounts.
- **Image missing after migrating records:** the file existed only on your local computer. Reupload it in hosted Settings.
- **Slow first visit:** Render Free spins down after idle time and wakes on a request. Supabase Free can pause after inactivity; resume it in its dashboard if needed.
- **Redeploys:** code updates trigger builds through GitHub/Render. Database rows and Supabase images stay external to the container. Keep environment variables unchanged. ORM `create_all` creates missing tables but is not a general migration system for future column changes.

## What was checked here

See `VERIFICATION-HOSTING.md`. The project was built and tested locally, but no Render/Supabase account was configured and no cloud deployment was performed. Docker itself and a live Supabase PostgreSQL server were not available in this workspace.

## Official references

Checked 30 October 2026 (Malaysia time):

- Render Blueprint fields: https://render.com/docs/blueprint-spec
- Render Free behavior and limits: https://render.com/docs/free
- Supabase PostgreSQL connection modes and SSL: https://supabase.com/docs/guides/database/connecting-to-postgres
- Supabase API key types: https://supabase.com/docs/guides/getting-started/api-keys
- Supabase Storage access controls: https://supabase.com/docs/guides/storage/security/access-control
- Supabase Row Level Security: https://supabase.com/docs/guides/database/postgres/row-level-security
- Supabase Free limits/inactivity: https://supabase.com/pricing

# Google sign-in and sign-up Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A "Continue with Google" button on Sign in and Sign up that creates or signs into a Plainsight account and returns Plainsight's own session token.

**Architecture:** The browser shows Google's own button (Google Identity Services) and receives a signed ID token. A new `POST /api/auth/google` route verifies that token against Google's public keys and our client ID, then finds the account by email or creates one, and answers with the same `session_response` a password sign-in returns.

**Tech Stack:** FastAPI, SQLAlchemy, python-jose, httpx (all installed); React 18 + Vite.

**Spec:** `docs/superpowers/specs/2026-12-14-google-sign-in-design.md`

## Global Constraints

- No new Python or npm packages.
- Accept only tokens whose `aud` equals `GOOGLE_CLIENT_ID`, whose `iss` is `accounts.google.com` or `https://accounts.google.com`, that are unexpired, and whose `email_verified` is true.
- Backend reads `GOOGLE_CLIENT_ID`; frontend reads `VITE_GOOGLE_CLIENT_ID`. If unset, the route answers 503 and the button is not rendered.
- Usernames match `^[a-z0-9_]{3,30}$` and are unique.
- New Google accounts: `role='Individual'`, `company=None`, password = `hash_password(secrets.token_urlsafe(48))`, welcome email sent as in `register`.
- Never change an existing account's password, name or username when it signs in with Google.

## Review Focus

1. A Google account whose email is not verified: 401, and no account is created.
2. A token issued for another app's client ID, or expired, or signed by an unknown key: 401.
3. Awkward emails for usernames (`ab@x.com`, `john.smith+news@x.com`, a 40-character local part, a name already taken): always a valid, unique username.
4. `GOOGLE_CLIENT_ID` missing on the server: 503 with a clear message, not a 500.
5. An existing password account that signs in with Google keeps its password working afterwards.

---

### Task 1: Verify Google ID tokens

**Files:**
- Create: `backend/services/google_identity.py`
- Test: `backend/tests/test_google_sign_in.py`

**Interfaces:**
- Produces: `class GoogleProfile(NamedTuple): email: str; given_name: str; family_name: str` and `verify_google_token(credential: str) -> GoogleProfile`, raising `HTTPException(503)` when `GOOGLE_CLIENT_ID` is unset and `HTTPException(401, 'Google sign-in could not be verified')` for any invalid token. `google_keys() -> dict` (Google's JWKS from `https://www.googleapis.com/oauth2/v3/certs`, cached in memory for an hour) is the seam tests monkeypatch.

- [ ] **Step 1: Write the failing tests.** In the test module, generate an RSA key with `cryptography`, monkeypatch `google_identity.google_keys` to return its JWK (with a `kid`), set `GOOGLE_CLIENT_ID='test-client'` via `monkeypatch.setenv`, and sign tokens with `jose.jwt.encode(..., headers={'kid': ...})`. Tests:
  - `test_valid_token_returns_profile`: claims `aud='test-client'`, `iss='https://accounts.google.com'`, `email='Ana@Example.com'`, `email_verified=True`, `given_name='Ana'`, `family_name='Lee'`, `exp` in an hour → `GoogleProfile('ana@example.com', 'Ana', 'Lee')`.
  - `test_rejects_unverified_email`, `test_rejects_other_audience` (`aud='someone-else'`), `test_rejects_expired`, `test_rejects_wrong_issuer` (`iss='evil.example'`), `test_rejects_unknown_key` (signed with a second key) → each raises `HTTPException` with `status_code == 401`.
  - `test_missing_client_id_is_503`: `monkeypatch.delenv('GOOGLE_CLIENT_ID', raising=False)` → 503.
  - `test_missing_names_fall_back_to_email`: no `given_name`/`family_name`, email `jo@x.com` → `given_name == 'jo'`, `family_name == ''`.

- [ ] **Step 2: Run to verify they fail.** Run: `cd backend && python -m pytest tests/test_google_sign_in.py -q`. Expected: FAIL (module not found).

- [ ] **Step 3: Implement `verify_google_token` and `google_keys`.** Read the unverified header's `kid`, pick that key from `google_keys()['keys']` (401 if absent), `jwt.decode(credential, key, algorithms=['RS256'], audience=client_id)`, then check `iss` and `email_verified is True`. Any `JWTError` → 401. Lower-case and strip the email.

- [ ] **Step 4: Run to verify they pass.** Same command. Expected: all PASS.

- [ ] **Step 5: Commit.** `git commit -m "Verify Google ID tokens" -- backend/services/google_identity.py backend/tests/test_google_sign_in.py`

### Task 2: `POST /api/auth/google` route

**Files:**
- Modify: `backend/routers/auth.py`
- Test: `backend/tests/test_google_sign_in.py`

**Interfaces:**
- Consumes: `verify_google_token(credential) -> GoogleProfile` from Task 1.
- Produces: `POST /api/auth/google`, body `{"credential": str}` (1–4096 chars) → 200 with `{token, token_type, user}` exactly as `session_response(user)`; `username_from_email(db, email: str) -> str` in `routers/auth.py`.

- [ ] **Step 1: Write the failing tests.** Monkeypatch `routers.auth.verify_google_token` to return a fixed `GoogleProfile`. Tests:
  - `test_google_creates_account`: new email → 200; `user.email`, `first_name`, `last_name` from the profile; `role == 'Individual'`; `GET /api/auth/me` with the token → 200.
  - `test_google_signs_into_existing_account`: use the `registered` fixture's email → same `user.id`; afterwards `POST /api/auth/login` with `Password123` still → 200.
  - `test_google_username_rules`: `parametrize` emails `ab@x.com`, `john.smith+news@x.com`, `('a'*40)+'@x.com'` → username matches `^[a-z0-9_]{3,30}$`.
  - `test_google_username_collision`: register `user@example.com` (username `user`), then Google sign-in as `user@other.com` → username `user2`.
  - `test_google_rejected_token_creates_nothing`: patched verifier raises `HTTPException(401)` → 401 and the user count is unchanged.

- [ ] **Step 2: Run to verify they fail.** Run: `cd backend && python -m pytest tests/test_google_sign_in.py -q`. Expected: the new tests FAIL with 404/405.

- [ ] **Step 3: Implement `username_from_email` and the route.** Username: the local part before `+`, lower-cased, non-`[a-z0-9_]` characters removed, padded with `_` to 3 characters, cut to 28, then the first free of `base`, `base2`, `base3`… (keep the result ≤ 30). Route: verify, look up by `func.lower(models.User.email)`, create if missing (Global Constraints values; `name = f'{first} {last}'.strip()` cut to 100), `commit_user`, add `welcome_email` as a background task only for new accounts, return `session_response(user)`.

- [ ] **Step 4: Run the whole backend suite.** Run: `cd backend && python -m pytest -q`. Expected: all PASS.

- [ ] **Step 5: Commit.** `git commit -m "Sign in and sign up with Google" -- backend/routers/auth.py backend/tests/test_google_sign_in.py`

### Task 3: "Continue with Google" button

**Files:**
- Create: `frontend/src/components/GoogleButton.jsx`
- Modify: `frontend/src/AuthContext.jsx`, `frontend/src/pages/Login.jsx`, `README.md` (env vars and Google Cloud setup)

**Interfaces:**
- Consumes: `POST /api/auth/google` from Task 2.
- Produces: `googleSignIn(credential: string) => Promise<user>` on the auth context (via the existing `authenticate`); `<GoogleButton text="signin_with" | "signup_with" onError={fn} />`.

- [ ] **Step 1: Implement `GoogleButton`.** Return `null` when `import.meta.env.VITE_GOOGLE_CLIENT_ID` is empty. Otherwise load `https://accounts.google.com/gsi/client` once (a module-level promise), call `google.accounts.id.initialize({ client_id, callback })` and `renderButton(div, { theme: 'outline', size: 'large', text, shape: 'pill', width })`. The callback calls `googleSignIn(response.credential)` and navigates to `/` with `{ animateWelcome: true }` like `Login`; on failure it passes `getErrorMessage(err, 'Google sign-in failed. Try again.')` to `onError`. Render an "or" divider after the button.

- [ ] **Step 2: Place it** at the top of the form on both `Login` and `Signup` in `Login.jsx`, with `onError={setError}`.

- [ ] **Step 3: Document** `GOOGLE_CLIENT_ID` / `VITE_GOOGLE_CLIENT_ID` and the authorised origins (production domain, `http://localhost:5173`) in `README.md`.

- [ ] **Step 4: Verify.** Run: `cd frontend && npm test && npx vite build`. Expected: tests pass, build succeeds. With `VITE_GOOGLE_CLIENT_ID` unset, the Sign in page renders exactly as before (screenshot).

- [ ] **Step 5: Commit.** `git commit -m "Continue with Google on sign in and sign up" -- frontend/src/components/GoogleButton.jsx frontend/src/AuthContext.jsx frontend/src/pages/Login.jsx README.md`

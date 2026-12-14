# Google sign-in and sign-up

**Why:** signing up today takes an emailed code plus a seven-field form. Google makes it one click.

**Goals**
- A "Continue with Google" button on Sign in and Sign up, above the email form, with an "or" divider.
- New email: the account is created on the spot. Name and email come from Google, the username is made from the email (with a number added if taken), the role is Individual and company is empty. No code step. The usual welcome email is sent.
- Email that already has an account: the user is signed into it.
- The result is Plainsight's own session token, exactly like a password sign-in.

**Non-goals:** other providers; unlinking Google; a username-picking step (users can change their username in Profile).

**Anti-goals:** accepting a Google sign-in whose email Google has not verified; storing Google passwords or secrets; breaking sign-in when no client ID is set.

**Constraints**
- Accounts are Plainsight's own (`users` table, JWT tied to the password hash). Google-only accounts get an unguessable random password hash; they can set a real one through "Forgot password".
- Usernames are required, unique, at most 30 characters, no `@`, and follow the existing username rules.

**Approaches**
- **Google Identity Services button + ID-token check on the backend (picked).** Google's own button returns a signed ID token; the backend verifies its signature against Google's public keys, the audience (our client ID), issuer, expiry and `email_verified`. Needs only a public client ID, and no new Python packages (`python-jose` and `httpx` are already installed).
- Supabase Auth's Google provider: rejected, because it would add a second account system next to Plainsight's own.
- Server-side OAuth redirect flow: rejected, because it needs a client secret and callback routes for no extra benefit here.

**Decided:** username from the email automatically; existing accounts are signed in by matching the email; the button is hidden when no client ID is configured.

**Configuration:** `GOOGLE_CLIENT_ID` on the backend and `VITE_GOOGLE_CLIENT_ID` on the frontend (same value), from a Google Cloud OAuth "Web application" client with the production domain and `http://localhost:5173` as authorised JavaScript origins.

**Left to the builder:** exact button placement and styling within the existing auth pages; caching of Google's keys; the sign-in limiter's role (if any) for this route.

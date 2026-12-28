# Relay deployment

## Private local installation

This workspace uses Docker Engine and Compose in WSL2 Ubuntu. Run the following from Relay in PowerShell with the project's Python environment, Node dependencies and Docker installed.

```powershell
.\scripts\compose-local.ps1
wsl.exe -d Ubuntu -u root -- docker compose ps
```

The script preserves configured values and generates missing database, demo and VAPID secrets in the ignored root .env. The local Dockerfile uses the host-built local-web directory. The application, database, Redis and Mailpit run in containers. PostgreSQL persists in the relay-local data volume. The Windows SQLite file and the Windows local model stay separate.

- Open [Relay](http://localhost:18417/login) using exactly this hostname. The initial password for customer@relay.test and agent@relay.test is the value of RELAY_DEMO_PASSWORD in .env. For admin@relay.test use the value of RELAY_DEMO_ADMIN_PASSWORD if set, otherwise the shared demo value. Changing the file later does not reset existing accounts.
- Compose enables `RELAY_EMAIL_CODE=1`. Enter your email and password, then copy the six-digit sign-in code from [Mailpit](http://localhost:8025). Registration also uses a code. Use the newest email for your address. Each code expires after 10 minutes or five incorrect entries. Resend becomes available after 30 seconds and replaces the old code.
- **Forgot password?** sends a separate single-use link valid for 30 minutes. Mailpit also captures staff invitations. Its local inbox is shared with anyone on this computer. Do not rely on it to prove mailbox ownership.
- The demo uses HTTP on localhost and HttpOnly, SameSite=Lax cookies. Demo accounts have full local privileges. Keep the published ports bound to loopback. Never tunnel or publish these services. Compose disables Google and leaves the assistant on local fallback by default. Only select Gemini in AI settings for questions intended for that provider.
- For desktop alerts, enable notifications in Calendar. The service worker receives Web Push while the session is valid. The server, network and browser push service must be running. A fully exited browser or sleeping computer may delay delivery. Re-enable after a new login. No message text goes to the push provider.
- To stop the services, use `wsl.exe -d Ubuntu -u root -- docker compose stop`. Restart with `wsl.exe -d Ubuntu -u root -- docker compose start`. Keep WSL running. The Docker service may need starting again after a reboot.

## Optional Gmail test on localhost

In the private `.env`, set `SMTP_USER` and `SMTP_FROM` to the sender's Gmail address, `SMTP_PASSWORD` to a Google app password and `RELAY_GMAIL_RECIPIENT` to one approved test address. Keep the app password out of source control and chat. Recreate the service from the Relay directory with `wsl.exe -d Ubuntu -u root -- docker compose up -d --wait app`. Gmail uses STARTTLS on smtp.gmail.com port 587. Local test addresses ending in .test always go to Mailpit. Only the approved address can receive external messages. A Gmail delivery error stops the request. Relay never silently redirects a failed live delivery to the local inbox.

Set the approved address before registering a fresh test account. Sign up, enter the emailed code, log out and sign in with a new code. Test recovery through **Forgot password?** on the same computer because the reset link opens localhost. Clear the recipient and recreate the service to return to Mailpit only.

## Verification

From PowerShell with the app healthy, run these commands. Smoke tests create synthetic users in the local database. The bounded read test uses one customer session and 100 concurrent clients. The full suite uses temporary databases and simulated mail links separately from the Mailpit integration test.

```powershell
. ./scripts/env.local.ps1
$env:RELAY_OFFLINE='0'
.\.venv\Scripts\python.exe backend/compose_smoke.py
.\.venv\Scripts\python.exe backend/compose_load.py
.\.venv\Scripts\python.exe backend/qa_suite.py
```

## Later online deployment checklist

No online deployment is part of this setup.

1. Create an independent staging environment with a new database and credentials. Build the multi-stage Dockerfile from the project root. Keep compose.yaml restricted to local development. Exclude local-web, test assets, .env and model data from published artifacts.
2. Provide a private environment file at runtime. Set DEMO=0, RELAY_FIXTURES=0 and RELAY_MAILPIT=0. Set ORIGIN to the exact public HTTPS origin. Never reuse the local database, demo password or VAPID credentials. Set DATABASE_URL to PostgreSQL with psycopg and REDIS_URL to the private rate-limit store. Configure backups and verify a restore before release.
3. Provision PostgreSQL with vector and run Alembic migrations once before application traffic. Configure ADMIN_EMAIL and a strong ADMIN_PASSWORD for the initial account, then remove bootstrap credentials. Restrict database and cache access to the service.
4. Terminate HTTPS at the reverse proxy, preserve the origin and host, forward WebSocket upgrades and disable buffering for chat-stream. Check Secure, HttpOnly and SameSite cookie behavior. Configure allowed widget origins explicitly.
5. Set SMTP_HOST, SMTP_PORT, SMTP_FROM, SMTP_USER and SMTP_PASSWORD for authenticated STARTTLS. Set GOOGLE_CLIENT_ID only after registering the HTTPS origin. Test consent, recipient delivery, expiry, reset, revocation and audit trails with dedicated staging identities.
6. Set VAPID_PRIVATE_KEY to a new private key and VAPID_SUBJECT to a monitored mailto address. Keep one application worker for the current push scheduler. Before scaling out, move delivery to a single coordinated worker with durable deduplication. Test browser opt-in, token rotation, offline delivery and opt-out on actual devices.
7. Rotate any previously shared provider key, configure providers server-side, set usage budgets and validate with nonsensitive prompts. Recheck keyboard, screen readers and mobile touch. Run a staging workload with distinct users, concurrent writes, streaming and recovery tests before capacity planning.
8. Verify health, logs and error rates before enabling traffic. Keep the previous image and compatible database snapshot for rollback. Never log credentials, session cookies, sign-in links or subscription endpoints.

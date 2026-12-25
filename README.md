# Relay

A single-workspace customer support application. Use the demo only with synthetic data. The app serves the Vite build, JSON API, and WebSocket endpoint from one origin.

## Open on this Windows computer

In the existing Relay folder, double-click **start-relay.cmd**. PowerShell 7 and the prepared virtual environment are used. The launcher applies migrations, prints the URL, and opens the default browser once the server starts. If port 8417 is occupied it selects an available local port. Keep the console open. Press Ctrl+C there to stop that instance. The standard local URL is http://127.0.0.1:8417.

Choose **Log in** and use one of the three local demo buttons. The same accounts support password login.

| Role | Email | Local password |
| --- | --- | --- |
| Customer | customer@relay.test | Relay-local-42 |
| Support agent | agent@relay.test | Relay-local-42 |
| Admin | admin@relay.test | Relay-local-42 |

These accounts, the demo role shortcuts and the on-screen mock email links are enabled only in demo mode. Never deploy a demo database or reuse these credentials. The first run seeds six articles, six tickets, replies, notifications, and sample ratings. The database persists between launches.

### Try the workflow

1. Ask “How do I download an invoice?” as the customer. Follow the citation and rate the answer. Ask for a refund and open the resulting ticket. Upload a receipt with a reply.
2. Sign in as the agent in another browser profile. Use Inbox and Filters. Pick the ticket, set its priority and assignee, add a private note, and record approval or decline. Suggest a reply and edit it before sending. The customer can see public replies and status changes.
3. As admin, invite staff, change a role, inspect the audit log, and open AI settings. Pick a provider, test the connection and select a model. Upload a text PDF or Markdown file under Knowledge. Changing the embedding model synchronously replaces the article index in the settings transaction.
4. Use Ctrl/Cmd+K to find authorized content, or the bell for updates. Open the logout control beside your name for one-device and all-device sign-out. On mobile, open the menu first.

## Fresh checkout or ZIP

Use Python 3.13 or 3.14 and Node 22.21 or later. The ZIP contains source, a prebuilt local frontend, screenshots, and a Git bundle. It excludes credentials, virtual environments, dependencies, and databases. From the extracted project folder on Windows, run the following in PowerShell.

```powershell
Copy-Item .env.example .env
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\start-relay.cmd
```

For the standard frontend, run the following before starting the server. This replaces the packaged local build with the regular React Three Fiber, GSAP, TanStack Query and Fontsource build.

```sh
npm install
npm run typecheck
npm run lint
npm run build
```

On macOS/Linux create the same .env, install the Python requirements into a virtual environment, activate it and run `python -m alembic upgrade head` then `python launch.py`. The optional Vite dev server proxies the default API port. For Vite development, set ORIGIN to the exact frontend URL and start the API directly with `python -m uvicorn api:app --port 8417 --no-access-log`. Use one browser hostname consistently.

## Docker Compose

Copy .env.example to .env and set POSTGRES_PASSWORD to a new URL-safe random value from a password manager. Start Docker Desktop and run `docker compose up --build`. The stack binds only to loopback on port 8417. Postgres stores the records and embeddings. Redis stores rate counters. Alembic enables the vector extension and applies the schema on startup. The Postgres volume persists across `docker compose down`. The native SQLite file is separate. The Compose configuration was not exercised in the build environment.

## Configuration and key sources

Keep .env outside source control. No provider credentials are required for Mock. Do not prefix secrets with VITE_. Restart the server after changing them.

| Variable | Source or purpose |
| --- | --- |
| OPENAI_API_KEY | [OpenAI API keys](https://platform.openai.com/api-keys) |
| GEMINI_API_KEY | [Google AI Studio](https://aistudio.google.com/apikey) |
| ANTHROPIC_API_KEY | [Claude Console](https://console.anthropic.com/settings/keys) |
| OLLAMA_URL | Install [Ollama](https://ollama.com/download), run it locally and pull the desired model. Use a trusted server URL without /api. On Docker Desktop the host service is generally reached at http://host.docker.internal:11434. No Ollama key is used. |
| GOOGLE_CLIENT_ID | [Google Cloud credentials](https://console.cloud.google.com/apis/credentials). Create a Web OAuth client and register the exact browser origin. This public client identifier enables Google Identity Services. No OAuth secret is needed for ID token verification. Leave blank to hide the option. |
| SMTP_HOST, SMTP_PORT, SMTP_FROM, SMTP_USER, SMTP_PASSWORD | Use the verified sender, STARTTLS endpoint and SMTP credentials from your email service. For example, [Amazon SES SMTP credentials](https://docs.aws.amazon.com/ses/latest/dg/smtp-credentials.html). Demo mode shows links in the interface and sends no mail. |
| DATABASE_URL, REDIS_URL | Native deployment connection strings from the database and Redis services. Compose supplies its own. Empty native configuration defaults to SQLite and process-local rate counters. |
| ADMIN_EMAIL, ADMIN_PASSWORD | Set your own bootstrap address and a unique password of at least 14 characters for an empty non-demo database. Remove the bootstrap credentials after the first start. |
| SESSION_SECONDS | Absolute session lifetime, default 28,800 seconds. |
| ORIGIN, DEMO | Public HTTPS origin without trailing slash for real deployments, with DEMO=0. Use a fresh database. Mock login and signup mail previews must stay on loopback. |
| WIDGET_ORIGINS, CROSS_SITE_WIDGET | Space-separated CSP frame ancestors, for example "'self' https://support.example.org". For a cross-site embed on HTTPS set CROSS_SITE_WIDGET=1 and explicitly allow the host. Third-party cookie blocking can still require the full-page chat link. |

## How the app works

- FastAPI checks a server session, CSRF header, origin, role, and ownership. Passwords use Argon2id. Login and one-time tokens are stored as digests. Role changes and password resets revoke existing sessions. Password reset, invitation, and verification links expire in 30 minutes.
- The browser searches the authorized workspace data returned by the server. Customer requests exclude staff-only notes, other customers, audit data, staff settings, and analytics. A session-checked WebSocket tells the client when notification state changes. The client also periodically refreshes data.
- Mock ranks passages by word overlap. Real embedding providers use cosine similarity and pgvector when configured on PostgreSQL. A real chat model receives up to three candidate passages and returns an index. The server quotes the selected passage and links its article. Uncertain requests and service failures route to staff. Treat articles as customer-visible content. Prompt screening is limited, and the model cannot invoke tools or perform account actions.
- The approval control records a decision only. It never moves money or changes an external account. Staff action in the merchant system is still required. The edit gate on suggested replies is in the UI.
- Analytics uses actual stored records, including seeded fixtures. AI resolution means a customer question answered without immediate handoff. Cost is estimated from reported generation tokens and an administrator-entered blended USD rate per million tokens. It excludes embeddings. Mock costs zero.
- Attachments are private downloads stored in the database. The server checks names, types, signatures or text encoding, and a 3 MB limit. Knowledge imports allow Markdown or text PDFs up to 60 pages and 60,000 extracted characters. OCR, malware scanning, and sandboxed document parsing are not included.
- The widget displays inline chat to signed-in customers. Other visitors get a link to open secure chat. For use on another domain, configure allowed ancestors, use HTTPS, and test that browser's cookie behavior.
- The offline build uses an alternate data hook, a shaded SVG and CSS illustration, and system font fallbacks. The normal build uses the requested web fonts and lazy-loads WebGL. Only the offline profile ran here.

## Testing and project history

Install dependencies, run `npx playwright install chromium`, and run `python verify.py` inside the activated environment. It checks TypeScript, ESLint, pytest, Node assertions, Vitest, Vite production compilation, SQLite migrations and Playwright against disposable databases. Set CHANNEL=chrome to use an installed Chrome. The browser suites require ports 8193 and 8195. They write captures under screens. To run on a disposable demo separately set BASE_URL and use `node e2e.cjs` or `node screenshots.cjs`. The tests create users, send messages and change data, so never target a real deployment.

For the preinstalled offline environment only, the Windows launcher can pass Argon2id operations via stdin to the installed Python runtime containing cryptography. With a standard install it uses the project's cryptography module directly. RELAY_OFFLINE=1 selects the cached frontend profile and reports an explicit skip for an absent Vitest. See TEST-REPORT.md for executed checks.

The source repository has a commit for each build stage. To inspect the history from the ZIP use `git clone Relay.bundle Relay-history`. See [FastAPI WebSockets](https://fastapi.tiangolo.com/advanced/websockets/), [pgvector SQLAlchemy](https://github.com/pgvector/pgvector-python#sqlalchemy), [TanStack Query](https://tanstack.com/query/latest/docs/framework/react/quick-start), [React Three Fiber](https://r3f.docs.pmnd.rs/getting-started/installation), [Vite](https://vite.dev/guide/), [Vitest](https://vitest.dev/guide/) and [Playwright](https://playwright.dev/docs/intro) for framework references.

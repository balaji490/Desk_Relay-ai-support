# Relay

Relay serves its web interface, JSON API and WebSocket from one Windows loopback address. The normal workspace starts without sample identities, invented tickets or example articles. The test runners use isolated temporary databases.

## Open on this Windows computer

In the prepared Relay folder double-click **start-relay.cmd**. The launcher uses the existing virtual environment and chooses a free local port, normally 8417. Use the exact window or address it opens. If an old version is running, stop that instance with Ctrl+C in its window first. Leave the new server window open.

Sign in with your own account or choose **Create account**. Local verification and recovery links appear in the app while DEMO=1. This mode is for a private machine only. It does not verify mailbox ownership. Never expose it on a network.

### Chat without switching roles

- Open Chat. Type a question, for example “How do I log out?” or “How do I reply?” Relay can open a confirmation or link to your tickets. Asking a question by itself never logs you out, changes an account, refunds money or creates a new support ticket.
- Use the paperclip for a text PDF, DOCX, CSV, TXT, Markdown, PNG or JPEG. Press Send with an attached file and no text for a summary. Each file is limited to 3 MB. Text PDFs support up to 60 pages, and all extracted text is limited to 160,000 characters. Windows OCR can read text in images and some simple PDFs with one JPEG scan per page up to eight pages. It depends on installed recognition languages. Photographs and complex layout are not interpreted as a vision model would.
- Ask a follow-up while the file is selected. **View passage** shows the evidence. Choose **Detach file** for general chat. **My uploads** lists up to 100 recent supported files you uploaded to chat or tickets. A ticket attachment is also visible to the support team on that ticket. Chat-only uploads stay with the owner. Detaching does not delete the upload or chat history.
- Files are processed locally for each question. They never enter the shared article index or the training dataset. A cloud provider configured later can receive general questions and recent general conversation turns, so keep sensitive questions in the local profile.
- Select **Request review** or **Ask a human** to deliberately create a ticket. Staff decisions are records only. External billing or account changes require a separate system.

## Local open model and training

Run **setup-local-ai.cmd** once from this directory on Windows with a working internet connection. Allow several GB of disk space and RAM. It creates .model-env (preferring Python 3.13), installs PyTorch, transformers and PEFT, downloads [Qwen2.5-0.5B-Instruct](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct), runs [LoRA fine-tuning](https://huggingface.co/docs/peft/en/quicktour) and launches Relay on success. No provider key is needed. The weights remain on the computer and are excluded from the repository. Subsequent launches use start-relay.cmd. Stop and restart Relay after retraining.

Training uses the questions and replies in training/starter.json, with separate checks in training/heldout.json. These are original teaching examples, not customer or analytics records. To change the training data, edit the approved questions and answer for each intent, keep evaluation questions separate and rerun setup-local-ai.cmd. Customer chat, ratings and uploaded documents are never used for automatic training. Live answers use retrieval and recent turns, not online updates to model weights.

The script trains rank-8 query and value adapters using assistant tokens only, with a single pass over the training set. It writes a versioned report and adapter under training/weights, and updates active.json only when validation loss improves. The small holdout reuses answer targets and is a sanity check, not evidence of general accuracy. Review high-impact answers independently. The local model is small and may make mistakes. Inference runs in a separate offline worker. No user message is executed as code.

The chat header shows which engine is available. Without weights, the local helper uses a supervised intent classifier trained on the included examples, safe arithmetic, direct article quotes and extractive document search. It cannot generate unrestricted conversation. A configured live provider takes precedence over the local adapter for general questions. The built-in Mock setting uses the local adapter if installed or falls back to basic replies. Private files use only local processing. A per-answer label identifies the actual path.

## Live data and legacy demo

Customers see their own analytics. Staff see the active workspace. WebSockets check for changes roughly every two seconds, with a periodic workspace refresh as a fallback. Activity, rating counts and first response times come from stored events. The answer rate measures direct answers, not verified resolution. Generation token counts are shown only when reported. Relay has no billing integration and does not display made-up costs.

RELAY_FIXTURES defaults to 0. Previous local demo users, tickets belonging to those users and unchanged starter articles are hidden without erasing any records. To examine the old demo separately, set RELAY_FIXTURES=1 only on a disposable, private DEMO=1 database. This enables the legacy sample logins and test records including the three role buttons. Never use that combination for real users.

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
| ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD | Set your own bootstrap address and a unique password of at least 14 characters for a new administrator address outside fixture mode. Remove the bootstrap credentials after the first start. |
| SESSION_SECONDS | Absolute session lifetime, default 28,800 seconds. |
| ORIGIN, DEMO | Public HTTPS origin without trailing slash for real deployments, with DEMO=0. Use a fresh database. Mock login and signup mail previews must stay on loopback. |
| WIDGET_ORIGINS, CROSS_SITE_WIDGET | Space-separated CSP frame ancestors, for example "'self' https://support.example.org". For a cross-site embed on HTTPS set CROSS_SITE_WIDGET=1 and explicitly allow the host. Third-party cookie blocking can still require the full-page chat link. |

## How the app works

- FastAPI checks a server session, CSRF header, origin, role, and ownership. Passwords use Argon2id. Login and one-time tokens are stored as digests. Role changes and password resets revoke existing sessions. Password reset, invitation, and verification links expire in 30 minutes.
- The browser searches the authorized workspace data returned by the server. Customer requests exclude staff-only notes, other customers, audit data, staff settings, and analytics. A session-checked WebSocket tells the client when notification state changes. The client also periodically refreshes data.
- Support article matching uses keyword overlap or optional embeddings. The general assistant receives a bounded history. Selected files have a separate context. Only matching document passages are returned or submitted to the local model.
- The agent reply composer requires editing a suggestion before sending. Admin invitations, roles, knowledge articles and model configuration are separate staff tools.
- Attachments are private downloads stored in the database. The server checks names, types, signatures or text encoding, and a 3 MB limit. Knowledge imports allow Markdown or text PDFs up to 60 pages and 60,000 extracted characters. Knowledge imports do not perform OCR. Malware scanning and sandboxed parsing are not included.
- The widget displays inline chat to signed-in customers. Other visitors get a link to open secure chat. For use on another domain, configure allowed ancestors, use HTTPS, and test that browser's cookie behavior.
- The offline build uses an alternate data hook, a shaded SVG and CSS illustration, and system font fallbacks. The normal build uses the requested web fonts and lazy-loads WebGL. Only the offline profile ran here.

## Testing and project history

Install dependencies, run `npx playwright install chromium`, and run `python verify.py` inside the activated environment. It checks TypeScript, ESLint, pytest, Node assertions, Vitest, Vite production compilation, SQLite migrations and Playwright against disposable databases. Set CHANNEL=chrome to use an installed Chrome. The browser suites require ports 8193, 8195 and 8196. They write captures under screens. To run on a disposable demo separately set BASE_URL and use `node e2e.cjs` or `node screenshots.cjs`. The tests create users, send messages and change data, so never target a real deployment.

For the preinstalled offline environment only, the Windows launcher can pass Argon2id operations via stdin to the installed Python runtime containing cryptography. With a standard install it uses the project's cryptography module directly. RELAY_OFFLINE=1 selects the cached frontend profile and reports an explicit skip for an absent Vitest. See TEST-REPORT.md for executed checks.

The source repository has a commit for each build stage. To inspect the history from the ZIP use `git clone Relay.bundle Relay-history`. See [FastAPI WebSockets](https://fastapi.tiangolo.com/advanced/websockets/), [pgvector SQLAlchemy](https://github.com/pgvector/pgvector-python#sqlalchemy), [TanStack Query](https://tanstack.com/query/latest/docs/framework/react/quick-start), [React Three Fiber](https://r3f.docs.pmnd.rs/getting-started/installation), [Vite](https://vite.dev/guide/), [Vitest](https://vitest.dev/guide/) and [Playwright](https://playwright.dev/docs/intro) for framework references.

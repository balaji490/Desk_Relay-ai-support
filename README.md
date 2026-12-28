# Relay

Relay’s interactive headset, orbital tracks, profile ribbon and miniatures use Three.js, custom GLSL and GSAP. The landing page uses Lenis for wheel scrolling. Lighting uses [Studio Small 08](https://polyhaven.com/a/studio_small_08) by Sergej Majboroda, Poly Haven (CC0), served from local assets. Reduce motion in Profile or in your operating system to use static artwork and native scrolling.

The local Windows installation serves its web interface, JSON API and WebSocket from one Windows loopback address. The normal workspace starts without sample identities, invented tickets or example articles. The test runners use isolated temporary databases.

## Render deployment

[Open Relay](https://desk-relay-ai-support.onrender.com) · [Check API health](https://desk-relay-ai-support.onrender.com/api/health)

This deployment is a preview. Without a persistent database, accounts, tickets and settings are stored in SQLite and are lost when the free instance spins down, restarts or redeploys. Use test data only.

Render builds the root [Dockerfile](Dockerfile) on pushes to `main`. The Node 22 stage checks TypeScript and builds the frontend. The Python stage runs Alembic migrations and starts FastAPI, which serves the website and API together. After deployment, check that `/api/health` returns `{"ok":true}` and the login page loads.

Relay uses Render's HTTPS URL by default. For a custom domain, set `ORIGIN` to the exact public HTTPS origin. Before using real customer data, configure persistent PostgreSQL, email delivery and the other services in the [online deployment checklist](DEPLOY.md#later-online-deployment-checklist).

If Vite reports a missing native Rollup or esbuild module, check that `frontend/package-lock.json` includes `@rollup/rollup-linux-x64-gnu` and `@esbuild/linux-x64` at the versions required by their parent packages. From the repository root, run `docker build --target web .` to test the Linux build.

## Using Relay on another laptop

- **Browser access to a hosted instance** requires only the shared HTTPS address. GitHub stores the source code. GitHub Pages alone cannot run the FastAPI server, database or WebSocket connection. The default local installation binds to this computer only.
- **An independent local installation** can run without Docker. Follow [Fresh checkout or ZIP](#fresh-checkout-or-zip) below. Each laptop gets its own SQLite database, accounts and settings. To create the first Windows administrator, run `setup-admin.cmd` after installing the dependencies.
- **The local Compose demo** uses PostgreSQL, Redis and Mailpit. See [DEPLOY.md](DEPLOY.md) for the demo setup and the separate online deployment checklist. Keep the demo and its inbox on localhost.

## Project layout

| Location | Contents |
| --- | --- |
| [frontend/](frontend/) | React and TypeScript pages in `src/`, 3D assets, browser tests, build tools and npm configuration |
| [backend/](backend/) | FastAPI in `api.py`, database models, migrations, authentication, chat, reminders, AI providers, training and Python tests |
| [docs/](docs/) | Product notes, sample handbook, test reports and [benchmarks](docs/benchmarks/BENCHMARK.md) |
| `.env` | Private settings in the project root, read by the backend. Use [the template](.env.example) for new installations. |
| `relay.db` | Existing local SQLite database, kept at the project root |
| `.runtime/`, `.venv/`, `.model-env/` | Local models and Python environments |
| `screens/`, `.local/` | Generated previews, archived logs and older local files |

## Open on this Windows computer

In the prepared Relay folder double-click **start-relay.cmd**. The launcher uses the existing virtual environment and chooses a free local port, normally 8417. Use the exact window or address it opens. If an old version is running, stop that instance with Ctrl+C in its window first. Leave the new server window open.

Sign in with your email and password or choose **Create account**. Docker Compose requires a six-digit code for both flows. Find the latest code for your address in [Mailpit](http://localhost:8025). The standalone Windows demo uses direct sign-in. Keep both private on localhost. A local inbox does not prove mailbox ownership.

## Admin panel

Run **setup-admin.cmd** once in the prepared Windows folder to create the first administrator. Enter your own name, an unused email address and a new password. The command stops if an active administrator exists. Subsequent accounts can be invited from **Users**. Start Relay with **start-relay.cmd** and sign in to open **Overview**.

- **Tickets** lets staff filter and assign conversations, update priority, category and status, and record decisions. Customers receive a bell notification for public replies and decisions and can rate them in My tickets.
- **Knowledge gaps** lists unanswered and negatively rated chat questions. Use **Write article** to draft a guide. Keep personal information out of the published text. Publishing indexes the guide and moves the gap into Published. Unpublishing or deleting the linked guide reopens the gap.
- **AI settings** controls the minimum match score, generation instructions, provider and estimated USD per million tokens. Test connection requests the provider’s model list. Analytics exports a CSV for the selected local dates. Usage without a configured rate or returned token count is excluded from cost estimates.
- **Settings** manages the company name, support address, ticket categories and verification, invitation and reset email text. **Chat widget** manages embedding origins, welcome text and accent colour. Same-origin preview is always allowed.
- The local profile previews email links. Use real mail delivery for a shared deployment.

### Chat without switching roles

- Chat answers general questions briefly, cites published guides and asks one follow-up for ambiguous requests. Unanswered support questions and requests for a human, a refund or an account change offer a ticket draft. Only **Submit ticket** sends it. Refunds and account changes require staff review.
- Use the paperclip for a text PDF, DOCX, CSV, TXT, Markdown, PNG or JPEG. Press Send with an attached file and no text for a summary. Each file is limited to 3 MB. Text PDFs support up to 60 pages, and all extracted text is limited to 160,000 characters. Windows OCR can read text in images and some simple PDFs with one JPEG scan per page up to eight pages. It depends on installed recognition languages. Photographs and complex layout are not interpreted as a vision model would.
- Ask a follow-up while the file is selected. **View passage** shows the evidence. Choose **Detach file** for general chat. **My uploads** lists up to 100 recent supported files you uploaded to chat or tickets. A ticket attachment is also visible to the support team on that ticket. Chat-only uploads stay with the owner. Detaching does not delete the upload or chat history.
- Files are processed locally for each question. They never enter the shared article index or the training dataset. A cloud provider configured later can receive general questions and recent general conversation turns, so keep sensitive questions in the local profile.
- Choose **Yes** to close a question or **No** to record feedback. Staff can review non-file knowledge gaps. Private file questions stay out of ticket drafts. My tickets lists only submitted requests. Staff decisions record approval or refusal. External billing or account changes require a separate system.

### Knowledge and chat

Support staff can publish a shared article, Markdown file or text PDF in **Knowledge**. Everyone in the workspace can search and read it. When a question matches an article, Relay uses a short passage and links to the guide. The same library helps agents draft ticket replies. Updates take effect on publication without retraining the model. Private chat files stay separate.

Choose **New chat** to start without earlier context. **Show earlier messages** lets you browse saved turns. Ask about tickets, upcoming dates and India time for direct readings from your workspace. Enable **Public lookup** for a single public question. It can send the topic to English Wikipedia or the city to Open-Meteo. Keep personal details out. The control resets on success. Selected files stay local. There is no general news, markets or sports feed.

Chat gives a short explanation by default. Ask for more detail to expand an answer, or select **View passage** to read the supporting text.

### Policies and customer notifications

- Admins can use **Policies → Add policy** to publish a title and text for chat. Agents can read policies. Customers can ask in chat and see the relevant source without opening the staff dashboard. Confirm **Delete** to remove a company policy or a sample from future answers. Earlier chats stay intact.
- In demo mode, Relay can cite the fictional Cedar Lane Labs handbook when no matching company source is found. Sample entries are labelled separately.
- Admins can use **Calendar → Notify customers** to send an announcement, deadline or party invitation. Check the message and recipient count, then choose **Send notification**. All active, verified customers receive a portal alert. Dated notices also appear on customer calendars and trigger another alert at the specified time, even after the first is dismissed.
- **Calendar → New reminder** stays private. Times use India Standard Time. Reminder suggestions from chat stay drafts until you review and save them.
- A banner appears across the signed-in workspace at the event time. You can also choose an advance alert. Dismissing the advance alert still leaves the event alert scheduled. Missed reminders stay in **Due & upcoming** until dismissed or marked read. Use **Show past dates** to find older events.
- For desktop notifications, choose **Enable desktop alerts** in Calendar and allow notifications. With VAPID configured, supported browsers can receive alerts after the tab closes while the session is valid. Other configurations need an open workspace. Missed alerts remain in Relay.
- To receive alerts independently of Relay, export the event to your calendar app or save a copy in Google Calendar and check its alert settings. Copies do not sync later changes.

## Local open model and training

The prepared Windows installation uses [Qwen3 1.7B Q8](https://huggingface.co/Qwen/Qwen3-1.7B-GGUF) with a local [llama.cpp worker](https://github.com/ggml-org/llama.cpp/tree/master/tools/server) for streaming general answers. In AI settings, Mock selects the local path. A configured cloud provider overrides it. For a fresh Windows x64 checkout with the Python environment installed, run the following command in Relay, then reopen Relay.

```powershell
.\.venv\Scripts\python.exe backend/install_engine.py engine model
```

This downloads the CPU binaries and a 1.83 GB model into the ignored .runtime directory and verifies both downloads with SHA-256. No provider key is required. The first general answer loads the model. See [benchmark and final flow](docs/benchmarks/BENCHMARK.md) for actual results, limitations and retest instructions.

### Optional legacy training

To use the earlier fine-tuned adapter with the new engine installed, set RELAY_LEGACY_MODEL=1 before launch. Run **setup-local-ai.cmd** once from this directory on Windows with a working internet connection. Allow several GB of disk space and RAM. It creates .model-env (preferring Python 3.13), installs PyTorch, transformers and PEFT, downloads [Qwen2.5-0.5B-Instruct](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct), runs [LoRA fine-tuning](https://huggingface.co/docs/peft/en/quicktour) and launches Relay on success. No provider key is needed. The weights remain on the computer and are excluded from the repository. Subsequent launches use start-relay.cmd. Stop and restart Relay after retraining.

Training uses the questions and replies in backend/training/starter.json, with separate checks in backend/training/heldout.json. These are original teaching examples, not customer or analytics records. To change the training data, edit the approved questions and answer for each intent, keep evaluation questions separate and rerun setup-local-ai.cmd. Customer chat, ratings and uploaded documents are never used for automatic training. Live answers use retrieval and recent turns, not online updates to model weights.

The script trains rank-8 query and value adapters using assistant tokens only, with a single pass over the training set. It writes a versioned report and adapter under backend/training/weights, and updates active.json only when validation loss improves. The small holdout reuses answer targets and is a sanity check, not evidence of general accuracy. Review high-impact answers independently. The local model is small and may make mistakes. Inference runs in a separate offline worker. No user message is executed as code.

Without weights, the local helper uses a supervised intent classifier trained on the included examples, safe arithmetic, direct article quotes and extractive document search. It cannot generate unrestricted conversation. A configured live provider takes precedence over the local adapter for general questions. The built-in Mock setting uses the local adapter if installed or falls back to basic replies. Private files use only local processing. A per-answer label identifies the actual path.

## Live data and legacy demo

Customers see their own analytics. Staff see the active workspace. WebSockets check for changes roughly every two seconds, with a periodic workspace refresh as a fallback. Activity, rating counts and first response times come from stored events. Admin AI resolution counts explicit Yes responses divided by tracked questions, excluding clarification prompts. Legacy responses have no recorded outcome. Generation token counts are shown only when reported. Relay has no billing integration and does not display made-up costs.

RELAY_FIXTURES defaults to 0. Previous local demo users, tickets belonging to those users and unchanged starter articles are hidden without erasing any records. To examine the old demo separately, set RELAY_FIXTURES=1 only on a disposable, private DEMO=1 database. The sample accounts use the standard email and password form. Never use that combination for real users.

## Fresh checkout or ZIP

Use Python 3.13 or 3.14 and Node 22.21 or later. Run these commands in PowerShell from the Relay project root for a fresh installation. The template is copied only if no local configuration exists.

```powershell
if (!(Test-Path -LiteralPath .env)) { Copy-Item -LiteralPath .env.example -Destination .env }
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
npm --prefix frontend ci
npm --prefix frontend run typecheck
npm --prefix frontend run lint
npm --prefix frontend run build
.\start-relay.cmd
```

On macOS or Linux, create and activate a Python virtual environment, install the backend requirements and build the frontend. Run `python backend/launch.py` from the project root. The launcher applies database migrations before serving `frontend/dist/`.

For development with a separate Vite server, set ORIGIN in the root .env to the exact frontend URL. With the virtual environment activated, run `python -m alembic -c backend/alembic.ini upgrade head` and `python -m uvicorn api:app --app-dir backend --port 8417 --no-access-log` from the project root. Run `npm --prefix frontend run dev` in another terminal. Use the same hostname for both servers.

## Docker Compose

Follow [DEPLOY.md](DEPLOY.md) for the localhost Compose stack. Run `./scripts/compose-local.ps1` in PowerShell to build frontend assets, prepare missing secrets, and start Relay, Mailpit, Redis and PostgreSQL in WSL2. Use http://localhost:18417/login for the demo and http://localhost:8025 for captured email. No external mail relay is configured.

## Configuration and key sources

Keep .env outside source control. No provider credentials are required for Mock. Do not prefix secrets with VITE_. Restart the server after changing them.

| Variable | Source or purpose |
| --- | --- |
| OPENAI_API_KEY | [OpenAI API keys](https://platform.openai.com/api-keys) |
| GEMINI_API_KEY | [Google AI Studio](https://aistudio.google.com/apikey) |
| ANTHROPIC_API_KEY | [Claude Console](https://console.anthropic.com/settings/keys) |
| OLLAMA_URL | Install [Ollama](https://ollama.com/download), run it locally and pull the desired model. Use a trusted server URL without /api. On Docker Desktop the host service is generally reached at http://host.docker.internal:11434. No Ollama key is used. |
| GOOGLE_CLIENT_ID | [Google Cloud credentials](https://console.cloud.google.com/apis/credentials). Create a Web OAuth client and register the exact browser origin. This public client identifier enables Google Identity Services. No OAuth secret is needed for ID token verification. Leave blank to hide the option. |
| SMTP_HOST, SMTP_PORT, SMTP_FROM, SMTP_USER, SMTP_PASSWORD | Use the verified sender, STARTTLS endpoint and SMTP credentials from your email service. For example, [Amazon SES SMTP credentials](https://docs.aws.amazon.com/ses/latest/dg/smtp-credentials.html). Local Compose sends reset and invitation links to Mailpit. The standalone demo shows these links in the interface. |
| RELAY_EMAIL_CODE | Set to 1 in local Compose. Requires email codes for registration and password login. See [DEPLOY.md](DEPLOY.md) for the optional Gmail test recipient. |
| RELAY_DIRECT_SIGNIN | Set to 1 by the standalone Windows demo launcher. Only applies with DEMO=1 when email codes are off. |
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
- Both builds bundle Inter and lazy-load the 3D scene with a static fallback. The offline build uses an alternate data hook.

## Testing and project history

Install dependencies, install Chromium with `npx playwright install chromium` from `frontend/`, and run `python backend/verify.py` from the root inside the activated environment. It checks TypeScript, ESLint, pytest, Node assertions, Vitest, Vite production compilation, SQLite migrations and Playwright against disposable databases. Set CHANNEL=chrome to use an installed Chrome. The browser suites require ports 8193, 8195 and 8196. They write captures under screens. To run on a disposable demo separately set BASE_URL and use `node frontend/tests/e2e.cjs` or `node frontend/tests/screenshots.cjs`. The tests create users, send messages and change data, so never target a real deployment.

For the preinstalled offline environment only, the Windows launcher can pass Argon2id operations via stdin to the installed Python runtime containing cryptography. With a standard install it uses the project's cryptography module directly. RELAY_OFFLINE=1 selects the cached frontend profile and reports an explicit skip for an absent Vitest. See [the test report](docs/TEST-REPORT.md) for executed checks.

The source repository has a commit for each build stage. To inspect the history from the ZIP use `git clone Relay.bundle Relay-history`. See [FastAPI WebSockets](https://fastapi.tiangolo.com/advanced/websockets/), [pgvector SQLAlchemy](https://github.com/pgvector/pgvector-python#sqlalchemy), [TanStack Query](https://tanstack.com/query/latest/docs/framework/react/quick-start), [React Three Fiber](https://r3f.docs.pmnd.rs/getting-started/installation), [Vite](https://vite.dev/guide/), [Vitest](https://vitest.dev/guide/) and [Playwright](https://playwright.dev/docs/intro) for framework references.

# Relay test report

**25 December 2026 · Windows local profile · Demo data only**

The local implementation runs with SQLite, in-process rate counters, mock email and extractive mock AI. The evaluated bundle uses the offline frontend profile. This is a development acceptance report. It does not certify the production stack.

## Executed

| Check | Outcome | What it covers |
| --- | --- | --- |
| TypeScript 5.9 | Passed | Strict application check via tsc --noEmit |
| ESLint 9 | Passed | TypeScript ESLint recommended rules on src |
| pytest | 28 passed | API, permissions, sessions, schema, provider adapter, handbook and personal reminder tests |
| Node assertions | Passed | Role routing on Node 22.21 |
| Vitest | **Skipped** | Package unavailable locally. Test sources are included. |
| Vite 6.4.3 | Passed | Production compilation of the offline frontend |
| Alembic | Passed on SQLite | Migration into fresh, disposable databases |
| Playwright with installed Chrome | Passed | Multi-role workflow and layout checks |
| Desktop and mobile | 36 paired views and one mobile menu | Full-page PNG captures at 1440 × 960 and 360 × 800 viewport sizes |

## What was tested

The backend suite checks health and schema creation, allowed origin and CSRF headers, role checks, invitation and verification links, token replay, resets, logout everywhere, forced expiry, customer isolation, private notes, private attachment downloads, invalid file signatures, approval before resolving a refund, WebSocket subscription, KB upload/re-index/removal, citation and rating, uncertain or suspicious prompts, missing provider keys, stubbed model-list response parsing, source-backed handbook answers, private reminder ownership, notification timing and read state, and unsaved reminder suggestions. Stubbed provider contracts do not establish provider connectivity.

The Chrome workflows sign in with local customer accounts, ask for an invoice, check the source and submit feedback, use Ctrl+K, attach a text file to a new ticket and check that the agent can work on it. They verify that an unchanged suggestion cannot be sent through the interface, check a public response and staff-only note from the customer view, ask a question in the signed-in widget, and exercise admin model settings, the Mock connection, staff invitations and sign-up verification. The unseeded workflow also checks source-backed fictional handbook answers, opens a reminder draft from chat, saves and exports a private reminder, reviews its Google Calendar link, and removes it.

Screenshots cover landing, authentication, reset, verification, invite, error and 404 routes, customer and agent ticket views, conversation drafts, notifications, search, filters, empty states, knowledge, upload, edit, deletion confirmation, administration, analytics and the widget. Paired captures include a horizontal overflow assertion. Reduced motion is checked separately. Images contain only synthetic demonstration records. Open screens/index.html in the ZIP to review them.

## Stage record

| Stage | pytest passed | Other checks |
| --- | ---: | --- |
| Setup | 1 | TypeScript, lint, Node assertions, Vite and Chrome smoke |
| Database | 2 | Same checks plus SQLite migration |
| Authentication | 4 | Same local checks |
| Tickets | 5 | Same local checks |
| Chat and AI | 6 | Same local checks |
| Knowledge | 7 | Same local checks |
| Dashboards | 7 | Fixed lazy component prop typing and reran with a customer sign-in |
| Design and 3D | 7 | Corrected wrapping, editor overlap and alignment, then reran |
| Calendar and delivery | 28 | Extended flows, role revocation, isolation, handbook answers, private reminders and browser review |

Early browser checks exercised the available UI shell. Functional browser tests expanded once the workspaces existed. The environment had no usable npm or PyPI network access. Cached libraries and installed runtimes supported the local checks. Vitest was unavailable at every stage. No test was removed to make a run pass.

## Limits and follow-up

- The packaged frontend falls back to a local data hook, a shaded SVG/CSS hero and system fonts. The standard TanStack Query, React Three Fiber, drei, GSAP and Fontsource integrations are included in source but were neither installed nor exercised. The CSS envelope and empty-state paper stack are not WebGL scenes.
- Neither the full dependency installation nor Docker, PostgreSQL, pgvector or Redis ran here. The source includes their configuration. Dependency versions are not fully locked. Repeat verification in a connected environment before deployment.
- No provider keys, running Ollama, SMTP sender or Google client were supplied. Model selection uses mocked test responses. Live model compatibility, embedding migrations, quality, billing, real mail and Google login remain unverified. The model selector lists available models, which may include models unsuitable for chat.
- The assistant deliberately returns indexed excerpts and routes uncertainty to staff. It has no refund processor or account-management integration. Approval records a decision. Injection detection and relevance thresholds are heuristics and require evaluation on the intended corpus. The assistant can quote inappropriate content if it is published in the knowledge base.
- File validation and authorization were tested with text and invalid image data. Real PDF extraction, hostile document resilience, malware scanning, load testing, multi-browser coverage, a full keyboard and contrast audit, and cross-domain browser cookie restrictions were not verified. Use private test data only.
- The workspace returns a role-filtered snapshot, so pagination, background indexing, large-corpus performance and scaling need further work. The audit log shows the latest 200 records. The widget needs an authenticated customer session for inline answers.
- Local tooling warnings included a Starlette test client deprecation and a Vite notice about the fallback illustration being both static and dynamic in the offline build. Earlier runs logged an intermittent Windows connection reset during browser navigation and left a temporary SQLite file locked. The runner now owns the server worker directly, uses the Windows selector event loop in browser tests, and waits for shutdown. The final run exited successfully and removed its test databases.
- Port 8000 was already in use. The launcher uses 8417 or chooses another free loopback port for demo mode. Chrome connected successfully alongside the server. The independent in-app browser timed out. If a local link is unreachable, double-click start-relay.cmd in the prepared project directory and use the URL it prints.

## Sampled contrast

The ratios below were calculated from the CSS foreground and background pairs. The vermilion headline accent is reserved for large type. Other combinations here are body text or controls.

| Foreground | Background | Ratio |
| --- | --- | ---: |
| #171512 | #F4EFE6 | 15.91 to 1 |
| #625C52 | #F4EFE6 | 5.78 to 1 |
| #1F4D3A | #F4EFE6 | 8.41 to 1 |
| #CE3B23 | #F4EFE6 | 4.29 to 1 |
| #FFFFFF | #C63821 | 5.26 to 1 |
| #FFFFFF | #1F4D3A | 9.63 to 1 |
| #604006 | #F5DFAC | 7.18 to 1 |
| #71695E | #FFFDF7 | 5.31 to 1 |
| #AD341D | #F4EFE6 | 5.58 to 1 |
| #835907 | #F4EFE6 | 5.40 to 1 |

## Additions

The implementation includes a separate one-time token table, role-change session revocation, an account decision trail, forced attachment downloads, notification refresh if the socket is unavailable, a local startup script with free-port selection, an offline profile, an isolated browser test database, and a screenshot gallery. The local demo uses an eight-hour absolute session and does not send data to any live AI service unless you configure one.

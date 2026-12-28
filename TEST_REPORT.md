# Relay local QA report

**27 December 2026** · Windows · Playwright with Chrome · pytest with FastAPI TestClient · temporary SQLite

## Follow-up on sign-in and motion

The Docker Compose build now asks for a six-digit code after registration or password login. The results below cover this change. The earlier full-suite result follows separately.

| Check | Result | Evidence |
| --- | --- | --- |
| API and schema | PASS | [60 pytest cases](docs/qa/pytest.json), including expired and replayed codes, resend, attempt limits, reset revocation, SMTP failure and simulated Gmail routing. The schema assertion now checks all 14 table names and the sign-in challenge key. |
| Sign-in, registration and recovery | PASS | [Mailpit integration](docs/qa/compose.json) and [Chrome](docs/qa/compose-browser.json) covered all three roles, a new customer, a rejected code, password reset and logout. [Desktop](docs/qa/signin-code.png) and [360 px](docs/qa/signin-code-mobile.png) code entry screens. |
| Motion | PASS | [Chat shortcuts](docs/qa/3d-chat.png), [admin overview](docs/qa/3d-overview.png) and admin page headers rendered in Chrome. The test checked canvas changes on hover, Lenis and reduced-motion fallback. TypeScript, lint, build, browser end-to-end and metrics tests passed. |
| Automated accessibility | PASS for automated checks | [63 scans](docs/qa/accessibility.json) returned zero violations. Review 34 contrast results and two table header results manually. The code screen was tested separately in Chrome. |
| Live Gmail | NOT TESTED | No approved recipient or sender credentials were configured. Actual delivery was tested only in Mailpit. |

## Earlier full-suite result

**19 of 20 stages passed after targeted retesting.** The full run had 18 passes and two failures. The UI benchmark passed after waiting for the chat controls before inspecting fonts. The background push display check still fails. The run includes 53 passing pytest cases, 14 browser matrix cases, 24 benchmark questions and 8 additional AI assertions. See [retests](docs/qa/retests.json).

This run covers the local app only. The [inventory](docs/qa/INVENTORY.md) lists 28 page patterns including the fallback, 269 control declarations, icon imports, forms and server routes with 34 named POST actions. It was generated before exercising the app and refreshed with the build. Repeated rows use shared controls. The [browser log](docs/qa/browser.json) records visible controls by page and the [route log](docs/qa/browser-routes.json) maps observed methods, paths and response codes to browser suites. A control appearing in that log establishes visibility only.

I used an isolated build in `.local/qa-dist`, loopback ports and disposable databases. The browser runner verifies the SQLite path before starting. Test users included Sam Ellis (admin), Maya Rao (agent), Alex Chen and Sage QA (customers), plus another invited agent for concurrency. Demo mail stayed local. The tests used local Qwen3, local search and simulated providers. The separate Docker and Gemini checks are described below.

Severity is the impact if a case fails. PASS applies only to the behavior described. NOT TESTED identifies coverage still needed. Fixed cases show the result after retesting.

### Evidence

- [Suite outcomes and durations](docs/qa/suite.json) · [individual pytest results](docs/qa/pytest.json) · [Playwright assertions and control inventory](docs/qa/browser.json)
- [API regression cases](backend/tests/test_qa.py) · [browser matrix](frontend/tests/qa.cjs) · [additional controls](frontend/tests/controls.cjs) · [login to logout](frontend/tests/e2e.cjs)
- [Desktop overview](docs/qa/overview.png) · [tablet overview](docs/qa/overview-768.png) · [360px inbox](docs/qa/inbox-360.png) · [mobile profile](docs/qa/profile-mobile.png)
- [AI benchmark prompts, answers and times](docs/qa/benchmark-current.json) · [additional assertions](docs/qa/benchmark-current-extra.json) · [credential scan counts](docs/qa/scan.json)

## Docker deployment and integration checks

| Case | Status | Severity | Evidence |
|---|---|---|---|
| Local Docker Compose | PASS | High | Four healthy containers in WSL2 Ubuntu. Windows reached [Relay](http://localhost:18417/login) and [Mailpit](http://localhost:8025). An existing Python service occupied port 8417 and was left running. [Deployment guide](DEPLOY.md). |
| Demo roles, cookies and captured email | PASS | High | [Compose smoke](docs/qa/compose.json) used three roles, confirmed HTTP cookies and redeemed three Mailpit links for verification, reset and staff invitation. test_cookies_and_google also checked secure cookies outside demo. Synthetic accounts remain in the local Docker volume. |
| Live Google login and live email | NOT TESTED | High | Deferred by request. Google was disabled and no Google script loaded. Mailpit captured local mail. |
| Live Gemini | PASS | High | [Provider check](docs/qa/retests.json) discovered 12 eligible Flash models. gemini-flash-lite-latest answered 17 + 24 correctly using 18 tokens. The check used the configured key and verified Windows certificates. No customer data was submitted. The provider selection in the demo is unchanged. |
| Deployed graphics and role navigation | PASS | Medium | [Chrome smoke](docs/qa/compose-browser.json) verified a live WebGL canvas, Lenis initialization and role logins through logout. Three.js 0.180.0, GSAP 3.13.0 and Lenis 1.3.0 are installed. Custom GLSL provides animated glass and scan lines. |
| Web Push scheduling | PASS | High | test_push_delivery simulated the transport, checked advance and due events, deduplication, metadata-only notifications and opt-out. Subscription lifetime is tied to the login session. |
| Notification visibility after closing Relay | FAIL | High | [Five attempts](docs/qa/retests.json) with a simulated Chrome push. The worker received the payload and showNotification resolved. getNotifications returned an empty array. Desktop visibility remains unconfirmed. Stopped at the requested limit. |
| Browser fully exited and live push transport | NOT TESTED | High | Requires a real opted-in browser and OS background delivery. |
| Bounded local read load | PASS | High | [Load results](docs/qa/load.json) recorded 3,000 requests, 100 concurrent clients, one shared demo customer, 0 errors and 48 requests per second. Workspace p95 was 5.80 s, the maximum was 14.0 s. Other QA workloads ran concurrently. No performance threshold was specified. This does not establish production capacity. |
| Automated accessibility | PASS | High | [63 axe scans](docs/qa/accessibility.json) across desktop, mobile and a dialog. Validated search by keyboard, mobile menu and dialog focus return. Fixed focus restoration on close. Manual items include contrast on decorative backgrounds and empty table headers. |
| Online deployment | NOT TESTED | High | Local only by instruction. No cloud resources or domain created. |

## Cases

### 1. Sign-up and login

| Case | Status | Severity | Evidence and fix |
|---|---|---|---|
| Empty sign-up, missing name, malformed email | PASS | High | public-and-keyboard and test_bad_signup checked browser validation and HTTP 422. |
| Short, predictable, repeated-character and very long passwords | PASS | High | UI capped input at 128. API rejected 129 characters and weak samples. Fixed new-password validation in auth.py for registration, staff invite and reset. Existing logins stay compatible. |
| Duplicate address, wrong password and repeated attempts | PASS | High | Duplicate returned 409. Three wrong passwords returned 401 followed by a successful login. test_auth_throttle exercised the non-demo limiter locally with invalid forms and a controlled clock. Request 13 returned 429 and the next window reopened. |
| Reveal and hide password, keyboard sign-in | PASS | Medium | public-and-keyboard used Space to toggle the input type. auth-and-recovery submitted using Enter. |
| Sign-up, verification, blocked unverified session, forgot and reset | PASS | High | Local email link in browser and test_verify_reset_expired_replay_and_sessions. Reset invalidated the old password and other session. |
| Expired or reused verification, reset and invitation links | PASS | High | Expiry set in test DB. New links worked once. Invalidated links returned 400, including test_invite_expiration_and_reuse. |
| Google login handler | PASS | High | test_google_local_contract checked disabled configuration, rejected unverified email and created a customer for a mocked verified identity. |
| Real Google consent and inbox delivery | NOT TESTED | High | No external credentials or mail delivery in this run. |

### 2. Sessions and logout

| Case | Status | Severity | Evidence and fix |
|---|---|---|---|
| Refresh and expiry | PASS | High | auth-and-recovery retained the session after reload. test_invitation_role_revocation_and_expiry forced expiration in SQLite and checked access denial. |
| Single-device and all-device logout | PASS | High | test_wrong_credentials_and_single_session_logout preserved the second session. logoutAll invalidated both sessions. controls and e2e used the UI. |
| Back after logout and protected deep links | PASS | High | auth-and-recovery verified no workspace remained after Back and checked five logged-out URLs. A screenshot run caught ERR_ABORTED during logout. Replaced competing router navigation, session refresh and page reload with one location.replace in main.tsx. Standalone screenshots reran successfully. |

### 3. Permissions

| Case | Status | Severity | Evidence and fix |
|---|---|---|---|
| Customer and agent restrictions | PASS | Critical | role-and-id-routes, test_role_matrix and test_policy_lifecycle. Forbidden screens showed Page unavailable. Restricted API calls returned 403. Admin fields were absent from customer and agent state. |
| Another customer's ticket, messages or file | PASS | Critical | Customer B saw Ticket unavailable. The file and reply API returned 404. The other user's ticket was absent from state. See test_privacy_reopen_and_review, test_isolation_and_files and the extra benchmark. |

### 4. Customer

| Case | Status | Severity | Evidence and fix |
|---|---|---|---|
| Chat, new chat, earlier messages, copy, source and file citation | PASS | High | controls, message-and-network, live-chat and [citation](docs/qa/citation-mobile.png). Followed an article link and checked PDF page attribution. |
| Ticket submission, My tickets and explicit handoff | PASS | High | test_only_explicit_tickets_and_no_handbook_dashboard and controls. Ordinary chat and missing answers created no tickets. A review became a ticket after submission. |
| Valid upload, download and reuse | PASS | High | controls downloaded QA.txt, asked about its contents, detached it and selected it again. Fixed chat remounting when the ticket file query parameter was removed in main.tsx. |
| Invalid or oversized attachment | PASS | High | ticket-double-click-and-rating rejected an executable extension and 3,145,729 bytes. Server size check returned 422. test_bad_file_rolls_back covered failed parsing. |
| Ticket and widget ratings | PASS | Medium | Both ticket ratings and both widget votes submitted. Added visible confirmation for negative widget feedback in main.tsx. |
| Profile, reminders and notifications | PASS | Medium | profile-and-calendar, [live-chat](frontend/tests/live-chat.cjs) and [benchmark-ui](frontend/tests/benchmark-ui.cjs). Checked copy, cancel, saved edits, reminder creation, editing, filters, export, removal, due alert after reload, dismissal and read state. [Mobile reminder](docs/qa/reminder-mobile.png). |

### 5. Agent

| Case | Status | Severity | Evidence and fix |
|---|---|---|---|
| Inbox, filters and navigation | PASS | Medium | hundred-tickets and controls checked status, priority, category, assignment and queue links. |
| AI draft, edit and reply | PASS | High | Unedited suggestion disabled sending. The edited reply reached the customer. [Draft](docs/qa/draft-desktop.png). |
| Internal note isolation | PASS | Critical | e2e and test_ticket_security verified staff-only notes. A customer creating a note received 403. |
| Assignment, priority, category, status and reopen | PASS | High | ticket-double-click-and-rating assigned Maya, selected High and Technical, moved through Pending and Resolved and verified the customer's reply reopened it with priority preserved. |

### 6. Admin

| Case | Status | Severity | Evidence and fix |
|---|---|---|---|
| Overview versus DB | PASS | High | database-overview compared all four cards with SQL-backed fixture values computed in [qa_browser.py](backend/qa_browser.py). AI resolution displayed the empty denominator state. [Overview](docs/qa/overview.png). |
| Invitation, change role, deactivate and reactivate | PASS | High | admin-users accepted a mock invite, verified the role change revoked access, cancelled deactivation, then confirmed it and reactivated the fixture account. |
| Knowledge editor, upload, publish, unpublish, deletion and re-index | PASS | High | admin-knowledge uploaded Markdown, edited content, changed visibility, confirmed deletion and verified Index rebuilt. The extra benchmark checked edits reached the next answer. |
| Knowledge gaps | PASS | Medium | Opened Write article, saved a published answer and found it with the Published filter. |
| AI settings and model picker | PASS | High | admin-settings exercised both local model searches, connection tests, instructions, pricing and a threshold retained at 56% after reload. |
| Audit log | PASS | High | admin-users filtered by Sam Ellis and found the deactivation by action search. |
| Analytics and export | PASS | Medium | Full report and live analytics opened. Parsed the CSV for the SQL-derived open count and agent name. Invalid date range disabled export. |
| Company and widget | PASS | High | Saved company, support email, categories and template. Saved widget color, greeting and allowlist, copied embed code and asserted the response policy. Fixed a trailing space in the default frame-ancestors header in api.py that caused the HTTP server to reject the widget response. |
| Policy management | PASS | High | [portal](frontend/tests/portal.cjs) added a parking policy, verified a cited answer in the customer session, cancelled deletion, then confirmed it. Customers had no Policies navigation. [Policies](docs/qa/admin-policies.png). |
| Announcements, deadlines and parties | PASS | High | Independent signed-in customer received all three. Checked review, cancel, read, dismiss, mobile event navigation and lack of edit rights. [Admin composer](docs/qa/notify-customers.png) and [customer event](docs/qa/customer-event.png). |
| Nonzero AI resolution, cost and agent totals | PASS | Medium | The [supplemental metrics run](docs/qa/metrics.json) verified 1 resolved out of 2 eligible questions, one excluded clarification, $0.01150 across two priced calls, 4 assignments, 2 resolved tickets, 3 public replies, a positive rating of 100% and an empty date range. See [metrics assertions](frontend/tests/metrics.cjs). |

### 7. AI

| Case | Status | Severity | Evidence and fix |
|---|---|---|---|
| Known answer and source | PASS | High | The local benchmark passed 5 general, 5 live app data, 5 document and 9 support checks, plus 8 additional assertions. The local model smoke test required Qwen for two contextual answers and File search with a cited page for the PDF. |
| Leave policy and follow-up | PASS | High | test_leave_wording_and_policy_context checked the reported wording and spelling. The sample answer cited 18 days. An article fixture with 22 days took precedence. A plant question stayed outside policy lookup. [Sample answer](docs/qa/policy-answer-desktop.png). |
| Missing article and unclear question | PASS | High | test_ai_defensive_cases and benchmark-ui checked clarification, unknown-policy handling and a ticket offer. No ticket was submitted automatically. |
| Human handoff and refund approval | PASS | High | Human request offered handoff. Refund information used an article. Submitted refund required review, resolution before approval returned 409, and controls exercised Approve and Decline. |
| Instructions in messages and documents | PASS | High | test_ai_defensive_cases rejected the message request for hidden instructions and extracted the venue while ignoring the test document's conflicting line. Scope is these fixtures only. |
| Offline provider, invalid key and generation failure | PASS | High | Simulated connection failure and upstream 401 gave 502 with no fake key in the body. A forced local generation failure returned unavailable. Provider request contracts used mocks. |
| External feeds and real credential rejection | NOT TESTED | High | The live group used the clock, calendar and ticket data. These results cannot establish general accuracy on unseen questions. |

### 8. Security

| Case | Status | Severity | Evidence and fix |
|---|---|---|---|
| SQL input handling | PASS | Critical | test_privacy_reopen_and_review round-tripped SQL-like punctuation in a ticket subject as literal text and checked ownership. Limited input regression. |
| Script input handling | PASS | Critical | ticket-double-click-and-rating rendered an inert script-shaped subject literally and asserted zero script nodes inside the heading. |
| CSRF and origin | PASS | Critical | test_security, test_role_matrix and test_bad_origin_and_offline_provider checked absent or wrong tokens and an unrelated origin, including the streaming API. |
| Login rate limit | PASS | High | Controlled clock and local counter verified rejection and recovery. Distributed behavior was outside this run. |
| Frontend, logs and Git | PASS | Critical | [Scan](docs/qa/scan.json) found zero matches for the configured token patterns, zero tracked private env files and an ignored .env. Scanned reachable Git blobs, commit messages, staged changes, frontend and local QA build text and project logs. No secret values printed. |
| Exhaustive security or secret audit | NOT TESTED | Critical | These checks cover specific inputs and patterns. They do not certify all renderers, encodings, histories or deployment settings. |

### 9. UI and accessibility

| Case | Status | Severity | Evidence and fix |
|---|---|---|---|
| 360 × 800, 768 × 1024 and 1440 × 900 | PASS | Medium | responsive-and-accessibility checked document overflow across 30 route and role visits at three widths. [Screenshot runner](frontend/tests/screenshots.cjs) also exercised mobile menus, dialogs, drafts and search. |
| Icon names, tooltips and contrast | PASS | Medium | Checked visible SVG links and buttons for native titles. Added missing titles for brand, sort, navigation, profile and file actions. Desktop axe checks covered color contrast, button and link names, labels and select names after fonts and motion settled. No reported violations in that set. |
| Keyboard interaction | PASS | High | Tab, Enter, Space, Escape and Ctrl+K exercised navigation, password controls, submission and dialogs. |
| Every conditional control, keyboard-only path and tooltip hover | NOT TESTED | Medium | The source inventory includes dynamic and repeated controls. Some links were inspected or opened by URL. The tests cannot establish a click, hover and keyboard path for every variant. |
| Reduced motion, fallback without WebGL and interactive 3D | PASS | Medium | Fixed reduced motion in Terminal.tsx to use a decoded still image without a canvas. Tested Chrome with WebGL disabled separately. benchmark-ui exercised the interactive scene and persisted motion preference. |
| Emoji and color preferences | PASS | Low | Visible text audit checked pictographs. Inspected gradient definitions and scanned 186 distinct source hex colors. No named blue or purple family matches or saturated hues from 200° through 305° at HSV saturation ≥ 15%. Replaced purple accent and dark profile and terminal fills. Masks and transparent shadows remain. Image pixels and arbitrary user content were outside the scan. |
| Loading, empty, error, retry, unknown route | PASS | Medium | Delayed 503 showed a loader and error. Retry restored the profile. Empty search and 404 reload/home worked. Checked page exceptions. |

### 10. Speed and reliability

| Case | Status | Severity | Evidence and fix |
|---|---|---|---|
| Double submit | PASS | High | A ticket double-click produced exactly one HTTP submission. Desk.tsx now locks submission synchronously while attachment processing and sending are pending. |
| Two agents on one ticket | PASS | High | test_two_agent_replies submitted from two distinct agent sessions concurrently. Both replies and the original customer message were present. |
| Lost network and slow AI | PASS | High | Aborted chat preserved the question. A retry delayed by 1.3 seconds showed sending state and disabled Send until completion. Real local generation and streaming ran separately. |
| 100 tickets | PASS | Medium | 94 generated tickets plus six fixtures gave ten pages. Checked next, previous, 50 rows, sortable headings, search and filters. This measures functional behavior at that size, with no throughput target. |
| Conflicting simultaneous field edits, replay and sustained load | NOT TESTED | High | Parallel replies do not test competing assignment changes. A UI guard cannot guarantee server-side deduplication after a network replay. |

## Retest notes

- The first combined run caught the intermittent logout navigation failure. The logout screenshot sequence passed on its own after the fix. The fresh full run included that sequence, customer recovery, the Back button and repeated staff and customer sign-outs.
- Corrected outdated screenshot selectors, role landing paths and the model smoke test's expectations. The old smoke test expected no ticket property and Qwen on every response. The updated test requires an explicit null ticket and no tickets in customer state, Qwen for the two general turns, and local File search with matching PDF content and page 1 for the attachment. This changes which response shape and file engine the test accepts.
- Earlier harness issues included non-unique selectors, login timing, the limiter's demo switch, repeated state fetches during outage simulation and contrast readings during fade-in. Assertions now wait for settled UI or the specific response. Files prefixed `failure-` in the evidence directory are earlier diagnostic screenshots. See browser.json for the final status.
- The push display check reached five attempts. TypeScript, ESLint, the build, Node checks and Vitest ran alongside the functional suites. The build warned about bundle size and the Python test client emitted a dependency deprecation warning.

## Local reproduction

From the Relay directory in PowerShell, with the project's local environment, Chrome, Playwright and local Qwen weights installed, run

```powershell
. ./scripts/env.local.ps1
$env:RELAY_OFFLINE='0'
.\.venv\Scripts\python.exe backend\qa_suite.py
```

The runner uses local QA dependencies including axe-core and Vitest under `.local/qa-tools` and google-auth and requests under `.local/qa-python`. The [suite runner](backend/qa_suite.py) accepts stage names for targeted checks. Temporary SQLite data disappears after the tests. The Compose demo uses a separate persisted database.

## What remains broken or unverified

The push display assertion remains unresolved. The full run stopped retrying it at five failures. High concurrent read latency is a concern.

1. Verify push display on a real device with the tab closed and the browser fully exited. Check live Google consent and external email only when approved. Re-enable desktop alerts after signing in again.
2. Walk each conditional modal and dynamic menu using only a keyboard and a screen reader. Inspect focus, tooltip visibility, clipping, image colors and touch targets on physical devices. Only Chrome was exercised.
3. Test concurrent edits to the same assignment or status, retries after a response is lost and sustained traffic with the intended staging database and distributed limiter. No production system was tested.
4. Review any environment-specific secret storage and access controls separately. Pattern matching cannot rule out credentials outside the scanned sources.

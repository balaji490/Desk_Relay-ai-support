# Relay product review

I recommend focusing Relay on three jobs. Help someone find a reliable answer, get help from a person when needed, and remember what to do next. This plan assumes the current Windows installation and a team supporting signed-in users.

This is a source review and a proposed backlog. The comparison uses public repositories and product documentation. The acceptance criteria below describe future behavior.

## What comparable products do

| Product | Workflow worth adapting |
| --- | --- |
| [Chatwoot on GitHub](https://github.com/chatwoot/chatwoot) | Agents receive the conversation when a bot hands it over. Captain groups recurring questions for staff to review as potential FAQs. [Handoff](https://www.chatwoot.com/features/chatbots) · [FAQ review](https://www.chatwoot.com/hc/user-guide/articles/1738101609-creating-an-faq-with-captain) |
| [AnythingLLM on GitHub](https://github.com/Mintplex-Labs/anything-llm) | A document query can report that the material lacks an answer. Users can also choose a broader conversation. [Chat modes](https://docs.anythingllm.com/features/chat-modes) |
| [Frappe Helpdesk on GitHub](https://github.com/frappe/helpdesk) | Customers and agents have separate views. Support teams can assign work by issue type, priority or workload and track response deadlines. |
| Intercom Fin | Teams preview how tone and length affect replies, then compare answers across a set of questions. [Answer settings](https://www.intercom.com/help/en/articles/13177409-customize-fin-ai-agent-tone-of-voice-and-answer-length) · [Batch testing](https://www.intercom.com/help/en/articles/10521711-batch-test-fin-ai-agent) |
| Todoist | Users can check notification delivery immediately and choose reminder channels. [Notification troubleshooting](https://www.todoist.com/help/todoist/troubleshooting/troubleshoot-notifications-not-received-from-todoist-OKO3ezsK) · [Reminders](https://www.todoist.com/help/todoist/features/introduction-to-reminders-9PezfU) |

## First release

1. **Make initial setup clear.** [Account setup](../backend/auth.py) creates an administrator from environment settings. [Workspace visibility](../backend/visibility.py) hides legacy demo accounts. Offer a one-time setup command run by the local operator. Show whether an active administrator exists and let the operator create one when needed. Keep public sign-up for customers. Success means the owner can sign in, invite an agent and publish the first article without using sample accounts.

2. **Make reminders dependable.** [Alert rendering](../frontend/src/ReminderAlerts.tsx) selects the first unread reminder. Present every due item in a list with individual Snooze and Dismiss actions. Add Send test notification and a visible permission status. Let users see the next alert time before saving. Two simultaneous reminders must both be reachable immediately, and dismissing one must leave the other alone.

   For this Windows installation, consider an optional Windows helper that registers alerts on save and cancels them on edit or deletion. Windows supports delivery after an app exits, with a five-minute delivery window. Keep the missed-reminder list for longer shutdowns. [Windows scheduled notifications](https://learn.microsoft.com/en-us/windows/apps/develop/notifications/app-notifications/app-notifications-scheduled)

   For a hosted edition, a scheduler on a running server could deliver Web Push to a service worker. An open-tab timer alone cannot provide that behavior. [MDN background operation](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Offline_and_background_operation)

3. **Keep the question when asking a human.** [Chat and tickets](../frontend/src/Desk.tsx) clears the composer after sending, then uses the composer for the ticket draft. Prefer any new draft, otherwise start with the last question. Offer a preview with the relevant answer and source. Let the user choose which excerpts or files to share. Create the ticket only on submission and link it back to chat.

4. **Make answer sources clear.** [Conversation routing](../backend/conversation.py) can fall back to the [fictional handbook](../backend/agenda.py) when a shared guide is missing. Keep Cedar Lane in a sample workspace. For real policy questions, cite an approved source or explain what is missing and offer a handoff. Keep replies short and offer Show more. A question about leave in an empty workspace must never return sample entitlements.

## Next release

- **Knowledge.** Replace the fixed 900-character cuts in [indexing](../backend/knowledge.py) with heading and paragraph boundaries. Preserve page or section information. Add draft, preview, publish, owner and last-reviewed date. Let agents turn repeated unresolved issues into a draft after removing private details.
- **Chat.** Add New chat and named conversations. [History](../backend/conversation.py) currently returns the last 60 messages in a single stream. Keep selected files scoped to their conversation and make the current source visible above the composer.
- **Quality.** Maintain a short set of approved questions covering known answers, missing information, follow-ups and conflicting sources. Record factual accuracy, source correctness and response time before changing the model. One previous local run incorrectly described Python tuples as unordered and unindexable. Tuples are ordered sequences that support indexing. [Python documentation](https://docs.python.org/3/tutorial/datastructures.html#tuples-and-sequences)
- **Support operations.** Track handoffs, user-confirmed resolutions, reopened tickets and overdue first replies. [Current totals](../backend/tickets.py) count answers. Keep that metric separate from resolution. Add automatic assignment once queue volume warrants it.

## Simplify the interface

| Audience | Primary navigation | Move elsewhere |
| --- | --- | --- |
| Customer | Chat, My tickets, Calendar, Help center | Put New ticket in My tickets, policies in Help center, and Profile in the account menu. Move model details and token counts to admin diagnostics. |
| Agent | Inbox, Knowledge, Calendar | Keep private notes, suggestions and assignments inside the ticket. |
| Administrator | Agent tools plus Team, Reports, Settings | Group model configuration, indexing, widget setup and the audit log under Settings. |

Keep private file chat, citations, explicit review before saving reminders, and the existing calendar exports. Defer additional model providers and messaging channels until the first release works end to end.

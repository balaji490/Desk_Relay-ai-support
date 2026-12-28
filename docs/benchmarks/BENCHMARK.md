# Relay answer benchmark and final flow

These historical results predate the move to explicit ticket submission. The updated version passed **24 of 24** fixed checks. The earlier version passed **16 of 24**. These are development checks on synthetic records. They cannot predict accuracy across all customer questions.

| Area | Earlier | Updated | Earlier median | Updated median |
| --- | ---: | ---: | ---: | ---: |
| General and arithmetic | 2/5 | 5/5 | 15.679 s | 1.028 s |
| Current workspace records and date | 2/5 | 5/5 | 2.582 s | 0.011 s |
| Private document | 4/5 | 5/5 | 1.599 s | 0.012 s |
| Guides and support | 8/9 | 9/9 | 0.019 s | 0.013 s |

The full 24 answers took 162.44 s before and 6.98 s after. Each time measures the backend call through database commit. Each run includes a first model load. The first general response took 32.73 s before and 3.02 s after. Browser rendering, registration, public API traffic and fixture setup are excluded. Most updated questions use direct lookups. The general group includes one calculator question. This was one run per version on the same computer, with possible cache and load differences.

[Earlier answers](benchmark-before.json) · [Updated answers](benchmark-after.json) · [Eight additional checks](benchmark-extra.json) · [Runner](../../backend/benchmark.py)

## Why the changes matter

- After the same ticket changed from Pending to Resolved, the earlier version still returned Pending. Relay now reads the signed-in customer’s ticket on each question.
- The earlier model gave Florence for Italy’s capital and contradicted itself about ice density. Qwen3 returned Rome and a one-sentence explanation of buoyancy. A small local model can still be wrong.
- The follow-up about an opened device previously produced a made-up phone number. Relay now quotes the repair restriction from the same published article.
- A question about an absent keynote speaker previously opened a ticket. Relay now explains when a selected file lacks the answer. A user can explicitly request help without attaching the private file.
- The extra Chrome exercise initially misread a question about leaves as leave policy. After narrowing the rule, the general answer arrived in 28 chunks. It mentioned chlorophyll but did not fully explain reflected green light. This illustrates why passing a keyword check does not establish answer quality.

## Final flow

1. Sign in and ask a question. **New chat** resets context while retaining earlier messages.
2. A request for a human offers an editable ticket draft. Refund and account-change requests require review. Posting a message cannot move money or change an account. An unclear question gets one clarification.
3. A selected document takes priority for file questions. Relay shows the supporting passage or reports missing evidence. Ticket, clock and calendar questions use current workspace records. Reminders stay drafts until saved.
4. For a public topic, turn on **Public lookup** for that message. Results include a link and retrieval time. Current weather is a local-time estimate. English Wikipedia supplies topic summaries. There is no unrestricted web search or live news, sports or market feed. Two separate connectivity checks returned weather for Hyderabad and a Wikipedia summary for photosynthesis.
5. For company questions, Relay searches published guides and cites the relevant passage. In the demo a relevant fictional policy can be cited. Missing information offers a ticket draft. A general question streams from the local model in the main chat.
6. **Yes** closes the question. **No** records feedback. Only **Submit ticket** creates a ticket. The agent replies or reviews the request. Customers receive updates and can rate the result. Staff review knowledge gaps, write or update an article, publish it and recheck the original question. Sign out from the workspace menu.

## Product comparison

| Reference | Design choice in Relay |
| --- | --- |
| [Chatwoot Captain](https://app.chatwoot.com/hc/user-guide/articles/1738101283-captain-_-introduction) uses shared support knowledge and human handoff. | Show the published guide, keep private documents separate, and route unanswered support questions to the team. |
| [Open WebUI](https://docs.openwebui.com/features/web-search/) offers a search control in chat. | Make external lookup visible and opt in for each question. Show retrieval time and source. |
| [llama.cpp server](https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md) supports streaming responses. | Display real local output as it arrives. Save the final answer and its source after successful completion. |
| [Open-Meteo](https://open-meteo.com/en/docs) supplies model-based weather data. | Show the matched city, country, temperature, humidity and local estimate time. |

This comparison reviews documented features. The timing and pass counts above measure Relay only.

## Repeating the checks

Use a temporary database through the supplied runners. From the prepared Windows workspace, build the UI and run the following commands.

```powershell
if (Test-Path ./scripts/env.local.ps1) { . ./scripts/env.local.ps1 }
npm --prefix frontend run build
.\.venv\Scripts\python.exe backend/benchmark.py current
.\.venv\Scripts\python.exe backend/benchmark_ui.py
```

The first runner uses matching keywords, excluded phrases, expected sources and ticket behavior. The additional checks cover another customer’s record, unavailable live feeds, policy versus action, negative feedback, re-indexing, file priority and private handoff. The browser runner signs up a temporary customer, checks desktop and mobile widths, checks streamed text against the saved response, checks policies, explicit ticket submission and profile changes and waits for a real reminder. The alert remained on reload until dismissed. Desktop operating-system notification delivery was outside the browser check. Keep Relay open and enable desktop alerts in Calendar.

The before file preserves the original run. Re-running the current code with the old model alone would still use the updated routing.

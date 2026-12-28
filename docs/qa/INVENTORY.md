# Relay QA inventory

Source declarations, including shared and conditional controls. Repeated controls are listed once per declaration. See TEST_REPORT.md for results.

## Pages

Public and account routes include /, /login, /signup, /forgot, /verify, /reset, /invite, /widget, /error and the unmatched path. Detail routes include /tickets/:id and /knowledge/:id.

- /overview · Overview · LayoutDashboard
- /chat · Chat · MessageSquare
- /calendar · Calendar · CalendarDays
- /policies · Policies · FileText
- /new · New ticket · Ticket
- /tickets · My tickets · Ticket
- /inbox · Tickets · Inbox
- /knowledge · Knowledge base · BookOpen
- /gaps · Knowledge gaps · BookOpenCheck
- /analytics · Analytics · ChartColumn
- /team · Users · Users
- /audit · Audit log · ScrollText
- /settings · AI settings · Cog
- /embed · Chat widget · Code2
- /company · Settings · SlidersHorizontal
- /profile · Profile · UserRound

## Server routes

- GET /api/health
- GET /api/me
- POST /api/chat-stream
- POST /api/{action}
- GET /relay-worker.js
- GET /widget
- GET /{path:path}
- GET /api/files/{i}
- GET /api/state
- WEBSOCKET /api/events
- GET /assets/*

### POST actions

- /api/active
- /api/addPolicy
- /api/announce
- /api/article
- /api/chat
- /api/company
- /api/delete
- /api/deletePolicy
- /api/forgot
- /api/google
- /api/index
- /api/invite
- /api/inviteStaff
- /api/login
- /api/logout
- /api/logoutAll
- /api/models
- /api/profile
- /api/publish
- /api/push
- /api/rate
- /api/read
- /api/reminder
- /api/removeReminder
- /api/reply
- /api/reset
- /api/role
- /api/settings
- /api/signup
- /api/suggest
- /api/ticket
- /api/update
- /api/verify
- /api/widget

## Admin.tsx

Icons include UserPlus, Cpu, Pencil, Trash2, Upload.

- L17 · Link · All articles
- L18 · Header · {a?a.title:'Knowledge base'}
- L19 · Btn · Edit · {Pencil}
- L19 · Btn · {a.published?'Unpublish':'Publish'}
- L19 · Btn · "Delete article" · {Trash2}
- L19 · Btn · Re-index
- L19 · Btn · Upload · {Upload}
- L19 · Btn · New article
- L20 · Grid · "articles"
- L22 · Link · {x.title}
- L25 · Btn · {x.published?'Unpublish':'Publish'}
- L26 · Modal · {edit.upload?'Upload article':a?'Edit article':'New article'}
- L26 · form · {edit.gap&& Question for review · {gap?.question} } Title {edit.upload? PDF or Markdown · up to 3 MB
- L36 · input · "title"
- L37 · input · "file"
- L37 · textarea · "body"
- L38 · select · "publish"
- L39 · Btn · Save article
- L40 · Modal · "Delete this article?"
- L40 · Btn · Delete permanently
- L49 · Header · "Knowledge gaps"
- L50 · Grid · "gaps"
- L52 · Link · # {g.ticket}
- L53 · Link · {g.state} →
- L53 · Link · Write article
- L54 · select · "Gap status"
- L62 · Header · "Analytics"
- L70 · Header · "Audit log"
- L71 · Grid · "actions"
- L73 · select · "Filter by user"
- L74 · input · From since(e.target.value)}/
- L74 · input · Through until(e.target.value)}/
- L77 · Header · "Users"
- L77 · Btn · Invite staff · {UserPlus}
- L78 · Link · All users
- L79 · Grid · "users"
- L80 · select · {p.name+' role'}
- L81 · Btn · {p.active?'Deactivate':'Reactivate'}
- L82 · Modal · "Deactivate account?"
- L82 · Btn · Cancel
- L82 · Btn · Deactivate account
- L83 · Modal · "Invite staff"
- L83 · a · Local mock email · Accept invite
- L83 · form · Work email Role agent admin Send invite
- L83 · input · "email"
- L83 · select · "role"
- L83 · Btn · Send invite
- L92 · select · {['Mock','Gemini','OpenAI','Anthropic','Ollama'].filter(x=!embed||x!=='Anthropic').map(x= {x} )}
- L93 · input · "Search models…"
- L93 · Btn · "Choose model" · {Cpu}
- L94 · Btn · {x}
- L95 · Btn · Test connection
- L99 · form · Answer preferences Confidence threshold · {Math.round(form.threshold*100)}% set({...form,threshold:+
- L99 · Header · "AI settings"
- L102 · input · Confidence threshold · {Math.round(form.threshold*100)} % set({...form,threshold:+e.target.value/100
- L104 · textarea · Instructions for generated answers set({...form,instructions:e.target.value})}/
- L105 · input · "Leave blank for unknown"
- L106 · Btn · Save settings
- L110 · form · Company name Support email Ticket categories · one per line The first category is selected on new ti
- L118 · Header · "Settings"
- L119 · input · "company"
- L120 · input · "supportEmail"
- L121 · textarea · "categories"
- L123 · textarea · {key+'Mail'}
- L124 · Btn · Save workspace
- L130 · Header · "Chat widget"
- L132 · form · Accent colour paint(e.target.value)}/ Welcome message greet(e.target.value)}/ Allowed websites One H
- L140 · input · "color"
- L141 · input · "welcome"
- L142 · textarea · "origins"
- L143 · Btn · Save widget
- L145 · textarea · "Embed code"
- L145 · Btn · Copy embed code

## Auth.tsx

- L22 · Brand · Good to see you. Your chats, guides and reminders are here.
- L24 · a · Local mock email · Open link
- L26 · form · {['signup','invite'].includes(kind)&& Full name } {['login','signup','forgot'].includes(kind)&& Emai
- L27 · input · "name"
- L28 · input · "email"
- L29 · Password · Password
- L30 · Link · Forgot password?
- L31 · Btn · {busy?'Please wait…':({login:'Log in',signup:'Sign up',forgot:'Send reset link',reset:'Save password
- L32 · Google · Google
- L33 · Btn · {role}
- L35 · Link · Create account
- L35 · Link · Back to log in

## Desk.tsx

Icons include Copy, ThumbsUp, ThumbsDown, Headset, Send, Globe2, Plus, Clock3, BookOpen, CalendarDays, ListFilter, Ticket, Paperclip, Pencil, X, LogOut, MessageSquare.

- L17 · Btn · {score===1?'Yes':'No'}
- L18 · Btn · {n===1?'Helpful':'Not helpful'} · {n===1?ThumbsUp:ThumbsDown}
- L65 · Link · View ticket # {s.caseId}
- L66 · Link · Open Knowledge
- L67 · Link · Review reminder
- L68 · Link · Open calendar
- L69 · Btn · Log out · {LogOut}
- L70 · Link · My tickets
- L71 · Link · Open profile
- L72 · Link · {s.action==='review'?'Request review':'New ticket'}
- L73 · Btn · Choose a file · {Paperclip}
- L80 · Btn · New chat · {Plus}
- L81 · Btn · Ask a human · {Headset}
- L83 · Btn · Show earlier messages · {Clock3}
- L89 · Btn · Read a file · {Paperclip}
- L90 · Btn · Deadlines · {CalendarDays}
- L91 · Btn · Guides · {BookOpen}
- L92 · Btn · My tickets · {MessageSquare}
- L98 · Btn · "Copy answer" · {Copy}
- L102 · a · Source · {s.title} ↗
- L104 · Link · Source · {s.title}
- L105 · details · View passage {s.quote}
- L105 · summary · View passage
- L106 · a · {s.title}
- L108 · details · View passage {s.quote}
- L108 · summary · View passage
- L109 · Btn · Ask about this file
- L116 · form · {error&& {error} } {file||current? Using {file?.name||current?.name} choose(null)}/ :null} {online&&
- L118 · Btn · "Detach file" · {X}
- L120 · textarea · "Message"
- L122 · input · {const f=e.target.files?.[0];e.target.value='';if(f){if(f.size3145728){notify('Choose a file up to 3
- L123 · Btn · "Attach file" · {Paperclip}
- L124 · Btn · Public lookup · {Globe2}
- L125 · Btn · My uploads
- L126 · Btn · "Send" · {Send}
- L129 · Modal · "My uploads"
- L129 · Btn · {f.name} · {Paperclip}
- L130 · Modal · "Log out?"
- L130 · Btn · This device
- L130 · Btn · All devices
- L135 · select · {items.map(x= {x} )}
- L143 · Header · {staff?'Tickets':'My tickets'}
- L143 · Link · "New ticket"
- L144 · Link · Show all tickets
- L145 · Btn · Filters · {ListFilter}
- L147 · Grid · "tickets"
- L148 · Link · {t.number} · {t.subject}
- L178 · Link · Back to {staff?'inbox':'my tickets'}
- L179 · Header · {t?t.subject:'New ticket'}
- L182 · select · Unassigned {data.people.filter((p:Row)=p.role!=='customer'&&p.active).map((p:Row)= {p.name} )}
- L183 · Btn · {x==='Approved'?'Approve':'Decline'}
- L184 · a · "Download attachment"
- L184 · Link · "Ask Relay about this file"
- L185 · form · {!t&&select("Category",data.company.categories,category,categorize)} {!t&& Subject title(e.target.va
- L187 · input · Subject title(e.target.value)} maxLength={120}/
- L188 · Btn · Reply
- L188 · Btn · Internal note
- L188 · Btn · Suggest reply · {Pencil}
- L189 · textarea · "Write a message…"
- L191 · Attach · {note?'Save note':t?'Send reply':'Submit ticket'}
- L191 · Btn · {note?'Save note':t?'Send reply':'Submit ticket'} · {Send}

## Grid.tsx

Icons include ChevronLeft, ChevronRight, ArrowUpDown, Search.

- L19 · input · {'Search '+name}
- L21 · button · {'Sort by '+c.title}
- L25 · select · "Rows per page"
- L26 · Btn · "Previous page" · {ChevronLeft}
- L26 · Btn · "Next page" · {ChevronRight}

## Landing.tsx

Icons include ArrowUpRight, ArrowRight, BookOpen, CalendarDays, MessagesSquare.

- L35 · Brand · {!user&& Log in } {user?'Workspace':'Get started'}
- L36 · Link · Log in
- L37 · Link · {user?'Workspace':'Get started'}
- L44 · Link · {user?'Open workspace':'Log in to Relay'}
- L45 · Link · Create account
- L49 · Link · {name}

## main.tsx

Icons include LayoutDashboard, BookOpenCheck, SlidersHorizontal, Bell, Search, LogOut, Inbox, Ticket, MessageSquare, BookOpen, ChartColumn, Users, Settings as Cog, Menu, X, ScrollText, Code2, CalendarDays, FileText, UserRound, type LucideIcon.

- L26 · Brand · {text} Go home location.reload()}Reload
- L26 · a · Go home
- L26 · Btn · Reload
- L35 · Modal · "Search Relay"
- L35 · input · "Search"
- L35 · Link · {kind} {label}
- L50 · Btn · Retry
- L73 · Brand · {admin&& {data.company.company} · Admin } {links.map(([key,label,Icon])= {label} )} {user.name} {use
- L73 · NavLink · {label}
- L73 · Link · {user.name} {user.role}{me.demo?' · Local demo':''}
- L73 · Btn · "Log out" · {LogOut}
- L74 · Btn · "Menu" · {panel==='menu'?X:Menu}
- L74 · Btn · "Search" · {Search}
- L74 · Link · "Profile"
- L74 · Btn · "Notifications" · {Bell}
- L77 · Modal · "Log out?"
- L77 · Btn · This device
- L77 · Btn · All devices
- L79 · Modal · "Notifications"
- L79 · Btn · Mark all read
- L83 · Btn · Mark as read
- L84 · Link · {n.text}
- L102 · a · {w.company}
- L105 · a · Source · {reply.source.title}
- L107 · a · View ticket # {reply.ticket}
- L108 · Btn · Yes
- L108 · Btn · No
- L111 · form · Message set(e.target.value)} required/ Send
- L111 · input · Message set(e.target.value)} required/
- L111 · Btn · Send
- L112 · a · Ask a human
- L112 · a · Open secure chat
- L113 · a · {w.supportEmail}

## Profile.tsx

Icons include ArrowUpRight, CalendarDays, Check, Copy, LogOut, Monitor, Ticket, UserRound, Wind.

- L33 · form · Personal details Display name rename(e.target.value)} maxLength={70} required/ Email address {user.e
- L40 · input · "name"
- L42 · Btn · "Copy email address" · {Copy}
- L44 · Btn · Save changes · {Check}
- L45 · Btn · Cancel
- L50 · Link · {staff?'Assigned to me':'My tickets'}
- L51 · Link · "Upcoming dates"
- L54 · button · "Reduce motion"
- L61 · Btn · Log out · {LogOut}
- L62 · Btn · Log out all devices
- L64 · Modal · "Log out all devices?"
- L65 · Btn · Cancel
- L65 · Btn · Log out everywhere

## ReminderAlerts.tsx

Icons include BellRing.

- L57 · Btn · {active?'Turn off desktop alerts':'Enable desktop alerts'} · {BellRing}
- L110 · Link · {text}
- L110 · button · {text}
- L111 · Btn · Dismiss

## Reports.tsx

Icons include Download, ArrowUpRight.

- L70 · Header · {overview?'Overview':'Analytics'}
- L71 · Link · "Full report"
- L71 · Btn · Export CSV · {Download}
- L72 · input · From start(e.target.value)}/
- L72 · input · Through end(e.target.value)}/
- L78 · Link · Open knowledge gaps {gaps}
- L78 · Link · Unassigned tickets {data.tickets.filter((t:Row)=!t.agent&&t.status!=='Resolved').length}
- L78 · Link · Awaiting approval {data.tickets.filter((t:Row)=t.approval==='Pending').length}
- L83 · Grid · "agents"

## Schedule.tsx

Icons include CalendarPlus, Download, Pencil, Trash2, Plus, Send, Megaphone, FileText.

- L44 · Btn · {'Delete '+s.title} · {Trash2}
- L48 · Link · {'Review '+ev.title}
- L51 · Header · "Policies"
- L52 · Link · Calendar
- L53 · Btn · Add policy · {Plus}
- L55 · input · "Search policies"
- L65 · Modal · "Add policy"
- L66 · form · Policy title Policy text Relay can use this policy in customer answers as soon as you add it. Add po
- L71 · input · "title"
- L72 · textarea · "body"
- L74 · Btn · Add policy
- L74 · Btn · Cancel
- L77 · Modal · "Delete policy?"
- L79 · Btn · Cancel
- L80 · Btn · Delete policy
- L95 · Modal · {review===undefined?'Notify customers':'Review notification'}
- L96 · form · {count?'To '+audience(count):'No active customers to notify'} Notification type choose(e.target.valu
- L98 · select · {['Announcement','Deadline','Party'].map(t= {t} )}
- L100 · input · "What should customers know?"
- L101 · textarea · "Share details, location or instructions"
- L102 · input · Date and time (IST) {kind==='Announcement'?' · Optional':''} setDate(e.target.value)}/
- L104 · Btn · Review notification
- L104 · Btn · Cancel
- L108 · Btn · Send notification · {Send}
- L111 · Btn · Back
- L127 · Header · "Calendar"
- L128 · Btn · Notify customers · {Megaphone}
- L129 · Btn · New reminder · {CalendarPlus}
- L132 · Btn · {x}
- L133 · Btn · {past?'Hide past dates':'Show past dates'}
- L134 · Link · View sample dates
- L139 · Btn · Export .ics · {Download}
- L140 · a · "Review in Google Calendar"
- L141 · Btn · {'Edit '+e.title} · {Pencil}
- L142 · Btn · {'Remove '+e.title} · {Trash2}
- L146 · Modal · {draft.id?'Edit reminder':'New reminder'}
- L147 · form · {draft.section&& This date comes from the fictional handbook. Save only if you want a personal remin
- L155 · input · "title"
- L156 · select · "kind"
- L157 · input · "date"
- L158 · select · "lead"
- L160 · Btn · Save reminder
- L162 · Modal · "Remove this reminder?"
- L164 · Btn · Remove reminder

## Terminal.tsx

- L28 · canvas · canvas

## ui.tsx

Icons include X, Paperclip, Eye, EyeOff, type LucideIcon.

- L14 · Link · "Relay home"
- L17 · button · {text}
- L27 · dialog · {title}
- L27 · Btn · "Close" · {X}
- L31 · input · "password"
- L31 · Btn · {visible?'Hide password':'Show password'} · {visible?EyeOff:Eye}
- L36 · input · {set(e.target.files?.[0]);e.target.value=''}}/ file?set():ref.current?.click()}{file?.name}
- L36 · Btn · {file?'Remove attachment':'Attach file'} · {file?X:Paperclip}

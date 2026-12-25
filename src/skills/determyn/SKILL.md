---
name: determyn
description: "Front door for Determyn, the user's CRM. Use when a request needs the user's Determyn data (accounts, contacts, leads, deals, tasks, activities, meetings, email threads, pipeline or forecast) and no more specific Determyn skill fits, or when a Determyn tool fails to connect or is refused. It confirms the connection and who the user is, explains what Determyn holds, points to the right Determyn skill, and holds the rules every Determyn write follows. Triggers: 'in Determyn', 'in my CRM', 'look up Acme in Determyn', 'who owns the Acme deal', 'is Determyn connected'. Don't use for sales advice that needs no Determyn data, and never to send email: Determyn only drafts."
license: Apache-2.0
---

# Determyn

Determyn is the user's CRM. This skill confirms the connection, sends each request to the right Determyn skill, and answers everything else with Determyn's read tools.

## First, once per conversation

Call `get_current_user` before any other Determyn tool, lookups included, and note the user's name, role and time zone. It goes first because it proves the connection works and gives the time zone every date is shown in. If it fails, stop and say: "Determyn isn't connected yet. Connect it in your agent's connector or MCP settings and sign in with your Determyn account." For any other refusal, use the words in `references/rules.md`.

## What Determyn holds

- Accounts, contacts and leads, each with an owner.
- Deals (the tools call them opportunities): stage, amount, close date, forecast category, next step, and the people on them.
- Activities (calls, meetings, emails, notes) and tasks.
- The user's meetings, their Do today list, and recent signals.
- Email threads from the user's own mailbox, if this agent may read them.
- Determyn's stored briefs on accounts, contacts and deals; the pipeline, forecast and metrics.

## Send the request to the right skill

| When the user says | Use |
| --- | --- |
| "good morning", "what's on today", "catch me up", "what did I miss" | [[skill:daily-brief]] |
| "prep me", "before my meeting", "what should I know before I meet" | [[skill:meeting-prep]] |
| "log my call", "I just talked to", "follow up", "remind me" | [[skill:log-activity]] |
| "set up Determyn", "get started", "what can Determyn do" | [[skill:onboarding]] |
| anything else | answer it here with the read tools in `references/tools.md` |

## Answering anything else

- A company, a deal or a person by name: `find_records`. It searches accounts, contacts, leads and deals together, so it also shows when a person is a lead. `search_contacts` searches contacts only, also by email, phone, title or account.
- Then read the record itself (`get_account`, `get_contact`, `get_opportunity`), and link it with the `url` its tool returned.
- Values and their labels are in `references/data-model.md` and `references/stages.md`; how the Do today list is built is in `references/today-rules.md`.
- To change anything, follow the Writes rules in `references/rules.md`, or hand over to [[skill:log-activity]].

<!-- include: rules-brief -->

Full rules, and what to say when access is missing: `references/rules.md`.

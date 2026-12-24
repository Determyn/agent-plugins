---
name: onboarding
description: "Sets up Determyn for the signed-in user when they ask for it: checks the connection and what access was granted, then reads their role, their team, the deal stages and the custom fields on accounts, contacts, leads and deals, and ends with a short summary and what to try next. Use only on request: 'set up Determyn', 'onboard me to Determyn', 'get started with Determyn', 'what can Determyn do for me'. Don't use for a daily brief, meeting prep or logging, and never start it on your own."
license: Apache-2.0
---

# Set up Determyn

Run this only when the user asks for it. It reads; it never changes anything. Save nothing to your own memory unless the user asks you to.

## 1. Who

Call `get_current_user`: the user's name, role and time zone. If it fails, say Determyn isn't connected yet, in the words of `references/rules.md`, and stop.

## 2. What this agent may do

Work it out from the Determyn tools you can see:

- **Read the CRM:** the read tools in this list are there.
- **Change records and tasks:** the tools that create activities and tasks are there.
- **Read email:** `list_email_threads` is there.
- **Draft email:** the tool that saves email drafts is there.
- **Admin data:** `list_audit_log` is there.

For each one that's missing, say what it means and who can grant it, in the words of `references/rules.md`. Claim only what the tools you can see support.

## 3. The team

Call `list_teams` and `list_users` for the user's team and the people in it, by name and role only. Show no email address or phone number, the user's own included. If a call is refused, say so in the words of `references/rules.md` and carry on with the rest.

## 4. The pipeline

- The deal stages, in order and by their labels, from `references/stages.md`.
- The custom fields on accounts, contacts, leads and deals, with `get_custom_field_definitions`. Name the ones the user will meet most.

## 5. Summary

Ten lines at most before the things to try, counting every line. No introduction, no headings and no nested bullets. One line each:

- Who the user is: name, role and time zone.
- What this agent may do.
- What's missing and who can grant it. Leave this line out when nothing is missing.
- The team: its name and its people, naming five at most.
- The deal stages, in order.
- The custom fields worth knowing, five at most.

Then five things to try:

- "Give me my morning brief" ([[skill:daily-brief]])
- "Prep me for my next meeting" ([[skill:meeting-prep]])
- "Log my call with Dana and set a follow-up" ([[skill:log-activity]])
- "Who owns the Acme deal?"
- "What's closing this quarter?"

<!-- include: rules-brief -->

Full rules, and what to say when access is missing: `references/rules.md`.

---
name: log-activity
description: "Logs a call, meeting or email in Determyn with the follow-ups that come with it: the activity itself, <!-- if-tool: update_opportunity -->changes to the deal such as next step, stage or close date, <!-- end-if-tool -->follow-up tasks, completing or snoozing a task, and an optional email draft. It finds the records, shows one preview of every change, and writes nothing until the user says yes; email is only ever drafted, never sent. Use when the user says 'log my call with Acme', 'I just met Dana, here is what we agreed', 'remind me to follow up on Friday'<!-- if-tool: update_opportunity --> or 'update the deal after my call'<!-- end-if-tool -->. Don't use to read or summarize past activity, or to send an email."
license: Apache-2.0
---

# Log activity

Log what happened and its follow-ups, after one preview and the user's yes.

If the user only asks what happened, such as "what did we last discuss with Acme?", that is a read, not a log. Answer from `search_activities`, link each activity you mention, and stop: don't offer to log anything.

## 1. What happened

Collect the type (one of the `activityType` values in `references/data-model.md`), when it happened, who was there, the outcome, and the next steps agreed. If the type or the person is unclear, ask once.

## 2. Find the records

- A company, a deal or a person by name: `find_records`. It searches accounts, contacts, leads and deals together, so it also shows when a person is a lead. `search_contacts` searches contacts only.
- A meeting that just ended: `get_today_meetings` gives its people, account and deal.
- A deal's current values: `get_opportunity`.
- A task to complete or snooze: `search_tasks`.
- An activity must go on a contact or a lead; a company or a deal alone isn't enough. If none was named, find the deal's people with `get_opportunity_contact_roles` and ask which one. If the deal has none, offer to log it as a completed task on the deal instead.

## 3. Build one preview

Show everything in one message:

- The activity: its type, the date and time in the user's time zone, the contact or lead it goes on and any account or deal, and a short summary.
<!-- if-tool: update_opportunity -->
- Changes to the deal: next step, stage and close date, each as current → proposed.
<!-- end-if-tool -->
- Tasks to create, each with a due date in the user's time zone.
- Tasks to complete or snooze, with the new date for a snooze.
<!-- if-tool: create_email_draft -->
- An optional follow-up email, drafted in full.
<!-- end-if-tool -->

A request for a single change, such as "mark this task done", gets the same preview with its one line and waits for the yes like any other.

<!-- include: writes -->

## 4. Write in this order

- `create_activity` for the activity.
<!-- if-tool: update_opportunity -->
- Then `update_opportunity`, with only the fields shown in the preview. A stage change, or a deal closed won or lost, gets its own yes.
<!-- end-if-tool -->
- Then `create_task` for each new task.
- Then `complete_or_snooze_task` for each task to complete or snooze.
<!-- if-tool: create_email_draft -->
- Last, `create_email_draft` for the email. Show the draft in full with the link that opens it in Determyn's composer. Never say it was sent: the user reviews and sends it from Determyn.
<!-- end-if-tool -->

## 5. Check and report

Read back what you wrote (`search_activities` for the activity, `search_tasks` for a task, `get_opportunity` for a deal) and report each change with its link. If a record belongs to someone else, name its owner.

If a tool you need isn't available, do the rest, then say what you couldn't do and why.

<!-- include: rules-brief -->

Full rules, and what to say when access is missing: `references/rules.md`.

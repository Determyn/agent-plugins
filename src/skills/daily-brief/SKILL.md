---
name: daily-brief
description: "Builds the user's morning brief from Determyn: today's meetings and whether their briefs are ready, the Do today list (tasks due or overdue, replies owed, deals that need attention, new leads) in the order Determyn ranks it, and today's signals, each with a link to the record. Read-only. Use when the user asks 'what's on today', 'give me my morning brief', 'what should I work on first', 'catch me up' or 'what did I miss'. Don't use to prepare one specific meeting, to log a call, or for a pipeline or forecast review."
license: Apache-2.0
---

# Daily brief

Build the user's morning brief. Read-only: never complete, snooze or change anything here.

## 1. Who and when

If you haven't yet in this conversation, call `get_current_user` for the user's role and time zone. "Today" is today in their time zone.

## 2. Read

- `get_today_meetings` for today: the time, the title, the account or deal, and whether a brief is ready.
- `get_today_work_items`: the Do today list, already in Determyn's order (see `references/today-rules.md`).
- `get_today_signals`: recent changes worth knowing about.

## 3. The brief

Four short sections, one line per item: what it is, why it's here, and its link.

1. **Meetings:** in time order, in the user's time zone, each saying whether its brief is ready.
2. **Do first:** bands 1 and 2: overdue and due-today tasks, a one-on-one today, and replies owed.
3. **Deals and leads:** deal alerts (band 3) with the largest amount first, then new leads (band 4), then everything else.
4. **Signals:** one line each.

Show at most ten Do today items. When the tool says there are more, end with "More: ask for the rest."

When a section is empty, say so in one line: "No meetings today.", "Nothing due.", "No new signals."

## 4. Next

Offer [[skill:meeting-prep]] for the next meeting, and [[skill:log-activity]] to log a call or to complete or snooze a task.

<!-- include: rules-brief -->

Full rules, and what to say when access is missing: `references/rules.md`.

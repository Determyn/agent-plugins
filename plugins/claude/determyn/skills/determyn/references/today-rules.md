# Do today

`get_today_work_items` returns the user's Do today list in this order. Each item comes from one rule below.

## Bands, first to last

1. Overdue and due-today tasks, plus a one-on-one today.
2. Replies owed.
3. Deal alerts: first close date passed and commit at risk, then stuck, idle and no next step; within each group, largest amount first.
4. New leads, oldest first.
5. Everything else, oldest first.

## Rules

| Rule | Kind | Band | For | Shows when | Drops off after | Actions |
| --- | --- | --- | --- | --- | --- | --- |
| `TASK_DUE` | TASK | 1 | you, over your own records | An open task assigned to you (or owned by you) is due by the end of today in your time zone and isn't snoozed. | none | done, snooze, open |
| `SUGGESTED_TASK` | TASK | 5 | you, over your own records | An AI-suggested task is assigned to you and waits for you to accept or dismiss it. | 14 days | accept, dismiss, open |
| `REPLY_OWED` | REPLY | 2 | you, over your own records | On a thread with a CRM contact, an outside person wrote last and you haven't answered within 24 working hours; automated mail, bulk mail and threads where you were only copied don't count, nor threads marked "No reply needed". | 30 days | open, no reply needed, snooze, dismiss |
| `AWAITING_REPLY` | REPLY | 5 | you, over your own records | You wrote last on a thread and have heard nothing for 7 days. | 30 days | open, snooze, dismiss |
| `CLOSE_DATE_PASSED` | DEAL | 3 | you, over your own records | Your open deal's close date is before today. | 14 days | edit close date, open, snooze, dismiss |
| `NO_NEXT_STEP` | DEAL | 3 | you, over your own records | An open deal past Prospecting has no next step, no open task and no future meeting, and has sat in its stage for 3 days or more. | 30 days | add next step, open, snooze, dismiss |
| `STUCK_IN_STAGE` | DEAL | 3 | you, over your own records | A deal has stayed in its stage longer than most deals do (30 days until Determyn has enough history). | none | open, snooze, dismiss |
| `DEAL_IDLE` | DEAL | 3 | you, over your own records | No customer-facing touch on the deal or its account for 21 days (14 in Negotiation). | none | log activity, open, snooze, dismiss |
| `NEW_LEAD_UNTOUCHED` | LEAD | 4 | you, over your own records | Your lead is still New with no outbound touch since it was created; urgent after 5 minutes within your work hours. | 30 days | log activity, open, snooze, dismiss |
| `MEETING_NO_FOLLOW_UP` | MEETING | 5 | you, over your own records | Your meeting with a CRM contact ended 24 hours or more ago, wasn't a no-show, and nothing has been logged on its people, account or deal since. | 7 days | log activity, no-show, snooze, dismiss |
| `MEETING_PREP` | MEETING | 1 | you, over your own records | A meeting with a CRM contact starts within the hour and its brief is ready. | until the meeting starts | prep, open |
| `ACCOUNT_QUIET` | ACCOUNT | 5 | you, over your own records | Your customer account, older than 30 days, has had no customer-facing touch for 30 days and no meeting booked in the next 14. | none | log activity, open, snooze, dismiss |
| `COMMIT_AT_RISK` | TEAM | 3 | managers, over their team's records | A Commit or Best Case deal in scope has a passed close date, is stuck or idle, or was pushed to a later month twice this quarter. | 14 days | ask the owner, open, snooze, dismiss |
| `FORECAST_NOT_UPDATED` | TEAM | 5 | managers, over their team's records | Someone with Commit deals hasn't changed any of them in 7 days. | 7 days | ask the owner, snooze, dismiss |
| `UNASSIGNED_LEADS` | TEAM | 4 | people who see every lead | Leads with no owner, older than 24 hours; one item carries the count. | none | open, snooze, dismiss |
| `ONE_ON_ONE_TODAY` | TEAM | 1 | managers with direct reports | A one-on-one with someone in your reporting line is on your calendar today; its brief lists their deal changes, deals and open tasks, never their email or meetings. | until the end of the day | prep, open |

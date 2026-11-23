// How Determyn builds the Do today list, in plain words. Keys must equal data/today-rule-keys.json.
export interface TodayRule {
  key: string
  kind: string
  band: number
  forWhom: string
  showsWhen: string
  maxAge: string
  actions: string[]
}

const PERSONAL = "you, over your own records"
const TEAM_SCOPE = "managers, over their team's records"
const LEAD_ADMIN = "people who see every lead"
const MANAGER = "managers with direct reports"

export const bandOrder: string[] = [
  "Overdue and due-today tasks, plus a one-on-one today.",
  "Replies owed.",
  "Deal alerts: first close date passed and commit at risk, then stuck, idle and no next step; within each group, largest amount first.",
  "New leads, oldest first.",
  "Everything else, oldest first.",
]

export const todayRules: TodayRule[] = [
  {
    key: "TASK_DUE",
    kind: "TASK",
    band: 1,
    forWhom: PERSONAL,
    showsWhen: "An open task assigned to you (or owned by you) is due by the end of today in your time zone and isn't snoozed.",
    maxAge: "none",
    actions: ["done", "snooze", "open"],
  },
  {
    key: "SUGGESTED_TASK",
    kind: "TASK",
    band: 5,
    forWhom: PERSONAL,
    showsWhen: "An AI-suggested task is assigned to you and waits for you to accept or dismiss it.",
    maxAge: "14 days",
    actions: ["accept", "dismiss", "open"],
  },
  {
    key: "REPLY_OWED",
    kind: "REPLY",
    band: 2,
    forWhom: PERSONAL,
    showsWhen:
      "On a thread with a CRM contact, an outside person wrote last and you haven't answered within 24 working hours; automated mail, bulk mail and threads where you were only copied don't count, nor threads marked \"No reply needed\".",
    maxAge: "30 days",
    actions: ["open", "no reply needed", "snooze", "dismiss"],
  },
  {
    key: "AWAITING_REPLY",
    kind: "REPLY",
    band: 5,
    forWhom: PERSONAL,
    showsWhen: "You wrote last on a thread and have heard nothing for 7 days.",
    maxAge: "30 days",
    actions: ["open", "snooze", "dismiss"],
  },
  {
    key: "CLOSE_DATE_PASSED",
    kind: "DEAL",
    band: 3,
    forWhom: PERSONAL,
    showsWhen: "Your open deal's close date is before today.",
    maxAge: "14 days",
    actions: ["edit close date", "open", "snooze", "dismiss"],
  },
  {
    key: "NO_NEXT_STEP",
    kind: "DEAL",
    band: 3,
    forWhom: PERSONAL,
    showsWhen:
      "An open deal past Prospecting has no next step, no open task and no future meeting, and has sat in its stage for 3 days or more.",
    maxAge: "30 days",
    actions: ["add next step", "open", "snooze", "dismiss"],
  },
  {
    key: "STUCK_IN_STAGE",
    kind: "DEAL",
    band: 3,
    forWhom: PERSONAL,
    showsWhen: "A deal has stayed in its stage longer than most deals do (30 days until Determyn has enough history).",
    maxAge: "none",
    actions: ["open", "snooze", "dismiss"],
  },
  {
    key: "DEAL_IDLE",
    kind: "DEAL",
    band: 3,
    forWhom: PERSONAL,
    showsWhen: "No customer-facing touch on the deal or its account for 21 days (14 in Negotiation).",
    maxAge: "none",
    actions: ["log activity", "open", "snooze", "dismiss"],
  },
  {
    key: "NEW_LEAD_UNTOUCHED",
    kind: "LEAD",
    band: 4,
    forWhom: PERSONAL,
    showsWhen: "Your lead is still New with no outbound touch since it was created; urgent after 5 minutes within your work hours.",
    maxAge: "30 days",
    actions: ["log activity", "open", "snooze", "dismiss"],
  },
  {
    key: "MEETING_NO_FOLLOW_UP",
    kind: "MEETING",
    band: 5,
    forWhom: PERSONAL,
    showsWhen:
      "Your meeting with a CRM contact ended 24 hours or more ago, wasn't a no-show, and nothing has been logged on its people, account or deal since.",
    maxAge: "7 days",
    actions: ["log activity", "no-show", "snooze", "dismiss"],
  },
  {
    key: "MEETING_PREP",
    kind: "MEETING",
    band: 1,
    forWhom: PERSONAL,
    showsWhen: "A meeting with a CRM contact starts within the hour and its brief is ready.",
    maxAge: "until the meeting starts",
    actions: ["prep", "open"],
  },
  {
    key: "ACCOUNT_QUIET",
    kind: "ACCOUNT",
    band: 5,
    forWhom: PERSONAL,
    showsWhen:
      "Your customer account, older than 30 days, has had no customer-facing touch for 30 days and no meeting booked in the next 14.",
    maxAge: "none",
    actions: ["log activity", "open", "snooze", "dismiss"],
  },
  {
    key: "COMMIT_AT_RISK",
    kind: "TEAM",
    band: 3,
    forWhom: TEAM_SCOPE,
    showsWhen:
      "A Commit or Best Case deal in scope has a passed close date, is stuck or idle, or was pushed to a later month twice this quarter.",
    maxAge: "14 days",
    actions: ["ask the owner", "open", "snooze", "dismiss"],
  },
  {
    key: "FORECAST_NOT_UPDATED",
    kind: "TEAM",
    band: 5,
    forWhom: TEAM_SCOPE,
    showsWhen: "Someone with Commit deals hasn't changed any of them in 7 days.",
    maxAge: "7 days",
    actions: ["ask the owner", "snooze", "dismiss"],
  },
  {
    key: "UNASSIGNED_LEADS",
    kind: "TEAM",
    band: 4,
    forWhom: LEAD_ADMIN,
    showsWhen: "Leads with no owner, older than 24 hours; one item carries the count.",
    maxAge: "none",
    actions: ["open", "snooze", "dismiss"],
  },
  {
    key: "ONE_ON_ONE_TODAY",
    kind: "TEAM",
    band: 1,
    forWhom: MANAGER,
    showsWhen:
      "A one-on-one with someone in your reporting line is on your calendar today; its brief lists their deal changes, deals and open tasks, never their email or meetings.",
    maxAge: "until the end of the day",
    actions: ["prep", "open"],
  },
]

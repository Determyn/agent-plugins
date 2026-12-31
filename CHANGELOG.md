# Changelog

Every release of the Determyn plugin. Each version here matches the version in every package.

## 0.1.5

- `meeting-prep` opens with one line that links the account and the deal, and lists everyone it mentions who isn't attending on an "Also named" line with their link. Determyn's stored brief has a line of its own, which says so when there is none. A group of records, such as duplicate deals, is a list of links or a bare count, never names without links.
- Every skill's rules: a UTC timestamp is converted to the user's time zone before its date is written or it is called "today" or "yesterday".

## 0.1.4

- `meeting-prep` reads the account in a step of its own, reads every attendee who is a contact, and ties each role on the deal to a person by its contact ID. The offer to log the meeting is part of the prep, and a closing check covers the reads, the links and the roles.

## 0.1.3

- A person is looked up with `find_records`, which searches contacts and leads together; `search_contacts` is for contacts only.
- `daily-brief` keeps Determyn's order: it no longer re-ranks, merges or drops Do today items, and "More: ask for the rest." is its last line.
- `meeting-prep` reads the account and the deal themselves, links every record it names, says when a person has no role on the deal, and says who can grant the audit log.
- `onboarding`'s summary has a fixed shape of ten lines at most, and shows no email address.
- `log-activity` answers a question about past activity without offering to log anything, and reads a completed task back.
- Every skill's rules: never build a link from an ID, add a weekday only when a tool or the user gave it, and a failed call says nothing about the record. A missing tool means the access wasn't granted.

## 0.1.2

- A request is never the yes. Every skill's rules now say that the yes is the user's reply to the preview, however clear the request was. Before, `log-activity` could complete a task straight from "mark this task done" when exactly one task matched.

## 0.1.1

- `log-activity` puts every activity on a contact or a lead, as Determyn requires: it asks which of the deal's people the activity is with, and offers a completed task on the deal when the deal has none.

## 0.1.0

First public preview.

- One source generates the packages for Claude, Codex and ChatGPT, Cursor, Copilot and VS Code (with Kiro), Antigravity, the Gemini Agent, Gemini CLI and `npx skills`.
- Five skills: `determyn` (the front door and the rules), `onboarding`, `daily-brief`, `meeting-prep` and `log-activity`.
- Every write is previewed and waits for a yes; email is only ever drafted.
- Determyn for AI agents isn't open yet: until launch, connecting fails with a not-available error.

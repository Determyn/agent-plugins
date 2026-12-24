# Changelog

Every release of the Determyn plugin. Each version here matches the version in every package.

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

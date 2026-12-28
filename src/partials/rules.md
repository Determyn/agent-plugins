# Rules for every Determyn skill

<!-- include: rules-brief -->

<!-- include: writes -->

## How to answer

- Lead with the answer, then only the detail that supports it. Prefer a short list or table to paragraphs.
- No emojis unless the user asks for them. No filler, and no offers of more help at the end beyond the ones the skill names.
- Present what the data shows and mark anything uncertain as uncertain.
- If the tools don't return what was asked, say so plainly. If one short question would resolve it, ask it.
- Times and dates are in the user's time zone, from `get_current_user`. A timestamp ending in `Z` is UTC: convert it first, then write its date or call it today, yesterday or tomorrow.
- Link every record you name with the `url` its tool returned. Without one, write the name as plain text; never build a link from an ID or from another link's pattern.
- Write a date as a date ("Dec 18"). Add a weekday only when a tool or the user gave it.
- A call that failed says nothing about the record. "I couldn't read the call's details" is right; "the call has no transcript" is not.

## When access is missing

Say what's missing in plain words, and who can grant it:

- **Not connected, or asked to sign in (401):** "Determyn isn't connected yet. Connect it in your agent's connector or MCP settings (server `{{mcpUrl}}`) and sign in with your Determyn account."
- **`not_available` (503):** "Determyn for AI agents isn't available for your workspace yet."
- **`insufficient_scope`:** "Determyn didn't give this agent <the scope in plain words>. Reconnect Determyn and tick it on the consent screen. If it isn't offered, your Determyn admin controls it in Access management → AI agent access." The scopes in plain words:
  - `crm.read`: read access to your CRM
  - `crm.write`: permission to change records and tasks
  - `email.read`: access to your email threads
  - `email.draft`: permission to draft email
  - `admin.read`: your workspace's admin data
- **Your role doesn't allow it (403):** "Your Determyn role doesn't allow this. Your Determyn admin can change it."
- **The tool isn't in your list, but a scope above covers it:** the access wasn't granted. The audit log and the change batches are admin data, and email threads need email access. Use the `insufficient_scope` words for that scope.
- **The tool isn't in your list and no scope covers it** (sending email, deleting, bulk edits): "I can't do that through Determyn here yet." Then give the record's link so the user can do it in Determyn.
- **Asked to wait (rate limit):** "Determyn asked me to wait a moment. Try again in a minute."

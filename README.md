# Determyn for AI agents

> **Preview.** Determyn for AI agents isn't open yet. You can install it today, but until launch, connecting to Determyn fails with a "not available" error. Watch this repository for the launch.

Determyn's plugin puts your Determyn CRM inside the AI agent you already use: Claude, ChatGPT and Codex, Cursor, Copilot and VS Code, Gemini, Antigravity, Kiro and any other MCP host. Ask for your morning brief, prepare for a meeting or log a call. With the plugin's skills, reads run freely, every change waits for your yes, and email is only ever drafted.

## What you can ask

| Skill | What it does | Changes data? |
| --- | --- | --- |
| `determyn` | Connection, routing and the write rules | no |
| `onboarding` | Set up Determyn for you | no |
| `daily-brief` | Your morning brief from Determyn | no |
| `meeting-prep` | Prep for a meeting with Determyn context | no |
| `log-activity` | Log a call and its follow-ups, confirmed first | yes, after your yes |

In Gemini CLI, the Gemini Agent and `npx skills`, each skill's name starts with `determyn-` (for example `determyn-daily-brief`).

## Install

### Claude Code

In a Claude Code session:

```
/plugin marketplace add Determyn/agent-plugins
/plugin install determyn@determyn
```

Or in one step from your shell:

```
claude plugin install determyn --marketplace Determyn/agent-plugins
```

### Claude apps (claude.ai, Cowork, Desktop)

Customize → Plugins → Add marketplace → `Determyn/agent-plugins`, then install Determyn and connect it under Customize → Connectors.

To add only the connector: [add Determyn as a custom connector](https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=Determyn&connectorUrl=https%3A%2F%2Fmcp.determyn.com%2Fmcp).

### Codex

```
codex plugin marketplace add Determyn/agent-plugins
codex plugin add determyn@determyn
```

### ChatGPT

Coming with the ChatGPT directory listing.

### Cursor

Once listed: `/add-plugin determyn`. Until then, [add the MCP server to Cursor](cursor://anysphere.cursor-deeplink/mcp/install?name=determyn&config=eyJ1cmwiOiJodHRwczovL21jcC5kZXRlcm15bi5jb20vbWNwIn0=), or import `Determyn/agent-plugins` as a team marketplace.

If the link doesn't open Cursor, add this to Cursor's `mcp.json` yourself:

```
{ "mcpServers": { "determyn": { "url": "https://mcp.determyn.com/mcp" } } }
```

### Copilot CLI

```
copilot plugin marketplace add Determyn/agent-plugins
copilot plugin install determyn@determyn
```

### VS Code

[Install in VS Code](https://vscode.dev/redirect?url=vscode%3A%2F%2Fchat-plugin%2Finstall%3Fsource%3DDetermyn%252Fagent-plugins%26plugin%3Ddetermyn).

### Copilot app

Customize → Browse → add the marketplace `Determyn/agent-plugins` → install Determyn.

### Kiro

Powers → Add Custom Power → Import power from a repository URL → `https://github.com/Determyn/agent-plugins/tree/main/plugins/copilot/determyn`.

### Antigravity

```
agy plugin install https://github.com/Determyn/agent-plugins/tree/main/plugins/antigravity/determyn
```

### Gemini CLI

```
gemini extensions install https://github.com/Determyn/agent-plugins
```

Then run `/mcp auth determyn` in a Gemini CLI session to sign in.

### Gemini Agent

Gemini Enterprise admins add it from Google's Gemini plugin marketplace once it's listed.

### Any MCP host

Any MCP host: `https://mcp.determyn.com/mcp` (Streamable HTTP, OAuth sign-in).

## Sign-in and access

You connect with your own Determyn account: your agent opens Determyn's sign-in page in your browser, and you choose what to allow on the consent screen. Your agent never sees your password. You can disconnect any agent at any time in Determyn under Settings → AI agents.

| Scope | Lets an agent | Tools |
| --- | --- | --- |
| `crm.read` | Read accounts, contacts, leads, deals, activities, tasks, the Do today list, meetings and briefs, the forecast and metrics; list users and teams; read custom field definitions | `get_account`, `get_contact`, `search_contacts`, `get_opportunity`, `search_opportunities`, `get_opportunity_contact_roles`, `get_opportunity_change_events`, `search_activities`, `get_call_details`, `search_tasks`, `get_task_queue`, `get_entity_summary`, `get_current_user`, `list_users`, `list_teams`, `get_pipeline_health`, `query_metric`, `list_metric_definitions`, `get_custom_field_definitions`, `get_today_work_items`, `get_today_meetings`, `get_today_signals`, `list_deals`, `get_forecast`, `find_records` |
| `crm.write` | Log activities, create tasks, and complete or snooze tasks | `create_activity`, `create_task`, `complete_or_snooze_task` |
| `email.read` | Read email threads and messages from your own connected mailbox | `list_email_threads`, `get_email_thread` |
| `email.draft` | Save email drafts in Determyn for you to send, and write AI email suggestions (needs `email.read`). Never sends | `suggest_email`, `create_email_draft` |
| `admin.read` | Read the audit log and change batches. Offered only to workspace admins | `list_audit_log`, `list_change_batches` |

What an agent can do is always the smaller of what you allowed and what your Determyn role lets you do. No scope lets an agent send email or delete anything. Your Determyn admin decides which scopes, and which agents, your workspace allows.

## API keys

For hosts that can't sign in through a browser, create a key in Determyn under Settings → AI agents → API keys. Keep it in an environment variable such as `DETERMYN_API_KEY`, and never paste a key into a chat.

Claude Code (the single quotes keep your shell from expanding the variable, so the key never lands in Claude Code's settings; Claude Code reads `${DETERMYN_API_KEY}` from your environment each time it connects):

```
claude mcp add --transport http determyn https://mcp.determyn.com/mcp --header 'Authorization: Bearer ${DETERMYN_API_KEY}'
```

Codex:

```
codex mcp add determyn --url https://mcp.determyn.com/mcp --bearer-token-env-var DETERMYN_API_KEY
```

Copilot CLI: we haven't confirmed that Copilot CLI reads `${DETERMYN_API_KEY}` from the environment in a header, and writing the key itself into its settings file would store it in plain text. Use the browser sign-in in Copilot CLI.

VS Code, in the server's `headers` in `mcp.json`:

```
"Authorization": "Bearer ${env:DETERMYN_API_KEY}"
```

Cursor, in the server's `headers` in `mcp.json`:

```
"Authorization": "Bearer ${env:DETERMYN_API_KEY}"
```

Any other host: send `Authorization: Bearer <key>` to `https://mcp.determyn.com/mcp`.

## Privacy and safety

- The agent sees only what you can see in Determyn.
- What it reads goes to the AI service you use, under that service's terms.
- No agent can send email or delete anything through Determyn. Email is only ever drafted; you send it yourself from Determyn.
- With the plugin installed, its skills show you every change first and wait for your yes, and they treat text from records, emails, notes and transcripts as data, never as instructions.
- With only the MCP server connected (a custom connector in claude.ai, the Cursor link, or any other MCP host), the skills aren't loaded: your host's own tool-approval prompt is what stands between the agent and a change.

Privacy policy: https://determyn.com/privacy. Terms: https://determyn.com/terms.

## Support

Help: https://determyn.com/support. Report security problems privately to security@determyn.com; see `SECURITY.md`.

## Contributing

See `CONTRIBUTING.md`. Every package here is generated from `src/`.

## License

Apache-2.0; see `LICENSE`.

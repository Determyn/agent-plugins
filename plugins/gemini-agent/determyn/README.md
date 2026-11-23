# Determyn for AI agents

> **Preview.** Determyn for AI agents isn't open yet. You can install it today, but until launch, connecting to Determyn fails with a "not available" error. Watch this repository for the launch.

Work your Determyn CRM from your AI agent: a morning brief, meeting prep and logging calls with follow-ups. Reads run freely; every write is shown first and waits for your yes. Email is drafted, never sent.

## Install

### Gemini Agent

Gemini Enterprise admins add it from Google's Gemini plugin marketplace once it's listed.

## Skills

| Skill | What it does |
| --- | --- |
| `determyn` | Connection, routing and the write rules |
| `determyn-onboarding` | Set up Determyn for you |
| `determyn-daily-brief` | Your morning brief from Determyn |
| `determyn-meeting-prep` | Prep for a meeting with Determyn context |
| `determyn-log-activity` | Log a call and its follow-ups, confirmed first |

## Sign-in and privacy

You sign in with your own Determyn account, in your browser. The agent sees only what you can see in Determyn, and what it reads goes to the AI service you use. No agent can send email or delete anything through Determyn; email is only ever drafted, for you to send from Determyn. This plugin's skills show you every change first and wait for your yes, and treat text from records, emails and transcripts as data, never as instructions. If you connect only the MCP server, without the plugin, the skills aren't loaded and your host's own tool-approval prompt is the check before a change.

The plugin connects to Determyn's MCP server at `https://mcp.determyn.com/mcp`.

## Support

Help: https://determyn.com/support. Source and issues: https://github.com/Determyn/agent-plugins. Report security problems privately to security@determyn.com.

## License

Apache-2.0; see `LICENSE`.

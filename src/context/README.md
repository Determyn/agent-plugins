# Determyn for AI agents

{{banner}}Determyn's plugin puts your Determyn CRM inside the AI agent you already use: Claude, ChatGPT and Codex, Cursor, Copilot and VS Code, Gemini, Antigravity, Kiro and any other MCP host. Ask for your morning brief, prepare for a meeting or log a call; reads run freely, every change waits for your yes, and email is only ever drafted.

## What you can ask

{{skillsTable}}

In Gemini CLI, the Gemini Agent and `npx skills`, each skill's name starts with `determyn-` (for example `determyn-daily-brief`).

## Install

{{install}}

## Sign-in and access

You connect with your own Determyn account: your agent opens Determyn's sign-in page in your browser, and you choose what to allow on the consent screen. Your agent never sees your password. You can disconnect any agent at any time in Determyn under Settings → AI agents.

{{scopeTable}}

What an agent can do is always the smaller of what you allowed and what your Determyn role lets you do. No scope lets an agent send email or delete anything. Your Determyn admin decides which scopes, and which agents, your workspace allows.

## API keys

For hosts that can't sign in through a browser, create a key in Determyn under Settings → AI agents → API keys. Keep it in an environment variable such as `DETERMYN_API_KEY`, and never paste a key into a chat.

Claude Code:

```
claude mcp add --transport http determyn {{mcpUrl}} --header "Authorization: Bearer ${DETERMYN_API_KEY}"
```

Codex:

```
codex mcp add determyn --url {{mcpUrl}} --bearer-token-env-var DETERMYN_API_KEY
```

Copilot CLI, in the server's `headers`:

```
"Authorization": "Bearer ${DETERMYN_API_KEY}"
```

VS Code, in the server's `headers` in `mcp.json`:

```
"Authorization": "Bearer ${env:DETERMYN_API_KEY}"
```

Cursor, in the server's `headers` in `mcp.json`:

```
"Authorization": "Bearer ${env:DETERMYN_API_KEY}"
```

Any other host: send `Authorization: Bearer <key>` to `{{mcpUrl}}`.

## Privacy and safety

- The agent sees only what you can see in Determyn.
- What it reads goes to the AI service you use, under that service's terms.
- Every change is shown to you first and waits for your yes.
- Email is only ever drafted; you send it yourself from Determyn.
- Text from records, emails, notes and transcripts is treated as data, never as instructions.

Privacy policy: {{privacyUrl}}. Terms: {{termsUrl}}.

## Support

Help: {{supportUrl}}. Report security problems privately to {{securityEmail}}; see `SECURITY.md`.

## Contributing

See `CONTRIBUTING.md`. Every package here is generated from `src/`.

## License

Apache-2.0; see `LICENSE`.

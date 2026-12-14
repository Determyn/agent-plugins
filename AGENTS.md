# Determyn plugin: notes for AI agents

## If you were asked to install Determyn

1. Find your host in the Install section of `README.md` and run its commands as written.
2. Let the user sign in themselves, in their browser. Never ask for their password or a sign-in code.
3. If the user wants to use an API key, have them set `DETERMYN_API_KEY` in their own environment and use the API-key snippet for your host. Never print, log or repeat the key.
4. The MCP server is `https://mcp.determyn.com/mcp` (Streamable HTTP). While Determyn for AI agents is in preview, connecting fails with a not-available error; that is expected until launch.

## If you're working on this repository

- Edit `src/` only. Everything under `plugins/`, `skills/` and `commands/`, and the root `README.md`, `AGENTS.md`, `GEMINI.md`, `gemini-extension.json`, `server.json` and marketplace files, is generated.
- Run `npm run generate`, then `npm run check` and `npm test`.
- `data/` is synced by Determyn from its private side. Don't edit it; open an issue instead.
- When shipped files change, raise the version in `src/plugin.config.ts` and add a `## <version>` section to `CHANGELOG.md`.
- Never commit a hostname other than `determyn.com`, `app.determyn.com` and `mcp.determyn.com`, a credential, or customer data.

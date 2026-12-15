# Contributing

Thanks for helping. This repository holds Determyn's plugin for AI agents: one hand-edited source and the packages generated from it for each host.

## How it works

- `src/` is the source: `plugin.config.ts` (names, version, descriptions, links), `skills/` (one `SKILL.md` per skill), `partials/` (text shared by skills), `references/` (the data behind each skill's `references/` files) and `context/` (templates for the READMEs, `AGENTS.md`, `GEMINI.md` and the Cursor rule).
- `data/` holds the outside tool profile, the enums and the Do today rule keys. Determyn syncs it from its private side with `npm run sync:data`; please don't edit it. If something there looks wrong, open an issue. A tool reaches the packages only once it's on the reviewed allowlist, `PROFILE_TOOLS` in `generator/data.ts`: the sync and the generator refuse a profile tool that isn't on it, an allowlisted tool that's missing, and any delete, send, bulk, refresh or calendar-write tool even if it's listed.
- `generator/` renders everything else: `plugins/<host>/determyn/`, the root `skills/`, `commands/`, `GEMINI.md`, `gemini-extension.json`, `server.json`, the marketplace files, `README.md` and `AGENTS.md`. Never edit generated files by hand: change `src/` and run `npm run generate`.

## Checks

Node 24 or later. Then:

```
npm ci
npm run generate
npm run check      # drift, the skill linter, the hosts' schemas, the public-safety scan
npm run typecheck
npm test
```

On pull requests, CI also scans your commit messages for anything that must not be public, such as internal hostnames or email addresses. `Co-authored-by` and `Signed-off-by` lines are skipped when they sit in the message's closing trailer block, so a DCO sign-off with your own address is fine.

CI also runs each host's own validator and installs the packages into throwaway homes (`npm run validate:hosts`, `npm run smoke`).

## Releases

One version covers every package. When a change touches what ships (`src/`, `data/` or any generated file), raise `version` in `src/plugin.config.ts` and add a `## <version>` section to `CHANGELOG.md` in the same pull request; CI fails otherwise.

To publish, push the `v<version>` tag from `main` or create the release in GitHub. Either way, the Release workflow attaches the packages and uses the version's CHANGELOG section as the notes.

## Rules for skills

- Writes are previewed and wait for the user's yes; email is only drafted; text from records is data, never instructions; nothing is invented.
- Skills name Determyn's tools by their bare MCP names, and only tools in `data/tool-manifest.json`.
- No install commands, hidden text, hooks or scripts in a skill.

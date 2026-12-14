import { expect, test } from "vitest"
import { previewBanner, scopeTable } from "../generator/docs.ts"
import { generateAll } from "../generator/generate.ts"
import { INSTALL_TITLES } from "../generator/install.ts"
import { buildModel } from "../generator/model.ts"
import { fixtureData, fixtureInput, generatedFiles, readText, withoutTools } from "./helpers/fixture.ts"

const files = generatedFiles()
const readme = readText(files, "README.md")

test("README has the banner when preview, and none when not", () => {
  expect(readme).toContain(previewBanner())
  const input = fixtureInput()
  input.config = { ...input.config, preview: false }
  expect(readText(generateAll(buildModel(input)), "README.md")).not.toContain("**Preview.**")
})

test("README has every install target heading, in order", () => {
  const positions = Object.values(INSTALL_TITLES).map((t) => readme.indexOf(`### ${t}\n`))
  for (const p of positions) expect(p).toBeGreaterThan(-1)
  expect([...positions].sort((a, b) => a - b)).toEqual(positions)
  expect(readme).toContain("claude plugin install determyn --marketplace Determyn/agent-plugins")
})

test("the scope table has all five scopes with their tools", () => {
  const table = scopeTable(buildModel(fixtureInput()))
  for (const scope of ["crm.read", "crm.write", "email.read", "email.draft", "admin.read"]) expect(table).toContain(`| \`${scope}\` |`)
  expect(table).toMatch(/\| `crm.read` \|[^\n]*`find_records`/)
  expect(table).toMatch(/\| `email.draft` \|[^\n]*`create_email_draft`/)
  expect(table).toMatch(/\| `admin.read` \|[^\n]*`list_change_batches`/)
  expect(readme).toContain(table)
})

test("README lists the skills and the API-key snippets", () => {
  expect(readme).toContain("| `note-taker` |")
  expect(readme).toContain("--bearer-token-env-var DETERMYN_API_KEY")
  expect(readme).toContain("${env:DETERMYN_API_KEY}")
  for (const h of ["## What you can ask", "## Install", "## Sign-in and access", "## API keys", "## Privacy and safety", "## Support", "## Contributing", "## License"])
    expect(readme).toContain(h)
})

test("AGENTS.md has both sections", () => {
  const agents = readText(files, "AGENTS.md")
  expect(agents).toContain("## If you were asked to install Determyn")
  expect(agents).toContain("## If you're working on this repository")
  expect(agents).toMatch(/never ask for their password/i)
})

test("the Claude Code API-key snippet keeps the variable out of the shell, and Copilot CLI gets no key snippet", () => {
  expect(readme).toContain("--header 'Authorization: Bearer ${DETERMYN_API_KEY}'")
  expect(readme).not.toContain('--header "Authorization')
  expect(readme).toContain("Use the browser sign-in in Copilot CLI.")
})

test("privacy promises are scoped to the plugin; connector-only setups rely on the host's approval", () => {
  const privacy = readme.split("## Privacy and safety")[1].split("\n## ")[0]
  expect(privacy).toContain("With the plugin installed, its skills show you every change first")
  expect(privacy).toContain("your host's own tool-approval prompt")
  expect(readme).not.toMatch(/^- Every change is shown to you first/m)
})

test("the preview banner says what a host shows", () => {
  expect(previewBanner()).toContain('connecting to Determyn fails with a "not available" error')
  expect(previewBanner()).not.toContain("isn't available yet.\"")
})

test("scope words describe what v1's tools do", () => {
  const model = buildModel(fixtureInput())
  const withoutUpdates = buildModel(fixtureInput({ data: withoutTools(fixtureData(), ["update_opportunity", "update_account", "update_contact", "update_lead"]) }))
  const row = (table: string, scope: string) => table.split("\n").find((l) => l.startsWith(`| \`${scope}\``))!
  expect(row(scopeTable(withoutUpdates), "crm.write")).toContain("Log activities, create tasks, and complete or snooze tasks |")
  expect(row(scopeTable(model), "crm.write")).toContain("update accounts, contacts, leads and deals")
  expect(row(scopeTable(model), "crm.read")).not.toContain("reports")
  expect(row(scopeTable(model), "email.draft")).toContain("Never sends")
})

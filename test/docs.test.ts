import { expect, test } from "vitest"
import { previewBanner, scopeTable } from "../generator/docs.ts"
import { generateAll } from "../generator/generate.ts"
import { INSTALL_TITLES } from "../generator/install.ts"
import { buildModel } from "../generator/model.ts"
import { fixtureInput, generatedFiles, readText } from "./helpers/fixture.ts"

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
